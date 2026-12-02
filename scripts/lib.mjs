import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Recursively list files under `dir` (absolute) with one of the extensions. */
export function walk(dir, exts) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const p = join(dir, e.name);
		if (e.isDirectory()) return walk(p, exts);
		return exts.some((x) => e.name.endsWith(x)) ? [p] : [];
	});
}

/** Content and component files that make up the published site. */
export function siteFiles() {
	return [
		...walk(join(root, 'src/content'), ['.md', '.mdx']),
		...walk(join(root, 'src/components'), ['.astro', '.vue']),
	];
}

export const rel = (f) => relative(root, f);
export const read = (f) => readFileSync(f, 'utf8');

/** Split `---` front matter from the body. Returns { fm: string, body: string, bodyStart: line number }. */
export function splitFrontMatter(text) {
	const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
	if (!m) return { fm: '', body: text, bodyStart: 1 };
	return { fm: m[1], body: text.slice(m[0].length), bodyStart: m[0].split('\n').length };
}
