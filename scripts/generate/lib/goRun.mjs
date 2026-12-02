// Run a throwaway Go program against the platform repository without writing to it.
// The Go toolchain's `-overlay` flag overlays files onto the module in memory, so the platform
// checkout stays untouched: `go run` compiles the overlaid files and prints to stdout.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * @param {string} platformDir
 * @param {Record<string,string>} files platform-relative path -> file content (new or replacing)
 * @param {string} pkg package to run, e.g. ./cmd/zzdocsdump
 * @param {Record<string,string>} env extra environment
 */
export function goRun(platformDir, files, pkg, env = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'fc-docs-gen-'));
	try {
		const replace = {};
		let n = 0;
		for (const [rel, content] of Object.entries(files)) {
			const src = join(dir, `f${n++}.go`);
			writeFileSync(src, content);
			replace[join(platformDir, rel)] = src;
		}
		const overlay = join(dir, 'overlay.json');
		writeFileSync(overlay, JSON.stringify({ Replace: replace }));
		// The output must not depend on the caller's environment: drop FlowCatalyst variables.
		const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FC_|FCDEV_|DATABASE_URL|AWS_)/.test(k)));
		return execFileSync('go', ['-C', platformDir, 'run', '-overlay', overlay, pkg], {
			encoding: 'utf8',
			maxBuffer: 256 * 1024 * 1024,
			env: { ...clean, ...env },
			stdio: ['ignore', 'pipe', 'pipe'],
		});
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
