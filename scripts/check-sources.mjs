// Verifies `sources:` front-matter paths against the sibling platform and framework repositories,
// and optionally prints a markdown staleness report comparing doc commit timestamps against source
// commit timestamps.
//
// Usage:
//   node scripts/check-sources.mjs [--strict] [--report]
//
// Environment:
//   FC_PLATFORM_DIR   (default ../flowcatalyst-go)
//   FC_FRAMEWORK_DIR  (default ../flowcatalyst-framework)
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { read, rel, root, splitFrontMatter, walk } from './lib.mjs';

const strict = process.argv.includes('--strict');
const report = process.argv.includes('--report');

const repos = {
	go: {
		label: 'flowcatalyst-go',
		dir: resolve(root, process.env.FC_PLATFORM_DIR ?? '../flowcatalyst-go'),
	},
	fw: {
		label: 'flowcatalyst-framework',
		dir: resolve(root, process.env.FC_FRAMEWORK_DIR ?? '../flowcatalyst-framework'),
	},
};

for (const [key, r] of Object.entries(repos)) {
	r.present = existsSync(r.dir);
	if (!r.present) {
		const msg = `check-sources: ${r.label} not found at ${r.dir} (${key}: entries)`;
		if (strict) {
			console.error(`error: ${msg}`);
			process.exit(1);
		}
		console.warn(`notice: ${msg} — skipping ${key}: checks (pass --strict to fail)`);
	}
}

/** Parse YAML list items under `sources:` from front matter. */
function parseSources(fm) {
	const m = /^sources:\s*\n((?:[ \t]+-[ \t]+.*\n?)*)/m.exec(fm);
	if (!m) return [];
	const out = [];
	for (const line of m[1].split('\n')) {
		const lm = /^[ \t]+-[ \t]+(.*)$/.exec(line);
		if (!lm) continue;
		let val = lm[1].trim();
		if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
			val = val.slice(1, -1);
		}
		if (val) out.push(val);
	}
	return out;
}

/** Expand simple `{a,b}` brace groups in a path pattern. */
function expandBraces(pattern) {
	const m = /\{([^{}]+)\}/.exec(pattern);
	if (!m) return [pattern];
	return m[1]
		.split(',')
		.flatMap((part) => expandBraces(pattern.slice(0, m.index) + part + pattern.slice(m.index + m[0].length)));
}

/** Return matching repo-relative paths for a literal path or simple `*` / `{a,b}` glob. */
function resolveMatches(baseDir, pattern) {
	const cleaned = pattern.replace(/\/+$/, '');
	const matches = [];
	for (const pat of expandBraces(cleaned)) {
		if (!pat.includes('*')) {
			if (existsSync(join(baseDir, pat))) matches.push(pat);
			continue;
		}
		const segs = pat.split('/').filter(Boolean);
		const walkSegs = (dir, relParts, idx) => {
			if (idx === segs.length) {
				matches.push(relParts.join('/'));
				return;
			}
			const seg = segs[idx];
			if (!seg.includes('*')) {
				const next = join(dir, seg);
				if (existsSync(next)) walkSegs(next, [...relParts, seg], idx + 1);
				return;
			}
			if (!existsSync(dir) || !statSync(dir).isDirectory()) return;
			const re = new RegExp('^' + seg.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
			for (const entry of readdirSync(dir)) {
				if (re.test(entry)) walkSegs(join(dir, entry), [...relParts, entry], idx + 1);
			}
		};
		walkSegs(baseDir, [], 0);
	}
	return matches;
}

/**
 * Extract `{ prefix, path }` from a `sources:` entry, or null for non-repo / free-text entries.
 * Free-text entries have whitespace immediately after `go:` or `fw:` (e.g. `fw: git tags ...`).
 */
function parseRepoSource(raw) {
	const m = /^(go|fw):(.*)$/.exec(raw);
	if (!m) return null;
	const [, prefix, rest] = m;
	if (!rest || /^\s/.test(rest)) return null;
	// Strip trailing parenthetical annotations like ` (sections 1 to 3)`.
	const withoutNote = rest.replace(/\s+\([^)]*\)\s*$/, '').trim();
	// Primary path sits before any `;`, `,`, or whitespace.
	const primary = withoutNote.split(/[;,\s]/)[0].trim();
	if (!primary) return null;
	return { prefix, path: primary };
}

const docsDir = join(root, 'src/content/docs');
const files = walk(docsDir, ['.md', '.mdx']).sort();

const errors = [];
const pageSources = [];
let checkedCount = 0;
let skippedFreeText = 0;

for (const file of files) {
	const { fm } = splitFrontMatter(read(file));
	const entries = parseSources(fm);
	const resolvedForPage = [];

	for (const raw of entries) {
		if (/^(go|fw):\s/.test(raw)) {
			skippedFreeText++;
			continue;
		}
		const parsed = parseRepoSource(raw);
		if (!parsed) continue;
		const repo = repos[parsed.prefix];
		if (!repo.present) continue;

		checkedCount++;
		const matches = resolveMatches(repo.dir, parsed.path);
		if (matches.length === 0) {
			errors.push(`${rel(file)}: missing ${parsed.prefix}:${parsed.path} (from "${raw}")`);
		} else {
			resolvedForPage.push({ prefix: parsed.prefix, pattern: parsed.path, matches });
		}
	}

	if (resolvedForPage.length > 0) {
		pageSources.push({ file, relPath: rel(file), sources: resolvedForPage });
	}
}

if (errors.length > 0) {
	console.error(`check-sources: ${errors.length} broken source path(s):\n${errors.map((e) => `  - ${e}`).join('\n')}`);
	process.exit(1);
}

const presentRepos = Object.values(repos)
	.filter((r) => r.present)
	.map((r) => r.label);
console.log(
	`check-sources: ok (${checkedCount} paths verified across ${files.length} pages; ${skippedFreeText} free-text entries skipped; repos: ${presentRepos.join(', ') || 'none'})`,
);

if (report) {
	const gitTimestampCache = new Map();
	const gitLastCommitTs = (repoDir, targetPath) => {
		const key = `${repoDir}\0${targetPath}`;
		if (gitTimestampCache.has(key)) return gitTimestampCache.get(key);
		let ts = 0;
		try {
			const out = execFileSync('git', ['-C', repoDir, 'log', '-1', '--format=%ct', '--', targetPath], {
				encoding: 'utf8',
				stdio: ['ignore', 'pipe', 'ignore'],
			}).trim();
			ts = out ? Number.parseInt(out, 10) : 0;
		} catch {
			ts = 0;
		}
		gitTimestampCache.set(key, ts);
		return ts;
	};

	const fmtDate = (ts) => (ts ? new Date(ts * 1000).toISOString().slice(0, 10) : 'uncommitted');

	const stale = [];
	for (const page of pageSources) {
		const docTs = gitLastCommitTs(root, page.relPath);
		if (!docTs) continue; // Newly added, uncommitted page

		let newestTs = 0;
		let newestLabel = '';
		for (const src of page.sources) {
			const repoDir = repos[src.prefix].dir;
			for (const p of src.matches) {
				const ts = gitLastCommitTs(repoDir, p);
				if (ts > newestTs) {
					newestTs = ts;
					newestLabel = `${src.prefix}:${p}`;
				}
			}
		}

		if (newestTs > docTs) {
			const lagDays = Math.max(0, Math.round((newestTs - docTs) / 86400));
			stale.push({
				page: page.relPath.replace(/^src\/content\/docs\//, ''),
				docDate: fmtDate(docTs),
				srcDate: fmtDate(newestTs),
				lagDays,
				newestLabel,
				lagSeconds: newestTs - docTs,
			});
		}
	}

	stale.sort((a, b) => b.lagSeconds - a.lagSeconds);

	console.log('\n## Source freshness report\n');
	console.log(
		`Checked **${pageSources.length}** pages with repo-tracked \`sources:\`; **${stale.length}** page(s) have source commits newer than the doc's last commit.\n`,
	);
	if (stale.length > 0) {
		console.log('| Page | Doc updated | Source updated | Lag (days) | Newest source |');
		console.log('| --- | --- | --- | ---: | --- |');
		for (const row of stale) {
			console.log(`| \`${row.page}\` | ${row.docDate} | ${row.srcDate} | ${row.lagDays} | \`${row.newestLabel}\` |`);
		}
	}
}
