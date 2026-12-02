// Generator: MCP tools (and resources) reference.
// Source: <platform>/internal/mcp/tools.go (AddTool registrations, argument structs, handlers),
// resources.go (AddResource / AddResourceTemplate) and server.go (the instructions string),
// read with the Go tokenizer. For each tool: name, description, arguments (from the Go struct tags
// `json:"name,omitempty" jsonschema:"description"`; no omitempty means required) and the platform
// requests its handler makes (string literals starting with "/", followed through helper methods).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keyedStrings, matchClose, splitTop, tokenize } from './lib/go.mjs';
import { code, pageHeader, table } from './lib/md.mjs';

export const id = 'mcp';
const TOOLS = 'internal/mcp/tools.go';
const RESOURCES = 'internal/mcp/resources.go';
const SERVER = 'internal/mcp/server.go';
export const sources = [TOOLS, RESOURCES, SERVER];

const JSON_TYPE = { string: 'string', bool: 'boolean', int: 'integer', int64: 'integer', float64: 'number' };
const jsonType = (typeToks) => {
	const name = typeToks.filter((t) => t.k === 'id').map((t) => t.v).join('.');
	const base = name.replace(/^\*/, '');
	return JSON_TYPE[base] ?? base;
};

/** Struct definitions: name -> [{ name, type, required, description }]. */
function structs(toks) {
	const out = new Map();
	for (let i = 0; i < toks.length - 3; i++) {
		if (!(toks[i].v === 'type' && toks[i + 1].k === 'id' && toks[i + 2].v === 'struct' && toks[i + 3].v === '{')) continue;
		const end = matchClose(toks, i + 3);
		const fields = [];
		let j = i + 4;
		while (j < end) {
			if (toks[j].k === 'id') {
				const name = toks[j].v;
				const typeToks = [];
				j++;
				while (j < end && toks[j].k !== 'str' && toks[j].k !== 'c' && toks[j].line === toks[j - 1].line) typeToks.push(toks[j++]);
				const tag = toks[j]?.k === 'str' && toks[j].raw ? toks[j].v : '';
				if (tag) j++;
				const json = /json:"([^"]*)"/.exec(tag)?.[1];
				const [jname, ...opts] = (json ?? name).split(',');
				if (jname === '-') continue;
				fields.push({
					name: jname,
					type: jsonType(typeToks),
					required: !opts.includes('omitempty'),
					description: /jsonschema:"([^"]*)"/.exec(tag)?.[1] ?? '',
				});
			} else j++;
		}
		out.set(toks[i + 1].v, fields);
	}
	return out;
}

/** Server methods: name -> { argType, literals: [path templates], calls: [method names] }. */
function methods(toks) {
	const out = new Map();
	for (let i = 0; i < toks.length - 6; i++) {
		if (!(toks[i].v === 'func' && toks[i + 1].v === '(' && toks[i + 2].v === 's' && toks[i + 3].v === '*' && toks[i + 4].v === 'Server' && toks[i + 5].v === ')')) continue;
		const name = toks[i + 6].v;
		const pOpen = i + 7;
		const pClose = matchClose(toks, pOpen);
		const params = splitTop(toks, pOpen + 1, pClose);
		const argType = params[2] ? params[2].filter((t) => t.k === 'id').pop()?.v : undefined;
		let b = pClose + 1;
		while (toks[b].v !== '{') b++;
		const e = matchClose(toks, b);
		const body = toks.slice(b, e + 1);
		const literals = [];
		const calls = [];
		for (let k = 0; k < body.length; k++) {
			if (body[k].k === 'str' && body[k].v.startsWith('/') && body[k - 1]?.v !== '+') literals.push(template(body, k));
			if (body[k].v === 's' && body[k + 1]?.v === '.' && body[k + 2]?.k === 'id' && body[k + 3]?.v === '(') calls.push(body[k + 2].v);
		}
		out.set(name, { argType, literals, calls });
	}
	return out;
}

/** "/api/x/" + url.PathEscape(a.ID) + "/y"  ->  /api/x/{id}/y ; "/api/x" + q.Encode() -> /api/x?{query} */
function template(body, k) {
	let s = body[k].v;
	let j = k + 1;
	while (body[j]?.v === '+') {
		j++;
		if (body[j].k === 'str') { s += body[j].v; j++; continue; }
		let depth = 0;
		let last = '';
		while (j < body.length) {
			const t = body[j];
			if (t.k === 'p' && '([{'.includes(t.v)) depth++;
			else if (t.k === 'p' && ')]}'.includes(t.v)) { if (depth === 0) break; depth--; }
			else if (t.k === 'p' && t.v === ',' && depth === 0) break;
			else if (t.k === 'p' && t.v === '+' && depth === 0) break;
			else if (t.k === 'id') last = t.v;
			j++;
		}
		if (last === 'Encode') s += '?{query}';
		else s += `{${last === last.toUpperCase() ? last.toLowerCase() : last[0].toLowerCase() + last.slice(1)}}`;
	}
	return s;
}

function reachable(name, ms, seen = new Set()) {
	if (seen.has(name) || !ms.has(name)) return [];
	seen.add(name);
	const m = ms.get(name);
	return [...m.literals, ...m.calls.flatMap((c) => reachable(c, ms, seen))];
}

export function generate({ platformDir, commit }) {
	const toolsSrc = tokenize(readFileSync(join(platformDir, TOOLS), 'utf8'));
	const sts = structs(toolsSrc);
	const ms = methods(toolsSrc);

	const tools = [];
	for (let i = 0; i < toolsSrc.length - 2; i++) {
		if (!(toolsSrc[i].v === 'AddTool' && toolsSrc[i + 1].v === '(')) continue;
		const args = splitTop(toolsSrc, i + 2, matchClose(toolsSrc, i + 1));
		const open = args[1].findIndex((t) => t.v === '{');
		const kv = keyedStrings(args[1], open + 1, args[1].length - 1);
		const handler = args[2].filter((t) => t.k === 'id').pop().v;
		const m = ms.get(handler);
		const fields = sts.get(m?.argType) ?? [];
		const paths = [...new Set(reachable(handler, ms))];
		tools.push({ name: kv.Name, description: kv.Description, args: fields, paths });
	}

	const res = [];
	const rtoks = tokenize(readFileSync(join(platformDir, RESOURCES), 'utf8'));
	for (let i = 0; i < rtoks.length - 2; i++) {
		const isRes = rtoks[i].v === 'AddResource' || rtoks[i].v === 'AddResourceTemplate';
		if (!isRes || rtoks[i + 1].v !== '(') continue;
		const args = splitTop(rtoks, i + 2, matchClose(rtoks, i + 1));
		const open = args[0].findIndex((t) => t.v === '{');
		const kv = keyedStrings(args[0], open + 1, args[0].length - 1);
		res.push({ uri: kv.URI ?? kv.URITemplate, name: kv.Name, description: kv.Description, template: rtoks[i].v === 'AddResourceTemplate' });
	}

	const serverToks = tokenize(readFileSync(join(platformDir, SERVER), 'utf8'));
	const ins = serverToks.findIndex((t, k) => t.v === 'instructions' && serverToks[k + 1]?.v === '=');
	const instructions = ins >= 0 ? serverToks[ins + 2].v : '';

	const header = pageHeader({
		title: 'MCP tools',
		description: 'The MCP tools, arguments and results. Generated.',
		from: [TOOLS, RESOURCES, SERVER],
		generator: 'scripts/generate/mcp.mjs',
		commit,
		counts: `(${tools.length} tools, ${res.length} resources.)`,
	});
	let body = `The FlowCatalyst MCP server gives an AI agent read-only access to the platform's metadata: event types, subscriptions, applications, roles and OpenAPI documents. It speaks the Model Context Protocol over stdio, or over streamable HTTP, and is started with \`fcdev mcp\` (see [fcdev CLI](/reference/fcdev-cli/)). Every tool issues \`GET\` requests to the platform API as the credentials it was started with, so it can read only what those credentials may read. Results are the platform's JSON, pretty-printed as text.

${tools.length} tools:

${table(['Tool', 'Description'], tools.map((t) => [`[${code(t.name)}](#${t.name})`, t.description]))}`;
	if (instructions) body += `\nThe server advertises these instructions to the agent when it connects:\n\n\`\`\`text\n${instructions.trim()}\n\`\`\`\n`;
	body += '\n## Tools\n';
	for (const t of tools) {
		body += `\n### ${t.name}\n\n${t.description}\n\n`;
		body += t.args.length
			? `**Arguments**\n\n${table(['Name', 'Type', 'Required', 'Description'], t.args.map((a) => [code(a.name), a.type, a.required ? 'yes' : 'no', a.description]))}`
			: 'No arguments.\n';
		if (t.paths.length) body += `\n**Platform requests**\n\n${t.paths.map((p) => `- ${code(`GET ${p}`)}`).join('\n')}\n`;
	}
	body += `\n## Resources\n\nThe server also exposes the same data as MCP resources. Fixed resources list a collection; templates read one entity.\n\n`;
	body += table(['URI', 'Name', 'Kind', 'Description'], res.map((r) => [code(r.uri), r.name, r.template ? 'template' : 'fixed', r.description]));
	return [{ path: 'src/content/docs/reference/mcp-tools.md', content: `${header}${body.trimEnd()}\n` }];
}
