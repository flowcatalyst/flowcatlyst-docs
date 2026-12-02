// Generator: HTTP API reference.
// Source: <platform>/api/openapi.lock.json (the committed OpenAPI 3.1 document of the platform).
// Output:
//   src/content/docs/reference/http-api/index.mdx      overview, error envelope, the interactive explorer, tag list
//   src/content/docs/reference/http-api/<tag>.md       one static page per tag (searchable, readable without JS)
//   public/openapi/platform.json                       a minified copy the explorer loads in the browser
// A tag page lists each operation (method, path, parameters, request body, responses) and, at the
// bottom, every schema those operations reference (transitively) as a property table.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { code, table, pageHeader, sentence } from './lib/md.mjs';

export const id = 'openapi';
export const sources = ['api/openapi.lock.json'];
export const prune = ['src/content/docs/reference/http-api'];

const SOURCE = 'api/openapi.lock.json';
const GENERATOR = 'scripts/generate/openapi.mjs';
const DIR = 'src/content/docs/reference/http-api';
const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
const ERROR_SCHEMA = 'ErrorModel';

const WORDS = { sdk: 'SDK', oauth: 'OAuth', cors: 'CORS', idp: 'IdP', webauthn: 'WebAuthn', api: 'API', mcp: 'MCP' };
const tagTitle = (slug) => {
	const t = slug.split('-').map((w, i) => WORDS[w] ?? (i === 0 ? sentence(w) : w)).join(' ');
	return t.replace(/^./, (c) => c.toUpperCase());
};

const anchor = (name) => name.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-');
const esc = (s) => String(s ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function generate({ platformDir, commit }) {
	const spec = JSON.parse(readFileSync(join(platformDir, SOURCE), 'utf8'));
	const schemas = spec.components?.schemas ?? {};
	const refName = (r) => r.replace('#/components/schemas/', '');

	// ---- operations by tag -------------------------------------------------------------------
	const byTag = new Map();
	let opCount = 0;
	for (const path of Object.keys(spec.paths).sort()) {
		for (const method of METHODS) {
			const op = spec.paths[path][method];
			if (!op) continue;
			const tag = op.tags?.[0] ?? 'untagged';
			if (!byTag.has(tag)) byTag.set(tag, []);
			byTag.get(tag).push({ method, path, op, shared: spec.paths[path].parameters ?? [] });
			opCount++;
		}
	}
	const tags = [...byTag.keys()].sort();

	// ---- schema rendering --------------------------------------------------------------------
	const used = new Set(); // schema names referenced by the page being built
	const link = (name) => {
		if (name === ERROR_SCHEMA) return `[${code(name)}](/reference/http-api/#error-envelope)`;
		used.add(name);
		return `[${code(name)}](#${anchor(name)})`;
	};

	/** A type expression for a schema, collecting referenced component schemas into `used`. */
	function typeOf(s) {
		if (!s) return 'any';
		if (s.$ref) return link(refName(s.$ref));
		if (s.allOf?.length) return s.allOf.map(typeOf).join(' & ');
		const alt = s.oneOf ?? s.anyOf;
		if (alt) return alt.map(typeOf).join(' | ');
		let t = s.type;
		if (Array.isArray(t)) {
			const nonNull = t.filter((x) => x !== 'null');
			const nullable = nonNull.length !== t.length;
			const inner = nonNull.length === 1 ? typeOf({ ...s, type: nonNull[0] }) : nonNull.join(' | ');
			return nullable ? `${inner} | null` : inner;
		}
		if (t === 'array') return `${typeOf(s.items)}[]`;
		if (t === 'object' || s.properties || s.additionalProperties) {
			if (s.properties) {
				for (const p of Object.values(s.properties)) typeOf(p); // collect refs
				return 'object';
			}
			if (s.additionalProperties && typeof s.additionalProperties === 'object' && Object.keys(s.additionalProperties).length) {
				return `map&lt;string, ${typeOf(s.additionalProperties)}&gt;`;
			}
			return 'object';
		}
		if (!t) return 'any';
		return s.format ? `${t} (${s.format})` : t;
	}

	/** Constraints and enum values as prose for the description column. */
	function notes(s) {
		if (!s) return [];
		const out = [];
		const base = s.type === 'array' && s.items ? s.items : s;
		const e = s.enum ?? base.enum;
		if (e) out.push(`One of: ${e.map((v) => code(String(v))).join(', ')}.`);
		if (s.default !== undefined) out.push(`Default ${code(JSON.stringify(s.default))}.`);
		for (const [k, label] of [['minimum', 'Minimum'], ['maximum', 'Maximum'], ['minLength', 'Min length'], ['maxLength', 'Max length'], ['minItems', 'Min items'], ['maxItems', 'Max items']]) {
			if (s[k] !== undefined) out.push(`${label} ${s[k]}.`);
		}
		if (s.pattern) out.push(`Pattern ${code(s.pattern)}.`);
		if (s.readOnly) out.push('Read-only.');
		if (s.deprecated) out.push('Deprecated.');
		return out;
	}

	/** Flatten an object schema (allOf merged) into { props, required } or null if it is not an object. */
	function objectOf(s) {
		if (!s) return null;
		if (s.$ref) return objectOf(schemas[refName(s.$ref)]);
		let props = { ...(s.properties ?? {}) };
		let required = [...(s.required ?? [])];
		for (const part of s.allOf ?? []) {
			const o = objectOf(part);
			if (o) {
				props = { ...props, ...o.props };
				required = [...required, ...o.required];
			}
		}
		return Object.keys(props).length ? { props, required } : null;
	}

	function schemaSection(name) {
		const s = schemas[name];
		let out = `### ${name}\n\n`;
		if (s.description) out += `${esc(s.description)}\n\n`;
		const o = objectOf(s);
		if (o) {
			const rows = Object.entries(o.props)
				.filter(([k]) => k !== '$schema')
				.map(([k, v]) => {
					const target = v.$ref ? schemas[refName(v.$ref)] : null;
					const desc = [v.description ?? (target?.description && !objectOf(target) ? target.description : ''), ...notes(v.$ref && target ? { ...target, ...v } : v)];
					return [code(k), typeOf(v), o.required.includes(k) ? 'yes' : 'no', desc.filter(Boolean).map(esc).join(' ')];
				});
			out += table(['Field', 'Type', 'Required', 'Description'], rows) + '\n';
		} else {
			const extra = notes(s);
			out += `Type: ${typeOf(s)}${extra.length ? `. ${extra.join(' ')}` : ''}\n\n`;
			if (s.additionalProperties === false && !s.properties) out += 'No fields.\n\n';
		}
		return out;
	}

	/** Names reachable from the collected set (transitively), sorted. */
	function closeUsed() {
		const todo = [...used];
		const seen = new Set();
		while (todo.length) {
			const n = todo.pop();
			if (seen.has(n) || !schemas[n]) continue;
			seen.add(n);
			// typeOf collects refs found inside the schema into `used`
			const before = new Set(used);
			typeOf(schemas[n]);
			const o = objectOf(schemas[n]);
			if (o) for (const p of Object.values(o.props)) typeOf(p);
			for (const x of used) if (!before.has(x) || !seen.has(x)) todo.push(x);
		}
		return [...seen].filter((n) => n !== ERROR_SCHEMA).sort((a, b) => a.localeCompare(b));
	}

	// ---- one page per tag --------------------------------------------------------------------
	const files = [];
	for (const tag of tags) {
		used.clear();
		const ops = byTag.get(tag);
		let body = '';
		body += `${tagTitle(tag)}: ${ops.length} operation${ops.length === 1 ? '' : 's'}, tagged ${code(tag)} in the OpenAPI document.\n\n`;
		body += table(['Method', 'Path', 'Summary'], ops.map(({ method, path, op }) => [code(method.toUpperCase()), code(path), op.summary ?? '']));
		body += '\n## Operations\n\n';
		for (const { method, path, op, shared } of ops) {
			body += `### ${code(`${method.toUpperCase()} ${path}`)}\n\n`;
			if (op.summary) body += `**${esc(op.summary)}**\n\n`;
			if (op.description) body += `${esc(op.description)}\n\n`;
			body += `Operation ID: ${code(op.operationId ?? '')}\n\n`;
			const params = [...shared, ...(op.parameters ?? [])].map((p) => (p.$ref ? spec.components?.parameters?.[refName(p.$ref)] ?? p : p));
			if (params.length) {
				body += '**Parameters**\n\n';
				body += table(
					['Name', 'In', 'Type', 'Required', 'Description'],
					params.map((p) => [code(p.name), p.in, typeOf(p.schema), p.required ? 'yes' : 'no', [p.description ?? '', ...notes(p.schema)].filter(Boolean).map(esc).join(' ')]),
				) + '\n';
			}
			if (op.requestBody) {
				const content = op.requestBody.content ?? {};
				body += `**Request body**${op.requestBody.required ? ' (required)' : ''}\n\n`;
				const rows = Object.entries(content).map(([ct, c]) => [code(ct), typeOf(c.schema)]);
				body += table(['Content type', 'Schema'], rows) + '\n';
			}
			const resp = Object.entries(op.responses ?? {});
			if (resp.length) {
				body += '**Responses**\n\n';
				body += table(
					['Status', 'Description', 'Body'],
					resp.map(([status, r]) => {
						const content = Object.entries(r.content ?? {});
						const b = content.length ? content.map(([ct, c]) => `${code(ct)} ${typeOf(c.schema)}`).join('<br>') : 'none';
						return [code(status), esc(r.description ?? ''), b];
					}),
				) + '\n';
			}
		}
		const names = closeUsed();
		if (names.length) {
			body += '## Schemas\n\n';
			body += names.map(schemaSection).join('');
		}
		const header = pageHeader({
			title: tagTitle(tag),
			description: `HTTP API operations tagged ${tag}: paths, parameters, request bodies, responses and schemas.`,
			from: [SOURCE],
			generator: GENERATOR,
			commit,
			counts: `(${ops.length} operations.)`,
		});
		files.push({ path: `${DIR}/${tag}.md`, content: `${header}${body.trimEnd()}\n` });
	}

	// ---- index -------------------------------------------------------------------------------
	const err = schemas[ERROR_SCHEMA];
	const errRows = Object.entries(err?.properties ?? {})
		.filter(([k]) => k !== '$schema')
		.map(([k, v]) => [code(k), v.type === 'object' ? 'object' : (v.type ?? 'any'), (err.required ?? []).includes(k) ? 'yes' : 'no']);
	const indexHeader = pageHeader({
		title: 'HTTP API',
		description: 'All /api operations by tag, with parameters, request and response schemas. Generated from the OpenAPI lockfile, with an interactive explorer.',
		from: [SOURCE],
		generator: GENERATOR,
		commit,
		counts: `(${Object.keys(spec.paths).length} paths, ${opCount} operations, ${tags.length} tags.)`,
	});
	const index = `${indexHeader.replace(/^(---\n[\s\S]*?\n---\n)/, "$1\nimport OpenApiExplorer from '../../../../components/OpenApiExplorer.vue';\n")}
The platform publishes one OpenAPI ${spec.openapi} document (${spec.info?.title ?? 'FlowCatalyst Platform API'}). This section is generated from it: ${Object.keys(spec.paths).length} paths and ${opCount} operations in ${tags.length} tags, one page per tag. The pages are plain text, so they are searchable and readable without JavaScript. Routes that are not in the OpenAPI document are listed in [Routes outside the OpenAPI document](/reference/http-api/non-openapi/); how to read timestamps, nulls and pagination is in [Wire conventions](/reference/wire-conventions/).

## Explorer

Search every operation, filter by tag or method, read the parameters and schemas, and build a request. The explorer loads a copy of the OpenAPI document (\`/openapi/platform.json\`) in your browser. The pages by tag below are the same content without JavaScript.

<OpenApiExplorer client:only="vue" specUrl="/openapi/platform.json">
  <p slot="fallback">Loading the explorer. It needs JavaScript; the pages by tag below have the same content.</p>
</OpenApiExplorer>

## Error envelope

Operations answer failures with the ${code(ERROR_SCHEMA)} schema (the \`default\` response of most operations):

${table(['Field', 'Type', 'Required'], errRows)}
${err?.description ? `\n${esc(err.description)}\n` : ''}
## Operations by tag

${table(['Tag', 'Operations', 'Page'], tags.map((t) => [code(t), byTag.get(t).length, `[${tagTitle(t)}](/reference/http-api/${t}/)`]))}`;
	files.push({ path: `${DIR}/index.mdx`, content: `${index.trimEnd()}\n` });

	// ---- explorer data -----------------------------------------------------------------------
	files.push({ path: 'public/openapi/platform.json', content: JSON.stringify(spec) + '\n' });
	return files;
}
