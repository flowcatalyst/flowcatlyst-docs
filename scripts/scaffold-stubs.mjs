// Creates a stub page for every entry in src/site-map.mjs that has no file yet.
// Never overwrites an existing file and never touches pages marked `external` (overview/).
//   node scripts/scaffold-stubs.mjs
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sections, leaves } from '../src/site-map.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const docs = join(root, 'src/content/docs');
const needsIndex = new Set([...sections.map((s) => s.dir), 'reference/http-api']);
const q = (s) => JSON.stringify(s);

let created = 0;
for (const section of sections) {
	for (const page of leaves(section.items)) {
		if (page.external) continue;
		const rel = needsIndex.has(page.slug) ? `${page.slug}/index.${page.ext}` : `${page.slug}.${page.ext}`;
		const file = join(docs, rel);
		if (existsSync(file)) continue;
		mkdirSync(dirname(file), { recursive: true });
		const sources = page.sources.length
			? `sources:\n${page.sources.map((s) => `  - ${q(s)}`).join('\n')}\n`
			: '';
		const list = page.sources.length ? page.sources.map((s) => `- ${s}`).join('\n') : '- No source document exists yet.';
		writeFileSync(
			file,
			`---\ntitle: ${q(page.title)}\ndescription: ${q(page.purpose)}\n${sources}---\n\n:::note[Planned]\nThis page is planned and not written yet. It will be built from:\n\n${list}\n:::\n`,
		);
		created++;
	}
}
console.log(`scaffold-stubs: created ${created} stub page(s)`);
