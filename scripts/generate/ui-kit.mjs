// Generates the self-hosted server-rendered UI kit assets, standalone gallery pages,
// and conformance fixture bundle from flowcatalyst-framework.
//
// Reads:
//   go/ui/assets/files/{kit.css,datastar.js,lucide-sprite.svg,fc-code-editor.js,fc-diagram.js,KIT-THIRD-PARTY-NOTICES.md}
//   ui-kit/gallery/{index.html,app-shell.html,sidebar.html}
//   ui-kit/fixtures/<component>/<variant>.html
//
// Writes:
//   public/ui-kit-assets/*         (copied verbatim; self-hosted, no external CDN)
//   public/ui-kit-gallery/*.html   (asset paths rewritten to /ui-kit-assets/ + parent theme sync)
//   src/data/ui-kit-fixtures.json  (map of "component/variant" -> HTML for inline <KitDemo>)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const id = 'ui-kit';
export const repo = 'framework';

const ASSET_FILES = [
	'kit.css',
	'datastar.js',
	'lucide-sprite.svg',
	'fc-code-editor.js',
	'fc-diagram.js',
	'KIT-THIRD-PARTY-NOTICES.md',
];

const GALLERY_FILES = ['index.html', 'app-shell.html', 'sidebar.html'];

export const sources = [
	...ASSET_FILES.map((f) => `go/ui/assets/files/${f}`),
	...GALLERY_FILES.map((f) => `ui-kit/gallery/${f}`),
	'ui-kit/fixtures',
];

const DATASTAR_CDN_RE = /https:\/\/cdn\.jsdelivr\.net\/gh\/starfederation\/datastar@[^"']+\/bundles\/datastar\.js/g;

// Rewrites gallery HTML to use self-hosted /ui-kit-assets/ and support live theme
// sync from a parent docs page via postMessage({ dark: boolean }).
function rewriteGalleryHtml(html, filename) {
	let out = html
		.replaceAll('../dist/kit.css', '/ui-kit-assets/kit.css')
		.replaceAll('../icons/lucide-sprite.svg', '/ui-kit-assets/lucide-sprite.svg')
		.replace(DATASTAR_CDN_RE, '/ui-kit-assets/datastar.js');

	if (filename === 'index.html') {
		// Allow the parent Starlight page to sync light/dark mode into the embedded gallery,
		// and honour ?theme=light explicitly (not only ?theme=dark) on initial load.
		out = out.replace(
			/<html lang="en" data-signals="\{dark: [^"]+\}" data-class:dark="\$dark">/,
			`<html lang="en" data-signals="{dark: new URLSearchParams(location.search).get('theme') === 'dark' || (new URLSearchParams(location.search).get('theme') !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)}" data-class:dark="$dark" data-on:message__window="evt.origin === location.origin && evt.data && typeof evt.data.dark === 'boolean' && ($dark = evt.data.dark)">`,
		);
	} else {
		out = out.replace(
			/data-signals="\{dark: window\.matchMedia\('\(prefers-color-scheme: dark\)'\)\.matches \|\| new URLSearchParams\(location\.search\)\.get\('theme'\) === 'dark'\}"/,
			`data-signals="{dark: new URLSearchParams(location.search).get('theme') === 'dark' || (new URLSearchParams(location.search).get('theme') !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)}"`,
		);
	}

	return out;
}

function collectFixtures(fixturesDir) {
	const entries = {};
	const dirs = readdirSync(fixturesDir, { withFileTypes: true })
		.filter((d) => d.isDirectory())
		.map((d) => d.name)
		.sort();

	for (const comp of dirs) {
		const compDir = join(fixturesDir, comp);
		const files = readdirSync(compDir)
			.filter((f) => f.endsWith('.html'))
			.sort();
		for (const f of files) {
			const variant = f.slice(0, -'.html'.length);
			const html = readFileSync(join(compDir, f), 'utf8')
				.replaceAll('/icons/lucide-sprite.svg', '/ui-kit-assets/lucide-sprite.svg')
				.trim();
			entries[`${comp}/${variant}`] = html;
		}
	}
	return entries;
}

export function generate({ frameworkDir }) {
	const files = [];

	for (const name of ASSET_FILES) {
		files.push({
			path: `public/ui-kit-assets/${name}`,
			content: readFileSync(join(frameworkDir, 'go/ui/assets/files', name), 'utf8'),
			raw: true,
		});
	}

	for (const name of GALLERY_FILES) {
		const src = readFileSync(join(frameworkDir, 'ui-kit/gallery', name), 'utf8');
		files.push({
			path: `public/ui-kit-gallery/${name}`,
			content: rewriteGalleryHtml(src, name),
		});
	}

	const fixtures = collectFixtures(join(frameworkDir, 'ui-kit/fixtures'));
	files.push({
		path: 'src/data/ui-kit-fixtures.json',
		content: JSON.stringify({ fixtures }, null, 2) + '\n',
	});

	return files;
}
