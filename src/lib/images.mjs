/**
 * Images placed in Markdown with directives (lib/embeds.mjs runs these):
 *
 *   ::image[Caption]{src="./a.png" alt="What it shows"}        one image, framed, with a caption bar under it
 *   ::image{src="./a.png" alt="…" size="small"}                 half the width, centred
 *   ::image[Caption]{src="./a.jpg" alt="…" credit="Jane Doe" creditUrl="https://…" license="CC BY 4.0"}
 *                                                               a photo someone else took: "Photo: Jane Doe ↗ · CC BY 4.0"
 *                                                               in the caption bar (under a grid, all its credits)
 *
 *   :::grid[Caption for the whole grid]{height="170"}           a grid of images in justified rows: every row is
 *   ::image[Layup A]{src="./a.jpg" alt="…"}                     exactly the full width, each image keeps close to its
 *   ![Layup B](./b.jpg)                                         own shape (cropped a little where a row needs it)
 *   :::
 *
 * Each image stays a normal Markdown image node, so Astro resizes and converts it like any other. The images' own
 * sizes are read here when the site builds, so the grid is laid out in CSS before anything loads (no jumping).
 * Clicking any image opens it larger (scripts/lightbox.ts), with its caption.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textOf = (n) => (n.value ?? '') + (n.children ?? []).map(textOf).join('');

/** Width and height of a PNG, JPEG, GIF or WebP file, read from its header; null if unknown. */
export function imageSize(file) {
  let b;
  try { b = readFileSync(file); } catch { return null; }
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; // PNG
  if (b.length > 10 && b.toString('ascii', 0, 3) === 'GIF') return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8L') { const n = b.readUInt32LE(21); return { w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) }; }
    if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  }
  if (b[0] === 0xff && b[1] === 0xd8) { // JPEG: walk the markers to the frame header
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + len;
    }
  }
  return null;
}

/** The file an image path points at: next to the Markdown file (./a.png) or in public/ (/a.png). */
const fileOf = (src, mdPath) => (src.startsWith('/') ? join(process.cwd(), 'public', src) : mdPath ? resolve(dirname(mdPath), src) : null);

/** One image's details from a ::image directive or a plain ![alt](src) node. */
function itemOf(node) {
  if (node.type === 'image') return { src: node.url, alt: node.alt ?? '', caption: node.title ?? '' };
  const a = node.attributes ?? {};
  const caption = node.children?.map(textOf).join('').trim() ?? '';
  return { src: a.src ?? '', alt: a.alt ?? caption, caption, size: a.size, credit: a.credit ?? '', creditUrl: a.creditUrl ?? a.crediturl ?? '', license: a.license ?? '' };
}
/** "Photo: Jane Doe ↗ · CC BY 4.0", the name linking to the source when there's a creditUrl. Empty without a credit. */
const safeUrl = (u) => (/^https?:\/\//i.test(u ?? '') ? u : '');
/** "Jane Doe ↗ · CC BY 4.0": the name (a link to the source when there's a creditUrl) and the licence. */
function creditName(it) {
  const url = safeUrl(it.creditUrl);
  const name = url ? `<a href="${esc(url)}" rel="noopener">${esc(it.credit)} ↗</a>` : esc(it.credit);
  return `${name}${it.license ? ` · ${esc(it.license)}` : ''}`;
}
function creditHtml(it) {
  return it.credit ? `<span class="credit">Photo: ${creditName(it)}</span>` : '';
}
/** The same credit as data for the larger view (scripts/lightbox.ts). */
const creditData = (it) => (it.credit ? ` data-zoom-credit="${esc(it.credit)}" data-zoom-credit-url="${esc(safeUrl(it.creditUrl))}" data-zoom-license="${esc(it.license)}"` : '');
const imageNode = (it) => ({ type: 'image', url: it.src, alt: it.alt || it.caption || '', title: null });
const ratioOf = (it, mdPath) => { const f = fileOf(it.src, mdPath), s = f && existsSync(f) ? imageSize(f) : null; return s && s.h ? s.w / s.h : 1.5; };
const bad = (msg) => [{ type: 'paragraph', children: [{ type: 'text', value: msg }] }];

/** ::image → a framed figure: the image (Astro-optimised), and a caption bar when there's a caption. */
export function imageNodes(node, mdPath) {
  const it = itemOf(node);
  if (!it.src) return bad('::image needs src="./file.png"');
  if (/^(https?:)?\/\//i.test(it.src)) return bad(`::image can't use images from other websites (${it.src}): download it and put it next to the file`);
  const small = it.size === 'small';
  return [
    { type: 'html', value: `<figure class="im${small ? ' im-small' : ''}" data-zoom-caption="${esc(it.caption)}"${creditData(it)}><div class="im-pic">` },
    imageNode(it),
    { type: 'html', value: `</div>${it.caption || it.credit ? `<figcaption class="im-cap">${it.caption ? `<span>${esc(it.caption)}</span>` : ''}${creditHtml(it)}</figcaption>` : ''}</figure>` },
  ];
}

/** :::grid → justified rows. Each item grows from its own width at the row height (--ar), so rows fill the width. */
export function gridNodes(node, mdPath) {
  const items = [];
  const collect = (n) => {
    if (n.type === 'leafDirective' && n.name === 'image') items.push(itemOf(n));
    else if (n.type === 'image') items.push(itemOf(n));
    else (n.children ?? []).forEach(collect);
  };
  (node.children ?? []).forEach((c) => { if (!c.data?.directiveLabel) collect(c); });
  // The grid's own caption is its label: :::grid[Caption]
  const label = (node.children ?? []).find((c) => c.data?.directiveLabel);
  const caption = label ? textOf(label).trim() : '';
  const remote = items.find((it) => /^(https?:)?\/\//i.test(it.src));
  if (remote) return bad(`:::grid can't use images from other websites (${remote.src}): download it and put it next to the file`);
  if (!items.length) return bad(':::grid has no images: put ::image{…} lines or ![alt](./file) images between :::grid and :::');
  const h = Number(node.attributes?.height) > 60 ? Number(node.attributes.height) : 170; // the row height before rows stretch to fill
  const out = [{ type: 'html', value: `<figure class="ig" style="--row:${h}px" data-zoom-group><div class="ig-rows">` }];
  for (const it of items) {
    const ar = ratioOf(it, mdPath).toFixed(3);
    out.push({ type: 'html', value: `<div class="ig-item" style="--ar:${ar}" data-zoom-caption="${esc(it.caption)}"${creditData(it)}>` }, imageNode(it), { type: 'html', value: '</div>' });
  }
  // Every credit in the grid, once each, under it: attribution visible without opening anything.
  const seen = new Set(), credits = items.filter((it) => it.credit && !seen.has(it.credit + it.license) && seen.add(it.credit + it.license));
  const creditLine = credits.length ? `<span class="credit">${credits.length > 1 ? 'Photos' : 'Photo'}: ${credits.map(creditName).join(', ')}</span>` : '';
  out.push({ type: 'html', value: `</div>${caption || creditLine ? `<figcaption class="ig-cap">${caption ? `<span>${esc(caption)}</span>` : ''}${creditLine}</figcaption>` : ''}</figure>` });
  return out;
}
