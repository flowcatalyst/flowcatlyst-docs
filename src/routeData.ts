// Starlight builds one sidebar for the whole site. Each page shows only the part it is in
// (src/nav.mjs says which), and its previous and next links stay inside that part.
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import type { StarlightRouteData } from '@astrojs/starlight/route-data';
import { locate } from './nav.mjs';

type Entry = StarlightRouteData['sidebar'][number];
type Link = Extract<Entry, { type: 'link' }>;

const links = (entries: Entry[]): Link[] => entries.flatMap((e) => (e.type === 'link' ? [e] : links(e.entries)));

export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	const place = locate(route.id);
	if (!place) return;
	const top = route.sidebar.find((e) => e.type === 'group' && e.label === place.sidebar);
	if (!top || top.type !== 'group') return;
	route.sidebar = top.entries;

	const flat = links(top.entries);
	const at = flat.findIndex((l) => l.isCurrent);
	const { prev, next } = route.entry.data;
	route.pagination = {
		prev: prev === false || at < 0 ? undefined : (flat[at - 1] ?? undefined),
		next: next === false || at < 0 ? undefined : (flat[at + 1] ?? undefined),
	};
});
