// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';
import mermaid from 'astro-mermaid';
import vue from '@astrojs/vue';
import { buildSidebar, unplaced } from './src/nav.mjs';

const lost = unplaced();
if (lost.length) throw new Error(`These pages of the site map are in no sidebar (src/nav.mjs): ${lost.join(', ')}`);

// https://astro.build/config
export default defineConfig({
	site: process.env.SITE_URL ?? 'https://docs.flowcatalyst.tech',
	// The framed gallery page is gone: the gallery is a page of its own.
	redirects: { '/framework/ui/gallery': '/ui-kit-gallery/index.html' },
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
			customCss: [
				'@fontsource-variable/hanken-grotesk',
				'@fontsource-variable/space-grotesk',
				'@fontsource-variable/jetbrains-mono',
				'./src/styles/custom.css',
				'./src/styles/redesign.css',
			],
			// The navigation is src/nav.mjs: the header and the sidebar of each page come from it.
			routeMiddleware: './src/routeData.ts',
			components: {
				Header: './src/components/overrides/Header.astro',
				Sidebar: './src/components/overrides/Sidebar.astro',
				ThemeSelect: './src/components/overrides/ThemeSelect.astro',
				PageTitle: './src/components/overrides/PageTitle.astro',
				MarkdownContent: './src/components/overrides/MarkdownContent.astro',
			},
			// Code blocks are navy in both themes, with one highlighting theme.
			expressiveCode: {
				themes: ['night-owl'],
				useStarlightUiThemeColors: false,
				styleOverrides: {
					borderRadius: '0.625rem',
					borderColor: 'var(--fc-code-line)',
					codeBackground: 'var(--fc-code-bg)',
					codeFontFamily: 'var(--sl-font-mono)',
					codeFontSize: '0.8125rem',
					codeLineHeight: '1.9',
					codePaddingBlock: '0',
					codePaddingInline: '1.25rem',
					uiFontFamily: 'var(--sl-font-mono)',
					frames: {
						frameBoxShadowCssValue: 'none',
						editorBackground: 'var(--fc-code-bg)',
						terminalBackground: 'var(--fc-code-bg)',
						editorTabBarBackground: 'var(--fc-code-bg)',
						editorActiveTabBackground: 'var(--fc-code-bg)',
						terminalTitlebarBackground: 'var(--fc-code-bg)',
					},
				},
			},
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
