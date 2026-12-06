#!/usr/bin/env node
// Generates public/llms.txt (full site index per llmstxt.org) and
// public/llms-framework.txt (clean Markdown bundle of the framework reader pages)
// directly from src/site-map.mjs and src/content/docs/.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sections } from '../src/site-map.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const docsDir = path.join(root, 'src', 'content', 'docs');
const publicDir = path.join(root, 'public');
const siteUrl = (process.env.SITE_URL ?? 'https://docs.flowcatalyst.tech').replace(/\/$/, '');

function resolveDocFile(slug) {
	for (const rel of [`${slug}.mdx`, `${slug}.md`, `${slug}/index.mdx`, `${slug}/index.md`]) {
		const full = path.join(docsDir, rel);
		if (fs.existsSync(full)) return full;
	}
	return null;
}

function parseFrontmatter(raw) {
	const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
	if (!m) return { title: '', description: '', body: raw };
	const fm = m[1];
	const body = m[2];
	const pick = (key) => {
		const line = fm.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
		if (!line) return '';
		return line[1].trim().replace(/^["']|["']$/g, '');
	};
	return { title: pick('title'), description: pick('description'), body };
}

function cleanMdxForLlm(body) {
	return body
		.replace(/^import\s+.+;?\s*$/gm, '')
		.replace(/<\/?(?:LangTabs|CloudTabs)[^>]*>/g, '')
		.replace(/<TabItem\s+label="([^"]+)"[^>]*>/g, '\n#### $1\n')
		.replace(/<\/TabItem>/g, '')
		.replace(/<(?:KitDemo|KitGalleryFrame)\b[\s\S]*?\/>/g, '')
		.replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

function flattenItems(items, out = []) {
	for (const item of items) {
		if (item.items) {
			flattenItems(item.items, out);
		} else if (item.slug) {
			out.push(item);
		}
	}
	return out;
}

fs.mkdirSync(publicDir, { recursive: true });

// 1. Build public/llms.txt
const indexLines = [
	'# FlowCatalyst Documentation',
	'',
	'> Documentation for the FlowCatalyst event & identity platform, its SDKs, and its Go and Java application frameworks.',
	'',
	`- Framework reader bundle (all Go/Java framework guides in one file): ${siteUrl}/llms-framework.txt`,
	'',
];

for (const section of sections) {
	indexLines.push(`## ${section.label}`, '');
	const entries = flattenItems(section.items);
	for (const entry of entries) {
		const file = resolveDocFile(entry.slug);
		if (!file) continue;
		const { title, description } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
		const label = title || entry.title || entry.slug;
		const url = `${siteUrl}/${entry.slug}/`;
		const desc = description || entry.purpose || '';
		indexLines.push(desc ? `- [${label}](${url}): ${desc}` : `- [${label}](${url})`);
	}
	indexLines.push('');
}

fs.writeFileSync(path.join(publicDir, 'llms.txt'), `${indexLines.join('\n').trim()}\n`, 'utf8');

// 2. Build public/llms-framework.txt (all Application framework reader pages, excluding specs/)
const fwSection = sections.find((s) => s.dir === 'framework');
const bundleParts = [
	'# FlowCatalyst Application Framework (Go & Java)',
	'',
	`> Complete reader documentation for the FlowCatalyst application framework. Generated from ${siteUrl}/framework/.`,
	'',
];

if (fwSection) {
	for (const entry of flattenItems(fwSection.items)) {
		if (entry.slug.startsWith('framework/specs/')) continue;
		const file = resolveDocFile(entry.slug);
		if (!file) continue;
		const { title, description, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
		const heading = title || entry.title || entry.slug;
		bundleParts.push(
			`---`,
			'',
			`## ${heading}`,
			`Source: ${siteUrl}/${entry.slug}/`,
			description ? `> ${description}` : '',
			'',
			cleanMdxForLlm(body),
			'',
		);
	}
}

fs.writeFileSync(
	path.join(publicDir, 'llms-framework.txt'),
	`${bundleParts.filter((x) => x !== undefined).join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`,
	'utf8',
);

console.log('Generated public/llms.txt and public/llms-framework.txt');
