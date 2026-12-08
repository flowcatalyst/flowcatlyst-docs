// Generator: fcdev CLI reference.
// fcdev builds its command tree in Go (cobra): about 25 files of constructors with flags added by
// helper functions, so reading the source statically would mean re-implementing cobra. Instead this
// generator compiles fcdev with two overlaid files (`go run -overlay`, in memory; the checkout is not
// modified): main.go with one call inserted before `root.Execute()`, and a file that walks the
// finished command tree and prints it as JSON. That is the same data `fcdev --help` prints, with no
// parsing of help text. It needs a Go toolchain; without one the generator is skipped.
// Defaults that depend on the machine (the user's config or cache directory) are rewritten to
// `<config dir>` or `<cache dir>` so the output is the same on every machine.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { goRun } from './lib/goRun.mjs';
import { code, pageHeader, table } from './lib/md.mjs';

export const id = 'fcdev';
export const needsGo = true;
const SRC = 'cmd/fcdev';
export const sources = [SRC];

const here = dirname(fileURLToPath(import.meta.url));

function portable(v) {
	return String(v)
		.replace(/^.*?(?:Library\/Application Support|\/\.config|AppData\/Roaming)\//, '<config dir>/')
		.replace(/^.*?(?:Library\/Caches|\/\.cache|AppData\/Local)\//, '<cache dir>/')
		.replace(/^\/(?:Users|home)\/[^/]+(?=\/|$)/, '~')
		.replace(/^[A-Za-z]:\\Users\\[^\\]+/, '~');
}

const defaultText = (f) => {
	if (f.type === 'bool') return f.default === 'false' ? '' : f.default;
	if (['stringSlice', 'stringArray'].includes(f.type)) return f.default === '[]' ? '' : portable(f.default);
	if (['int', 'int64', 'uint', 'uint16', 'float64'].includes(f.type)) return f.default === '0' ? '' : f.default;
	if (f.type === 'duration') return f.default === '0s' ? '' : f.default;
	return f.default === '' ? '' : portable(f.default);
};

function escapeLocalUrls(s) {
	return String(s).replace(/(^|[^`])(https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?[^\s,)'"]*)/g, '$1`$2`');
}

function flagTable(flags) {
	const rows = flags
		.filter((f) => !f.hidden)
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((f) => [
			code(`--${f.name}`) + (f.shorthand ? ` (${code(`-${f.shorthand}`)})` : ''),
			f.type === 'bool' ? 'bool' : f.type,
			defaultText(f) ? code(defaultText(f)) : '',
			escapeLocalUrls(f.usage),
		]);
	return table(['Flag', 'Type', 'Default', 'Description'], rows);
}

/** Code fence content for a block of help text. */
const fence = (t) => '```text\n' + t.replace(/\s+$/g, '') + '\n```\n';

export function generate({ platformDir, commit }) {
	const mainSrc = readFileSync(join(platformDir, SRC, 'main.go'), 'utf8');
	const anchor = 'if err := root.Execute()';
	if (!mainSrc.includes(anchor)) throw new Error(`fcdev: cannot find "${anchor}" in ${SRC}/main.go; update scripts/generate/fcdev.mjs`);
	const patched = mainSrc.replace(anchor, `zzDocsDump(root)\n\t${anchor}`);
	const dump = readFileSync(join(here, 'go/dump-fcdev.go.txt'), 'utf8');
	const raw = goRun(platformDir, { [`${SRC}/main.go`]: patched, [`${SRC}/zz_docs_dump.go`]: dump }, './cmd/fcdev', { FCDEV_DOCS_DUMP: '1' });
	const root = JSON.parse(raw.trim().split('\n').pop());
	root.use = 'fcdev';

	let count = 0;
	const sameFlags = (a, b) => JSON.stringify(a.flags ?? []) === JSON.stringify(b.flags ?? []);
	function render(c, path, depth) {
		count++;
		const name = path.join(' ');
		const h = '#'.repeat(Math.min(depth, 5));
		let out = `\n${h} ${name}\n\n`;
		if (c.short) out += `${c.short.replace(/\.+$/, '')}.\n\n`;
		out += fence(`${depth === 2 && path.length === 1 ? 'fcdev [flags]\nfcdev [command]' : c.use.includes(' ') || !c.commands?.length ? `${path.slice(0, -1).concat(c.use).join(' ')}${c.use.includes('[') ? '' : ' [flags]'}` : `${name} [command]`}`);
		if (c.deprecated) out += `\nDeprecated: ${c.deprecated}\n`;
		if (c.aliases?.length) out += `\nAliases: ${c.aliases.map((a) => code(a)).join(', ')}\n`;
		if (c.long && c.long.trim() !== c.short?.trim()) out += `\n${fence(c.long.trim())}`;
		if (c.example) out += `\nExamples:\n\n${fence(c.example.trim())}`;
		const flags = (c.flags ?? []).filter((f) => !f.hidden);
		if (flags.length) {
			if (path.length === 2 && path[1] === 'start' && sameFlags(c, root)) out += `\nFlags: the same as ${code('fcdev')} above.\n`;
			else out += `\n${flagTable(flags)}`;
		}
		if (c.commands?.length) {
			const visible = c.commands.filter((x) => !x.hidden);
			out += `\nSubcommands:\n\n${table(['Command', 'Description'], visible.map((x) => [code(`${name} ${x.use.split(' ')[0]}`), x.short]))}`;
			for (const sub of visible) out += render(sub, [...path, sub.use.split(' ')[0]], depth + 1);
		}
		return out;
	}
	const body = render(root, ['fcdev'], 2);

	const header = pageHeader({
		title: 'fcdev CLI',
		description: 'Every fcdev command and flag. Generated.',
		from: [SRC],
		generator: 'scripts/generate/fcdev.mjs',
		commit,
		counts: `(${count} commands, including the root.)`,
	});
	const intro = `\`fcdev\` is the developer binary: it runs the whole platform against an embedded Postgres, and it carries the client tools (functions, ingestion, the outbox poller, the MCP server). Running \`fcdev\` with no subcommand is the same as \`fcdev start\`. Every command accepts \`--help\`, and \`fcdev --version\` prints the version.

Defaults that depend on the machine are shown as \`<config dir>\` (the user's configuration directory) and \`<cache dir>\`. Environment variables that the commands read are in [Environment variables](/reference/environment/).
`;
	return [{ path: 'src/content/docs/reference/fcdev-cli.md', content: `${header}${intro}${body.trimEnd()}\n` }];
}
