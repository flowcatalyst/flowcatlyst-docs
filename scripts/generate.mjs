// Runs the generators in scripts/generate/. Usage: pnpm generate [--check] [--only id,...]
//
// Repositories:
//   FC_PLATFORM_DIR  (default ../flowcatalyst-go, relative to this repository)
//   FC_FRAMEWORK_DIR (default ../flowcatalyst-framework, relative to this repository)
// A generator module exports:
//   id        short name
//   repo      'platform' (default) | 'framework'  (or `repos: ['platform', 'framework']` for multi-repo)
//   sources   paths in its source repository it reads (all must exist, else the generator is skipped);
//             for multi-repo generators, an object `{ platform: [...], framework: [...] }`
//   needsGo   true if it runs `go run` against the platform (skipped when no Go toolchain is on PATH)
//   prune     optional list of repo-relative directories it owns: generated pages in them
//             (front matter `generated: true`) that it no longer produces are deleted (or reported
//             by --check)
//   generate({ platformDir, frameworkDir, commit, commits }) -> string | [{ path, content, raw? }] | a promise of either
//   output    (single-file generators) the repo-relative path a returned string is written to
// sources.lock.json records the repository commits the committed output was generated from.
// With --check nothing is written; the command fails if regeneration would change a file
// (the sqlc-verify pattern, for CI).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generalise } from './generate/lib/generalise.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const platformDir = resolve(root, process.env.FC_PLATFORM_DIR ?? '../flowcatalyst-go');
const frameworkDir = resolve(root, process.env.FC_FRAMEWORK_DIR ?? '../flowcatalyst-framework');
const check = process.argv.includes('--check');
const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx >= 0 && process.argv[onlyIdx + 1]
	? new Set(process.argv[onlyIdx + 1].split(',').map((s) => s.trim()).filter(Boolean))
	: null;

const gitIn = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();

const repoMeta = {
	platform: existsSync(platformDir)
		? { dir: platformDir, name: 'flowcatalyst-go', env: 'FC_PLATFORM_DIR', commit: gitIn(platformDir, 'rev-parse', '--short=12', 'HEAD'), dirty: false, ran: false }
		: null,
	framework: existsSync(frameworkDir)
		? { dir: frameworkDir, name: 'flowcatalyst-framework', env: 'FC_FRAMEWORK_DIR', commit: gitIn(frameworkDir, 'rev-parse', '--short=12', 'HEAD'), dirty: false, ran: false }
		: null,
};

if (!repoMeta.platform && !repoMeta.framework) {
	console.error(`generate: neither platform (${platformDir}) nor framework (${frameworkDir}) repository found.`);
	process.exit(1);
}

const hasGo = (() => {
	try {
		execFileSync('go', ['version'], { stdio: 'ignore' });
		return true;
	} catch {
		return false;
	}
})();

const generators = ['env', 'openapi', 'permissions', 'events', 'fcdev', 'metrics', 'mcp', 'ui-kit', 'versions', 'specs'];
const lockPath = join(root, 'sources.lock.json');
const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf8')) : {};

const walkGenerated = (dir) => {
	if (!existsSync(dir)) return [];
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const p = join(dir, e.name);
		if (e.isDirectory()) return walkGenerated(p);
		if (!/\.mdx?$/.test(e.name)) return [];
		return /^generated: true$/m.test(/^---\n([\s\S]*?)\n---/.exec(readFileSync(p, 'utf8'))?.[1] ?? '') ? [p] : [];
	});
};

let drift = 0;
const ran = [];
const skipped = [];
for (const name of generators) {
	if (only && !only.has(name)) continue;
	const mod = await import(`./generate/${name}.mjs`);
	if (mod.enabled === false) {
		skipped.push(`${mod.id} (not implemented)`);
		continue;
	}
	const repoKeys = mod.repos ?? [mod.repo ?? 'platform'];
	const missingRepo = repoKeys.find((k) => !repoMeta[k]);
	if (missingRepo) {
		console.log(`generate: ${mod.id} skipped: ${missingRepo} repository not found`);
		skipped.push(mod.id);
		continue;
	}
	let missingSources = false;
	for (const repoKey of repoKeys) {
		const meta = repoMeta[repoKey];
		const repoSources = Array.isArray(mod.sources) ? mod.sources : (mod.sources?.[repoKey] ?? []);
		const missing = repoSources.filter((s) => !existsSync(join(meta.dir, s)));
		if (missing.length) {
			console.log(`generate: ${mod.id} skipped: not in ${meta.name} at ${meta.dir}: ${missing.join(', ')}`);
			missingSources = true;
			break;
		}
	}
	if (missingSources) {
		skipped.push(mod.id);
		continue;
	}
	if (mod.needsGo && !hasGo) {
		console.log(`generate: ${mod.id} skipped: it needs a Go toolchain (\`go\` was not found on PATH); committed output left as is`);
		skipped.push(mod.id);
		continue;
	}
	for (const repoKey of repoKeys) {
		const meta = repoMeta[repoKey];
		const repoSources = Array.isArray(mod.sources) ? mod.sources : (mod.sources?.[repoKey] ?? []);
		if (repoSources.length && gitIn(meta.dir, 'status', '--porcelain', '--', ...repoSources) !== '') {
			meta.dirty = true;
			console.warn(`generate: warning: ${mod.id}: a source file has uncommitted changes; the recorded commit does not describe it exactly.`);
		}
	}
	const primaryMeta = repoMeta[repoKeys[0]];
	const commits = Object.fromEntries(repoKeys.map((k) => [k, repoMeta[k].commit]));
	const result = await mod.generate({ platformDir, frameworkDir, commit: primaryMeta.commit, commits });
	const files = (typeof result === 'string' ? [{ path: mod.output, content: result }] : result).map((f) => ({
		...f,
		content: f.raw ? f.content : generalise(f.content),
	}));
	const produced = new Set(files.map((f) => join(root, f.path)));
	for (const f of files) {
		const file = join(root, f.path);
		const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
		if (check) {
			if (current !== f.content) {
				console.error(`generate: ${f.path} is out of date`);
				drift++;
			}
			continue;
		}
		if (current === f.content) continue;
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, f.content);
	}
	for (const dir of mod.prune ?? []) {
		for (const stale of walkGenerated(join(root, dir))) {
			if (produced.has(stale)) continue;
			const rel = stale.slice(root.length + 1);
			if (check) {
				console.error(`generate: ${rel} is no longer generated (stale)`);
				drift++;
			} else {
				rmSync(stale);
				console.log(`generate: removed stale ${rel}`);
			}
		}
	}
	for (const repoKey of repoKeys) repoMeta[repoKey].ran = true;
	ran.push(`${mod.id} (${files.length} file${files.length === 1 ? '' : 's'})`);
}
const commitSummary = Object.entries(repoMeta)
	.filter(([, m]) => m?.ran)
	.map(([k, m]) => `${k} ${m.commit}`)
	.join(', ');
console.log(`generate: ${check ? 'checked' : 'wrote'} ${ran.join(', ')}${commitSummary ? ` (${commitSummary})` : ''}`);
if (skipped.length) console.log(`generate: skipped ${skipped.join(', ')}`);
if (check) {
	if (drift) process.exit(1);
	console.log('generate: all generated files are up to date');
} else {
	for (const [k, m] of Object.entries(repoMeta)) {
		if (!m?.ran) continue;
		lock[k] = { repo: m.name, commit: m.commit, ...(m.dirty ? { uncommittedChanges: true } : {}) };
	}
	writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
}
