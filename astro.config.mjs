// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { rehypeHeadingIds } from '@astrojs/markdown-remark';
import { remarkSiteTokens } from './src/lib/remark-site-tokens.mjs';
import { remarkSiteLinks, rehypeBlogDemote, rehypeBlogAnchors } from './src/lib/markdown-blog.mjs';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import remarkDirective from 'remark-directive';
import { remarkEmbeds } from './src/lib/embeds.mjs';
import { devEditor } from './src/dev/edit-plugin.mjs';

const site = parse(readFileSync(new URL('./src/config/site.yaml', import.meta.url), 'utf8'));
// A fingerprint of the Markdown plugins' code (see markdown below).
const pluginsVersion = createHash('sha1')
  .update(['embeds', 'images', 'frame', 'repos', 'markdown-blog', 'remark-site-tokens'].map((n) => readFileSync(new URL(`./src/lib/${n}.mjs`, import.meta.url), 'utf8')).join('\n'))
  .digest('hex').slice(0, 12);

// The GitHub repo, so links in the docs pages to files that aren't docs (e.g. src/config/site.yaml) open on GitHub.
let repo = '';
try { repo = execSync('git remote get-url origin', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/'); } catch {}

// @astrojs/sitemap always writes sitemap-index.xml plus sitemap-0.xml, sitemap-1.xml…
// This merges them into one plain /sitemap.xml (fine up to 50,000 pages) and removes the rest.
// /sitemap-index.xml redirects to it (public/_redirects) for anything that still asks for the old address.
/** @type {import('astro').AstroIntegration} */
const singleSitemap = {
  name: 'single-sitemap',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const out = fileURLToPath(dir);
      const parts = readdirSync(out).filter((f) => /^sitemap-\d+\.xml$/.test(f)).sort();
      if (!parts.length) return;
      const xml = parts.map((f) => readFileSync(out + f, 'utf8'));
      const open = xml[0].match(/^[\s\S]*?<urlset[^>]*>/)?.[0];
      if (!open) return;
      const urls = xml.map((x) => x.replace(/^[\s\S]*?<urlset[^>]*>/, '').replace(/<\/urlset>\s*$/, '')).join('');
      writeFileSync(out + 'sitemap.xml', `${open}${urls}</urlset>`);
      for (const f of [...parts, 'sitemap-index.xml']) rmSync(out + f, { force: true });
    },
  },
};

// Link preview cards: after the build, one 1200×630 PNG per page at /og/<path>.png with the page's name in the
// site's style (src/lib/og.mjs). Base.astro points og:image at it.
/** @type {import('astro').AstroIntegration} */
const ogCardsIntegration = {
  name: 'og-cards',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const { ogCards } = await import('./src/lib/og.mjs');
      const n = await ogCards(fileURLToPath(dir), { name: site.name, accent: site.theme.accent, url: site.url });
      logger.info(`${n} link preview cards`);
    },
  },
};

export default defineConfig({
  site: site.url,
  integrations: [
    react(),
    // /sitemap.xml (merged by singleSitemap below), linked from robots.txt. The root language redirect and the 404 aren't real pages.
    // The docs and the brand kit in them (/<lang>/docs/) are internal references, so they stay out too; /blog/newest is
    // a copy of the latest post, and /repos/ holds the code viewers' files.
    sitemap({
      filter: (page) => { const p = new URL(page).pathname; return p !== '/' && !p.startsWith('/404') && !/^\/[a-z]{2}\/(blog\/newest|docs|backend)\//.test(p) && !p.startsWith('/repos/'); },
      i18n: site.languages.length > 1
        ? { defaultLocale: site.languages[0], locales: Object.fromEntries(site.languages.map((/** @type {string} */ l) => [l, l])) }
        : undefined,
    }),
    singleSitemap, // must come after sitemap()
    ogCardsIntegration,
    // The editor at /<lang>/edit (data) and /<lang>/edit/content (Markdown): `pnpm dev` only, never in a build.
    devEditor(),
  ],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  // {{email}}, {{owner}}, {{address}}… in Markdown are filled from site.yaml at build time.
  // Blog posts and docs: links between .md files, heading levels, and a "#" link on each heading (src/lib/markdown-blog.mjs).
  // rehypeHeadingIds is listed so the ids exist before the anchors are added; Astro then doesn't add it again.
  markdown: {
    // remarkDirective + remarkEmbeds: ::site, ::repo, ::model, ::image, :::grid and framed code (src/lib/embeds.mjs).
    // `version` is a fingerprint of the plugins' own code: Astro keeps rendered Markdown until a file or the Markdown
    // settings change, so without it an edit to a plugin would leave old renders in place.
    remarkPlugins: [remarkDirective, remarkSiteTokens(site), remarkSiteLinks({ lang: site.languages[0], repo }), [remarkEmbeds, { version: pluginsVersion }]],
    rehypePlugins: [rehypeBlogDemote, rehypeHeadingIds, rehypeBlogAnchors],
  },
  vite: { plugins: [tailwindcss()] },
});
