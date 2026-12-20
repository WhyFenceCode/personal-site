/**
 * Link preview cards (Open Graph images): the page's name in the site's style, 1200×630 PNG, one per page.
 *
 * The card is the inner pages' header (components/PageHead.astro) on its own: the mono meta line, the title in
 * condensed display type with the accent ring around it, and the rule under it. The type is real outlines from
 * the site's own font files (fontkitten reads the variable woff2 and sets its weight and width), drawn into an
 * SVG and turned into a PNG with sharp, so it needs no browser and runs in the hosted build.
 *
 * ogCards() runs after `astro build` (the og-cards integration in astro.config.mjs): it reads each built page's
 * title and writes /og/<page path>.png, which Base.astro names in og:image. See docs/home-page/link-previews.md.
 */
import { readFileSync, readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname, relative, sep } from 'node:path';
import { create } from 'fontkitten';

const require = createRequire(import.meta.url);
/**
 * A font ready to draw. `narrow` squeezes it horizontally: the display font's file is variable, and its default
 * is already the headings' weight (800) and optical size (96), but 100% wide where the site sets 87.5%.
 * fontkitten can't set a woff2 font's axes (it fails on every glyph), so the width is matched by scaling instead.
 */
function face(pkgFile, narrow = 1) {
  const f = create(readFileSync(require.resolve(pkgFile)));
  return { em: f.unitsPerEm, narrow, glyphs: (t) => f.glyphsForString(t) };
}
// Loaded on first use, so pages that only need ogPath() (Base.astro) don't read font files.
let DISPLAY, MONO;
function fonts() {
  // The headings: Bricolage Grotesque 800, as global.css .display (font-stretch 87.5%).
  DISPLAY ??= face('@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2', 0.9);
  MONO ??= face('@fontsource/dm-mono/files/dm-mono-latin-500-normal.woff2');
}

export const OG = { width: 1200, height: 630 };
const PAD = 64;
const C = { bg: '#E6E6E6', fg: '#0B0B0B', muted: '#555555' };

/** A line of text as SVG path data, at `size` px, starting at x and sitting on baseline y. */
function textPath(f, text, size, x, y, tracking = 0) {
  const s = size / f.em, sx = s * f.narrow;
  let d = '', cx = x;
  for (const g of f.glyphs(text)) {
    if (g.path.commands.length) d += g.path.scale(sx, -s).translate(cx, y).toSVG();
    cx += g.advanceWidth * sx + tracking * size;
  }
  return { d, width: cx - x - tracking * size };
}
const width = (f, text, size, tracking = 0) => textPath(f, text, size, 0, 0, tracking).width;

/** Splits the title into 1–3 lines and finds the largest size where it fits the box. */
function fit(title, boxW, boxH, lineH) {
  const words = title.split(/\s+/).filter(Boolean);
  let best = { size: 0, lines: [title] };
  for (let n = 1; n <= Math.min(3, words.length); n++) {
    // Even lines: break where each line comes closest to an equal share of the characters.
    const lines = [];
    let rest = words.slice();
    for (let i = n; i > 1; i--) {
      const total = rest.join(' ').length, target = total / i;
      let k = 1, len = rest[0].length;
      while (k < rest.length - (i - 1) && Math.abs(len + 1 + rest[k].length - target) < Math.abs(len - target)) { len += 1 + rest[k].length; k++; }
      lines.push(rest.slice(0, k).join(' ')); rest = rest.slice(k);
    }
    lines.push(rest.join(' '));
    const wide = Math.max(...lines.map((l) => width(DISPLAY, l, 100, -0.02)));
    const size = Math.min((boxW / wide) * 100, boxH / (lineH * (n - 1) + 0.74), 300);
    if (size > best.size * 1.08) best = { size, lines }; // a line more only when it makes the type clearly bigger
  }
  return best;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** The card as SVG: meta line, fitted title with the accent ring, rule, address. */
export function ogSvg({ title, section, address, name, accent }) {
  fonts();
  const { width: W, height: H } = OG;
  const metaSize = 20, metaY = PAD + 14;
  const meta = (text, x, anchorRight = false, fill = C.muted) => {
    const t = text.toUpperCase(), w = width(MONO, t, metaSize, 0.14);
    return `<path fill="${fill}" d="${textPath(MONO, t, metaSize, anchorRight ? x - w : x, metaY, 0.14).d}"/>`;
  };
  // The site name with the accent full stop, like the header's logo.
  const nameT = name.toUpperCase(), nameW = width(MONO, nameT, metaSize, 0.14);
  const dot = `<rect x="${(PAD + nameW + 4).toFixed(1)}" y="${metaY - 4}" width="5" height="5" fill="${accent}"/>`;

  const ruleY = H - PAD - 44;
  // A touch more than the site's .84, so a tail (Q, J, a comma) clears the ring of the line below.
  const lineH = 0.94;
  const boxTop = metaY + 40, boxBottom = ruleY - 36;
  const { size, lines } = fit(title.toUpperCase(), W - PAD * 2, boxBottom - boxTop, lineH);
  const capH = 0.74 * size, blockH = capH + (lines.length - 1) * lineH * size;
  const firstBase = boxTop + (boxBottom - boxTop - blockH) / 2 + capH;
  const d = lines.map((l, i) => textPath(DISPLAY, l, size, PAD, firstBase + i * lineH * size, -0.02).d).join('');
  // The ring (PageHead.astro): a wide accent stroke, a background stroke to open the gap, then the letters.
  const gap = Math.min(7, Math.max(3, 0.03 * size)), ring = Math.min(3, Math.max(1.5, 0.012 * size));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<path fill="${C.fg}" d="${textPath(MONO, nameT, metaSize, PAD, metaY, 0.14).d}"/>${dot}
${section ? meta(section, W - PAD, true) : ''}
<g stroke-linejoin="round">
<path d="${d}" fill="${accent}" stroke="${accent}" stroke-width="${(2 * (gap + ring)).toFixed(2)}"/>
<path d="${d}" fill="${C.bg}" stroke="${C.bg}" stroke-width="${(2 * gap).toFixed(2)}"/>
<path d="${d}" fill="${C.fg}"/>
</g>
<rect x="${PAD}" y="${ruleY}" width="${W - PAD * 2}" height="1.5" fill="${C.fg}"/>
<path fill="${C.muted}" d="${textPath(MONO, esc(address), metaSize, PAD, ruleY + 40, 0.04).d}"/>
</svg>`;
}

export async function ogPng(card) {
  const { default: sharp } = await import('sharp');
  return sharp(Buffer.from(ogSvg(card))).png({ compressionLevel: 9 }).toBuffer();
}

/** Where a page's card lives: /og/<path>.png (the home page is /og/home.png). Base.astro uses the same rule. */
export const ogPath = (pathname) => `/og/${pathname.replace(/^\/|\/$/g, '').replace(/\.html$/, '') || 'home'}.png`;

/* ---------- After the build: one card per page ---------- */
// What the small label at the top right says, from the first part of the path after the language.
const SECTIONS = { blog: 'Blog', projects: 'Projects', resume: 'Resume', about: 'About', docs: 'Docs', backend: 'Backend', legal: 'Legal', build: 'Build' };
const htmlFiles = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? htmlFiles(p) : f.endsWith('.html') ? [p] : [];
});
const attr = (html, prop) => html.match(new RegExp(`<meta property="${prop}" content="([^"]*)"`))?.[1];
const unescape = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/**
 * Writes dist/og/<path>.png for every built page that names one in og:image (Base.astro does, for every page).
 * The title is the page's own: og:title without the "<name> | " in front (the home page shows the name).
 */
export async function ogCards(dist, { name, accent, url }) {
  const host = new URL(url).host;
  let n = 0;
  for (const file of htmlFiles(dist)) {
    const html = readFileSync(file, 'utf8');
    const image = attr(html, 'og:image'), ogTitle = attr(html, 'og:title');
    if (!image || !ogTitle || !new URL(image).pathname.startsWith('/og/')) continue;
    const pathname = '/' + relative(dist, dirname(file)).split(sep).join('/');
    const parts = pathname.split('/').filter(Boolean); // [lang, section, …]
    const own = unescape(ogTitle).split(' | ').slice(1).join(' | ');
    const home = parts.length <= 1;
    const card = {
      name, accent,
      title: home || !own ? name : own,
      // The section of a page inside one (a post, a project, a doc); none on the section's own page.
      section: parts.length > 2 ? SECTIONS[parts[1]] ?? '' : '',
      address: `${host}${home ? '' : pathname}`,
    };
    const out = join(dist, new URL(image).pathname);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, await ogPng(card));
    n++;
  }
  return n;
}
