import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://sushanth0298.github.io/portfolio-/',
  base: '/portfolio-',
  title: 'Sushanth Suresh — Professor',
  integrations: [mdx(), sitemap()],
  // three.js is deliberately loaded as one deferred hero chunk.
  vite: { build: { chunkSizeWarningLimit: 800 } },
  markdown: {
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },
});
