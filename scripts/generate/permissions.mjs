// Generator: permissions catalogue and built-in roles.
// Sources: <platform>/internal/platform/seed/permissions.go (permission string constants and the
// application-service list) and seed/roles.go (the built-in roles, each a mk(...) call listing
// permission constants). Both are read with a small Go tokenizer; nothing is compiled.
// Outputs: reference/permissions.mdx (an interactive filterable table, server-rendered so it is a
// complete table without JavaScript) and reference/roles.md.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { matchClose, splitTop, strConcat, tokenize } from './lib/go.mjs';
import { code, pageHeader, table } from './lib/md.mjs';

export const id = 'permissions';
const PERMS = 'internal/platform/seed/permissions.go';
const ROLES = 'internal/platform/seed/roles.go';
export const sources = [PERMS, ROLES];

const GENERATOR = 'scripts/generate/permissions.mjs';
const WILDCARD_ROLE = 'platform:super-admin';

export function parsePermissions(src) {
	const toks = tokenize(src);
	const byName = new Map(); // const identifier -> value
	const entries = []; // { value }
	const add = (value) => {
		if (!entries.some((e) => e.value === value)) entries.push({ value });
	};
	for (let i = 0; i < toks.length - 2; i++) {
		if (toks[i].k === 'id' && /^perm/.test(toks[i].v) && toks[i + 1].v === '=' && toks[i + 2].k === 'str') byName.set(toks[i].v, toks[i + 2].v);
	}
	// Second pass in source order so the catalogue follows the file.
	for (let i = 0; i < toks.length; i++) {
		const t = toks[i];
		if (t.k === 'id' && toks[i + 1]?.v === '=' && toks[i + 2]?.k === 'str' && byName.has(t.v)) {
			add(toks[i + 2].v);
		}
		if (t.k === 'id' && t.v === 'permsApplicationService' && toks[i - 1]?.v === 'var') {
			const open = toks.findIndex((x, k) => k > i && x.v === '{');
			const close = matchClose(toks, open);
			const appSvc = [];
			for (let j = open + 1; j < close; j++) {
				if (toks[j].k === 'str') { add(toks[j].v); appSvc.push(toks[j].v); }
				else if (toks[j].k === 'id' && byName.has(toks[j].v)) { add(byName.get(toks[j].v)); appSvc.push(byName.get(toks[j].v)); }
			}
			byName.set('permsApplicationService', appSvc);
		}
	}
	return { entries, byName };
}

export function parseRoles(src, byName) {
	const toks = tokenize(src);
	const roles = [];
	const unresolved = [];
	for (let i = 0; i < toks.length - 1; i++) {
		if (!(toks[i].k === 'id' && toks[i].v === 'mk' && toks[i + 1].v === '(')) continue;
		const args = splitTop(toks, i + 2, matchClose(toks, i + 1));
		if (args.length < 4) continue;
		const [name, display, description] = args.slice(0, 3).map((a) => strConcat(a));
		const perms = [];
		for (const t of args[3]) {
			if (t.k === 'str') perms.push(t.v);
			else if (t.k === 'id' && /^perm/.test(t.v)) {
				const v = byName.get(t.v);
				if (Array.isArray(v)) perms.push(...v);
				else if (v) perms.push(v);
				else unresolved.push(`${name}: ${t.v}`);
			}
		}
		roles.push({ code: `platform:${name}`, name, display, description, permissions: [...new Set(perms)] });
	}
	return { roles, unresolved };
}

export function generate({ platformDir, commit }) {
	const { entries, byName } = parsePermissions(readFileSync(join(platformDir, PERMS), 'utf8'));
	const { roles, unresolved } = parseRoles(readFileSync(join(platformDir, ROLES), 'utf8'), byName);
	if (unresolved.length) console.warn(`generate: permissions: unresolved permission identifiers in roles.go: ${unresolved.join(', ')}`);

	const wildcard = entries.find((e) => e.value === 'platform:*:*:*');
	const perms = entries
		.filter((e) => e !== wildcard)
		.map((e) => {
			const [, context, resource, action] = e.value.split(':');
			return {
				id: e.value,
				context,
				resource,
				action,
				roles: roles.filter((r) => r.permissions.includes(e.value)).map((r) => r.code),
			};
		})
		.sort((a, b) => a.id.localeCompare(b.id));
	const contexts = [...new Set(perms.map((p) => p.context))].sort();
	const roleList = roles.map((r) => ({ code: r.code, display: r.display, all: r.permissions.includes('platform:*:*:*') }));

	const permHeader = pageHeader({
		title: 'Permissions catalogue',
		description: 'Every platform permission, grouped by context, with the roles that hold it. Generated.',
		from: [PERMS, ROLES],
		generator: GENERATOR,
		commit,
		counts: `(${perms.length} permissions in ${contexts.length} contexts, held by ${roles.length} built-in roles.)`,
	}).replace(/^(---\n[\s\S]*?\n---\n)/, "$1\nimport PermissionsTable from '../../../components/PermissionsTable.vue';\n");
	const permsPage = `${permHeader}A permission is a string of four parts, \`platform:<context>:<resource>:<action>\`. Roles are bundles of permissions; a user or service account holds permissions through its roles. The wildcard \`platform:*:*:*\` matches every permission and is held only by \`${WILDCARD_ROLE}\`. The roles are described in [Built-in roles](/reference/roles/).

Search by any part of the name, narrow by context, or pick a role to see what it grants. The table is complete without JavaScript.

<PermissionsTable client:load permissions={${JSON.stringify(perms)}} roles={${JSON.stringify(roleList)}} />

## Contexts

${table(['Context', 'Permissions'], contexts.map((c) => [code(c), perms.filter((p) => p.context === c).length]))}`;

	const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu, '').replace(/ /g, '-');
	const rolesHeader = pageHeader({
		title: 'Built-in roles',
		description: 'Each built-in role with its permissions. Generated.',
		from: [ROLES, PERMS],
		generator: GENERATOR,
		commit,
		counts: `(${roles.length} roles.)`,
	});
	let rolesBody = `The platform creates these roles itself (source \`CODE\`). Role names are \`<application code>:<role name>\`. Roles you or an application define are not listed here. Every permission is listed in the [Permissions catalogue](/reference/permissions/).\n\n`;
	rolesBody += table(['Role', 'Code', 'Description', 'Permissions'], roles.map((r) => [`[${r.display}](#${slug(r.display)})`, code(r.code), r.description, r.permissions.includes('platform:*:*:*') ? 'all' : r.permissions.length]));
	for (const r of roles) {
		rolesBody += `\n## ${r.display}\n\n${code(r.code)}. ${r.description}.\n\n`;
		if (r.permissions.includes('platform:*:*:*')) {
			rolesBody += `Holds the wildcard ${code('platform:*:*:*')}, which matches every permission.${r.permissions.length > 1 ? ' Also listed explicitly, so that custom roles can hold them:' : ''}\n\n`;
			rolesBody += r.permissions.filter((p) => p !== 'platform:*:*:*').map((p) => `- ${code(p)}`).join('\n');
			rolesBody += '\n';
			continue;
		}
		const ctxs = [...new Set(r.permissions.map((p) => p.split(':')[1]))].sort();
		rolesBody += table(['Context', 'Permissions'], ctxs.map((c) => [c, r.permissions.filter((p) => p.split(':')[1] === c).sort().map((p) => code(p)).join('<br>')]));
	}
	return [
		{ path: 'src/content/docs/reference/permissions.mdx', content: `${permsPage.trimEnd()}\n` },
		{ path: 'src/content/docs/reference/roles.md', content: `${rolesHeader}${rolesBody.trimEnd()}\n` },
	];
}
