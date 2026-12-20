/**
 * Loads and validates the YAML files in src/config. Everything the site needs to know about
 * you (name, languages, section order, activity data) comes through here, so a typo in a YAML
 * file fails the build with a readable message instead of rendering a broken page.
 */
import { parse } from 'yaml';
import { z } from 'astro/zod';
import siteRaw from '../config/site.yaml?raw';
import heroRaw from '../config/hero.yaml?raw';
import homeRaw from '../config/home.yaml?raw';
import activitiesRaw from '../config/activities.yaml?raw';
import resumeRaw from '../config/resume.yaml?raw';
import themesRaw from '../config/themes.yaml?raw';

const link = z.object({ label: z.string(), url: z.string() });

const siteSchema = z.object({
  name: z.string(),
  email: z.string(),
  url: z.string(),
  location: z.object({ city: z.string(), previous: z.string().default(''), region: z.string().default(''), country: z.string().default(''), timezone: z.string().default('auto') }),
  languages: z.array(z.string()).min(1),
  socials: z.array(link).default([]),
  github: z.object({
    username: z.string().default(''),
    // Link cards for the GitHub profile README: /github/<repo>-light.svg and -dark.svg (pages/github/).
    cards: z.array(z.object({ repo: z.string(), title: z.string().optional(), description: z.string().optional() })).default([]),
    // The profile README's intro and the heading over the cards (/github/intro-*.svg), and its row of link pills
    // (/github/link-<label>-*.svg), each pill its own image so each stays a link.
    intro: z.string().default(''),
    heading: z.string().default('Featured work'),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  }).default({ username: '', cards: [], intro: '', heading: 'Featured work', links: [] }),
  resume: z.object({ pdf: z.string().optional() }).default({}),
  features: z.object({
    loader: z.boolean().default(true),
    // count: a big number counts to 100. console: a welcome line types across the screen with a block cursor.
    loaderStyle: z.enum(['count', 'console']).default('count'),
    pageTransitions: z.boolean().default(true),
    cursorRing: z.boolean().default(true),
  }).default({ loader: true, loaderStyle: 'count', pageTransitions: true, cursorRing: true }),
  portrait: z.object({
    enabled: z.boolean().default(true),
    src: z.string().default('/portrait.jpg'),
    alt: z.string().default(''),
  }).default({ enabled: true, src: '/portrait.jpg', alt: '' }),
  banner: z.object({
    enabled: z.boolean().default(false),
    pages: z.enum(['home', 'all']).default('home'),
    text: z.string().default(''),
    label: z.string().default(''),
    url: z.string().default(''),
    dismissible: z.boolean().default(true),
  }).default({ enabled: false, pages: 'home', text: '', label: '', url: '', dismissible: true }),
  // The one accent colour, used sparingly: the 3D mouse light, live markers, focus rings, selection, GitHub peaks.
  theme: z.object({
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#7E76D0'),
    accentCursor: z.boolean().default(true),   // cursor dot turns accent over links and buttons
    logoDot: z.boolean().default(true),        // "Torsten Young." with an accent full stop
    headingEcho: z.boolean().default(true),    // accent outline copy behind section headings (hidden with motion off)
    ink: z.enum(['smooth', 'blotch']).default('smooth'), // ink edges: smooth flowing curves, or blotchy and broken like ink on paper
  }).default({ accent: '#7E76D0', accentCursor: true, logoDot: true, headingEcho: true, ink: 'smooth' }),
  // Interactive extras, each switchable. Anything with motion also stops when the visitor turns motion off.
  interactive: z.object({
    build: z.boolean().default(true),       // /build: cursors build the home page live (Shift+B or Cmd/Ctrl+B)
    tiltCards: z.boolean().default(true),   // cards tilt toward the pointer with an accent outline behind
    record: z.boolean().default(true),      // drag the Listening record to spin it
    magnetic: z.boolean().default(true),    // main buttons lean toward the pointer
    depth: z.boolean().default(true),       // headings and numbers drift at different speeds on scroll
    sheen: z.boolean().default(true),       // a faint light follows the pointer across the page
    pageTilt: z.boolean().default(true),    // pages tilt in 3D as they change
    wind: z.boolean().default(true),        // marquee words lean with scroll speed
    githubCity: z.boolean().default(true),  // "3D" switch on the GitHub calendar
    signature: z.boolean().default(true),   // handwritten name drawn in the contact section
  }).default({ build: true, tiltCards: true, record: true, magnetic: true, depth: true, sheen: true, pageTilt: true, wind: true, githubCity: true, signature: true }),
  typography: z.object({
    numbers: z.enum(['serif', 'outline']).default('serif'),
    headings: z.enum(['display', 'serif', 'outline']).default('display'),
  }).default({ numbers: 'serif', headings: 'display' }),
  analytics: z.object({
    provider: z.enum(['none', 'cloudflare', 'plausible', 'umami', 'goatcounter']).default('none'),
    consent: z.boolean().default(false),
    token: z.string().default(''),
    domain: z.string().default(''),
    src: z.string().default(''),
  }).default({ provider: 'none', consent: false, token: '', domain: '', src: '' }),
  legal: z.object({
    owner: z.string(),
    jurisdiction: z.string().default(''),
    imprint: z.boolean().default(false),
    hosting: z.string().default(''),
    address: z.array(z.string()).default([]),
    updated: z.coerce.string(),
  }),
});

const layerSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: z.enum(['flat', 'chrome', 'rope', 'blocks']),
  font: z.enum(['display', 'serif', 'pixel', 'mono', 'text']),
  weight: z.number().default(800),
  stretch: z.number().default(100),
  italic: z.boolean().default(false),
  case: z.enum(['upper', 'none']).default('upper'),
  ink: z.string().default('#0B0B0B'),
  paper: z.string().default('#FFFFFF'),
  outline: z.boolean().default(false),
  text: z.string().optional(),   // rope layer: the word printed on the labels
  scale: z.number().min(0.3).max(1.2).default(1), // size of the name on this layer, relative to the line it fills
});
const heroSchema = z.object({
  dive: z.number().min(0.05).max(2).default(0.45),
  autoplay: z.object({
    mobile: z.boolean().default(true),
    desktop: z.boolean().default(true),
    intervalSeconds: z.number().default(5),
    selfDive: z.enum(['touch', 'always', 'never']).default('touch'),
    firstDiveAfter: z.number().default(8),
  }).default({ mobile: true, desktop: true, intervalSeconds: 5, selfDive: 'touch', firstDiveAfter: 8 }),
  layers: z.array(layerSchema).min(1),
});

const cta = z.object({ label: z.string(), to: z.string() });
const sectionBase = { tone: z.enum(['light', 'dark']).optional(), cta: cta.optional(), hidden: z.boolean().default(false) };
const sectionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('marquee'), items: z.array(z.string()).optional(), ...sectionBase }),
  z.object({ type: z.literal('education'), show: z.number().default(2), ...sectionBase }),
  z.object({ type: z.literal('certifications'), limit: z.number().default(6), ...sectionBase }),
  z.object({ type: z.literal('github'), weeks: z.number().default(53), ...sectionBase }),
  z.object({ type: z.literal('projects'), limit: z.number().default(4), ...sectionBase }),
  z.object({ type: z.literal('experience'), ...sectionBase }),
  z.object({ type: z.literal('activities'), blocks: z.array(z.object({ id: z.string(), size: z.union([z.literal(1), z.literal(2), z.literal(4)]).default(1) })), ...sectionBase }),
  z.object({ type: z.literal('places'), ...sectionBase }),
  z.object({ type: z.literal('contact'), ...sectionBase }),
]);
const homeSchema = z.object({ sections: z.array(sectionSchema) });

const resumeSchema = z.object({
  timeline: z.object({ from: z.number().optional(), to: z.number().optional() }).default({}),
  skills: z.array(z.object({ group: z.string(), items: z.array(z.object({ name: z.string(), rating: z.number().int().min(1).max(5) })) })),
});

function load<T extends z.ZodType>(name: string, raw: string, schema: T): z.infer<T> {
  const result = schema.safeParse(parse(raw));
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`src/config/${name} is invalid:\n${issues}`);
  }
  return result.data;
}

export const site = load('site.yaml', siteRaw, siteSchema);
export const hero = load('hero.yaml', heroRaw, heroSchema);
export const home = load('home.yaml', homeRaw, homeSchema);
export const resume = load('resume.yaml', resumeRaw, resumeSchema);

// Theme profiles and the days they're on (themes.yaml; picked in the browser by the date, see lib/theme.ts).
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'a 6-digit hex colour like "#C8102E"');
const day = z.coerce.string().regex(/^(\d{4}-)?\d{2}-\d{2}$/, 'MM-DD (every year) or YYYY-MM-DD (once)');
const themesSchema = z.object({
  everyday: z.string().default('default'),
  profiles: z.record(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase letters, numbers and dashes'), z.object({
    label: z.string().optional(),
    accent: hex,
    accent2: hex.optional(),
    pattern: z.enum(['none', 'stripes', 'dots', 'checks', 'split']).default('none'),
    cursor: z.union([z.enum(['invert', 'accent', 'pattern']), hex]).default('invert'),
    tagline: z.string().optional(),
  })).default({}),
  schedule: z.array(z.object({ profile: z.string(), from: day, to: day.optional() })).default([]),
}).superRefine((t, ctx) => {
  const known = (n: string) => n === 'default' || n in t.profiles;
  if (!known(t.everyday)) ctx.addIssue({ code: 'custom', path: ['everyday'], message: `no profile called "${t.everyday}"` });
  t.schedule.forEach((s, i) => { if (!known(s.profile)) ctx.addIssue({ code: 'custom', path: ['schedule', i, 'profile'], message: `no profile called "${s.profile}"` }); });
});
export const themes = load('themes.yaml', themesRaw, themesSchema);
/** Activity blocks are free-form per block type; each block component validates its own shape. */
export const activities = parse(activitiesRaw) as Record<string, any>;

export type Layer = z.infer<typeof layerSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Cta = z.infer<typeof cta>;
