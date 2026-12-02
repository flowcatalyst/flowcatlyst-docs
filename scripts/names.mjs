// Private names: customer and vendor names that must not appear on the site.
//
// The list itself is not committed, because naming it in a public repository would publish it.
// It is read from, in order:
//   1. the FC_DOCS_NAMES environment variable (the JSON below, as a string; used in CI as a secret);
//   2. scripts/names.local.json (git-ignored; maintainers keep it on disk).
//
// Shape:
//   {
//     "deny":    [{ "term": "ExampleCo" }, { "term": "ABC", "caseSensitive": true }],
//     "replace": [{ "term": "exampleco", "with": "acme" }]
//   }
// "deny" feeds scripts/check-names.mjs. "replace" feeds the generators, which rewrite a name that
// appears in source text (a help string, an example path) to a neutral one, keeping its case.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './lib.mjs';

export const localNamesFile = join(root, 'scripts/names.local.json');

/** Returns { deny, replace, source } or null when no list is available. */
export function loadNames() {
	let raw = null;
	let source = null;
	if (process.env.FC_DOCS_NAMES) {
		raw = process.env.FC_DOCS_NAMES;
		source = 'FC_DOCS_NAMES';
	} else if (existsSync(localNamesFile)) {
		raw = readFileSync(localNamesFile, 'utf8');
		source = 'scripts/names.local.json';
	}
	if (raw === null) return null;
	const parsed = JSON.parse(raw);
	return { deny: parsed.deny ?? [], replace: parsed.replace ?? [], source };
}
