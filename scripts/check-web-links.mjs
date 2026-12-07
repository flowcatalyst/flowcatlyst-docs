// Verifies every https://docs.flowcatalyst.tech/... link in ../flowcatalyst-web
// (index.html and redirects.txt) resolves to a built file in dist/.
//
// Usage:
//   node scripts/check-web-links.mjs [--strict]
//
// Environment:
//   FC_WEB_DIR  (default ../flowcatalyst-web)
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { root } from './lib.mjs';

const strict = process.argv.includes('--strict');
const webDir = resolve(root, process.env.FC_WEB_DIR ?? '../flowcatalyst-web');
const distDir = join(root, 'dist');

if (!existsSync(webDir)) {
	const msg = `check-web-links: flowcatalyst-web not found at ${webDir}`;
	if (strict) {
		console.error(`error: ${msg}`);
		process.exit(1);
	}
	console.warn(`notice: ${msg} — skipping (pass --strict to fail)`);
	process.exit(0);
}

if (!existsSync(distDir)) {
	console.error(`check-web-links: ${distDir} not found — run \`pnpm build\` first`);
	process.exit(1);
}

/** Check whether a docs site URL path resolves to a built file in dist/. */
function resolvesInDist(rawPath) {
	const clean = rawPath.split('#')[0].split('?')[0];
	const trimmed = clean.replace(/^\/+/, '');
	if (!trimmed) {
		return existsSync(join(distDir, 'index.html'));
	}
	if (clean.endsWith('/')) {
		return existsSync(join(distDir, trimmed, 'index.html'));
	}
	const direct = join(distDir, trimmed);
	if (existsSync(direct) && statSync(direct).isFile()) return true;
	if (existsSync(join(distDir, trimmed, 'index.html'))) return true;
	if (existsSync(join(distDir, `${trimmed}.html`))) return true;
	return false;
}

const checks = [];

const indexPath = join(webDir, 'index.html');
if (existsSync(indexPath)) {
	const html = readFileSync(indexPath, 'utf8');
	const seen = new Set();
	for (const m of html.matchAll(/https:\/\/docs\.flowcatalyst\.tech([^\s"'<>)]*)/g)) {
		const urlPath = m[1] || '/';
		if (seen.has(urlPath)) continue;
		seen.add(urlPath);
		checks.push({ source: 'index.html', urlPath });
	}
} else if (strict) {
	console.error(`check-web-links: ${indexPath} not found`);
	process.exit(1);
}

const redirectsPath = join(webDir, 'redirects.txt');
if (existsSync(redirectsPath)) {
	const lines = readFileSync(redirectsPath, 'utf8').split('\n');
	lines.forEach((line, idx) => {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) return;
		const parts = trimmed.split(/\s+/);
		if (parts.length < 2) return;
		let target = parts[1];
		if (target.startsWith('https://docs.flowcatalyst.tech')) {
			target = target.slice('https://docs.flowcatalyst.tech'.length) || '/';
		}
		if (!target.startsWith('/')) return;
		checks.push({ source: `redirects.txt:${idx + 1}`, urlPath: target });
	});
} else if (strict) {
	console.error(`check-web-links: ${redirectsPath} not found`);
	process.exit(1);
}

const broken = checks.filter((c) => !resolvesInDist(c.urlPath));
if (broken.length > 0) {
	console.error(
		`check-web-links: ${broken.length} broken link(s) to docs.flowcatalyst.tech:\n` +
			broken.map((b) => `  - ${b.source} -> ${b.urlPath}`).join('\n'),
	);
	process.exit(1);
}

console.log(`check-web-links: ok (${checks.length} links across index.html and redirects.txt verified against dist/)`);
