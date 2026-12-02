// Generator: Prometheus metrics catalogue.
// Scans the files that register metrics for three patterns, with the Go tokenizer (no compilation):
//   1. prometheus.New{Counter,Gauge,Histogram}{,Vec,Func}(prometheus.XOpts{Name, Help}, []string{labels})
//   2. the router's collector helpers: counter(ch, name, help, value, labels, values) and gauge(...),
//      plus prometheus.NewDesc(name, help, labels, nil) for its histogram
//   3. the scheduler's counter(name, help) closure
// A metric whose name is not a string literal cannot be read and is reported as unparseable.
// Metrics of the framework's push gateway (fw_push_*, fc_push_*) are registered in the framework
// repository and are not listed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { keyedStrings, matchClose, splitTop, strConcat, tokenize } from './lib/go.mjs';
import { code, pageHeader, table } from './lib/md.mjs';

export const id = 'metrics';

const SUBSYSTEMS = [
	{ name: 'Router', file: 'internal/router/api/prometheus.go', where: 'the router API, at `<router prefix>/metrics` on the API port' },
	{ name: 'Dispatch scheduler', file: 'internal/platform/scheduler/metrics.go', where: 'the platform metrics listener, when the dispatch scheduler runs in the process' },
	{ name: 'Dispatch job lifecycle', file: 'internal/platform/dispatchjob/lifecycle_metrics.go', where: 'the platform metrics listener' },
	{ name: 'Ingestion', file: ['internal/platform/ingestion/secretfetch.go', 'internal/platform/ingestion/unheld.go'], where: 'the platform metrics listener' },
	{ name: 'Secret references', file: 'internal/secretref/metrics.go', where: 'the platform metrics listener' },
	{ name: 'Function runner', file: 'internal/functions/runner/metrics.go', where: "the function runner's private listener, at `/metrics`" },
];
const files = (s) => (Array.isArray(s.file) ? s.file : [s.file]);
export const sources = SUBSYSTEMS.flatMap(files);

const TYPE = { Counter: 'counter', Gauge: 'gauge', Histogram: 'histogram', Summary: 'summary' };

function labelsOf(toks, vars) {
	if (!toks || !toks.length) return [];
	if (toks.length === 1 && toks[0].k === 'id') return vars.get(toks[0].v) ?? [];
	return toks.filter((t) => t.k === 'str').map((t) => t.v);
}

export function scan(src) {
	const toks = tokenize(src);
	const vars = new Map(); // name := []string{...}
	for (let i = 0; i < toks.length - 5; i++) {
		if (toks[i].k === 'id' && toks[i + 1].v === ':=' && toks[i + 2].v === '[' && toks[i + 3].v === ']' && toks[i + 4].v === 'string' && toks[i + 5].v === '{') {
			vars.set(toks[i].v, toks.slice(i + 6, matchClose(toks, i + 5)).filter((t) => t.k === 'str').map((t) => t.v));
		}
	}
	const found = [];
	const bad = [];
	for (let i = 0; i < toks.length - 2; i++) {
		const t = toks[i];
		// 1. prometheus.NewXxx(...)
		if (t.k === 'id' && t.v === 'prometheus' && toks[i + 1].v === '.' && toks[i + 2].k === 'id') {
			const m = /^New(Counter|Gauge|Histogram|Summary)(Vec|Func)?$/.exec(toks[i + 2].v);
			if (m && toks[i + 3]?.v === '(') {
				const args = splitTop(toks, i + 4, matchClose(toks, i + 3));
				const optsStart = args[0]?.findIndex((x) => x.v === '{') ?? -1;
				if (optsStart < 0) continue;
				const kv = keyedStrings(args[0], optsStart + 1, args[0].length - 1);
				if (!kv.Name) continue; // a helper's parameter (read at its call sites), not a metric
				found.push({ name: kv.Name, help: kv.Help ?? '', type: TYPE[m[1]], labels: m[2] === 'Vec' ? labelsOf(args[1], vars) : [] });
			}
			continue;
		}
		// 2./3. helper calls
		if (t.k === 'id' && (t.v === 'counter' || t.v === 'gauge') && toks[i + 1]?.v === '(' && toks[i - 1]?.v !== 'func') {
			const args = splitTop(toks, i + 2, matchClose(toks, i + 1));
			const type = t.v;
			if (args[0]?.length === 1 && args[0][0].v === 'ch') {
				const name = strConcat(args[1] ?? []);
				if (name === null) { bad.push(`line ${t.line}`); continue; }
				found.push({ name, help: strConcat(args[2] ?? []) ?? '', type, labels: labelsOf(args[4], vars) });
			} else if (args[0]?.[0]?.k === 'str' && type === 'counter') {
				found.push({ name: args[0][0].v, help: strConcat(args[1] ?? []) ?? '', type, labels: [] });
			}
		}
		if (t.k === 'id' && t.v === 'NewDesc' && toks[i + 1]?.v === '(') {
			const args = splitTop(toks, i + 2, matchClose(toks, i + 1));
			const name = args[0]?.length === 1 && args[0][0].k === 'str' ? args[0][0].v : null;
			if (name) found.push({ name, help: strConcat(args[1] ?? []) ?? '', type: 'histogram', labels: labelsOf(args[2], vars) });
		}
	}
	return { found, bad };
}

export function generate({ platformDir, commit }) {
	const sections = [];
	const unparsed = [];
	let total = 0;
	for (const s of SUBSYSTEMS) {
		const byName = new Map();
		for (const f of files(s)) {
			const { found, bad } = scan(readFileSync(join(platformDir, f), 'utf8'));
			for (const b of bad) unparsed.push(`${f} ${b}`);
			for (const m of found) {
				const cur = byName.get(m.name);
				if (!cur) byName.set(m.name, { ...m, labels: [...m.labels] });
				else for (const l of m.labels) if (!cur.labels.includes(l)) cur.labels.push(l);
			}
		}
		total += byName.size;
		sections.push({ ...s, metrics: [...byName.values()].sort((a, b) => a.name.localeCompare(b.name)) });
	}
	if (unparsed.length) console.warn(`generate: metrics: could not read a metric name at ${unparsed.join(', ')}`);

	const header = pageHeader({
		title: 'Metrics',
		description: 'Prometheus metrics: name, type, labels, meaning and subsystem. Generated.',
		from: sections.flatMap((s) => files(s)),
		generator: 'scripts/generate/metrics.mjs',
		commit,
		counts: `(${total} metrics in ${sections.length} subsystems.)`,
	});
	let body = `The platform exposes Prometheus metrics in the text exposition format. Names start with \`fc_\`. A histogram is exposed as the usual \`_bucket\`, \`_sum\` and \`_count\` series. Counters end in \`_total\`.

## Where each set is served

${table(['Subsystem', 'Served by'], sections.map((s) => [s.name, s.where]))}
The platform metrics listener is the process's metrics server: it serves \`/metrics\` on \`FC_METRICS_PORT\` (default 9090, see [Environment variables](/reference/environment/)). It also serves the Go runtime collector (\`go_*\`: goroutines, GC, memory, scheduler latency) and the process collector (\`process_*\`: CPU, resident memory, open file descriptors, start time); the router's endpoint serves both as well. The push gateway's own series (\`fw_push_*\`, \`fc_push_*\`) come from the framework module and are not listed here.
`;
	for (const s of sections) {
		body += `\n## ${s.name}\n\nServed by ${s.where}.\n\n`;
		body += table(['Metric', 'Type', 'Labels', 'Description'], s.metrics.map((m) => [code(m.name), m.type, m.labels.map((l) => code(l)).join(', '), m.help]));
	}
	return [{ path: 'src/content/docs/reference/metrics.md', content: `${header}${body.trimEnd()}\n` }];
}
