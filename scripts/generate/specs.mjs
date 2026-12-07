// Generator: mirrors normative framework contracts from ../flowcatalyst-framework/docs/contracts/*.md
// into src/content/docs/framework/specs/*.md.
//
// Reads:
//   docs/contracts/*.md (excluding README.md)
//
// Writes:
//   src/content/docs/framework/specs/<slug>.md
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const id = 'specs';
export const repo = 'framework';
export const sources = ['docs/contracts'];
export const prune = ['src/content/docs/framework/specs'];

// Framework contracts whose framework halves are built across Go/Java/Rust while the
// platform-side service ships in the next platform release.
const PLATFORM_PENDING = new Set(['mail.md', 'metering.md', 'document-links.md']);

const ACRONYM_START = /^(HTTP|MCP|SPA|OpenAPI|Go|Rust|FlowCatalyst|SQL|UI|ID|TSID|OIDC)\b/;

function sentenceCase(s) {
	if (!s) return s;
	if (ACRONYM_START.test(s)) return s;
	return s[0].toUpperCase() + s.slice(1);
}

function lowerFirstForDesc(s) {
	if (!s) return s;
	if (ACRONYM_START.test(s)) return s;
	return s[0].toLowerCase() + s.slice(1);
}

/** Extract clean Starlight title from a contract's H1 heading (or fallback to filename). */
function extractTitle(headingLine, slug) {
	if (!headingLine || !headingLine.startsWith('# ')) {
		return sentenceCase(slug.replace(/-/g, ' '));
	}
	let raw = headingLine.slice(2).trim();
	raw = raw.replace(/^Contract:\s*/i, '');
	// Strip internal milestone suffixes like `(M1)`, `(M4a, M4b)`, `(MA item 5)`, `(M5, first slice)`.
	raw = raw.replace(/\s*\((?:M[0-9A-Za-z]+(?:[,\s]+(?:first slice|M[0-9A-Za-z]+))*|MA items?\s+[0-9]+(?:\s+and\s+[0-9]+)?)\)\s*$/, '');
	return sentenceCase(raw.trim());
}

/**
 * Rewrite relative markdown links in prose only (skipping fenced code blocks and inline code spans):
 * - Sibling contract links (`foo.md`, `foo.md#sec`) -> `/framework/specs/foo/` (with `#sec`)
 * - Other relative links (`../...`, etc.) -> keep link label, drop the broken relative link
 * - Absolute URLs (`http(s)://`, `mailto:`, `/`, `#`) -> preserved as-is
 */
function rewriteLinks(markdown, siblingSlugs) {
	const rewriteProseSegment = (seg) =>
		seg.replace(/(?<!!)\[([^\]]+)\]\(([^)]+)\)/g, (full, label, target) => {
			const trimmed = target.trim();
			if (/^(?:https?:|mailto:|#|\/)/i.test(trimmed)) return full;
			const sib = /^([a-z0-9-]+)\.md(#[^\s)]+)?$/i.exec(trimmed);
			if (sib && siblingSlugs.has(sib[1])) {
				return `[${label}](/framework/specs/${sib[1]}/${sib[2] ?? ''})`;
			}
			// Relative link pointing outside docs/contracts/ (internal framework design notes):
			// keep the label so Starlight's link validator never sees a broken relative path.
			return label;
		});

	const rewriteLineOutsideInlineCode = (line) => {
		// Split by inline code spans (`...` or ``...``) while preserving them verbatim.
		const parts = line.split(/(`+[^`\n]*`+)/g);
		return parts.map((part, idx) => (idx % 2 === 1 ? part : rewriteProseSegment(part))).join('');
	};

	const lines = markdown.split('\n');
	const out = [];
	let inFence = false;
	let fenceChar = '';
	let fenceLen = 0;

	for (const line of lines) {
		const fenceMatch = /^\s*(`{3,}|~{3,})/.exec(line);
		if (fenceMatch) {
			const seq = fenceMatch[1];
			if (!inFence) {
				inFence = true;
				fenceChar = seq[0];
				fenceLen = seq.length;
			} else if (seq[0] === fenceChar && seq.length >= fenceLen && /^\s*(`{3,}|~{3,})\s*$/.test(line)) {
				inFence = false;
			}
			out.push(line);
			continue;
		}
		out.push(inFence ? line : rewriteLineOutsideInlineCode(line));
	}

	return out.join('\n');
}

export function generate({ frameworkDir }) {
	const contractsDir = join(frameworkDir, 'docs/contracts');
	const contractFiles = readdirSync(contractsDir)
		.filter((f) => f.endsWith('.md') && f !== 'README.md')
		.sort();

	const siblingSlugs = new Set(contractFiles.map((f) => f.slice(0, -'.md'.length)));

	return contractFiles.map((filename) => {
		const slug = filename.slice(0, -'.md'.length);
		const raw = readFileSync(join(contractsDir, filename), 'utf8').replace(/\r\n/g, '\n');
		const lines = raw.split('\n');

		const hasH1 = lines[0]?.startsWith('# ');
		const title = extractTitle(hasH1 ? lines[0] : '', slug);
		const description = `Normative contract: ${lowerFirstForDesc(title)}.`;

		const bodyLines = hasH1 ? lines.slice(1) : lines;
		const body = rewriteLinks(bodyLines.join('\n'), siblingSlugs)
			.replace(/\bintegral values\b/g, 'whole-number values')
			.trim();

		const pendingNote = PLATFORM_PENDING.has(filename)
			? `\n:::note[Framework contract — platform side pending]\nThe framework half of this contract is built across Go, Java, and Rust. The platform half ships with the next platform release.\n:::\n`
			: '';

		const content = `---
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
sources:
  - ${JSON.stringify(`fw:docs/contracts/${filename}`)}
generated: true
---

:::note[Source]
This page mirrors the framework contract \`docs/contracts/${filename}\` and is normative. Requirement wording (MUST, SHOULD, MAY) is as in the source. Java names are given where the shape matters; the rules are language-neutral.
:::
${pendingNote}
${body}
`;

		return {
			path: `src/content/docs/framework/specs/${filename}`,
			content,
		};
	});
}
