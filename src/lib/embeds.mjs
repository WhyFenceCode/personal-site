/**
 * Embeds you can place anywhere in Markdown (blog posts, project case studies), written as directives, the way
 * Starlight does it. Each sits exactly where you write it, as many as you like, between text and images.
 *
 *   ::site{url="https://example.com"}                         a website in a browser frame
 *   ::site[Caption under it]{url="…" image="./shot.jpg"}       with your own screenshot (next to the file) and a caption
 *   ::site{url="…" live="false"}                               never load the real site, just the screenshot
 *   ::repo{name="owner/name"}                                  a GitHub repository: files, README, code
 *   ::repo[owner/name]                                         the same, shorter
 *   :::repos[Caption]{about}  ::repo{…} lines  :::               several repos in one viewer, a tab each; with about
 *                                                               (or any text inside), an About tab first that lists
 *                                                               them and opens their tabs (repoTabs)
 *   ::model{src="/models/foil.glb"}                            a 3D model to drag and spin (file in public/models/)
 *   ::model[Caption]{src="…" turn="54" tilt="26"}              with a caption, starting from a chosen angle
 *   ::image[Caption]{src="./a.png" alt="…"}                    an image with a caption (lib/images.mjs)
 *   :::grid[Caption] … :::                                      a grid of images in justified rows (lib/images.mjs)
 *   :::snippet[Caption]{title="src/x.ts"} ```…``` :::           a code block with a name and caption (snippetNodes)
 *   ::snippet[Caption]{src="./x.py" lines="10-24"}             code read from a file next to the Markdown
 *   (every plain fenced code block is framed too: a bar with its language and a Copy button)
 *
 * The site frame works like the one on project pages: an outside website only loads after the visitor presses
 * Continue on a card that explains what that means. Without image="…" it uses the screenshot from `pnpm shots`
 * (src/assets/screenshots/sites/), if there is one. See docs/writing/embeds.md.
 *
 * Needs remark-directive before it in the plugin list (astro.config.mjs).
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { parse } from 'yaml';
import { frameHtml, canFrame } from './frame.mjs';
import { viewerHtml, splitFences, getRepo, parseSpec } from './repos.mjs';
import { imageNodes, gridNodes } from './images.mjs';

const site = (() => { try { return parse(readFileSync(join(process.cwd(), 'src', 'config', 'site.yaml'), 'utf8')); } catch { return {}; } })();
/** One interface string from src/i18n/<lang>.yaml (a dotted key), falling back to the default language. */
const i18nCache = new Map();
function ui(lang, key) {
  const read = (l) => {
    if (!i18nCache.has(l)) { try { i18nCache.set(l, parse(readFileSync(join(process.cwd(), 'src', 'i18n', `${l}.yaml`), 'utf8'))); } catch { i18nCache.set(l, {}); } }
    return key.split('.').reduce((o, k) => o?.[k], i18nCache.get(l));
  };
  return read(lang) ?? read(site.languages?.[0] ?? 'en') ?? '';
}
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const textOf = (n) => (n.value ?? '') + (n.children ?? []).map(textOf).join('');

export const SHOTS_DIR = join('src', 'assets', 'screenshots', 'sites');
/** The file name `pnpm shots` saves a ::site screenshot under, e.g. https://shaders.properties/docs → shaders-properties-docs.jpg */
export const siteShotName = (url) => {
  const u = new URL(url);
  return `${(u.host + u.pathname).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.jpg`;
};

/** Every ::site in the content and the docs: [{ url, image?, live }], for `pnpm shots` and the privacy policy's list. */
export function sitesInContent(roots = [join(process.cwd(), 'src', 'content'), join(process.cwd(), 'docs')]) {
  const out = [];
  const walk = (d) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.mdx?$/.test(e.name)) {
        // Examples inside code blocks (the docs are full of them) don't count.
        for (const m of splitFences(readFileSync(p, 'utf8')).rest.matchAll(/^::site(?:\[[^\]]*\])?\{([^}]*)\}/gm)) {
          const attrs = Object.fromEntries([...m[1].matchAll(/([\w-]+)=["']([^"']*)["']/g)].map((a) => [a[1], a[2]]));
          if (attrs.url) out.push({ url: attrs.url, image: attrs.image, live: attrs.live !== 'false' });
        }
      }
    }
  };
  roots.forEach(walk);
  return out;
}

/** Put a directive that wasn't meant as one back as the text it was written as (e.g. "TODO:fix" in a sentence). */
function asText(node) {
  const label = node.children?.length ? `[${node.children.map(textOf).join('')}]` : '';
  const attrs = Object.keys(node.attributes ?? {}).length ? `{${Object.entries(node.attributes).map(([k, v]) => `${k}="${v}"`).join(' ')}}` : '';
  const marks = node.type === 'textDirective' ? ':' : node.type === 'leafDirective' ? '::' : ':::';
  return { type: 'text', value: `${marks}${node.name}${label}${attrs}` };
}

/** :::repos → one framed viewer with a tab per repo (each the usual repo viewer). An About tab comes first when the
 *  directive says `about` or has text of its own inside: that text, then a short generated list of the repos (their
 *  description, language and stars), each opening its tab. The label is the caption under it. */
async function repoTabs(node) {
  const kids = node.children ?? [];
  const label = kids.find((c) => c.data?.directiveLabel);
  const caption = label ? textOf(label).trim() : '';
  const specs = [], own = [];
  for (const c of kids) {
    if (c === label) continue;
    if (c.type === 'leafDirective' && c.name === 'repo') specs.push((c.attributes?.name || c.attributes?.repo || c.children?.map(textOf).join('')).trim());
    else if (c.type === 'paragraph' && c.children?.every((x) => x.type === 'text' || x.type === 'break') && textOf(c).trim().split(/\s+/).every((w) => parseSpec(w))) {
      specs.push(...textOf(c).trim().split(/\s+/)); // bare owner/name lines
    } else own.push(c);
  }
  if (!specs.length) return [{ type: 'html', value: `<p class="rv-missing">:::repos has no repos: put ::repo{name="owner/name"} lines between :::repos and :::</p>` }];
  const about = node.attributes?.about !== undefined && node.attributes.about !== 'false' || own.length > 0;
  const repos = await Promise.all(specs.map((s) => getRepo(s)));
  const nameOf = (s, i) => (repos[i] ? repos[i].name : parseSpec(s)?.name ?? s);
  const tabs = [
    about && `<button type="button" role="tab" class="rvs-tab mono" data-rvs-tab="about" aria-selected="true">About</button>`,
    ...specs.map((s, i) => `<button type="button" role="tab" class="rvs-tab mono" data-rvs-tab="${i}" aria-selected="${!about && i === 0}" title="${esc(s)}">${esc(nameOf(s, i))}</button>`),
  ].filter(Boolean).join('');
  const out = [{ type: 'html', value: `<figure class="rvs not-prose" data-repo-tabs><div class="rvs-tabs" role="tablist" aria-label="Repositories">${tabs}</div>` }];
  if (about) {
    const list = specs.map((s, i) => {
      const r = repos[i], p = parseSpec(s);
      const bits = r ? [r.language && esc(r.language), `★ ${r.stars}`].filter(Boolean).join(' · ') : '';
      return `<li><button type="button" class="rvs-go" data-rvs-open="${i}"><span class="rvs-name"><span>${esc(p?.owner ?? '')} /</span> <b>${esc(nameOf(s, i))}</b></span>${r?.description ? `<span class="rvs-desc">${esc(r.description)}</span>` : ''}${bits ? `<span class="rvs-meta mono">${bits}</span>` : ''}<span class="rvs-arrow mono">Open →</span></button></li>`;
    }).join('');
    out.push({ type: 'html', value: `<section class="rvs-panel rvs-about" role="tabpanel" data-rvs-panel="about">${own.length ? '<div class="rvs-intro">' : ''}` },
      ...own,
      { type: 'html', value: `${own.length ? '</div>' : ''}<ul class="rvs-list">${list}</ul></section>` });
  }
  const viewers = await Promise.all(specs.map((s) => viewerHtml(s)));
  viewers.forEach((v, i) => out.push({ type: 'html', value: `<section class="rvs-panel" role="tabpanel" data-rvs-panel="${i}"${about || i ? ' hidden' : ''}>${v}</section>` }));
  out.push({ type: 'html', value: `${caption ? `<figcaption class="rvs-cap">${esc(caption)}</figcaption>` : ''}</figure>` });
  return out;
}

export function remarkEmbeds() {
  return async (tree, file) => {
    const path = String(file?.path ?? file?.history?.[0] ?? '');
    const lang = path.replace(/\\/g, '/').match(/\/src\/content\/[^/]+\/([a-z]{2})\//)?.[1] ?? site.languages?.[0] ?? 'en';
    const jobs = [];
    const walk = (parent) => {
      const kids = parent.children ?? [];
      for (let i = 0; i < kids.length; i++) {
        const node = kids[i];
        const at = i;
        if (node.type === 'code' && node.lang === 'repo') {
          jobs.push(viewerHtml(node.value.trim().split(/\s+/)[0]).then((html) => { parent.children[at] = { type: 'html', value: html }; }));
        } else if (node.type === 'leafDirective' && node.name === 'repo') {
          const spec = node.attributes?.name || node.attributes?.repo || node.children?.map(textOf).join('').trim();
          jobs.push(viewerHtml(spec).then((html) => { parent.children[at] = { type: 'html', value: html }; }));
        } else if (node.type === 'containerDirective' && node.name === 'repos') {
          jobs.push(repoTabs(node).then((nodes) => { parent.children[at] = { type: 'embedGroup', children: nodes }; }));
        } else if (node.type === 'leafDirective' && node.name === 'image') {
          parent.children[at] = { type: 'embedGroup', children: imageNodes(node, path) };
        } else if (node.type === 'containerDirective' && node.name === 'grid') {
          parent.children[at] = { type: 'embedGroup', children: gridNodes(node, path) };
        } else if (node.type === 'leafDirective' && node.name === 'model') {
          parent.children[at] = { type: 'html', value: modelHtml(node, lang) };
        } else if (node.type === 'leafDirective' && node.name === 'site') {
          jobs.push(siteNodes(node, path, lang).then((nodes) => { parent.children[at] = { type: 'embedGroup', children: nodes }; }));
        } else if ((node.type === 'containerDirective' || node.type === 'leafDirective') && node.name === 'snippet') {
          parent.children[at] = { type: 'embedGroup', children: snippetNodes(node, path) };
        } else if (node.type === 'code' && !node.data?.framed) {
          parent.children[at] = { type: 'embedGroup', children: codeNodes(node) };
        } else if (node.type === 'textDirective' || node.type === 'leafDirective' || node.type === 'containerDirective') {
          parent.children[at] = node.type === 'textDirective' ? asText(node) : { type: 'paragraph', children: [asText(node)] };
          if (node.type === 'containerDirective') parent.children.splice(at + 1, 0, ...(node.children ?? []));
        } else walk(node);
      }
    };
    walk(tree);
    await Promise.all(jobs);
    // Flatten the groups (a frame is several nodes: its HTML around an image Astro optimises).
    const flat = (parent) => {
      if (!parent.children) return;
      parent.children = parent.children.flatMap((c) => (c.type === 'embedGroup' ? c.children : [c]));
      parent.children.forEach(flat);
    };
    flat(tree);
  };
}

/** A ::site directive → the frame's HTML, split around an image node so Astro resizes the screenshot like any other. */
async function siteNodes(node, mdPath, lang) {
  const a = node.attributes ?? {};
  const caption = node.children?.map(textOf).join('').trim();
  let url;
  try { url = new URL(a.url).href; } catch { return [{ type: 'paragraph', children: [{ type: 'text', value: `::site needs a url="https://…" (got "${a.url ?? ''}")` }] }]; }
  const interactive = a.live !== 'false' && (await canFrame(url, site.url ?? 'https://example.com'));
  // The screenshot: image="…" (next to the Markdown file), else the one `pnpm shots` saved for this address.
  let src = a.image;
  if (!src) {
    const shot = join(process.cwd(), SHOTS_DIR, siteShotName(url));
    if (existsSync(shot) && mdPath) src = relative(dirname(mdPath), shot).split('\\').join('/').replace(/^(?!\.)/, './');
  }
  const host = new URL(url).host;
  const marker = '<!--bf-image-->';
  const html = frameHtml({ url, title: a.title || caption || host, siteUrl: site.url ?? 'https://example.com', interactive, image: src ? marker : '', lang });
  const [before, after] = html.split(marker);
  const open = `<div class="bf-embed">`, close = `${caption ? `<p class="bf-caption">${esc(caption)}</p>` : ''}</div>`;
  if (!src) return [{ type: 'html', value: open + html + close }];
  return [
    { type: 'html', value: open + before },
    { type: 'image', url: src, alt: a.alt ?? `Screenshot of ${host}`, title: null },
    { type: 'html', value: after + close },
  ];
}

/** A ::model directive → a framed stage that scripts/model-embed.ts fills with the viewer once it's near the screen. */
function modelHtml(node, lang) {
  const a = node.attributes ?? {};
  const caption = node.children?.map(textOf).join('').trim();
  const src = a.src ?? '';
  if (!/^\/[^\s]+\.(glb|gltf)$/i.test(src)) return `<p>::model needs src="/models/name.glb" (got "${esc(src)}")</p>`;
  if (!existsSync(join(process.cwd(), 'public', src))) console.warn(`[model] ${src} isn't in public/${src.slice(1)}; the viewer will say it couldn't load it`);
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const hint = ui(lang, 'projects.modelHint') || 'Drag to spin';
  return `<figure class="mv" data-model-embed data-src="${esc(src)}" data-turn="${num(a.turn, 54)}" data-tilt="${num(a.tilt, 26)}" aria-label="3D model${caption ? `: ${esc(caption)}` : ''}">
  <div class="mv-stage" data-model-stage></div>
  <figcaption class="mv-cap">${caption ? `<span class="mv-title">${esc(caption)}</span>` : ''}<span class="mono muted" data-model-note data-hint="${esc(hint)}">Loading model…</span></figcaption>
</figure>`;
}

/* ---------- Code snippets ---------- */
const LANGS = { ts: 'TypeScript', tsx: 'TSX', js: 'JavaScript', mjs: 'JavaScript', jsx: 'JSX', py: 'Python', python: 'Python', sh: 'Shell', bash: 'Shell', zsh: 'Shell',
  powershell: 'PowerShell', ps1: 'PowerShell', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', html: 'HTML', css: 'CSS', md: 'Markdown', markdown: 'Markdown',
  astro: 'Astro', c: 'C', cpp: 'C++', cs: 'C#', java: 'Java', rust: 'Rust', rs: 'Rust', go: 'Go', glsl: 'GLSL', sql: 'SQL', text: 'Text', txt: 'Text', diff: 'Diff', xml: 'XML' };
const EXT_LANG = { py: 'python', ts: 'ts', tsx: 'tsx', js: 'js', mjs: 'js', cjs: 'js', jsx: 'jsx', json: 'json', yml: 'yaml', yaml: 'yaml', toml: 'toml',
  md: 'md', astro: 'astro', html: 'html', css: 'css', sh: 'bash', ps1: 'powershell', c: 'c', h: 'c', cpp: 'cpp', cs: 'csharp', java: 'java',
  rs: 'rust', go: 'go', glsl: 'glsl', frag: 'glsl', vert: 'glsl', sql: 'sql', txt: 'text' };

/** A code block → a framed snippet: a bar with its name (or language) and a Copy button, the highlighted code (Astro's
 *  own highlighting still runs on the code node), and a caption bar under it when there's a caption. */
function codeNodes(node, { title = '', caption = '' } = {}) {
  const name = title || LANGS[(node.lang ?? '').toLowerCase()] || (node.lang ? node.lang.toUpperCase() : 'Code');
  node.data = { ...(node.data ?? {}), framed: true };
  return [
    { type: 'html', value: `<figure class="cb"><div class="cb-bar"><span class="cb-name${title ? ' cb-file' : ''}">${esc(name)}</span><button type="button" class="cb-copy mono" data-copy-code hidden>Copy</button></div>` },
    node,
    { type: 'html', value: `${caption ? `<figcaption class="cb-cap">${esc(caption)}</figcaption>` : ''}</figure>` },
  ];
}

/** ::snippet / :::snippet → a named, captioned code block.
 *    :::snippet[Caption]{title="name"} with a fenced code block inside, closed by :::
 *    ::snippet[Caption]{src="./file.py" title="…" lines="10-24" lang="python"} reads the code from a file next to the
 *    Markdown (title defaults to the file's name, the language to its extension). */
function snippetNodes(node, mdPath) {
  const a = node.attributes ?? {};
  const kids = node.children ?? [];
  const labelNode = node.type === 'containerDirective' ? kids.find((c) => c.data?.directiveLabel) : null;
  const caption = (labelNode ? textOf(labelNode) : node.type === 'leafDirective' ? kids.map(textOf).join('') : '').trim();
  let code;
  if (a.src) {
    const file = a.src.startsWith('/') ? join(process.cwd(), a.src.slice(1)) : join(dirname(mdPath), a.src);
    let text;
    try { text = readFileSync(file, 'utf8'); } catch { return [{ type: 'paragraph', children: [{ type: 'text', value: `::snippet couldn't find ${a.src} (it's read relative to this Markdown file)` }] }]; }
    const m = String(a.lines ?? '').match(/^(\d+)(?:-(\d+))?$/);
    if (m) { const all = text.split(/\r?\n/); text = all.slice(Number(m[1]) - 1, m[2] ? Number(m[2]) : Number(m[1])).join('\n'); }
    const ext = a.src.match(/\.([^./]+)$/)?.[1]?.toLowerCase() ?? '';
    code = { type: 'code', lang: a.lang || EXT_LANG[ext] || ext || null, meta: null, value: text.replace(/\s+$/, '') };
    return codeNodes(code, { title: a.title ?? a.src.split('/').pop(), caption });
  }
  code = kids.find((c) => c.type === 'code');
  if (!code) return [{ type: 'paragraph', children: [{ type: 'text', value: ':::snippet needs a code block inside it (or ::snippet{src="./file"})' }] }];
  return codeNodes(code, { title: a.title ?? '', caption });
}
