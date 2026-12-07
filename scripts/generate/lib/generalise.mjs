// Generalisation rule: generated text must not name a customer. Source text (help strings,
// examples) sometimes does; replace the name with a neutral one, keeping its case. Applied by
// scripts/generate.mjs to every generated file. scripts/check-names.mjs is the backstop for names
// the replace list does not cover. The names come from scripts/names.mjs and are not committed.
import { loadNames } from '../../names.mjs';

const names = loadNames();
if (!names) {
	console.error(
		'generate: no private names list (FC_DOCS_NAMES or scripts/names.local.json).\n' +
			'Generated text is copied from the source repositories and must be generalised before it is\n' +
			'committed, so generation refuses to run without the list. See README.md, "Private names".',
	);
	process.exit(1);
}

const cased = (m, to) =>
	m === m.toUpperCase() ? to.toUpperCase() : m[0] === m[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to;

const replaceTerms = new Set(names.replace.map(({ term }) => term.toLowerCase()));
const RULES = [
	...names.replace.map(({ term, with: to }) => [new RegExp(`\\b${term}\\b`, 'gi'), (m) => cased(m, to)]),
	// Backstop: any deny-listed term without an explicit replacement is neutralised to "example"
	// so generated pages never leak private names or fail check-names.
	...names.deny
		.filter(({ term }) => !replaceTerms.has(term.toLowerCase()))
		.map(({ term, caseSensitive }) => [
			new RegExp(`\\b${term}\\b`, caseSensitive ? 'g' : 'gi'),
			(m) => cased(m, 'example'),
		]),
];

export const generalise = (text) => RULES.reduce((t, [re, f]) => t.replace(re, f), text);
