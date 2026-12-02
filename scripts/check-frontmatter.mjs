// Front-matter check. title and description are required (fails). `sources:` is optional but
// recommended: pages without it are counted and listed with --verbose, never failed.
import { read, rel, splitFrontMatter, walk, root } from './lib.mjs';
import { join } from 'node:path';

const verbose = process.argv.includes('--verbose');
const files = walk(join(root, 'src/content/docs'), ['.md', '.mdx']);
const errors = [];
const noSources = [];
for (const f of files) {
	const { fm } = splitFrontMatter(read(f));
	if (!/^title:\s*\S/m.test(fm)) errors.push(`${rel(f)}: missing title`);
	if (!/^description:\s*\S/m.test(fm)) errors.push(`${rel(f)}: missing description`);
	if (!/^sources:/m.test(fm)) noSources.push(rel(f));
}
if (errors.length) {
	console.error(`check-frontmatter: ${errors.length} error(s):\n${errors.join('\n')}`);
	process.exit(1);
}
console.log(`check-frontmatter: ok (${files.length} pages; ${noSources.length} without sources:, which is recommended)`);
if (verbose) console.log(noSources.map((s) => `  - ${s}`).join('\n'));
