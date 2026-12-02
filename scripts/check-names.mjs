// Customer-name check: fails if a deny-listed name appears in site content.
// The deny-list is private and is not committed: see scripts/names.mjs.
//
// Allowing a false positive:
//   - scripts/name-allowlist.json: [{ "file": "src/content/docs/x.md", "term": "mercury", "reason": "..." }]
//     ("term" optional: omit to allow every term in that file)
//   - or put `name-check-allow: <term>` anywhere on the same line (e.g. in an HTML comment).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { read, rel, root, siteFiles } from './lib.mjs';
import { loadNames } from './names.mjs';

const names = loadNames();
if (!names) {
	// A fork or a fresh clone has no list. The check cannot run, and saying so loudly is better than
	// failing every outside contribution. Maintainers run it locally and CI runs it from a secret.
	console.warn('check-names: SKIPPED, no private names list (FC_DOCS_NAMES or scripts/names.local.json)');
	process.exit(0);
}
// caseSensitive: the word is also an ordinary English word or pronoun in lower case.
const DENY = names.deny;

const allowPath = join(root, 'scripts/name-allowlist.json');
const allow = existsSync(allowPath) ? JSON.parse(read(allowPath)) : [];
const allowed = (file, term) => allow.some((a) => a.file === file && (!a.term || a.term.toLowerCase() === term.toLowerCase()));

const hits = [];
for (const f of siteFiles()) {
	const file = rel(f);
	read(f).split('\n').forEach((line, i) => {
		for (const d of DENY) {
			const re = new RegExp(`\\b${d.term}\\b`, d.caseSensitive ? 'g' : 'gi');
			if (!re.test(line)) continue;
			if (line.toLowerCase().includes(`name-check-allow: ${d.term.toLowerCase()}`)) continue;
			if (allowed(file, d.term)) continue;
			hits.push(`${file}:${i + 1}: "${d.term}"  ${line.trim().slice(0, 100)}`);
		}
	});
}
if (hits.length) {
	console.error(`check-names: ${hits.length} deny-listed name(s) found:\n${hits.join('\n')}`);
	process.exit(1);
}
console.log(`check-names: ok (${DENY.length} terms, ${siteFiles().length} files)`);
