/**
 * Content collections. Every entry is a Markdown file inside a language folder:
 *   src/content/<collection>/<lang>/<slug>.md
 * A translation is optional; pages fall back to the default language (see lib/content.ts).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const md = (base: string) => glob({ pattern: '**/*.md', base: `./src/content/${base}` });

const projects = defineCollection({
  loader: md('projects'),
  schema: ({ image }) => z.object({
    title: z.string(),
    year: z.number(),
    kind: z.string(),                       // shown as a label, e.g. "Web app"
    category: z.string(),                   // used by the filter on the projects page
    role: z.string(),
    stack: z.array(z.string()).default([]),
    summary: z.string(),
    cover: image().optional(),              // falls back to a `pnpm shots` screenshot, then to placeholder art
    live: z.url().optional(),      // the live site: "Visit the site" button, screenshot cover, live preview
    preview: z.boolean().default(true),     // false = never offer the interactive live preview
    model: z.string().optional(),           // a 3D model to spin, e.g. /models/foil.glb (file in public/models/); see docs/writing/3d-models.md
    // How the model is turned on its project card (and where the project page's viewer starts), in degrees:
    // turn = spin around the vertical axis, tilt = tip the top towards you. See docs/writing/3d-models.md
    modelAngle: z.object({ turn: z.number().default(54), tilt: z.number().default(26) }).default({ turn: 54, tilt: 26 }),
    client: z.string().optional(),
    services: z.array(z.string()).default([]),
    metrics: z.array(z.object({ value: z.union([z.string(), z.number()]), label: z.string() })).default([]),
    art: z.string().default('orbit'),       // placeholder art when there is no cover
    featured: z.boolean().default(false),   // featured projects show on the home page first
    order: z.number().default(100),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
    repo: z.string().optional(),            // a public GitHub repo (owner/name), shown at the top with showcase: repo
    // What fills the wide window at the top of the project page: site = the browser frame (live site, screenshot or
    // art), repo = the GitHub repo viewer (needs repo:), none = nothing. Anything else goes in the Markdown: ::site, ::repo.
    showcase: z.enum(['site', 'repo', 'none']).default('site'),
    // When it goes live: true (now), false (a draft, as new projects from the editor start) or a day, e.g. 2027-01-05.
    // Until then it shows in `pnpm dev` only. Leave it out = true. (The old draft: true still works.)
    published: z.union([z.boolean(), z.coerce.date()]).optional(),
    draft: z.boolean().default(false),
  }),
});

const experience = defineCollection({
  loader: md('experience'),
  schema: z.object({
    company: z.string(),
    role: z.string(),
    location: z.string().optional(),
    start: z.coerce.string(),               // "2023" or "2023-04"
    end: z.coerce.string().optional(),      // leave out for "now"
    tags: z.array(z.string()).default([]),
  }),
});

const education = defineCollection({
  loader: md('education'),
  schema: z.object({
    title: z.string(),                      // degree or certificate name
    institution: z.string(),
    kind: z.enum(['degree', 'exchange', 'certificate', 'course']).default('degree'),
    start: z.coerce.string().optional(),
    end: z.coerce.string(),
    grade: z.string().optional(),
    highlight: z.string().optional(),       // the one line that shows on the home page
    courses: z.array(z.string()).default([]), // relevant courses, shown as chips
    url: z.string().optional(),             // certificates: link to verify the credential
    expires: z.coerce.string().optional(),  // certificates: when it runs out ("2027" or "2027-02"); end is when it was attained
    featured: z.boolean().default(false),   // featured entries are the ones on the home page
    order: z.number().default(100),
  }),
});

const pages = defineCollection({
  loader: md('pages'),
  schema: z.object({ title: z.string(), description: z.string().optional(), lead: z.string().optional() }),
});

const legal = defineCollection({
  loader: md('legal'),
  schema: z.object({ title: z.string(), order: z.number().default(0) }),
});

// Blog posts: src/content/blog/<lang>/<slug>.md, or a folder per post (<slug>/index.md) with its images beside it.
// Either way the slug is the file or folder name: /<lang>/blog/<slug>/. "newest" is taken by /blog/newest.
const blog = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/blog',
    generateId: ({ entry }) => entry.replace(/\\/g, '/').replace(/\.md$/, '').replace(/\/index$/, '').toLowerCase(),
  }),
  schema: ({ image }) => z.object({
    title: z.string(),
    date: z.coerce.date(),                  // publish date, e.g. 2026-11-20; newest first, and /blog/newest shows the latest
    updated: z.coerce.date().optional(),
    summary: z.string(),                    // one or two lines, on the blog page and in link previews
    // What goes at the top of the post, under the title. Set one: the first of these that's set is used.
    cover: image().optional(),              // an image: ./images/cover.jpg beside the Markdown file (also on the post's card)
    coverAlt: z.string().default(''),
    coverFocus: z.string().optional(),      // the spot to keep in view when the cover is cropped: "top", "center 30%", "40% 60%" (x y)
    model: z.string().optional(),           // a 3D model to drag and spin, e.g. /models/foil.glb (file in public/models/)
    modelAngle: z.object({ turn: z.number().default(54), tilt: z.number().default(26) }).default({ turn: 54, tilt: 26 }),
    live: z.url().optional(),               // a website, in the browser frame (loads the real site when it allows it)
    preview: z.boolean().default(true),     // false = never load the real site, just the frame
    repo: z.string().optional(),            // a public GitHub repo (owner/name), in the repo viewer
    tags: z.array(z.string()).default([]),  // used by the filter on the blog page
    // When it goes live: true (now), false (a draft), date (on the post's date) or a day, e.g. 2027-01-05. Until then
    // it shows in `pnpm dev` only. A scheduled post appears at the first build on or after its day (the site rebuilds
    // daily). Leave it out = true. (The old draft: true still works and means published: false.)
    published: z.union([z.boolean(), z.literal('date'), z.coerce.date()]).optional(),
    draft: z.boolean().default(false),
  }),
});

// The site's own documentation, shown at /<lang>/backend/docs/ (with the brand kit at /<lang>/backend/brandkit/):
//   docs/README.md → the docs home · docs/<folder>/<name>.md → /docs/<folder>/<name>/ · README.md → /docs/overview/
// No frontmatter needed: the title is the file's first `# Heading`.
const docs = defineCollection({
  loader: glob({
    pattern: ['README.md', 'docs/**/*.md'],
    base: '.',
    generateId: ({ entry }) => {
      const e = entry.replace(/\\/g, '/');
      return e === 'README.md' ? 'overview' : e === 'docs/README.md' ? 'index' : e.replace(/^docs\//, '').replace(/\.md$/, '').toLowerCase();
    },
  }),
  schema: z.object({}).passthrough(),
});

export const collections = { projects, experience, education, pages, legal, blog, docs };
