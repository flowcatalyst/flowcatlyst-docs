// Generator: platform event types.
// The platform registers its own event types from seed.PlatformEventTypes(), which builds the list
// with a small DSL (group/groupAs/push) and attaches a JSON Schema from seed/event_schemas.go. That
// is code, not data, so this generator runs a ten-line Go program against the platform module
// (`go run -overlay`, which overlays the program in memory: the checkout is not modified) and reads
// the JSON it prints. It needs a Go toolchain; without one the generator is skipped.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { goRun } from './lib/goRun.mjs';
import { code, pageHeader, table } from './lib/md.mjs';

export const id = 'events';
export const needsGo = true;
const SRC = ['internal/platform/seed/event_types.go', 'internal/platform/seed/event_schemas.go'];
export const sources = SRC;

const here = dirname(fileURLToPath(import.meta.url));

/** One schema property as `name?: type` (`?` when optional). */
function fieldType(s) {
	if (!s) return 'any';
	const alt = s.oneOf ?? s.anyOf;
	if (alt) return alt.map(fieldType).join(' | ');
	let t = s.type;
	if (Array.isArray(t)) t = t.join(' | ');
	if (t === 'array') return `${fieldType(s.items)}[]`;
	if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(' | ');
	if (t === 'object' || s.properties) return 'object';
	return (s.format ? `${t} (${s.format})` : t) ?? 'any';
}

function fields(schema) {
	const props = schema?.properties;
	if (!props) return schema ? '(none)' : '(no schema attached)';
	const req = new Set(schema.required ?? []);
	const keys = Object.keys(props);
	if (!keys.length) return '(none)';
	return keys.map((k) => `${code(k + (req.has(k) ? '' : '?'))}: ${fieldType(props[k])}`).join('<br>');
}

export function generate({ platformDir, commit }) {
	const program = readFileSync(join(here, 'go/dump-events.go.txt'), 'utf8');
	const out = goRun(platformDir, { 'cmd/zzdocsdump/main.go': program }, './cmd/zzdocsdump');
	const events = JSON.parse(out);

	const domains = new Map();
	for (const e of events) {
		const parts = e.code.split(':');
		const domain = parts.slice(0, 2).join(':');
		const aggregate = parts.slice(0, -1).join(':');
		if (!domains.has(domain)) domains.set(domain, new Map());
		const d = domains.get(domain);
		if (!d.has(aggregate)) d.set(aggregate, []);
		d.get(aggregate).push(e);
	}
	const header = pageHeader({
		title: 'Platform event types',
		description: 'The event types the platform itself emits, with the fields of each event. Generated.',
		from: SRC,
		generator: 'scripts/generate/events.mjs',
		commit,
		counts: `(${events.length} event types in ${domains.size} domains.)`,
	});
	let body = `These are the event types the platform registers for its own use cases: every administrative change (a client created, a role assigned, a subscription paused) and several runtime events publish one of them. Subscribe to them like any other event type. Codes have the form ${code('<application>:<subdomain>:<aggregate>:<event>')}.

Each schema is a JSON Schema (draft-07) for the event's \`data\`. In the **Data** column a \`?\` after a field name marks it optional; nested objects are shown as \`object\` (the schema in the platform has the detail).\n`;
	for (const [domain, aggs] of [...domains].sort((a, b) => a[0].localeCompare(b[0]))) {
		body += `\n## ${domain}\n`;
		for (const [agg, evs] of [...aggs].sort((a, b) => a[0].localeCompare(b[0]))) {
			body += `\n### ${agg}\n\n`;
			body += table(['Event type', 'Name', 'Data'], evs.map((e) => [code(e.code), e.name, fields(e.schema)]));
		}
	}
	return [{ path: 'src/content/docs/reference/platform-events.md', content: `${header}${body.trimEnd()}\n` }];
}
