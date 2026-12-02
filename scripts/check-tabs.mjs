// Tab-label check: <LangTabs> and <Tabs syncKey="lang"> may only contain TabItems labelled
// Go, Java, TypeScript, PHP, Rust, Python; <CloudTabs> and syncKey="cloud": AWS, Google Cloud, Generic.
// Tabs must also appear in that order.
import { read, rel, siteFiles } from './lib.mjs';

const FAMILIES = [
	{ name: 'lang', open: /<(?:LangTabs|Tabs\s+syncKey="lang")\s*>/g, close: /<\/(?:LangTabs|Tabs)>/, labels: ['Go', 'Java', 'TypeScript', 'PHP', 'Rust', 'Python'] },
	{ name: 'cloud', open: /<(?:CloudTabs|Tabs\s+syncKey="cloud")\s*>/g, close: /<\/(?:CloudTabs|Tabs)>/, labels: ['AWS', 'Google Cloud', 'Generic'] },
];

const problems = [];
for (const f of siteFiles().filter((x) => x.endsWith('.mdx'))) {
	const text = read(f);
	for (const fam of FAMILIES) {
		for (const m of text.matchAll(fam.open)) {
			const rest = text.slice(m.index + m[0].length);
			const end = rest.search(fam.close);
			const block = end < 0 ? rest : rest.slice(0, end);
			let last = -1;
			for (const l of block.matchAll(/<TabItem\s+label="([^"]*)"/g)) {
				const at = fam.labels.indexOf(l[1]);
				if (at < 0) {
					problems.push(`${rel(f)}: ${fam.name} tabs have label "${l[1]}" (allowed: ${fam.labels.join(', ')})`);
					continue;
				}
				// One order everywhere, so the first tab (the default) is the same on every page.
				if (at < last) problems.push(`${rel(f)}: ${fam.name} tab "${l[1]}" is out of order (order: ${fam.labels.join(', ')})`);
				last = Math.max(last, at);
			}
		}
	}
}
if (problems.length) {
	console.error(`check-tabs: ${problems.length} problem(s):\n${problems.join('\n')}`);
	process.exit(1);
}
console.log('check-tabs: ok');
