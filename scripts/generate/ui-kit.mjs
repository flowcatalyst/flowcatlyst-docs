// Generates the self-hosted server-rendered UI kit assets, standalone gallery pages,
// and conformance fixture bundle from flowcatalyst-framework.
//
// Reads:
//   go/ui/assets/files/{kit.css,datastar.js,lucide-sprite.svg,fc-code-editor.js,fc-diagram.js,KIT-THIRD-PARTY-NOTICES.md}
//   ui-kit/gallery/{index.html,app-shell.html,sidebar.html,gallery.css}
//   ui-kit/theme/example-theme.css
//   ui-kit/dist/kit.css, after running ui-kit/build.sh (the kit's own build: Tailwind's standalone
//     CLI, downloaded into ui-kit/.bin on first use)
//   ui-kit/fixtures/<component>/<variant>.html
//
// Writes:
//   public/ui-kit-assets/*         (copied verbatim; self-hosted, no external CDN)
//   public/ui-kit-gallery/*.html   (asset paths rewritten + parent theme sync)
//   public/ui-kit-gallery/{kit.css,gallery.css,example-theme.css}
//   src/data/ui-kit-fixtures.json  (map of "component/variant" -> HTML for inline <KitDemo>)
//
// Two stylesheets, on purpose. /ui-kit-assets/kit.css is the one the modules ship: it holds the
// classes of the kit's templates, which is all a fixture needs. The gallery's pages also use
// layout utilities of their own (grids, the height of the shell previews), which only the kit's
// own build emits, so the gallery gets that build as /ui-kit-gallery/kit.css.
import { execFileSync } from 'node:child_process';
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
	'ui-kit/gallery/gallery.css',
	'ui-kit/theme/example-theme.css',
	'ui-kit/theme/kit.css',
	'ui-kit/build.sh',
	'ui-kit/fixtures',
];

const DATASTAR_CDN_RE = /https:\/\/cdn\.jsdelivr\.net\/gh\/starfederation\/datastar@[^"']+\/bundles\/datastar\.js/g;

// The gallery's own rule for the mode it opens in, and the site's: `?theme=light` is honoured as
// well as `?theme=dark`, so the frame opens in the documentation's mode whatever the system's is.
const DARK_FROM_SYSTEM =
	"dark: window.matchMedia('(prefers-color-scheme: dark)').matches || new URLSearchParams(location.search).get('theme') === 'dark'";
const DARK_FROM_QUERY =
	"dark: new URLSearchParams(location.search).get('theme') === 'dark' || (new URLSearchParams(location.search).get('theme') !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)";
// The parent page posts { dark: boolean } when its mode changes. The shell pages already listen.
const ON_PARENT_MESSAGE =
	"data-on:message__window=\"evt.origin === location.origin && evt.data && typeof evt.data.dark === 'boolean' && ($dark = evt.data.dark)\"";

// A rewrite that finds nothing is a gallery that changed under this generator: fail, so the copy
// on the site is never a page that half works.
function swap(html, filename, from, to) {
	if (!html.includes(from)) {
		throw new Error(`ui-kit: ${filename} no longer contains ${JSON.stringify(from)}; update scripts/generate/ui-kit.mjs`);
	}
	return html.replaceAll(from, to);
}

// Rewrites gallery HTML to use the self-hosted assets and to follow the parent docs page's mode.
// Only the named pieces change: the page's other signals (the section in view, the search text,
// the example theme) are the gallery's own and stay as they are.
function rewriteGalleryHtml(html, filename) {
	let out = swap(html, filename, '../dist/kit.css', '/ui-kit-gallery/kit.css')
		.replaceAll('../icons/lucide-sprite.svg', '/ui-kit-assets/lucide-sprite.svg')
		.replace(DATASTAR_CDN_RE, '/ui-kit-assets/datastar.js');
	out = swap(out, filename, DARK_FROM_SYSTEM, DARK_FROM_QUERY);

	if (filename === 'index.html') {
		out = swap(out, filename, '../theme/example-theme.css', '/ui-kit-gallery/example-theme.css');
		out = swap(out, filename, 'href="gallery.css"', 'href="/ui-kit-gallery/gallery.css"');
		// The intro's links are files of the framework repository: on the site they are pages, or nothing.
		out = swap(out, filename, '<a data-g href="../components/README.md">Component specs</a>', '<a data-g href="/framework/ui/components/" target="_top">Component catalogue</a>');
		out = swap(out, filename, '<a data-g href="../theme/tokens.css">Design tokens</a>', '<a data-g href="/framework/ui/server-rendered/#your-own-look-design-tokens" target="_top">Design tokens</a>');
		out = swap(out, filename, '    <a data-g href="CHECKS.md">Interaction checks</a>\n', '');
		out = swap(out, filename, '    <a data-g href="../PORTING-NOTES.md">Porting notes</a>\n', '');
		const tag = /<html [^>]*data-class:dark="\$dark"/.exec(out);
		if (!tag) throw new Error('ui-kit: index.html has no <html ... data-class:dark="$dark">; update scripts/generate/ui-kit.mjs');
		if (!tag[0].includes('data-on:message__window')) {
			out = out.replace(tag[0], `${tag[0]} ${ON_PARENT_MESSAGE}`);
		}
	}
	if (/(href|src)="\.\.\//.test(out)) {
		throw new Error(`ui-kit: ${filename} still links outside the gallery ("../"); update scripts/generate/ui-kit.mjs`);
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

	// The gallery's stylesheets: the kit's own build (see the header), the gallery's chrome and the
	// example theme its switch turns on.
	execFileSync(join(frameworkDir, 'ui-kit/build.sh'), [], { stdio: ['ignore', 'ignore', 'inherit'] });
	for (const [from, to] of [
		['ui-kit/dist/kit.css', 'kit.css'],
		['ui-kit/gallery/gallery.css', 'gallery.css'],
		['ui-kit/theme/example-theme.css', 'example-theme.css'],
	]) {
		files.push({
			path: `public/ui-kit-gallery/${to}`,
			content: readFileSync(join(frameworkDir, from), 'utf8'),
			raw: true,
		});
	}

	const fixtures = collectFixtures(join(frameworkDir, 'ui-kit/fixtures'));
	files.push({
		path: 'src/data/ui-kit-fixtures.json',
		content: JSON.stringify({ fixtures }, null, 2) + '\n',
	});

	return files;
}
