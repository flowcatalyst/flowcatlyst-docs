// Runs the generators in scripts/generate/. Usage: pnpm generate [--check]
//
// Platform repository: FC_PLATFORM_DIR (default ../flowcatalyst-go, relative to this repository).
// A generator module exports:
//   id        short name
//   sources   paths in the platform repository it reads (all must exist, else the generator is skipped)
//   needsGo   true if it runs `go run` against the platform (skipped when no Go toolchain is on PATH)
//   prune     optional list of repo-relative directories it owns: generated pages in them
//             (front matter `generated: true`) that it no longer produces are deleted (or reported
//             by --check)
//   generate({ platformDir, commit }) -> string | [{ path, content }] | a promise of either
//   output    (single-file generators) the repo-relative path a returned string is written to
// sources.lock.json records the platform commit the committed output was generated from.
// With --check nothing is written; the command fails if regeneration would change a file
// (the sqlc-verify pattern, for CI).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generalise } from './generate/lib/generalise.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const platformDir = resolve(root, process.env.FC_PLATFORM_DIR ?? '../flowcatalyst-go');
const check = process.argv.includes('--check');

if (!existsSync(platformDir)) {
	console.error(`generate: platform repository not found at ${platformDir}. Set FC_PLATFORM_DIR.`);
	process.exit(1);
}

const git = (...args) => execFileSync('git', ['-C', platformDir, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short=12', 'HEAD');

const hasGo = (() => {
	try {
		execFileSync('go', ['version'], { stdio: 'ignore' });
		return true;
	} catch {
		return false;
	}
})();

const generators = ['env', 'openapi', 'permissions', 'events', 'fcdev', 'metrics', 'mcp'];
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
let dirty = false;
const ran = [];
const skipped = [];
for (const name of generators) {
	const mod = await import(`./generate/${name}.mjs`);
	if (mod.enabled === false) {
		skipped.push(`${mod.id} (not implemented)`);
		continue;
	}
	const sources = mod.sources ?? [];
	const missing = sources.filter((s) => !existsSync(join(platformDir, s)));
	if (missing.length) {
		console.log(`generate: ${mod.id} skipped: not in the platform repository at ${platformDir}: ${missing.join(', ')}`);
		skipped.push(mod.id);
		continue;
	}
	if (mod.needsGo && !hasGo) {
		console.log(`generate: ${mod.id} skipped: it needs a Go toolchain (\`go\` was not found on PATH); committed output left as is`);
		skipped.push(mod.id);
		continue;
	}
	if (sources.length && git('status', '--porcelain', '--', ...sources) !== '') {
		dirty = true;
		console.warn(`generate: warning: ${mod.id}: a source file has uncommitted changes; the recorded commit does not describe it exactly.`);
	}
	const result = await mod.generate({ platformDir, commit });
	const files = (typeof result === 'string' ? [{ path: mod.output, content: result }] : result).map((f) => ({ ...f, content: generalise(f.content) }));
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
	ran.push(`${mod.id} (${files.length} file${files.length === 1 ? '' : 's'})`);
}
console.log(`generate: ${check ? 'checked' : 'wrote'} ${ran.join(', ')} (platform ${commit})`);
if (skipped.length) console.log(`generate: skipped ${skipped.join(', ')}`);
if (check) {
	if (drift) process.exit(1);
	console.log('generate: all generated files are up to date');
} else {
	lock.platform = { repo: 'flowcatalyst-go', commit, ...(dirty ? { uncommittedChanges: true } : {}) };
	writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
}
