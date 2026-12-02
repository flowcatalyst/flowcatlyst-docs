// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import mermaid from 'astro-mermaid';
import vue from '@astrojs/vue';
import { buildSidebar } from './src/site-map.mjs';

// https://astro.build/config
export default defineConfig({
	site: process.env.SITE_URL ?? 'https://docs.flowcatalyst.tech',
	integrations: [
		// Must come before Starlight so its remark plugin sees code fences first.
		mermaid({ theme: 'neutral', autoTheme: true }),
		starlight({
			title: 'FlowCatalyst',
			description: 'Documentation for the FlowCatalyst platform, its SDKs and its application frameworks.',
			logo: {
				light: './src/assets/logo-light.svg',
				dark: './src/assets/logo-dark.svg',
				replacesTitle: true,
			},
			favicon: '/favicon.svg',
			social: [
				{ icon: 'external', label: 'flowcatalyst.tech', href: 'https://flowcatalyst.tech' },
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/flowcatalyst/flowcatalyst' },
			],
			// Edit links are off until the source repository is public.
			// editLink: { baseUrl: 'https://github.com/flowcatalyst/flowcatalyst-docs/edit/main/' },
			lastUpdated: true,
			customCss: ['./src/styles/custom.css'],
			plugins: [
				starlightLinksValidator({
					errorOnRelativeLinks: false,
					errorOnInvalidHashes: true,
				}),
			],
			sidebar: buildSidebar(),
		}),
		vue(),
	],
});
