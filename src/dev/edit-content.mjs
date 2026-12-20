/**
 * The server side of /edit/content: list, read and save the site's Markdown and config files, start new ones from
 * a template, and put images next to a post. Used by edit-plugin.mjs, so like it this only runs under `pnpm dev`.
 *
 * Only these files can be read or written (anything else is refused, and ".." never gets through):
 *   src/content/<collection>/<lang>/…/*.md   blog posts, projects, experience, education, pages, legal
 *   docs/**\/*.md and README.md              the docs
 *   src/config/*.yaml                         the site's settings
 *   src/i18n/<lang>.yaml                      the site's text: headings, labels, buttons, the home subheading
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const abs = (rel) => join(ROOT, rel);
const read = (rel) => readFileSync(abs(rel), 'utf8');

/** Writes text with the line endings the file already uses, so a save from the browser doesn't touch every line. */
export function writeKeepingEndings(path, text) {
  const crlf = existsSync(path) && readFileSync(path, 'utf8').includes('\r\n');
  writeFileSync(path, crlf ? text.replace(/\r?\n/g, '\r\n') : text.replace(/\r\n/g, '\n'));
}

const EDITABLE = [/^src\/content\/[a-z-]+\/[a-z]{2}\/[\w./-]+\.md$/, /^docs\/[\w./-]+\.md$/, /^README\.md$/, /^src\/config\/[\w-]+\.yaml$/, /^src\/i18n\/[a-z]{2}\.yaml$/];
/** A project-relative path, cleaned up, or an error if it isn't one of the editable files. */
function editable(rel) {
  const p = posix.normalize(String(rel ?? '').replace(/\\/g, '/'));
  if (p.startsWith('/') || p.split('/').includes('..') || !EDITABLE.some((r) => r.test(p))) throw new Error(`Not an editable file: ${rel}`);
  return p;
}

const walk = (dir) => (existsSync(abs(dir)) ? readdirSync(abs(dir), { recursive: true }).map((f) => `${dir}/${String(f).replace(/\\/g, '/')}`) : []);

/** Where a file shows up on the site, for the preview beside the editor. */
function urlOf(p, lang) {
  let m;
  if ((m = p.match(/^src\/content\/blog\/([a-z]{2})\/(.+?)(\/index)?\.md$/))) return `/${m[1]}/blog/${m[2].toLowerCase()}/`;
  if ((m = p.match(/^src\/content\/projects\/([a-z]{2})\/(.+)\.md$/))) return `/${m[1]}/projects/${m[2]}/`;
  if ((m = p.match(/^src\/content\/(experience|education)\/([a-z]{2})\//))) return `/${m[2]}/resume/`;
  if ((m = p.match(/^src\/content\/legal\/([a-z]{2})\/(.+)\.md$/))) return `/${m[1]}/legal/${m[2]}/`;
  if ((m = p.match(/^src\/content\/pages\/([a-z]{2})\/(.+)\.md$/))) return `/${m[1]}/${m[2]}/`;
  if (p === 'README.md') return `/${lang}/backend/docs/overview/`;
  if (p === 'docs/README.md') return `/${lang}/backend/docs/`;
  if ((m = p.match(/^docs\/(.+)\.md$/))) return `/${lang}/backend/docs/${m[1].toLowerCase()}/`;
  if (p === 'src/config/resume.yaml') return `/${lang}/resume/`;
  if ((m = p.match(/^src\/i18n\/([a-z]{2})\.yaml$/))) return `/${m[1]}/`;
  if (p.startsWith('src/config/')) return `/${lang}/`;
  return null;
}

/** A readable name: the frontmatter title, else the first "# Heading", else the file name. */
function titleOf(p, text) {
  // Site text: the language's name ("English"), from its meta.label.
  if (p.startsWith('src/i18n/')) return `${text.match(/^meta:\s*\n(?:\s+.*\n)*?\s+label:\s*(.+)$/m)?.[1]?.trim() ?? posix.basename(p)} text`;
  if (p.endsWith('.yaml')) return posix.basename(p); // a "# …" line in YAML is a comment, not a heading
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const t = fm?.[1].match(/^(?:title|company):\s*["']?(.+?)["']?\s*$/m)?.[1] ?? text.match(/^#\s+(.+)$/m)?.[1];
  return t?.trim() || posix.basename(p.replace(/\/index\.md$/, ''), '.md');
}

const GROUPS = [
  ['Blog', /^src\/content\/blog\//], ['Projects', /^src\/content\/projects\//],
  ['Resume', /^src\/content\/(experience|education)\//], ['Pages', /^src\/content\/pages\//],
  ['Legal', /^src\/content\/legal\//],
  ['Site text', /^src\/i18n\//], ['Docs', /^(docs\/|README\.md$)/], ['Settings', /^src\/config\//],
];

/** A post's or project's publish state from its frontmatter: draft (published: false, or the old draft: true), or
 *  scheduled for a day still to come (published: a day, or published: date and its date). */
function publishState(fm) {
  const v = fm.match(/^published:\s*["']?([^"'\s#]+)/m)?.[1];
  if (v === undefined) return { draft: /^draft:\s*true\s*$/m.test(fm) };
  if (v === 'false') return { draft: true };
  const day = v === 'date' ? fm.match(/^date:\s*["']?([\d-]+)/m)?.[1] : /^\d{4}-\d\d-\d\d/.test(v) ? v.slice(0, 10) : null;
  return day && day > new Date().toISOString().slice(0, 10) ? { scheduled: day } : {};
}

export function listFiles(lang) {
  const paths = [...walk('src/content'), ...walk('docs'), 'README.md', ...walk('src/config'), ...walk('src/i18n')]
    .filter((p) => EDITABLE.some((r) => r.test(p)) && existsSync(abs(p)) && statSync(abs(p)).isFile());
  const files = paths.map((p) => {
    const text = read(p);
    const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
    return {
      path: p, title: titleOf(p, text), url: urlOf(p, lang),
      group: GROUPS.find(([, r]) => r.test(p))?.[0] ?? 'Other',
      ...publishState(fm),
      date: fm.match(/^(?:date|start|end|year):\s*["']?([\d-]+)/m)?.[1] ?? null,
    };
  });
  // Newest first where there's a date (blog), otherwise by path.
  files.sort((a, b) => (a.group === b.group && a.date && b.date && a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.path < b.path ? -1 : 1));
  return { groups: GROUPS.map(([g]) => g), files, docFolders: [...new Set(walk('docs').filter((p) => statSync(abs(p)).isDirectory()).map((p) => p.slice('docs/'.length)))].sort() };
}

export function readFile(rel, lang) {
  const p = editable(rel);
  if (!existsSync(abs(p))) throw new Error(`No such file: ${p}`);
  return { path: p, text: read(p), url: urlOf(p, lang) };
}

/** Refuses YAML that doesn't parse, so a typo can't leave the dev server (or the build) broken. */
function checkYaml(p, text) {
  try {
    if (p.endsWith('.yaml')) parse(text);
    else {
      const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
      if (text.startsWith('---') && !fm) throw new Error('the frontmatter at the top has no closing ---');
      if (fm) parse(fm[1]);
    }
  } catch (e) {
    throw new Error(`Not saved: the YAML ${p.endsWith('.yaml') ? '' : 'frontmatter '}has a mistake (${e.message.split('\n')[0]})`);
  }
}

export function saveFile({ path, text }) {
  const p = editable(path);
  if (!existsSync(abs(p))) throw new Error(`No such file: ${p}. Use New to make one.`);
  // Pages in src/content are checked against their collection's schema: one without its frontmatter (or an empty
  // file) breaks the dev server and the build. To remove a page, delete the file in your code editor instead.
  if (p.startsWith('src/content/') && !/^---\r?\n/.test(String(text))) {
    throw new Error(String(text).trim() ? 'Not saved: this page needs its --- frontmatter --- at the top (title and so on)' : 'Not saved: the file would be empty. To remove a page, delete the file in your code editor.');
  }
  checkYaml(p, String(text));
  writeKeepingEndings(abs(p), String(text));
  return { ok: true };
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const today = () => new Date().toLocaleDateString('sv'); // YYYY-MM-DD, local day
const q = (s) => JSON.stringify(String(s ?? ''));

/** Starts a new blog post, project or doc from a template and returns where it went. */
export function newFile({ kind, title, slug, lang, folder }) {
  if (!SLUG.test(slug ?? '')) throw new Error('The slug can only have lowercase letters, numbers and dashes, like "my-new-post".');
  if (!/^[a-z]{2}$/.test(lang ?? '')) throw new Error('Unknown language.');
  title = String(title ?? '').trim() || slug;
  let p, text;
  if (kind === 'blog') {
    p = `src/content/blog/${lang}/${slug}/index.md`;
    text = `---\ntitle: ${q(title)}\ndate: ${today()}\nsummary: ""\ntags: []\npublished: false\n---\n\nStart writing here.\n`;
    if (existsSync(abs(`src/content/blog/${lang}/${slug}.md`))) throw new Error(`There's already a post called "${slug}".`);
  } else if (kind === 'project') {
    p = `src/content/projects/${lang}/${slug}.md`;
    text = `---\ntitle: ${q(title)}\nyear: ${new Date().getFullYear()}\nkind: ""\ncategory: ""\nrole: ""\nsummary: ""\nstack: []\npublished: false\n---\n\n## The project\n`;
  } else if (kind === 'doc') {
    const f = String(folder ?? '').replace(/^\/+|\/+$/g, '');
    if (f && !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(f)) throw new Error('The docs folder can only have lowercase letters, numbers and dashes.');
    p = `docs/${f ? `${f}/` : ''}${slug}.md`;
    text = `# ${title}\n\n`;
  } else throw new Error('Unknown kind.');
  editable(p);
  if (existsSync(abs(p))) throw new Error(`${p} already exists.`);
  mkdirSync(dirname(abs(p)), { recursive: true });
  writeFileSync(abs(p), text);
  return { path: p };
}

const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;
/**
 * Saves an uploaded image beside a Markdown file: in the post's own folder for a <slug>/index.md post, otherwise in
 * an images/ folder next to the file (as the projects do). Returns the relative path to write in the Markdown.
 */
/* Photos straight off a camera are 10–40 MB; every image is committed, and git keeps each one forever (GitHub warns at
   50 MB and refuses 100 MB). The site resizes images when it builds, so nothing bigger than this is ever shown:
   a photo is shrunk to fit it as it's added, and only that goes in the repository. */
const MAX_EDGE = 2560;
const MAX_UPLOAD = 200e6; // only stops absurd uploads: what's kept is the shrunk copy

/** Saves an uploaded image in the Markdown file's images/ folder (never over another), shrinking a big photo first.
 *  Returns { ref } for the Markdown: ./images/photo.jpg. */
export function uploadImage(req, rel, name) {
  const p = editable(rel);
  if (!p.endsWith('.md')) throw new Error('Images go with Markdown files.');
  const file = String(name ?? '').toLowerCase().replace(/[^\w.-]+/g, '-').replace(/^[-.]+/, '').replace(/\.jpeg$/, '.jpg');
  if (!IMAGE.test(file)) throw new Error('Only images: .png, .jpg, .gif, .webp, .avif or .svg.');
  const dir = join(dirname(abs(p)), 'images');
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0, over = false;
    req.on('data', (c) => { if (over) return; size += c.length; if (size > MAX_UPLOAD) { over = true; chunks.length = 0; } else chunks.push(c); });
    req.on('error', reject);
    // The whole upload is read even when it's too big, so the answer always gets back to the page.
    req.on('end', async () => {
      if (over) return reject(new Error(`That file is ${Math.round(size / 1e6)} MB; images can be ${MAX_UPLOAD / 1e6} MB at most.`));
      try {
        let buf = Buffer.concat(chunks);
        let note = '';
        if (/\.(png|jpg|webp|avif)$/.test(file)) {
          const { default: sharp } = await import('sharp');
          const img = sharp(buf, { failOn: 'none' }).rotate(); // turn it the way the camera held it
          const meta = await img.metadata();
          const big = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX_EDGE;
          if (big || buf.length > 2e6) {
            const fit = img.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });
            const out = file.endsWith('.png') ? await fit.png({ compressionLevel: 9 }).toBuffer()
              : file.endsWith('.webp') ? await fit.webp({ quality: 82 }).toBuffer()
              : file.endsWith('.avif') ? await fit.avif({ quality: 60 }).toBuffer()
              : await fit.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
            if (out.length < buf.length) { note = `shrunk from ${(buf.length / 1e6).toFixed(1)} MB to ${(out.length / 1e6).toFixed(1)} MB`; buf = out; }
          }
        }
        mkdirSync(dir, { recursive: true });
        // Never overwrite: photo.jpg, photo-2.jpg, photo-3.jpg…
        let out = file;
        for (let i = 2; existsSync(join(dir, out)); i++) out = file.replace(/(\.\w+)$/, `-${i}$1`);
        writeFileSync(join(dir, out), buf);
        resolve({ ref: `./images/${out}`, note });
      } catch (e) { reject(new Error(`Couldn't read that image: ${e instanceof Error ? e.message : e}`)); }
    });
  });
}

/* ---------- 3D models (public/models/), for a project's card ---------- */
const MODELS = 'public/models';
/** The .glb files in public/models/, as the paths a project's `model:` takes (/models/foil.glb). */
export function listModels() {
  return existsSync(abs(MODELS)) ? readdirSync(abs(MODELS)).filter((f) => /\.(glb|gltf)$/i.test(f)).sort().map((f) => `/models/${f}`) : [];
}
/** Saves an uploaded .glb in public/models/ (never over another) and returns its path for `model:`. */
export function uploadModel(req, name) {
  const file = String(name ?? '').toLowerCase().replace(/[^\w.-]+/g, '-').replace(/^[-.]+/, '');
  if (!/\.glb$/.test(file)) throw new Error('Only .glb models (glTF binary). See the 3D models doc for exporting one.');
  mkdirSync(abs(MODELS), { recursive: true });
  let out = file;
  for (let i = 2; existsSync(join(abs(MODELS), out)); i++) out = file.replace(/(\.\w+)$/, `-${i}$1`);
  const dest = join(abs(MODELS), out);
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0, over = false;
    req.on('data', (c) => { if (over) return; size += c.length; if (size > 50e6) { over = true; chunks.length = 0; } else chunks.push(c); });
    req.on('error', reject);
    // Read to the end even when it's too big, so the answer always gets back to the page.
    req.on('end', () => {
      if (over) return reject(new Error(`That model is ${Math.round(size / 1e6)} MB; models can be 50 MB at most (keep them under ~2 MB: see the 3D models doc).`));
      try { writeFileSync(dest, Buffer.concat(chunks)); resolve({ path: `/models/${out}` }); } catch (e) { reject(e); }
    });
  });
}

/* ---------- Live preview: unsaved Markdown, rendered as the site would ---------- */
let processor = null;
/**
 * Renders a Markdown file's text (not yet saved) with the site's own Markdown settings, for the editor's preview to
 * show as you type. Images next to the file are served from disk by the dev server (/@fs/…), at full size.
 * @param {{ path: string, text: string }} body
 * @param {import('astro').AstroConfig['markdown']} markdown the site's Markdown settings (astro.config.mjs)
 */
export async function renderPreview(body, markdown) {
  const p = editable(body?.path);
  if (!p.endsWith('.md')) throw new Error('Only Markdown files have a live preview');
  const { createMarkdownProcessor, parseFrontmatter } = await import('@astrojs/markdown-remark');
  processor ??= createMarkdownProcessor(markdown);
  const { content, frontmatter } = parseFrontmatter(String(body.text ?? ''), { frontmatter: 'empty-with-spaces' });
  const file = abs(p);
  // The cover image as the browser can load it (the page itself only has it once it's saved), or '' for none.
  const cover = typeof frontmatter.cover === 'string' && !frontmatter.cover.includes('«') && IMAGE.test(frontmatter.cover)
    ? (/^(\w+:|\/)/.test(frontmatter.cover) ? frontmatter.cover : `/@fs/${join(dirname(file), frontmatter.cover).replace(/\\/g, '/').replace(/^\/+/, '')}`)
    : '';
  const fm = { title: typeof frontmatter.title === 'string' ? frontmatter.title : null, summary: typeof frontmatter.summary === 'string' ? frontmatter.summary : null,
    cover, coverAlt: typeof frontmatter.coverAlt === 'string' ? frontmatter.coverAlt : '',
    coverFocus: typeof frontmatter.coverFocus === 'string' && !frontmatter.coverFocus.includes('«') ? frontmatter.coverFocus : '' };
  if (body.blocks) return { ...fm, ...(await renderBlocks(content, file, frontmatter)) };
  return { html: await renderHtml(content, file, frontmatter), ...fm };
}

/** Markdown → the page's HTML, with images pointed at the files themselves. */
async function renderHtml(content, file, frontmatter) {
  const out = await (await processor).render(content, { fileURL: pathToFileURL(file), frontmatter });
  const dir = dirname(file);
  const fsUrl = (src) => (/^(\w+:|\/)/.test(src) ? src : `/@fs/${join(dir, src).replace(/\\/g, '/').replace(/^\/+/, '')}`);
  const unescape = (v) => v.replace(/&quot;/g, '"').replace(/&#x22;/g, '"').replace(/&#x26;/g, '&').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&#39;/g, "'");
  const attr = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  // Images Astro would optimise come back as placeholders; point them at the files themselves.
  const html = out.code.replace(/<img([^>]*?)__ASTRO_IMAGE_="([^"]*)"([^>]*)>/g, (_, a, json, b) => {
    let img = {};
    try { img = JSON.parse(unescape(json)); } catch {}
    const extra = Object.entries(img).filter(([k]) => ['alt', 'title', 'width', 'height'].includes(k)).map(([k, v]) => ` ${k}="${attr(v)}"`).join('');
    return `<img${a}src="${attr(fsUrl(img.src ?? ''))}"${extra} loading="lazy" decoding="async"${b}>`;
  }).replace(/(<img[^>]*?\ssrc=")(\.{1,2}\/[^"]+)"/g, (_, a, src) => `${a}${fsUrl(src)}"`);
  return html;
}

/* ---------- Write mode: the text in blocks, so the page can be typed into and turned back into Markdown ---------- */
// Blocks that are plain writing (paragraphs, headings, lists, quotes, rules) can be typed into; the rest (embeds,
// images, code, tables, raw HTML) are kept as their Markdown, word for word, and can only be moved or deleted.
const WRITABLE = new Set(['paragraph', 'heading', 'list', 'blockquote', 'thematicBreak']);
let parser = null;
async function mdParser() {
  if (parser) return parser;
  // remark-parse and remark-gfm come with Astro's Markdown package (pnpm doesn't put them at the top of node_modules).
  const { createRequire } = await import('node:module');
  const req = createRequire(createRequire(import.meta.url).resolve('@astrojs/markdown-remark'));
  const load = async (n) => (await import(pathToFileURL(req.resolve(n)).href)).default;
  const [{ unified }, remarkParse, remarkGfm, remarkDirective] = await Promise.all([
    import(pathToFileURL(req.resolve('unified')).href), load('remark-parse'), load('remark-gfm'), import('remark-directive').then((m) => m.default),
  ]);
  return (parser = unified().use(remarkParse).use(remarkGfm).use(remarkDirective));
}
/** Whether a block has anything in it that writing can't round-trip: an image, a directive, raw HTML, a footnote. */
function plain(node) {
  if (!WRITABLE.has(node.type)) return false;
  let ok = true;
  const walk = (n) => {
    if (['image', 'imageReference', 'linkReference', 'html', 'textDirective', 'leafDirective', 'containerDirective', 'footnoteReference', 'code', 'table', 'definition'].includes(n.type)) ok = false;
    if (n.type === 'listItem' && typeof n.checked === 'boolean') ok = false;
    n.children?.forEach(walk);
  };
  walk(node);
  return ok;
}
/**
 * Each top-level block rendered on its own: [{ md, html, plain }]. A blog post that uses `#` has every heading shown
 * a level down (rehypeBlogDemote looks at the whole post), so `shift` says by how much, for writing them back.
 */
async function renderBlocks(content, file, frontmatter) {
  const tree = (await mdParser()).parse(content);
  const blog = /[\\/]src[\\/]content[\\/]blog[\\/]/.test(file);
  let hasH1 = false;
  const find = (n) => { if (n.type === 'heading' && n.depth === 1) hasH1 = true; n.children?.forEach(find); };
  find(tree);
  const shift = blog && hasH1 ? 1 : 0;
  const blocks = [];
  for (const node of tree.children) {
    const md = content.slice(node.position.start.offset, node.position.end.offset);
    let html = await renderHtml(md, file, frontmatter);
    // On its own, a block without a `#` heading isn't shifted; shift it as the whole post would be.
    if (shift && !(node.type === 'heading' && node.depth === 1) && !/<h1[\s>]/.test(html)) {
      html = html.replace(/<(\/?)h([1-5])(?=[\s>])/g, (_, c, n) => `<${c}h${+n + 1}`);
    }
    blocks.push({ md, html, plain: plain(node) });
  }
  return { blocks, shift };
}
