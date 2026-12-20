// The content editor's Write mode: type in the page itself, and the Markdown is written for you.
//
// The preview's text area is filled block by block (/edit/api/render with blocks: true) and made editable. Plain
// writing (paragraphs, headings, lists, quotes) is turned back into Markdown as you type; everything else (embeds,
// images, code, tables) stays exactly as written in the file and can only be moved past or deleted here. A block
// you haven't touched keeps its Markdown word for word, so writing in one paragraph doesn't reformat the rest.
// The title and summary at the top of a post or project are typed into the page too and go to the frontmatter.

import { post } from './edit-common.js';

/**
 * @param {{ frame: HTMLIFrameElement, text: HTMLTextAreaElement, current: () => any, changed: () => void,
 *           save: () => void, status: (t: string, k?: string) => void, left: () => string[], tools: HTMLElement,
 *           missing: HTMLElement, blockType: HTMLSelectElement }} ctx
 */
export function writeMode(ctx) {
  const { frame, text, tools, missing, blockType } = ctx;
  let on = false, seq = 0, timer = 0, shift = 0, box = null, doc = null, lastRange = null;
  /** @type {{ md: string, html: string }[]} */
  let blocks = [];
  const FM = /^(---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$))([ \t]*\r?\n)*/;

  /* ---------- Into the page ---------- */
  async function start() {
    const cur = ctx.current();
    if (!on || !cur?.path.endsWith('.md') || !cur.url) return;
    const n = ++seq;
    const r = await post('render', { path: cur.path, text: text.value, blocks: true });
    if (n !== seq || !on || cur !== ctx.current()) return;
    if (!r.ok) { ctx.status(`Can't write in the page: ${r.error}`, 'err'); return; }
    try { doc = frame.contentDocument; } catch { doc = null; }
    box = doc?.querySelector('.post-prose, .case-prose, .docs-prose, main .prose-site');
    if (!box) return; // not loaded yet: the frame's load event calls start() again
    shift = r.shift; blocks = r.blocks;
    const legal = cur.path.startsWith('src/content/legal/');
    const keep = (el, i) => el.matches?.('.docs-src, .docs-title, .docs-toc, address') || (legal && i === 0 && el.tagName === 'H2');
    const kids = [...box.children];
    const after = kids.find((el) => el.tagName === 'ADDRESS') ?? null;
    kids.forEach((el, i) => { if (keep(el, i)) el.contentEditable = 'false'; else el.remove(); });
    for (const t of [...box.childNodes]) if (t.nodeType === 3) t.remove();
    blocks.forEach((b, i) => {
      const tpl = doc.createElement('template');
      tpl.innerHTML = b.html;
      const els = [...tpl.content.children];
      // A block that shows nothing (a docs page's # title, which the page shows above) still has to be kept.
      if (!els.length) { const h = doc.createElement('div'); h.hidden = true; els.push(h); tpl.content.append(h); }
      for (const el of els) {
        if (b.plain) el.dataset.mdBlock = String(i);
        else { el.dataset.mdAtom = String(i); el.contentEditable = 'false'; }
      }
      b.snapshot = els.map((el) => el.outerHTML).join('');
      if (!b.plain) b.cap = captionable(els, b.md);
      box.insertBefore(tpl.content, after);
    });
    box.contentEditable = 'true';
    box.classList.add('ed-writing');
    doc.execCommand('defaultParagraphSeparator', false, 'p');
    styleIn(doc);
    wire(doc, box);
    for (const [sel, key, prompt] of [['#page-title', 'title', 'Title'], ['.lead', 'summary', 'A line about it']]) {
      const t = doc.querySelector(sel);
      if (!t || box.contains(t)) continue;
      t.contentEditable = 'plaintext-only';
      t.classList.add('ed-writing');
      t.dataset.prompt = prompt;
      t.oninput = () => { setFm(key, t.textContent.replace(/\s+/g, ' ').trim()); markEmpty(); placeCaret(); typed(); };
      t.onfocus = t.onblur = () => setTimeout(() => { markEmpty(); placeCaret(); }, 0);
      t.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); t.blur(); } keys(e); };
    }
    // Nothing written yet: one empty paragraph to start in.
    if (![...box.children].some((el) => el.dataset.mdBlock !== undefined || el.dataset.mdAtom !== undefined)) {
      const p = doc.createElement('p'); p.append(doc.createElement('br')); box.insertBefore(p, after);
    }
    trailingLine();
    markEmpty();
    showMissing();
  }

  /* ---------- The block cursor ---------- */
  let caretEl = null, typingTimer = 0;
  /** Puts the block where the caret is: over the next letter, at the size of the text it's in. */
  function placeCaret() {
    if (!doc || !box?.isConnected) return;
    // After a reload (a save, another file) the old block is still "connected" to the old page: make a new one.
    if (!caretEl?.isConnected || caretEl.ownerDocument !== doc) {
      caretEl = doc.createElement('div'); caretEl.id = 'ed-caret'; caretEl.hidden = true; doc.body.append(caretEl);
    }
    const sel = doc.getSelection();
    const node = sel?.anchorNode;
    const el = node && (node.nodeType === 3 ? node.parentElement : node);
    const root = el?.closest?.('.ed-writing');
    if (!sel?.rangeCount || !sel.isCollapsed || !root || (el.closest('[data-md-atom]') && !el.closest('[data-ed-cap]')) || !doc.hasFocus()) { caretEl.hidden = true; return; }
    const fs = parseFloat(doc.defaultView.getComputedStyle(el).fontSize) || 16;
    const range = sel.getRangeAt(0);
    let r = [...range.getClientRects()].find((x) => x.height > 0);
    if (!r) {
      // An empty line has no box of its own: use the start of its block.
      const blk = el.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote') ?? root;
      const b = blk.getBoundingClientRect(), cs = doc.defaultView.getComputedStyle(blk);
      const lh = parseFloat(cs.lineHeight) || fs * 1.35;
      r = { left: b.left + parseFloat(cs.paddingLeft || '0'), top: b.top + parseFloat(cs.paddingTop || '0'), height: lh };
    }
    const w = fs * 0.58, h = fs * 0.95;
    Object.assign(caretEl.style, {
      width: `${w}px`, height: `${h}px`,
      left: `${r.left + doc.defaultView.scrollX}px`,
      top: `${r.top + doc.defaultView.scrollY + (r.height - h) / 2}px`,
    });
    caretEl.hidden = false;
  }
  function typed() {
    if (!caretEl) return;
    caretEl.classList.add('typing');
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => caretEl?.classList.remove('typing'), 700);
  }

  /** Prompts in the empty spots: the title and summary when empty, the whole text when there's none, and the
   *  empty line the cursor is on. */
  function markEmpty() {
    if (!doc || !box) return;
    const blank = (el) => !el.hidden && !el.textContent.trim() && !el.querySelector('img, iframe, video');
    for (const el of doc.querySelectorAll('.ed-empty')) el.classList.remove('ed-empty');
    for (const el of doc.querySelectorAll('.ed-here')) el.classList.remove('ed-here');
    for (const t of doc.querySelectorAll('[data-prompt].ed-writing:not(.prose-site)')) {
      if (!blank(t)) continue;
      t.classList.add('ed-empty');
      if (doc.activeElement === t) t.classList.add('ed-here');
    }
    for (const c of box.querySelectorAll('[data-ed-cap]')) if (!c.textContent.trim()) {
      c.classList.add('ed-empty');
      if (c.contains(doc.getSelection()?.anchorNode)) c.classList.add('ed-here');
    }
    const writable = [...box.children].filter((el) => el.contentEditable !== 'false');
    const caret = caretBlock();
    const only = writable.length === 1 && blank(writable[0]) ? writable[0] : null;
    for (const el of [only, caret && blank(caret) ? caret : null]) {
      if (!el) continue;
      el.dataset.prompt = only === el ? 'Start writing' : 'Type here';
      el.classList.add('ed-empty');
      if (el === caret && doc.activeElement === box) el.classList.add('ed-here');
    }
  }

  /** Writing outlines and the like, inside the page (the editor's CSS doesn't reach into it). */
  function styleIn(d) {
    if (d.getElementById('ed-write-css')) return;
    const s = d.createElement('style');
    s.id = 'ed-write-css';
    s.textContent = `
      /* No boxes: the page looks like itself, with the text using the whole width (a post centres a narrower
         column when it has no contents list). */
      .ed-writing { outline: none !important; }
      /* The cursor is a block like the intro's (components/Loader.astro), drawn by placeCaret(); the browser's own
         line is hidden. It blinks while you wait and holds still while you type. */
      .ed-writing, .ed-writing * { caret-color: transparent; }
      #ed-caret { position: absolute; z-index: 60; pointer-events: none; background: var(--accent-fill); mix-blend-mode: multiply; animation: ed-blink 1s steps(1) infinite; }
      #ed-caret.typing { animation: none; }
      #ed-caret[hidden] { display: none; }
      @keyframes ed-blink { 50% { opacity: 0; } }
      .ed-writing [data-md-atom] { cursor: default; }
      .ed-writing [data-md-atom].ed-picked { outline: 2px solid var(--accent, #6b5bd6) !important; outline-offset: 4px; }
      .ed-writing [data-md-atom]:hover { outline: 1px dashed var(--line, #bbb); outline-offset: 4px; }
      .ed-writing .h-anchor { display: none; }
      /* A caption under an embed: typed straight into; an empty one is a small line with a prompt. */
      .ed-writing [data-ed-cap] { cursor: text !important; outline: none; min-width: 9em; min-height: 1.4em; display: inline-block; }
      .ed-writing figcaption[data-ed-cap], .ed-writing p[data-ed-cap] { display: block; }
      .ed-writing [data-ed-cap].ed-empty::before { position: absolute; left: 50%; transform: translateX(-50%); }
      /* A grid while writing: bigger pictures, spaced out, each with its caption line under it. */
      .ed-writing .ed-grid .ig-rows { display: grid; grid-auto-flow: row; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: 28px 24px; align-items: start; }
      .ed-writing .ed-grid :is(.ig-row, .ig-col) { display: contents; }
      .ed-writing .ed-grid .ig-item { aspect-ratio: auto; height: auto; flex: none; overflow: visible; border: 0; border-radius: 0; background: none; display: flex; flex-direction: column; gap: 8px; }
      .ed-writing .ed-grid .ig-item img { position: static !important; height: auto !important; aspect-ratio: var(--ar); border: 1px solid var(--line, #ccc) !important; border-radius: 10px !important; background: #D6D6D6; }
      .ed-writing .ed-item-cap { display: block; position: relative; font-size: 14px; line-height: 1.4; color: var(--fg, #111); text-align: left; min-height: 1.4em; }
      .ed-writing .ed-item-cap.ed-empty::before { left: 0; transform: none; }
      .ed-writing .ed-grid .ig-cap { margin-top: 18px; }
      .ed-writing .ed-plain-cap { display: block; margin: 10px auto 0; text-align: center; font-size: 14px; color: var(--muted, #777); position: relative; }
      .ed-writing .im-cap [data-ed-cap].ed-empty::before, .ed-writing .cb-cap.ed-empty::before, .ed-writing .mv-title.ed-empty::before { left: 0; transform: none; }
      .ed-writing .cb-cap[data-ed-cap].ed-empty::before { left: 14px; top: 10px; }
      html.has-ring.ring-live .ed-writing [data-ed-cap], html.has-ring.ring-live .ed-writing [data-ed-cap] * { cursor: text !important; }
      /* An empty spot to write in: a small grey prompt with a cursor mark, gone as soon as you type. */
      .ed-empty { position: relative; }
      /* An empty spot: a grey block (the cursor, uncoloured) and a grey prompt. With the cursor in it, the block is
         the real cursor, in colour, and the prompt stays until you type. */
      .ed-empty::before { content: attr(data-prompt); position: absolute; left: 0; top: 0; color: var(--muted, #888);
        opacity: .75; pointer-events: none; white-space: nowrap; font-weight: 400; font-style: normal; padding-left: .76em;
        background: linear-gradient(currentColor, currentColor) 0 50% / .58em .95em no-repeat; }
      .ed-empty.ed-here::before { background: none; }
      /* A filled-in field (the title, the summary) you're not typing in: the same grey block at its end, so it's
         plain you can click in and carry on. It goes while the cursor is in it, since the real cursor takes over. */
      .ed-writing[data-prompt]:not(.prose-site):not(.ed-empty):not(:focus)::after { content: ""; display: inline-block;
        width: .58em; height: .95em; margin-left: .06em; vertical-align: -.12em; background: var(--muted, #888); opacity: .45;
        pointer-events: none; -webkit-text-stroke: 0; }
      /* The site's cursor dot is no good for placing a caret, and with it the page hides the pointer
         (layouts/Base.astro): while writing, the dot goes and the browser's own pointers come back. */
      #ring { display: none !important; }
      html.has-ring.ring-live, html.has-ring.ring-live * { cursor: auto !important; }
      html.has-ring.ring-live .ed-writing, html.has-ring.ring-live .ed-writing * { cursor: text !important; }
      html.has-ring.ring-live .ed-writing [data-md-atom], html.has-ring.ring-live .ed-writing [data-md-atom] * { cursor: default !important; }`;
    d.head.append(s);
  }

  function wire(d, b) {
    if (b.dataset.edWired) return;
    b.dataset.edWired = '1';
    b.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { tidy(); writeBack(); }, 150); markEmpty(); placeCaret(); typed(); showMissing(); });
    const win = d.defaultView;
    for (const t of ['scroll', 'resize', 'focus', 'blur']) win.addEventListener(t, () => setTimeout(() => { markEmpty(); placeCaret(); }, 0));
    // The site's own keys (shortcuts, the page jumps) mustn't act on what you type.
    for (const t of ['keydown', 'keyup', 'keypress']) b.addEventListener(t, (e) => e.stopPropagation());
    b.addEventListener('keydown', keys);
    // Paste as plain text: styles from elsewhere wouldn't survive as Markdown.
    b.addEventListener('paste', (e) => {
      e.preventDefault();
      d.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '');
    });
    b.addEventListener('drop', (e) => e.preventDefault());
    // Links are for editing here, not following (the site's router would take the frame elsewhere).
    d.addEventListener('click', (e) => { if (b.contains(e.target) && e.target.closest?.('a')) { e.preventDefault(); e.stopPropagation(); } }, true);
    d.addEventListener('selectionchange', reflect);
    // Click an embed to pick it (then Backspace or Delete removes it); click anywhere else to let go.
    d.addEventListener('mousedown', (e) => {
      const atom = e.target.closest?.('[data-md-atom]');
      // Clicking a caption, or a repo viewer's tabs and links, uses them rather than picking the embed.
      pick(atom && b.contains(atom) && !e.target.closest('[data-ed-cap], [data-rvs-tab], [data-rvs-open], .rv-file, .rv-tree summary') ? atom : null);
    }, true);
    d.addEventListener('keydown', (e) => { if (picked?.isConnected && !e.target.closest?.('[data-ed-cap]') && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); e.stopPropagation(); removeAtom(picked); } }, true);
  }
  /* ---------- Captions under embeds ---------- */
  /** What kind of caption a block's Markdown can take: 'label' (::image[…], :::grid[…], ::site[…], ::model[…],
   *  :::snippet[…]), 'title' (a plain ![alt](src "caption")), or null (a repo, a table…). */
  function capKind(md) {
    const s = md.trim();
    if (/^:{2,3}(image|grid|site|model|snippet|repos)(?=[\[{\s]|$)/.test(s)) return 'label';
    if (/^!\[[^\]]*\]\([^)]*\)$/.test(s)) return 'title';
    return null;
  }
  /** Makes an embed's caption typeable: its caption line if it has one, a new empty one (with a prompt) if not.
   *  Returns { kind, was } (the caption as it was), or null for embeds without captions. */
  function captionable(els, md) {
    const kind = capKind(md);
    if (!kind) return null;
    // A plain ![alt](src) is a bare picture: a caption line goes under it, and typing in it makes it an ::image.
    if (kind === 'title') {
      const p = els.find((e) => e.querySelector?.('img'));
      if (!p) return null;
      const cap = doc.createElement('span');
      cap.className = 'ed-plain-cap';
      Object.assign(cap, { contentEditable: 'true' });
      cap.dataset.edCap = ''; cap.dataset.prompt = 'Add a caption';
      p.append(cap);
      return { kind, was: '' };
    }
    const fig = els.find((e) => e.matches('figure.im, figure.ig, figure.mv, figure.cb, figure.rvs, .bf-embed')) ?? els.find((e) => e.querySelector?.('figure.im, figure.ig, figure.mv, figure.cb, figure.rvs, .bf-embed'))?.querySelector('figure.im, figure.ig, figure.mv, figure.cb, figure.rvs, .bf-embed');
    if (!fig) return null;
    const mk = (tag, cls) => { const e = doc.createElement(tag); if (cls) e.className = cls; return e; };
    let cap;
    if (fig.matches('.im, .ig')) {
      const cls = fig.matches('.im') ? 'im-cap' : 'ig-cap';
      let bar = fig.querySelector(`:scope > .${cls}`);
      if (!bar) { bar = mk('figcaption', cls); fig.append(bar); }
      cap = [...bar.children].find((c) => c.tagName === 'SPAN' && !c.classList.contains('credit'));
      if (!cap) { cap = mk('span'); bar.prepend(cap); }
    } else if (fig.matches('.mv')) {
      const bar = fig.querySelector('.mv-cap') ?? fig.appendChild(mk('figcaption', 'mv-cap'));
      cap = bar.querySelector('.mv-title') ?? bar.insertBefore(mk('span', 'mv-title'), bar.firstChild);
    } else if (fig.matches('.cb')) {
      cap = fig.querySelector(':scope > .cb-cap') ?? fig.appendChild(mk('figcaption', 'cb-cap'));
    } else if (fig.matches('.rvs')) {
      cap = fig.querySelector(':scope > .rvs-cap') ?? fig.appendChild(mk('figcaption', 'rvs-cap'));
    } else {
      cap = fig.querySelector(':scope > .bf-caption') ?? fig.appendChild(mk('p', 'bf-caption'));
    }
    cap.contentEditable = 'true';
    cap.dataset.edCap = '';
    cap.dataset.prompt = 'Add a caption';
    // In a grid, each picture gets its own caption line too (its ::image[…] label).
    const items = [];
    if (fig.matches('.ig')) [...fig.querySelectorAll('.ig-item')].sort((a, b) => (+a.dataset.i || 0) - (+b.dataset.i || 0)).forEach((it, k) => {
      const c = mk('span', 'ed-item-cap');
      c.contentEditable = 'true';
      c.dataset.edCap = ''; c.dataset.edItem = String(k); c.dataset.prompt = 'Caption this one';
      c.textContent = it.dataset.zoomCaption ?? '';
      it.append(c);
      it.style.order = String(k); // in the order they're written, whatever the page's layout
      items.push(c.textContent.trim());
    });
    if (fig.matches('.ig')) { cap.dataset.prompt = 'Add a caption for the grid'; fig.classList.add('ed-grid'); }
    return { kind, was: cap.textContent.trim(), items };
  }
  /** An embed's Markdown with the caption typed under it. */
  function withCaption(md, kind, text) {
    const t = text.replace(/\s+/g, ' ').trim();
    if (kind === 'label') {
      const label = t ? `[${t.replace(/([\[\]\\])/g, '\\$1')}]` : '';
      return md.replace(/^(\s*:{2,3}[a-z]+)(\[(?:\\.|[^\]\\])*\])?/, (_, head) => head + label);
    }
    // ![alt](src) with a caption → ::image[caption]{src="…" alt="…"}, which the site shows with a caption bar.
    if (!t) return md;
    const m = md.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (!m) return md;
    const q = (v) => v.replace(/"/g, '&quot;');
    return `::image[${t.replace(/([\[\]\\])/g, '\\$1')}]{src="${q(m[2])}" alt="${q(m[1] || t)}"}`;
  }
  const capOf = (run) => run.map((e) => (e.matches('[data-ed-cap]:not([data-ed-item])') ? e : e.querySelector('[data-ed-cap]:not([data-ed-item])'))).find(Boolean);
  const itemCapsOf = (run) => run.flatMap((e) => [...e.querySelectorAll('[data-ed-item]')]);
  const capText = (c) => c.textContent.replace(/\s+/g, ' ').trim();
  /** A grid's Markdown with the k-th picture's caption set: ::image[…]{…}, or the "title" of a ![alt](src). */
  function withItemCaption(md, k, text) {
    let n = -1;
    const lab = text ? `[${text.replace(/([\[\]\\])/g, '\\$1')}]` : '';
    return md.split('\n').map((line) => {
      if (!/^\s*(::image\b|!\[)/.test(line) || ++n !== k) return line;
      if (/^\s*::image/.test(line)) return line.replace(/^(\s*::image)(\[(?:\\.|[^\]\\])*\])?/, (_, head) => head + lab);
      return line.replace(/^(\s*!\[[^\]]*\]\()([^)\s]+)(?:\s+"(?:\\.|[^"\\])*")?\)/, (_, head, src) => `${head}${src}${text ? ` "${text.replace(/(["\\])/g, '\\$1')}"` : ''})`);
    }).join('\n');
  }

  /** An embed, image or code block last in the text gets an empty paragraph after it, so there's somewhere to type. */
  function trailingLine() {
    if (!box?.isConnected) return;
    const last = [...box.children].filter((el) => !el.hidden && el.contentEditable !== 'false' || el.dataset.mdAtom).pop();
    if (last?.dataset.mdAtom === undefined) return;
    const p = doc.createElement('p'); p.append(doc.createElement('br'));
    last.after(p);
  }
  /** The top-level block of the page's text a node is in. */
  const blockOf = (n) => { while (n && n.parentNode !== box) n = n.parentNode; return n; };
  /** Every element of the embed (an image, a site, a grid…) that el is part of. */
  const atomEls = (el) => [...box.querySelectorAll(`[data-md-atom="${el.dataset.mdAtom}"]`)];
  /** Takes an embed out of the page (and so out of the Markdown). */
  function removeAtom(el) {
    for (const x of atomEls(el)) x.remove();
    picked = null;
    trailingLine();
    clearTimeout(timer); writeBack(); markEmpty(); placeCaret(); showMissing();
    ctx.status('Removed it. Ctrl+Z in Beside, or don\'t save, to get it back', 'ok');
  }
  // An embed clicked once is picked (outlined); Backspace or Delete then removes it.
  let picked = null;
  function pick(el) {
    picked?.ownerDocument && atomEls(picked).forEach((x) => x.classList.remove('ed-picked'));
    picked = el;
    if (el) atomEls(el).forEach((x) => x.classList.add('ed-picked'));
  }
  function keys(e) {
    const mod = e.ctrlKey || e.metaKey;
    // In a caption: one line, and Backspace/Delete at its edges stay inside it.
    const sel0 = doc.getSelection(), inCap = sel0?.anchorNode && (sel0.anchorNode.nodeType === 3 ? sel0.anchorNode.parentElement : sel0.anchorNode)?.closest?.('[data-ed-cap]');
    if (inCap) {
      if (e.key === 'Enter') { e.preventDefault(); return; }
      if ((e.key === 'Backspace' || e.key === 'Delete') && sel0.isCollapsed) {
        const r = doc.createRange(); r.selectNodeContents(inCap);
        if (e.key === 'Backspace') r.setEnd(sel0.anchorNode, sel0.anchorOffset); else r.setStart(sel0.anchorNode, sel0.anchorOffset);
        if (!r.toString().length) { e.preventDefault(); return; }
      }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); flush(); ctx.save(); }
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      if (picked?.isConnected) { e.preventDefault(); removeAtom(picked); return; }
      // Backspace right after an embed (at the start of the line below it), or Delete right before one: removes it.
      const sel = doc.getSelection();
      if (sel?.rangeCount && sel.isCollapsed) {
        const r = sel.getRangeAt(0), blk = blockOf(r.startContainer);
        if (blk) {
          const edge = doc.createRange();
          if (e.key === 'Backspace') { edge.setStart(blk, 0); edge.setEnd(r.startContainer, r.startOffset); }
          else { edge.setStart(r.startContainer, r.startOffset); edge.setEnd(blk, blk.childNodes.length); }
          const at = edge.toString().length === 0 && !edge.cloneContents().querySelector?.('img, iframe, video');
          const next = e.key === 'Backspace' ? blk.previousElementSibling : blk.nextElementSibling;
          if (at && next?.dataset.mdAtom !== undefined) { e.preventDefault(); removeAtom(next); return; }
        }
      }
    }
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); flush(); ctx.save(); }
    else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); link(); }
  }

  /* ---------- Back to Markdown ---------- */
  function flush() { if (timer) { clearTimeout(timer); writeBack(); } }
  /** Writes the page back into the text. With extra: that block goes in after the one `after` belongs to (at the end
   *  if none); returns its place among the blocks. */
  function writeBack(after = null, extra = null) {
    timer = 0;
    let placedAt = -1;
    if (!box?.isConnected) return;
    const out = [];
    const els = [...box.children].filter((el) => el.contentEditable !== 'false' || el.dataset.mdAtom);
    for (let i = 0; i < els.length; ) {
      const el = els[i];
      const id = el.dataset.mdAtom ?? el.dataset.mdBlock;
      // A run of elements from the same block: its Markdown as it was if nothing in it changed.
      let j = i + 1;
      if (id !== undefined) while (j < els.length && (els[j].dataset.mdAtom ?? els[j].dataset.mdBlock) === id) j++;
      const run = els.slice(i, j);
      const b = id !== undefined ? blocks[+id] : null;
      if (el.dataset.mdAtom) {
        let md = b.md;
        const cap = b.cap && capOf(run), now = cap ? capText(cap) : '';
        if (cap && now !== b.cap.was) md = withCaption(md, b.cap.kind, now);
        if (b.cap?.items?.length) itemCapsOf(run).forEach((c) => {
          const k = +c.dataset.edItem, t = capText(c);
          if (t !== b.cap.items[k]) md = withItemCaption(md, k, t);
        });
        out.push(md);
      }
      else if (b && run.map(bare).join('') === b.snapshot) out.push(b.md);
      else for (const x of run) { const md = blockMd(x).trim(); if (md) out.push(md); }
      if (extra != null && placedAt < 0 && after && run.includes(after)) { placedAt = out.length; out.push(extra); }
      i = j;
    }
    if (extra != null && placedAt < 0) { placedAt = out.length; out.push(extra); }
    const body = out.join('\n\n');
    const m = text.value.match(FM);
    const head = m ? m[1] + '\n' : '';
    const value = `${head}${body}\n`;
    if (value !== text.value) { text.value = value; ctx.changed(); }
    return placedAt;
  }
  /** Puts a block (an image, an embed…) in after the paragraph the cursor is in, lays the page out again, and
   *  scrolls to it. With the cursor nowhere in the text, it goes at the end. */
  async function insertBlock(block) {
    if (!box?.isConnected) return false;
    if (timer) clearTimeout(timer);
    const sel = doc?.getSelection?.();
    let after = sel?.rangeCount ? sel.getRangeAt(0).startContainer : null;
    while (after && after.parentNode !== box) after = after.parentNode;
    const at = writeBack(after, block);
    await start();
    const el = box?.querySelector(`[data-md-atom="${at}"], [data-md-block="${at}"]`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return true;
  }

  /** An element's HTML without the prompt marks this file adds, to tell whether it was changed. */
  function bare(el) {
    const c = el.cloneNode(true);
    for (const x of [c, ...c.querySelectorAll('.ed-empty, .ed-here, [data-prompt]')]) {
      x.classList.remove('ed-empty', 'ed-here'); if (!x.classList.length) x.removeAttribute('class');
      x.removeAttribute('data-prompt');
    }
    return c.outerHTML;
  }

  /** One block element as Markdown. */
  function blockMd(el) {
    const tag = el.tagName;
    const h = tag.match(/^H([1-6])$/);
    if (h) return `${'#'.repeat(Math.max(1, +h[1] - shift))} ${inline(el).trim()}`;
    if (tag === 'UL' || tag === 'OL') return list(el, '');
    if (tag === 'BLOCKQUOTE') {
      const inner = [...el.children].some(isBlock) ? [...el.children].map(blockMd).filter((s) => s.trim()).join('\n\n') : lineSafe(inline(el).trim());
      return inner.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
    }
    if (tag === 'HR') return '---';
    if (tag === 'PRE') return '```\n' + el.textContent.replace(/\n$/, '') + '\n```';
    if ((tag === 'DIV' || tag === 'P') && [...el.children].some(isBlock)) return [...el.children].map(blockMd).filter((s) => s.trim()).join('\n\n');
    return lineSafe(inline(el).trim());
  }
  const isBlock = (el) => /^(P|H[1-6]|UL|OL|BLOCKQUOTE|PRE|HR|DIV)$/.test(el.tagName);
  function list(el, indent) {
    const start = el.tagName === 'OL' ? Number(el.getAttribute('start') ?? 1) : 0;
    return [...el.children].filter((li) => li.tagName === 'LI').map((li, i) => {
      const marker = el.tagName === 'OL' ? `${start + i}. ` : '- ';
      const pad = indent + ' '.repeat(marker.length);
      const own = [...li.childNodes].filter((c) => !(c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName)));
      const words = own.map((c) => (c.nodeType === 1 && c.tagName === 'P' ? inline(c) : inlineNode(c))).join('').trim();
      const nested = [...li.children].filter((c) => /^(UL|OL)$/.test(c.tagName)).map((c) => '\n' + list(c, pad)).join('');
      return `${indent}${marker}${lineSafe(words)}${nested}`;
    }).join('\n');
  }
  const inline = (el) => [...el.childNodes].map(inlineNode).join('');
  function inlineNode(n) {
    if (n.nodeType === 3) return escapeMd(n.textContent.replace(/\u00a0/g, ' ').replace(/\s*\n\s*/g, ' '));
    if (n.nodeType !== 1) return '';
    const tag = n.tagName;
    if (n.classList.contains('h-anchor')) return '';
    if (tag === 'BR') return n.nextSibling ? '\\\n' : '';
    if (tag === 'STRONG' || tag === 'B') return wrap(inline(n), '**');
    if (tag === 'EM' || tag === 'I') return wrap(inline(n), '*');
    if (tag === 'DEL' || tag === 'S') return wrap(inline(n), '~~');
    if (tag === 'CODE') return '`' + n.textContent + '`';
    if (tag === 'A') {
      const words = inline(n);
      const href = n.getAttribute('href') ?? '';
      return href ? `[${words}](${href.replace(/ /g, '%20').replace(/\)/g, '%29')})` : words;
    }
    return inline(n);
  }
  /** **x** with the spaces outside the marks (Markdown ignores `** x**`). */
  function wrap(s, mark) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : s;
  }
  const escapeMd = (s) => s.replace(/\\/g, '\\\\').replace(/([*_`[\]<])/g, '\\$1');
  /** A line that would start a heading, list or quote in Markdown, kept as words. */
  const lineSafe = (s) => s.replace(/^([#>+-])(?=\s|$)/, '\\$1').replace(/^(\d+)([.)])(?=\s)/, '$1\\$2');

  /** Sets a frontmatter field's value (a title or summary typed in the page). */
  function setFm(key, value) {
    const m = text.value.match(FM);
    if (!m) return;
    const quoted = /^[\s\-?:,[\]{}#&*!|>'"%@`]|: | #|\s$|^(true|false|null|yes|no|~|[\d.+-]+)$/i.test(value) || value === '' ? JSON.stringify(value) : value;
    const line = new RegExp(`^${key}:.*$`, 'm');
    const fm = line.test(m[1]) ? m[1].replace(line, `${key}: ${quoted}`) : m[1].replace(/\r?\n---[ \t]*(\r?\n|$)$/, `\n${key}: ${quoted}$&`);
    text.value = fm + text.value.slice(m[1].length);
    ctx.changed();
  }

  /* ---------- The toolbar ---------- */
  /** The block the caret is in, inside the text area. */
  function caretBlock() {
    const sel = doc?.getSelection();
    let n = sel?.anchorNode;
    if (!n || !box?.contains(n)) return null;
    if (n.nodeType === 3) n = n.parentElement;
    return n.closest('li, h1, h2, h3, h4, h5, h6, blockquote, p, pre');
  }
  function reflect() {
    const sel = doc?.getSelection();
    if (sel?.rangeCount && box?.contains(sel.anchorNode)) lastRange = sel.getRangeAt(0).cloneRange();
    markEmpty();
    placeCaret();
    const b = caretBlock();
    blockType.disabled = !b;
    if (!b) return;
    const li = b.closest('li');
    blockType.value = li ? (li.parentElement.tagName === 'OL' ? 'ol' : 'ul') : b.closest('blockquote') ? 'blockquote' : b.tagName.toLowerCase().replace('h1', 'h2').replace(/h[5-6]/, 'h4').replace('pre', 'p');
  }
  /** Back into the page where the caret was (a click on the toolbar takes the focus out of it). */
  function refocus() {
    box.focus();
    if (lastRange && box.contains(lastRange.startContainer)) { const s = doc.getSelection(); s.removeAllRanges(); s.addRange(lastRange); }
  }
  /** Chrome sometimes puts a new list inside the paragraph it came from; lift it out. */
  function tidy() {
    for (const p of [...box.querySelectorAll(':scope > p')]) {
      const inner = [...p.children].filter((c) => /^(UL|OL|BLOCKQUOTE|H[1-6]|PRE)$/.test(c.tagName));
      if (!inner.length) continue;
      if (!p.textContent.trim() || [...p.childNodes].every((c) => inner.includes(c) || !c.textContent.trim())) p.replaceWith(...inner);
    }
    for (const li of box.querySelectorAll('li')) if (!li.textContent.trim() && !li.querySelector('ul, ol') && li.parentElement.children.length > 1 && li !== caretBlock()?.closest('li')) li.remove();
  }
  /** How far into its block the caret is, in characters, and putting it back there (a type change moves it). */
  function caretAt() {
    const sel = doc.getSelection(), b = caretBlock();
    if (!sel?.rangeCount || !b) return -1;
    const r = doc.createRange(); r.selectNodeContents(b); r.setEnd(sel.anchorNode, sel.anchorOffset);
    return r.toString().length;
  }
  function caretTo(n) {
    const b = caretBlock();
    if (!b || n < 0) return;
    const walk = doc.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      if (n <= t.length) { const s = doc.getSelection(); s.collapse(t, n); return; }
      n -= t.length;
    }
  }
  blockType.onchange = () => {
    if (!doc || !box) return;
    refocus();
    const at = caretAt();
    const v = blockType.value;
    const b = caretBlock();
    const inList = b?.closest('li')?.parentElement.tagName;
    if (v === 'ul' || v === 'ol') {
      if (inList?.toLowerCase() !== v) doc.execCommand(v === 'ul' ? 'insertUnorderedList' : 'insertOrderedList');
    } else {
      if (inList) doc.execCommand(inList === 'UL' ? 'insertUnorderedList' : 'insertOrderedList'); // out of the list first
      doc.execCommand('formatBlock', false, `<${v}>`);
    }
    tidy();
    caretTo(at);
    reflect();
    writeBack();
  };
  function command(c) { if (!doc || !box) return; refocus(); doc.execCommand(c); writeBack(); }
  function link() {
    if (!doc || !box) return;
    const sel = doc.getSelection();
    if (!sel || sel.isCollapsed || !box.contains(sel.anchorNode)) { ctx.status('Select the words to link first', 'err'); return; }
    const was = sel.anchorNode.parentElement?.closest('a')?.getAttribute('href') ?? 'https://';
    const range = sel.getRangeAt(0);
    const url = prompt('Link to (leave empty to remove the link)', was);
    if (url === null) return;
    refocus(); sel.removeAllRanges(); sel.addRange(range);
    doc.execCommand(url.trim() ? 'createLink' : 'unlink', false, url.trim());
    writeBack();
  }
  for (const btn of tools.querySelectorAll('[data-write]')) {
    btn.onmousedown = (e) => e.preventDefault(); // keep the page's selection
    btn.onclick = () => (btn.dataset.write === 'link' ? link() : command(btn.dataset.write));
  }

  /** The small note when the frontmatter has blanks or lacks something only the Markdown view can fill in. */
  function showMissing() {
    const left = ctx.left();
    missing.hidden = !left.length;
    if (left.length) {
      missing.textContent = `${left.length === 1 ? '1 field' : `${left.length} fields`} to fill in ↗`;
      missing.title = `Frontmatter still to fill in: ${left.join(', ')}. Switch to Beside or Below to fill it in.`;
    }
  }

  return {
    /** Turn Write mode on or off (the preview switch). */
    set(v) {
      if (v === on) return;
      on = v; tools.hidden = !on; if (!on) missing.hidden = true;
      seq++;
      if (on) start(); else if (box?.isConnected) { flush(); box = null; ctx.reload?.(); }
    },
    get on() { return on; },
    /** The page loaded (opened a file, saved, reloaded): fill it in for writing again. */
    loaded() { if (on) start(); },
    /** Before a save, so the last keystrokes are in. */
    flush,
    insertBlock,
    showMissing,
  };
}
