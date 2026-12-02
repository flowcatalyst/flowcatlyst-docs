// Tab-label check: <LangTabs> and <Tabs syncKey="lang"> may only contain TabItems labelled
// Go, Java, TypeScript, PHP, Rust, Python; <CloudTabs> and syncKey="cloud": AWS, Google Cloud, Generic.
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
			for (const l of block.matchAll(/<TabItem\s+label="([^"]*)"/g)) {
				if (!fam.labels.includes(l[1])) problems.push(`${rel(f)}: ${fam.name} tabs have label "${l[1]}" (allowed: ${fam.labels.join(', ')})`);
			}
		}
	}
}
if (problems.length) {
	console.error(`check-tabs: ${problems.length} problem(s):\n${problems.join('\n')}`);
	process.exit(1);
}
console.log('check-tabs: ok');
