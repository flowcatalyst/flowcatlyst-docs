import { defineCollection } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { z } from 'astro/zod';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema({
			extend: z.object({
				// Where the facts on this page come from (files, specs, code paths). Optional but
				// recommended; see WRITING.md.
				sources: z.array(z.string()).optional(),
				// Set by scripts/generate.mjs on generated pages.
				generated: z.boolean().optional(),
			}),
		}),
	}),
};
