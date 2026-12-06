// The navigation: which product a page belongs to, the second header row of each product, and
// the sidebar shown beside a page. Built from the pages listed in site-map.mjs, so a page is still
// added there (one entry); this file only says where a section of the site map is shown.
//
// A product is one item of the header. Its `tabs` are the second row. A `sidebar` is one tree of
// pages; a page shows the sidebar it is listed in, and nothing else. No URL depends on this file.
//
// Used by astro.config.mjs (the Starlight `sidebar`), src/routeData.ts (keeps only the current
// sidebar on each page) and src/components/overrides/Header.astro.

import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sections } from './site-map.mjs';

// This file also runs inside the build's bundle, where its own URL is no longer in src/: the
// pages are then found from the project root, which is where astro runs.
const beside = fileURLToPath(new URL('./content/docs/', import.meta.url));
const docsDir = existsSync(beside) ? beside : resolve(process.cwd(), 'src/content/docs') + '/';

const pageFile = (slug) =>
	[`${slug}.md`, `${slug}.mdx`, `${slug}/index.md`, `${slug}/index.mdx`].find((f) => existsSync(docsDir + f));

const section = (label) => {
	const s = sections.find((x) => x.label === label);
	if (!s) throw new Error(`nav: the site map has no section "${label}"`);
	return s;
};
const groupOf = (s, label) => {
	const g = s.items.find((i) => i.items && i.label === label);
	if (!g) throw new Error(`nav: section "${s.label}" has no group "${label}"`);
	return g;
};
const pagesOf = (s) => s.items.filter((i) => !i.items);
const only = (items, slugs) =>
	slugs.map((slug) => {
		const found = items.find((i) => i.slug === slug);
		if (!found) throw new Error(`nav: the site map has no page "${slug}"`);
		return found;
	});
const without = (items, slugs) => items.filter((i) => !slugs.includes(i.slug));

const words = (s) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

// The server-rendered UI kit's gallery: generated into public/ by scripts/generate/ui-kit.mjs.
const GALLERY = '/ui-kit-gallery/index.html';

// One site-map entry as a Starlight sidebar item. A title the site map derived from the file name
// ("Checked sql") is left out, so the sidebar shows the page's own title ("Checked SQL").
function item(i, open) {
	if (i.items) return { label: i.label, collapsed: !open, items: i.items.map((x) => item(x, false)) };
	const slug = i.slug.replace(/\/index$/, '');
	if (!pageFile(slug)) return { label: i.title, link: `/${slug}/` };
	const last = i.slug.split('/').pop();
	return last !== 'index' && i.title === words(last) ? { slug } : { slug, label: i.title };
}
const group = (label, items, open = false) => ({ label, collapsed: !open, items: items.map((x) => item(x, false)) });

// The pages of a directory that the site map does not list one by one (Reference): files first,
// by name, then each sub-directory as a group. `skip` names sub-directories shown elsewhere.
function directory(dir, { skip = [], labels = {} } = {}) {
	const entries = readdirSync(docsDir + dir, { withFileTypes: true });
	const files = entries
		.filter((e) => e.isFile() && /\.mdx?$/.test(e.name))
		.map((e) => e.name.replace(/\.mdx?$/, ''))
		.sort((a, b) => (a === 'index' ? -1 : b === 'index' ? 1 : a.localeCompare(b)))
		.map((name) => ({ slug: name === 'index' ? dir : `${dir}/${name}` }));
	const dirs = entries
		.filter((e) => e.isDirectory() && !skip.includes(e.name))
		.map((e) => ({ label: labels[e.name] ?? words(e.name), collapsed: true, items: directory(`${dir}/${e.name}`) }));
	return [...files, ...dirs];
}

const overview = section('Overview');
const start = section('Getting started');
const concepts = section('Concepts');
const platform = section('Platform');
const guides = section('Guides');
const sdks = section('SDKs and libraries');
const framework = section('Application framework');
const operations = section('Operations');

const elsewhere = ['platform/ingestor', 'platform/functions-runtime'];

// Every sidebar, by key. The key is also the label of its top-level group in Starlight's config.
export const sidebars = {
	'platform-start': [group('Overview', overview.items, true), group('Getting started', start.items, true)],
	'platform-concepts': [
		...pagesOf(concepts).map((x) => item(x)),
		...concepts.items.filter((i) => i.items).map((g, n) => item(g, n === 0)),
		group('Platform components', without(platform.items, elsewhere)),
	],
	'platform-guides': [
		...pagesOf(guides).map((x) => item(x)),
		...['Building applications', 'Field-worker apps', 'Push', 'Administering a platform', 'Local development'].map((label, n) =>
			item(groupOf(guides, label), n === 0),
		),
	],
	'platform-reference': directory('reference', { skip: ['functions', 'ingestion'], labels: { 'http-api': 'HTTP API' } }),
	'platform-operations': operations.items.map((x) => item(x, false)),
	'platform-decisions': [{ autogenerate: { directory: 'decisions' } }],

	'ingest-ingestion': [
		group('Ingestion guides', groupOf(guides, 'Ingestion').items, true),
		group('How it runs', only(platform.items, ['platform/ingestor']), true),
		{ label: 'Reference', collapsed: false, items: directory('reference/ingestion') },
	],
	'ingest-functions': [
		group('Function guides', groupOf(guides, 'Functions').items, true),
		group('Function SDKs', groupOf(sdks, 'Function SDKs').items, true),
		group('How it runs', only(platform.items, ['platform/functions-runtime']), true),
		{ label: 'Reference', collapsed: false, items: directory('reference/functions') },
	],

	'frameworks-guide': [
		group('Start here', pagesOf(framework).filter((i) => i.slug !== 'framework/conformance'), true),
		...['Core', 'Web', 'FlowCatalyst integration', 'UI', 'Testing', 'Tutorials'].map((label, n) => {
			const g = item(groupOf(framework, label), n === 0);
			// The gallery is a page of its own outside the docs' chrome (public/ui-kit-gallery), so it
			// is a link, placed after the component catalogue.
			if (label === 'UI') g.items.splice(2, 0, { label: 'Component gallery', link: GALLERY });
			return g;
		}),
	],
	'frameworks-specs': [
		group('Specifications', groupOf(framework, 'Specifications').items, true),
		...only(framework.items, ['framework/conformance']).map((x) => item(x)),
	],

	sdks: [
		...pagesOf(sdks).map((x) => item(x)),
		...sdks.items.filter((i) => i.items && i.label !== 'Function SDKs').map((g) => item(g, false)),
	],
};

// The header. A tab without `sidebar` only points into the sidebar of another tab (`match` says
// which pages light it up); a tab with one is where that sidebar's pages belong.
export const products = [
	{
		id: 'platform',
		label: 'Platform',
		tabs: [
			{ label: 'Start', sidebar: 'platform-start' },
			{ label: 'Concepts', sidebar: 'platform-concepts' },
			{ label: 'Guides', sidebar: 'platform-guides' },
			{ label: 'Reference', sidebar: 'platform-reference' },
			{ label: 'Operations', sidebar: 'platform-operations' },
			{ label: 'Decisions', sidebar: 'platform-decisions' },
		],
	},
	{
		id: 'ingest',
		label: 'Ingestion & Functions',
		tabs: [
			{ label: 'Ingestion', sidebar: 'ingest-ingestion' },
			{ label: 'Functions', sidebar: 'ingest-functions' },
		],
	},
	{
		id: 'frameworks',
		label: 'Frameworks',
		// The languages of the framework. One without pages yet is shown, not linked.
		languages: [
			{ label: 'Go', blurb: 'The standard library is most of the framework' },
			{ label: 'Java', blurb: 'Java 25, linear Declare -> Build, no reflection' },
			{ label: 'Rust', blurb: 'Peer implementation of the same contracts (core, data, locks, object stores, write path)' },
		],
		tabs: [
			{ label: 'Guide', sidebar: 'frameworks-guide' },
			{ label: 'Tutorials', href: '/framework/tutorials/orders/', match: ['framework/tutorials/'] },
			{ label: 'UI gallery', href: GALLERY, file: true },
			{ label: 'Specifications', sidebar: 'frameworks-specs' },
			{ label: 'Status', href: '/framework/status/', match: ['framework/status'] },
		],
	},
	{
		id: 'sdks',
		label: 'SDKs',
		tabs: [
			{ label: 'Overview', sidebar: 'sdks' },
			...['Go', 'Java', 'TypeScript', 'PHP', 'Rust', 'Python'].map((label) => {
				const dir = `sdks/${label.toLowerCase()}`;
				return { label, href: `/${dir}/`, match: [dir] };
			}),
		],
	},
];

// --- Which sidebar a page is in -------------------------------------------------------------

const slugToSidebar = new Map();
const prefixToSidebar = [];
const firstHref = {};

function walk(key, items) {
	for (const i of items) {
		if (typeof i === 'string') continue;
		if (i.items) walk(key, i.items);
		else if (i.autogenerate) prefixToSidebar.push([i.autogenerate.directory, key]);
		else {
			const slug = i.slug ?? i.link.replace(/^\/|\/$/g, '');
			if (slugToSidebar.has(slug)) throw new Error(`nav: "${slug}" is in two sidebars, ${slugToSidebar.get(slug)} and ${key}`);
			slugToSidebar.set(slug, key);
			firstHref[key] ??= `/${slug}/`;
		}
	}
}
for (const [key, items] of Object.entries(sidebars)) walk(key, items);

for (const [dir, key] of prefixToSidebar) {
	if (firstHref[key]) continue;
	const files = readdirSync(docsDir + dir).filter((f) => /\.mdx?$/.test(f));
	// The directory's index page when it has one, else its first page.
	const first = files.find((f) => /^index\.mdx?$/.test(f)) ?? files.sort()[0];
	if (first) firstHref[key] = /^index\./.test(first) ? `/${dir}/` : `/${dir}/${first.replace(/\.mdx?$/, '')}/`;
}

for (const product of products) {
	for (const tab of product.tabs) {
		tab.href ??= firstHref[tab.sidebar];
		const slug = (tab.href ?? '').replace(/^\/|\/$/g, '');
		if (tab.file) continue; // a file under public/, not a page
		if (!tab.href || !pageFile(slug)) throw new Error(`nav: the tab "${product.label} / ${tab.label}" points at no page (${tab.href})`);
	}
	product.href = product.tabs[0].href;
}

const sidebarOwner = {};
for (const product of products) for (const tab of product.tabs) if (tab.sidebar) sidebarOwner[tab.sidebar] = { product, tab };
for (const key of Object.keys(sidebars)) if (!sidebarOwner[key]) throw new Error(`nav: no tab shows the sidebar "${key}"`);

const under = (slug, prefix) => slug === prefix.replace(/\/$/, '') || slug.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`);

/** Where a page (its slug, `framework/core/write-path`) is shown; undefined for a page in no sidebar. */
export function locate(slug) {
	const id = slug.replace(/^\/|\/$/g, '').replace(/\/index$/, '');
	const key = slugToSidebar.get(id) ?? prefixToSidebar.find(([dir]) => under(id, dir))?.[1];
	if (!key) return undefined;
	const { product, tab } = sidebarOwner[key];
	const shortcut = product.tabs.find((t) => t.match?.some((m) => under(id, m)));
	return { product, tab: shortcut ?? tab, sidebar: key };
}

/** The Starlight `sidebar` option: one top-level group per sidebar, labelled with its key. */
export function buildSidebar() {
	return Object.entries(sidebars).map(([key, items]) => ({ label: key, items }));
}

/** Every page the site map lists must be in a sidebar: a page added there is never left out here. */
export function unplaced() {
	const all = [];
	const collect = (items) => items.forEach((i) => (i.items ? collect(i.items) : all.push(i.slug.replace(/\/index$/, ''))));
	sections.filter((s) => !s.auto).forEach((s) => collect(s.items));
	return all.filter((slug) => !locate(slug));
}
