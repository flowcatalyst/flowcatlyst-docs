<script setup>
// A small OpenAPI explorer: search every operation, filter by tag and method, read parameters,
// request body and response schemas, and build a request (copy as curl, or send it from the
// browser). It loads the OpenAPI document from `specUrl` (a copy in public/, written by
// `pnpm generate`). Rendered client-side only; the static pages by tag are the no-JavaScript
// version of the same content.
import { computed, onMounted, ref, watch } from 'vue';
import OpenApiSchema from './OpenApiSchema.vue';

const props = defineProps({ specUrl: { type: String, required: true } });

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
const spec = ref(null);
const error = ref('');
const query = ref('');
const tag = ref('');
const method = ref('');
const limit = ref(60);
const selected = ref('');

const baseUrl = ref('http://localhost:8080');
const token = ref('');
const pathValues = ref({});
const queryValues = ref({});
const bodyText = ref('');
const sending = ref(false);
const result = ref(null);
const copied = ref(false);

onMounted(async () => {
	try {
		baseUrl.value = localStorage.getItem('fc-docs-explorer-base') || baseUrl.value;
	} catch {
		/* storage unavailable: keep the default */
	}
	try {
		const res = await fetch(props.specUrl);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		spec.value = await res.json();
	} catch (e) {
		error.value = `Could not load the OpenAPI document (${e.message}). The pages by tag below have the same content.`;
	}
});

watch(baseUrl, (v) => {
	try {
		localStorage.setItem('fc-docs-explorer-base', v);
	} catch {
		/* ignore */
	}
});

const operations = computed(() => {
	if (!spec.value) return [];
	const out = [];
	for (const [path, item] of Object.entries(spec.value.paths)) {
		for (const m of METHODS) {
			const op = item[m];
			if (!op) continue;
			out.push({ key: `${m} ${path}`, method: m, path, op, tag: op.tags?.[0] ?? 'untagged', shared: item.parameters ?? [] });
		}
	}
	return out.sort((a, b) => a.path.localeCompare(b.path) || METHODS.indexOf(a.method) - METHODS.indexOf(b.method));
});

const tags = computed(() => [...new Set(operations.value.map((o) => o.tag))].sort());

const filtered = computed(() => {
	const words = query.value.toLowerCase().split(/\s+/).filter(Boolean);
	return operations.value.filter((o) => {
		if (tag.value && o.tag !== tag.value) return false;
		if (method.value && o.method !== method.value) return false;
		if (!words.length) return true;
		const hay = `${o.method} ${o.path} ${o.op.summary ?? ''} ${o.op.operationId ?? ''} ${o.op.description ?? ''} ${o.tag}`.toLowerCase();
		return words.every((w) => hay.includes(w));
	});
});
const shown = computed(() => filtered.value.slice(0, limit.value));
watch([query, tag, method], () => { limit.value = 60; });

const current = computed(() => operations.value.find((o) => o.key === selected.value) ?? null);

const params = computed(() => {
	if (!current.value) return [];
	return [...current.value.shared, ...(current.value.op.parameters ?? [])];
});

const refName = (r) => r.replace('#/components/schemas/', '');
const deref = (s) => {
	let x = s;
	while (x && x.$ref) x = spec.value.components?.schemas?.[refName(x.$ref)];
	return x;
};

function example(s, stack = []) {
	if (!s) return null;
	if (s.$ref) {
		const n = refName(s.$ref);
		if (stack.includes(n)) return null;
		return example(spec.value.components?.schemas?.[n], [...stack, n]);
	}
	if (s.example !== undefined) return s.example;
	if (s.default !== undefined) return s.default;
	if (s.enum) return s.enum[0];
	if (s.allOf) return Object.assign({}, ...s.allOf.map((p) => example(p, stack)));
	const alt = s.oneOf ?? s.anyOf;
	if (alt) return example(alt[0], stack);
	let t = s.type;
	if (Array.isArray(t)) t = t.find((x) => x !== 'null') ?? 'null';
	if (t === 'array') return [example(s.items, stack)];
	if (t === 'object' || s.properties) {
		const o = {};
		for (const [k, v] of Object.entries(s.properties ?? {})) if (k !== '$schema') o[k] = example(v, stack);
		return o;
	}
	if (t === 'integer' || t === 'number') return 0;
	if (t === 'boolean') return false;
	if (s.format === 'date-time') return '2026-01-01T00:00:00Z';
	return 'string';
}

const requestSchema = computed(() => {
	const c = current.value?.op.requestBody?.content;
	if (!c) return null;
	const json = c['application/json'] ?? Object.values(c)[0];
	return json?.schema ?? null;
});

function select(o) {
	if (selected.value === o.key) { selected.value = ''; return; }
	selected.value = o.key;
	pathValues.value = {};
	queryValues.value = {};
	result.value = null;
	const sch = o.op.requestBody?.content ? (o.op.requestBody.content['application/json'] ?? Object.values(o.op.requestBody.content)[0])?.schema : null;
	bodyText.value = sch ? JSON.stringify(example(sch), null, 2) : '';
}

const typeText = (s) => {
	const x = deref(s);
	if (!x) return 'any';
	let t = x.type;
	if (Array.isArray(t)) t = t.join(' | ');
	if (t === 'array') return `${typeText(x.items)}[]`;
	if (x.enum) return x.enum.join(' | ');
	return x.format ? `${t} (${x.format})` : (t ?? 'any');
};

function buildUrl() {
	let path = current.value.path;
	for (const p of params.value.filter((x) => x.in === 'path')) {
		path = path.replace(`{${p.name}}`, encodeURIComponent(pathValues.value[p.name] ?? `{${p.name}}`));
	}
	const qs = params.value
		.filter((x) => x.in === 'query' && queryValues.value[x.name] !== undefined && queryValues.value[x.name] !== '')
		.map((x) => `${encodeURIComponent(x.name)}=${encodeURIComponent(queryValues.value[x.name])}`)
		.join('&');
	return `${baseUrl.value.replace(/\/+$/, '')}${path}${qs ? `?${qs}` : ''}`;
}

const hasBody = computed(() => !!current.value?.op.requestBody && !['get', 'head'].includes(current.value.method));

const curl = computed(() => {
	if (!current.value) return '';
	const parts = [`curl -X ${current.value.method.toUpperCase()} '${buildUrl()}'`];
	parts.push(`  -H 'Authorization: Bearer ${token.value || '<token>'}'`);
	if (hasBody.value) {
		parts.push("  -H 'Content-Type: application/json'");
		parts.push(`  -d '${bodyText.value.replace(/'/g, `'\\''`)}'`);
	}
	return parts.join(' \\\n');
});

async function copyCurl() {
	try {
		await navigator.clipboard.writeText(curl.value);
		copied.value = true;
		setTimeout(() => { copied.value = false; }, 1500);
	} catch {
		copied.value = false;
	}
}

async function send() {
	sending.value = true;
	result.value = null;
	try {
		const headers = {};
		if (token.value) headers.Authorization = `Bearer ${token.value}`;
		if (hasBody.value) headers['Content-Type'] = 'application/json';
		const res = await fetch(buildUrl(), { method: current.value.method.toUpperCase(), headers, body: hasBody.value ? bodyText.value : undefined });
		const text = await res.text();
		let pretty = text;
		try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* not JSON */ }
		result.value = { status: `${res.status} ${res.statusText}`, body: pretty };
	} catch (e) {
		result.value = { status: 'Request failed', body: `${e.message}\n\nA browser blocks a request to another origin unless the server allows it (CORS). Copy the curl command and run it in a terminal instead.` };
	} finally {
		sending.value = false;
	}
}
</script>

<template>
	<div class="oas-explorer">
		<p v-if="error" class="oas-error">{{ error }}</p>
		<p v-else-if="!spec">Loading the OpenAPI document…</p>
		<template v-else>
			<div class="oas-controls">
				<label>
					<span>Search</span>
					<input v-model="query" type="search" placeholder="path, summary, operation id…" />
				</label>
				<label>
					<span>Tag</span>
					<select v-model="tag">
						<option value="">All tags</option>
						<option v-for="t in tags" :key="t" :value="t">{{ t }}</option>
					</select>
				</label>
				<label>
					<span>Method</span>
					<select v-model="method">
						<option value="">All</option>
						<option v-for="m in METHODS" :key="m" :value="m">{{ m.toUpperCase() }}</option>
					</select>
				</label>
			</div>
			<p class="oas-count" aria-live="polite">{{ filtered.length }} of {{ operations.length }} operations</p>

			<ul class="oas-list">
				<li v-for="o in shown" :key="o.key" :class="{ open: o.key === selected }">
					<button type="button" class="oas-row" :aria-expanded="o.key === selected" @click="select(o)">
						<span class="oas-method" :data-method="o.method">{{ o.method.toUpperCase() }}</span>
						<code class="oas-path">{{ o.path }}</code>
						<span class="oas-summary">{{ o.op.summary }}</span>
						<span class="oas-tag">{{ o.tag }}</span>
					</button>

					<div v-if="o.key === selected" class="oas-detail">
						<p v-if="o.op.description">{{ o.op.description }}</p>
						<p class="oas-muted">Operation ID <code>{{ o.op.operationId }}</code>. Page: <a :href="`/reference/http-api/${o.tag}/`">{{ o.tag }}</a>.</p>

						<h4 v-if="params.length">Parameters</h4>
						<table v-if="params.length" class="oas-table">
							<thead><tr><th>Name</th><th>In</th><th>Type</th><th>Value</th></tr></thead>
							<tbody>
								<tr v-for="p in params" :key="p.in + p.name">
									<td><code>{{ p.name }}</code><span v-if="p.required" class="oas-req" title="required">*</span></td>
									<td>{{ p.in }}</td>
									<td><code>{{ typeText(p.schema) }}</code></td>
									<td>
										<input v-if="p.in === 'path'" v-model="pathValues[p.name]" :aria-label="`Value of ${p.name}`" />
										<input v-else-if="p.in === 'query'" v-model="queryValues[p.name]" :aria-label="`Value of ${p.name}`" />
									</td>
								</tr>
							</tbody>
						</table>

						<template v-if="o.op.requestBody">
							<h4>Request body<span v-if="o.op.requestBody.required"> (required)</span></h4>
							<OpenApiSchema :schema="requestSchema" :spec="spec" />
							<label v-if="hasBody" class="oas-block">
								<span>Body to send</span>
								<textarea v-model="bodyText" rows="8" spellcheck="false"></textarea>
							</label>
						</template>

						<h4>Responses</h4>
						<div v-for="(r, status) in o.op.responses" :key="status" class="oas-resp">
							<p><strong>{{ status }}</strong> {{ r.description }}</p>
							<OpenApiSchema v-if="r.content && Object.values(r.content)[0]?.schema" :schema="Object.values(r.content)[0].schema" :spec="spec" />
						</div>

						<h4>Try it</h4>
						<div class="oas-try">
							<label><span>Base URL</span><input v-model="baseUrl" /></label>
							<label><span>Bearer token</span><input v-model="token" type="password" autocomplete="off" placeholder="not stored" /></label>
						</div>
						<pre class="oas-curl"><code>{{ curl }}</code></pre>
						<div class="oas-actions">
							<button type="button" @click="copyCurl">{{ copied ? 'Copied' : 'Copy curl' }}</button>
							<button type="button" :disabled="sending" @click="send">{{ sending ? 'Sending…' : 'Send from browser' }}</button>
						</div>
						<div v-if="result" class="oas-result">
							<p><strong>{{ result.status }}</strong></p>
							<pre><code>{{ result.body }}</code></pre>
						</div>
					</div>
				</li>
			</ul>
			<button v-if="filtered.length > shown.length" type="button" class="oas-more" @click="limit += 100">Show more ({{ filtered.length - shown.length }} left)</button>
		</template>
	</div>
</template>

<style scoped>
.oas-explorer { margin: 1rem 0; font-size: var(--sl-text-sm); }
.oas-controls { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
.oas-controls label, .oas-try label, .oas-block { display: flex; flex-direction: column; gap: 0.2rem; }
.oas-controls label:first-child { flex: 1 1 14rem; }
input, select, textarea, button { font: inherit; color: var(--sl-color-text); background: var(--sl-color-bg-nav); border: 1px solid var(--sl-color-gray-5); border-radius: 0.3rem; padding: 0.3rem 0.5rem; }
textarea { width: 100%; font-family: var(--sl-font-mono); }
button { cursor: pointer; }
button:disabled { opacity: 0.6; cursor: default; }
.oas-count { color: var(--sl-color-gray-3); margin: 0.5rem 0; }
.oas-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--sl-color-gray-5); border-radius: 0.4rem; }
.oas-list > li { border-bottom: 1px solid var(--sl-color-gray-5); margin: 0; }
.oas-list > li:last-child { border-bottom: none; }
.oas-row { display: flex; gap: 0.6rem; align-items: baseline; width: 100%; text-align: left; border: none; border-radius: 0; background: transparent; padding: 0.45rem 0.6rem; }
.oas-row:hover, li.open > .oas-row { background: var(--sl-color-accent-low); }
.oas-method { min-width: 4.2rem; font-weight: 700; font-size: 0.75rem; color: var(--sl-color-accent-high); }
.oas-method[data-method='get'] { color: #1a7f4b; }
.oas-method[data-method='post'] { color: #0b5cad; }
.oas-method[data-method='put'], .oas-method[data-method='patch'] { color: #a35c00; }
.oas-method[data-method='delete'] { color: #b42318; }
.oas-path { word-break: break-all; background: transparent; padding: 0; }
.oas-summary { flex: 1; color: var(--sl-color-gray-2); }
.oas-tag { font-size: 0.75rem; color: var(--sl-color-gray-3); white-space: nowrap; }
.oas-detail { padding: 0.5rem 1rem 1rem; border-top: 1px solid var(--sl-color-gray-5); }
.oas-detail h4 { margin: 1rem 0 0.35rem; }
.oas-table { width: 100%; border-collapse: collapse; }
.oas-table th, .oas-table td { text-align: left; padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--sl-color-hairline); }
.oas-req { color: #c0392b; margin-left: 0.15rem; font-weight: 700; }
.oas-muted { color: var(--sl-color-gray-3); }
.oas-try { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.oas-try label { flex: 1 1 14rem; }
.oas-curl, .oas-result pre { overflow-x: auto; padding: 0.6rem; background: var(--sl-color-bg-nav); border: 1px solid var(--sl-color-gray-5); border-radius: 0.3rem; max-height: 24rem; }
.oas-actions { display: flex; gap: 0.5rem; margin: 0.5rem 0; }
.oas-more { margin-top: 0.75rem; }
.oas-error { color: #b42318; }
</style>
