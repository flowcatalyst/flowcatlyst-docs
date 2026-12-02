<script setup>
// One schema of an OpenAPI document as a tree: type, then the properties of an object with their
// type, required flag and description. Nested objects open on demand. $refs are followed with a
// guard against cycles. Used by OpenApiExplorer.vue.
import { computed } from 'vue';

const props = defineProps({
	schema: { type: Object, default: null },
	spec: { type: Object, required: true },
	// $ref names already on the path to this node (cycle guard).
	stack: { type: Array, default: () => [] },
	depth: { type: Number, default: 0 },
});

const MAX_DEPTH = 8;

const refName = (r) => r.replace('#/components/schemas/', '');

const resolved = computed(() => {
	let s = props.schema;
	let name = null;
	let cyclic = false;
	while (s && s.$ref) {
		name = refName(s.$ref);
		if (props.stack.includes(name)) { cyclic = true; s = null; break; }
		s = props.spec.components?.schemas?.[name] ?? null;
	}
	return { s, name, cyclic };
});

const nextStack = computed(() => (resolved.value.name ? [...props.stack, resolved.value.name] : props.stack));

function summary(s) {
	if (!s) return 'any';
	if (s.$ref) return refName(s.$ref);
	if (s.allOf) return s.allOf.map(summary).join(' & ');
	const alt = s.oneOf ?? s.anyOf;
	if (alt) return alt.map(summary).join(' | ');
	let t = s.type;
	if (Array.isArray(t)) t = t.join(' | ');
	if (t === 'array') return `${summary(s.items)}[]`;
	if (s.enum) return `enum ${s.enum.map((v) => JSON.stringify(v)).join(' | ')}`;
	if (t === 'object' || s.properties) {
		if (!s.properties && s.additionalProperties && typeof s.additionalProperties === 'object' && Object.keys(s.additionalProperties).length) return `map<string, ${summary(s.additionalProperties)}>`;
		return 'object';
	}
	return s.format ? `${t} (${s.format})` : (t ?? 'any');
}

/** Object properties, merging allOf parts. */
function members(s) {
	if (!s) return { props: {}, required: [] };
	let p = { ...(s.properties ?? {}) };
	let r = [...(s.required ?? [])];
	for (const part of s.allOf ?? []) {
		let x = part;
		while (x && x.$ref) x = props.spec.components?.schemas?.[refName(x.$ref)];
		const m = members(x);
		p = { ...p, ...m.props };
		r = [...r, ...m.required];
	}
	return { props: p, required: r };
}

const body = computed(() => {
	const s = resolved.value.s;
	const m = members(s);
	const entries = Object.entries(m.props).filter(([k]) => k !== '$schema');
	// Element schema of an array whose items are an object or ref: show the item's properties.
	let item = null;
	if (s && s.type === 'array' && s.items) item = s.items;
	return { s, entries, required: m.required, item };
});

const hasChildren = (v) => {
	let x = v;
	if (x?.type === 'array' && x.items) x = x.items;
	let name = null;
	while (x && x.$ref) { name = refName(x.$ref); x = props.spec.components?.schemas?.[name]; }
	if (name && nextStack.value.includes(name)) return false;
	return !!x && (Object.keys(members(x).props).length > 0 || x.type === 'array' || (x.oneOf ?? x.anyOf));
};
</script>

<template>
	<div class="oas-schema">
		<p v-if="resolved.cyclic" class="oas-muted">(recursive reference to <code>{{ schema && schema.$ref ? refName(schema.$ref) : '' }}</code>)</p>
		<template v-else-if="body.s">
			<p v-if="resolved.name" class="oas-schema-name"><code>{{ resolved.name }}</code></p>
			<p v-if="body.s.description" class="oas-muted">{{ body.s.description }}</p>
			<table v-if="body.entries.length" class="oas-props">
				<thead><tr><th>Field</th><th>Type</th><th>Description</th></tr></thead>
				<tbody>
					<tr v-for="[k, v] in body.entries" :key="k">
						<td><code>{{ k }}</code><span v-if="body.required.includes(k)" class="oas-req" title="required">*</span></td>
						<td>
							<template v-if="hasChildren(v) && depth < MAX_DEPTH">
								<details>
									<summary><code>{{ summary(v) }}</code></summary>
									<OpenApiSchema :schema="v.type === 'array' && v.items ? v.items : v" :spec="spec" :stack="nextStack" :depth="depth + 1" />
								</details>
							</template>
							<code v-else>{{ summary(v) }}</code>
						</td>
						<td>
							{{ v.description ?? '' }}
							<span v-if="v.enum && !(v.type === 'array')" class="oas-muted">One of {{ v.enum.join(', ') }}.</span>
							<span v-if="v.default !== undefined" class="oas-muted"> Default {{ JSON.stringify(v.default) }}.</span>
						</td>
					</tr>
				</tbody>
			</table>
			<OpenApiSchema v-else-if="body.item" :schema="body.item" :spec="spec" :stack="nextStack" :depth="depth + 1" />
			<p v-else class="oas-muted"><code>{{ summary(body.s) }}</code></p>
		</template>
		<p v-else class="oas-muted"><code>{{ summary(schema) }}</code></p>
	</div>
</template>

<style scoped>
.oas-schema { font-size: var(--sl-text-sm); }
.oas-schema-name { margin: 0 0 0.25rem; }
.oas-muted { color: var(--sl-color-gray-3); margin: 0.15rem 0; }
.oas-props { width: 100%; border-collapse: collapse; margin: 0.25rem 0; }
.oas-props th, .oas-props td { text-align: left; padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--sl-color-hairline); vertical-align: top; }
.oas-props th { font-weight: 600; }
.oas-req { color: #c0392b; margin-left: 0.15rem; font-weight: 700; }
summary { cursor: pointer; }
details > .oas-schema { margin: 0.25rem 0 0.25rem 0.5rem; padding-left: 0.5rem; border-left: 2px solid var(--sl-color-hairline); }
</style>
