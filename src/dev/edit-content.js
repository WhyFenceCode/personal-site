// /<lang>/backend/edit/content and /<lang>/backend/edit/legal: the Markdown and settings editor (see ContentEditor.astro). On Legal
// it lists only the legal pages, and "Details" (the legal block of site.yaml, edit-site.js's legalForm). Reads and writes through /edit/api (edit-plugin.mjs,
// edit-content.mjs). The file list lives in the sidebar, outside the page's own root, so both are looked up.
import { el, api, post, lang, register, markSaved, setStatus } from './edit-common.js';
import { legalForm } from './edit-site.js';
import { frontmatterFields } from './edit-fields.js';
import { writeMode } from './edit-write.js';

export async function initContent(root) {
  const $ = (s) => document.querySelector(s);
  const text = $('#text');
  let list = { groups: [], files: [], docFolders: [] };
  const scope = root.dataset.scope; // 'content' | 'legal'
  const inScope = (x) => (scope === 'legal' ? x.group === 'Legal' : x.group !== 'Legal');
  let current = null, saved = '';
  const fileDirty = () => !!current && text.value !== saved;
  // Legal's "Details" form; it's what shows when no legal page is open.
  const details = scope === 'legal' ? legalForm($('#details'), () => sync()) : null;
  const dirty = () => fileDirty() || !!details?.dirty();
  // The status in the top row; a message too long for it (added an image, an error…) also shows in full in a note
  // under the row for a few seconds, so nothing is cut off.
  let toastTimer = 0;
  const status = (t, k) => {
    setStatus($('#status'), t, k);
    const note = $('#toast');
    if (!note) return;
    clearTimeout(toastTimer);
    if (!k || t.length < 28) { note.hidden = true; return; }
    note.textContent = t; note.className = `ed-toast ${k === 'err' ? 'ed-err' : 'ed-ok'}`; note.hidden = false;
    toastTimer = setTimeout(() => { note.hidden = true; }, k === 'err' ? 9000 : 5000);
  };
  const DRAFT = /^(?:published:[ \t]*false|draft:[ \t]*true)[ \t]*$/m;
  const fmOf = (v) => v.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const sync = () => {
    $('#save').disabled = !dirty();
    if (current || details) status(dirty() ? 'Unsaved' : 'Saved', dirty() ? '' : 'ok');
    words();
    live();
  };
  register({ dirty, save });
  // Blanks in the frontmatter («Date») drawn as chips that open a picker, and "+ Field" (edit-fields.js).
  const fields = frontmatterFields({ text, current: () => current, sync: () => sync(), status: (t, k) => status(t, k), addImage: uploadImageFile, publish: () => publish(),
    // The cover as the preview shows it (for the focus point picker), or null.
    coverSrc: () => { try { return $('#preview').contentDocument?.querySelector('.post-cover img')?.currentSrc || null; } catch { return null; } } });

  /* ---------- The file list, in the sidebar ---------- */
  async function loadList() { list = await (await fetch(api('files'))).json(); renderList(); }
  function renderList() {
    const f = $('#filter')?.value.trim().toLowerCase() ?? '';
    const groups = list.groups.map((g) => {
      const files = list.files.filter((x) => x.group === g && inScope(x) && (!f || `${x.title} ${x.path}`.toLowerCase().includes(f)));
      if (!files.length) return null;
      return el('div', { className: 'ed-group' },
        el('p', { className: 'mono ed-group-name' }, el('span', { textContent: g }), el('span', { className: 'muted', textContent: String(files.length) })),
        el('ul', {}, files.map((x) => el('li', {}, el('a', {
          href: `#${x.path}`, title: x.path,
          ...(current?.path === x.path && { ariaCurrent: 'page' }),
          onclick: (e) => { e.preventDefault(); open(x.path); },
        }, el('span', { className: 't', textContent: x.title }),
          // A draft's tag reads "Publish" on hover; clicking it opens the post and publishes it.
          x.draft && el('span', { className: 'ed-tag ed-draft', title: 'Publish this post', onclick: (e) => { e.preventDefault(); e.stopPropagation(); publish(x.path); } }),
          x.scheduled && el('span', { className: 'ed-tag ed-scheduled', textContent: x.scheduled.slice(5).replace('-', '/'), title: `Scheduled: goes live on ${x.scheduled}` }),
          x.date && g === 'Blog' && el('span', { className: 'd', textContent: x.date.slice(0, 7) }))))));
    }).filter(Boolean);
    if (details) groups.unshift(el('div', { className: 'ed-group' },
      el('p', { className: 'mono ed-group-name' }, el('span', { textContent: 'Site settings' })),
      el('ul', {}, el('li', {}, el('a', {
        href: '#details', title: 'The legal block of src/config/site.yaml', ...(!current && { ariaCurrent: 'page' }),
        onclick: (e) => { e.preventDefault(); showDetails(); },
      }, el('span', { className: 't', textContent: 'Details' }), el('span', { className: 'd', textContent: 'owner, host, dates' }))))));
    $('#files').replaceChildren(...(groups.length ? groups : [el('p', { className: 'ed-hint', textContent: 'No files match.' })]));
    const counts = list.groups.map((g) => [g, list.files.filter((x) => x.group === g && inScope(x)).length]).filter(([, n]) => n);
    if ($('#stats')) $('#stats').textContent = counts.map(([g, n]) => `${n} ${g.toLowerCase()}`).join(' · ');
  }
  if ($('#filter')) $('#filter').oninput = renderList;

  /* ---------- Open, edit, save ---------- */
  async function open(path, { force = false } = {}) {
    if (!force && fileDirty() && !confirm(`Discard your unsaved changes to ${current.path}?`)) return;
    const res = await fetch(api('file', { path }));
    const out = await res.json();
    if (!res.ok) { status(out.error, 'err'); return; }
    // A textarea turns \r\n into \n, so compare against the same (the server writes the file's own endings back).
    current = out; saved = out.text.replace(/\r\n/g, '\n');
    text.value = saved;
    $('#blank').hidden = true; $('#split').hidden = false;
    $('#path').textContent = out.path; $('#path').title = out.path;
    const md = out.path.endsWith('.md');
    $('#image-btn').disabled = !md;
    $('#image-btn').hidden = $('#preview-mode').hidden = false;
    $('#md-tools').hidden = !md;
    text.spellcheck = md;
    history.replaceState(history.state, '', `#${out.path}`);
    setPreview(out.url);
    canWrite();
    fields.opened();
    renderList(); sync();
    text.focus({ preventScroll: true }); text.setSelectionRange(0, 0); text.scrollTop = 0;
    // Bring the editor up under the site header if the page title is still filling the screen (after the router's
    // own scroll to the top on a fresh load).
    setTimeout(() => {
      const top = root.getBoundingClientRect().top;
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64;
      if (top > 140) scrollTo({ top: scrollY + top - header - 8, behavior: 'smooth' });
    }, 60);
  }
  text.oninput = sync;
  /** Legal's Details: the site.yaml form in the editor's place. Unsaved details stay unsaved while a page is open. */
  function showDetails({ force = false } = {}) {
    if (!force && fileDirty() && !confirm(`Discard your unsaved changes to ${current.path}?`)) return;
    current = null; saved = ''; text.value = '';
    $('#split').hidden = true; $('#blank').hidden = false;
    $('#path').textContent = 'src/config/site.yaml · legal'; $('#path').title = '';
    $('#image-btn').hidden = $('#preview-mode').hidden = $('#fields-btn').hidden = true; // nothing to add an image to or preview
    history.replaceState(history.state, '', '#details');
    canWrite();
    renderList(); sync();
  }
  async function save() {
    write.flush(); // the last keystrokes typed in the page
    if (!dirty()) return;
    $('#save').disabled = true; status('Saving…');
    if (details?.dirty()) {
      const r = await details.save();
      if (!r.ok) { status(`Details not saved: ${r.error}`, 'err'); $('#save').disabled = false; return; }
      if (!fileDirty()) { sync(); status('Saved the details to site.yaml', 'ok'); return; }
    }
    const left = fields.left();
    if (left.length) {
      status(`Fill in or remove: ${left.join(', ')}`, 'err');
      $('#save').disabled = false; return;
    }
    const value = text.value;
    markSaved();
    // A Markdown file: the preview already shows it (Write mode, or the live preview), so the page stays as it is,
    // cursor and all: the server is asked not to reload it. Other files (settings, YAML) reload the page.
    const quiet = current.path.endsWith('.md');
    if (!quiet && write.on) { try { keepScroll = { y: $('#preview').contentWindow.scrollY, until: Date.now() + 6000 }; } catch {} }
    const frame = $('#preview');
    let reloaded = false;
    frame.addEventListener('load', () => { reloaded = true; }, { once: true });
    const r = await post('file', { path: current.path, text: value, quiet });
    if (!r.ok) { status(r.error, 'err'); $('#save').disabled = false; return; }
    saved = value; sync();
    if (!quiet) { shown = null; setTimeout(() => { if (!reloaded) reloadPreview(); }, 1500); }
    loadList(); // the title or draft flag may have changed
  }
  $('#save').onclick = save;

  /** Publish a draft: published: false becomes published: true (an old draft: true line goes), one undo step, then save. */
  async function publish(path) {
    if (path && path !== current?.path) { await open(path); if (current?.path !== path) return; }
    const m = DRAFT.exec(fmOf(text.value));
    if (!m) return;
    const at = 4 + m.index; // after the opening "---\n"
    text.focus({ preventScroll: true });
    if (m[0].startsWith('published')) { text.setSelectionRange(at, at + m[0].length); document.execCommand('insertText', false, 'published: true'); }
    else { text.setSelectionRange(at, at + m[0].length + 1); document.execCommand('delete'); } // the line and its newline
    sync();
    await save();
    if (!dirty()) status('Published: it goes live once you commit and push', 'ok');
  }


  /** Words and reading time for Markdown (the body, not the frontmatter); lines for settings. */
  function words() {
    if (!current) return;
    if (!current.path.endsWith('.md')) { $('#words').textContent = `${text.value.split('\n').length} lines · YAML`; return; }
    const body = text.value.replace(/^---\n[\s\S]*?\n---\n?/, '');
    const n = (body.match(/[\p{L}\p{N}’']+/gu) ?? []).length;
    $('#words').textContent = `${n.toLocaleString()} words · ${Math.max(1, Math.round(n / 220))} min read`;
  }

  /* ---------- Writing helpers: Tab, Markdown shortcuts ---------- */
  const insert = (s) => { text.focus(); document.execCommand('insertText', false, s); };
  function wrap(mark) {
    const { selectionStart: a, selectionEnd: b, value } = text;
    const sel = value.slice(a, b);
    if (mark === 'link') {
      insert(`[${sel || 'link text'}](https://)`);
      const end = text.selectionStart - 1; text.setSelectionRange(end - 8, end); // select the "https://"
    } else if (mark === 'h2') {
      const start = value.lastIndexOf('\n', a - 1) + 1;
      text.setSelectionRange(start, start); insert('## ');
    } else {
      insert(`${mark}${sel || 'text'}${mark}`);
      if (!sel) text.setSelectionRange(text.selectionStart - mark.length - 4, text.selectionStart - mark.length);
    }
    sync();
  }
  for (const b of document.querySelectorAll('[data-md]')) b.onclick = () => wrap(b.dataset.md);
  let escaped = false;
  text.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && current?.path.endsWith('.md') && ['b', 'i', 'k'].includes(e.key.toLowerCase())) {
      e.preventDefault(); wrap({ b: '**', i: '_', k: 'link' }[e.key.toLowerCase()]); return;
    }
    // Tab indents; Esc then Tab moves on, as in most code editors.
    if (e.key === 'Escape') { escaped = true; return; }
    if (e.key === 'Tab' && !escaped && !e.shiftKey && !mod) { e.preventDefault(); insert('  '); }
    escaped = false;
  });

  /* ---------- Preview ---------- */
  let previewUrl = null;
  function setPreview(url) {
    previewUrl = url;
    $('#preview-url').textContent = url ?? 'This file has no page of its own';
    $('#open').hidden = !url; if (url) $('#open').href = url;
    $('#reload').disabled = !url;
    $('#preview').src = url ?? 'about:blank';
  }
  function reloadPreview() {
    if (!previewUrl) return;
    try { $('#preview').contentWindow.location.reload(); } catch { $('#preview').src = previewUrl; }
  }
  $('#reload').onclick = () => { shown = null; reloadPreview(); };

  /* ---------- Write: type in the page itself (edit-write.js) ---------- */
  const write = writeMode({
    frame: $('#preview'), text, current: () => current, changed: () => sync(), save: () => save(),
    // Leaving Write: the page is still the typed-in copy; load the real one again (unsaved text goes back in after).
    reload: () => { shown = null; reloadPreview(); },
    status: (t, k) => status(t, k), left: () => fields.left(),
    tools: $('#write-tools'), missing: $('#write-missing'), blockType: $('#block-type'),
  });
  $('#write-missing').onclick = () => previewMode('beside');
  /** Write needs a Markdown file with a page; anything else shows the editor as Beside would. */
  function canWrite() {
    const ok = !!current?.path.endsWith('.md') && !!previewUrl;
    $('#split').classList.toggle('cant-write', !ok);
    write.set(ok && $('#split').classList.contains('write'));
  }
  // Saving reloads the page; keep your place in it.
  let keepScroll = null;

  /* ---------- Live preview: unsaved Markdown, swapped into the page as you type ---------- */
  // The preview is the real page, built from the saved file. While a Markdown file has unsaved changes, its text is
  // rendered by the dev server (with the site's Markdown settings) after a pause in typing, and put in place of the
  // page's text, along with the title. Saving keeps it (it already shows what was saved).
  let liveTimer = 0, liveSeq = 0, shown = null;
  const previewOn = () => !!previewUrl && !$('#split').classList.contains('none');
  function live() {
    clearTimeout(liveTimer);
    if (!current?.path.endsWith('.md') || !previewOn() || write.on) return;
    // Back to the saved text: the real page again, unless what's showing is what was just saved.
    if (!fileDirty()) { if (shown !== null && shown !== saved) { shown = null; reloadPreview(); } liveBadge(false); return; }
    liveTimer = setTimeout(renderLive, 350);
  }
  async function renderLive() {
    const value = text.value, seq = ++liveSeq, path = current?.path;
    if (!path || value === shown) return;
    const r = await post('render', { path, text: value });
    if (seq !== liveSeq || path !== current?.path) return; // typed again, or opened another file, meanwhile
    if (!r.ok) { liveBadge(false, r.error); return; }
    if (swapIn(r)) { shown = value; liveBadge(true); }
  }
  /** Puts rendered text in the preview page in place of its own; false if the page isn't ready or has no text area. */
  function swapIn({ html, title, cover, coverAlt, coverFocus }) {
    let doc;
    try { doc = $('#preview').contentDocument; } catch { return false; }
    const box = doc?.querySelector('.post-prose, .case-prose, .docs-prose, main .prose-site');
    if (!box) return false;
    // What the page puts around the Markdown stays: the docs' source line, title and contents, legal's title and address.
    const legal = current.path.startsWith('src/content/legal/');
    const keep = (n, i) => n.matches?.('.docs-src, .docs-title, .docs-toc, address') || (legal && i === 0 && n.tagName === 'H2');
    const kids = [...box.children];
    const after = kids.find((n) => n.tagName === 'ADDRESS') ?? null;
    kids.forEach((n, i) => { if (!keep(n, i)) n.remove(); });
    for (const t of [...box.childNodes]) if (t.nodeType === 3 && t.textContent.trim()) t.remove();
    const tpl = doc.createElement('template');
    tpl.innerHTML = html;
    box.insertBefore(tpl.content, after);
    const heading = doc.querySelector('#page-title, .docs-title') ?? (legal ? box.querySelector(':scope > h2') : null);
    if (title && heading) heading.textContent = title;
    showCover(doc, cover, coverAlt, coverFocus);
    return true;
  }
  /** A post's cover image, from the unsaved text: the page only has the saved one (or none) until you save. */
  function showCover(doc, cover, alt, focus) {
    const head = doc.querySelector('.post-head');
    if (!head || cover === undefined) return;
    let fig = doc.querySelector('.post-cover');
    for (const t of doc.querySelectorAll('.post-top')) t.hidden = !!cover; // an image wins over a model, site or repo
    if (!cover) { fig?.remove(); return; }
    if (!fig) {
      fig = doc.createElement('figure');
      fig.className = 'post-cover';
      // The page's scoped styles match on its data-astro-cid attribute.
      for (const a of head.attributes) if (a.name.startsWith('data-astro-cid')) fig.setAttribute(a.name, '');
      head.before(fig); // above the title, as on the page
    }
    let img = fig.querySelector('img');
    if (img?.dataset.src !== cover) {
      img = doc.createElement('img');
      img.src = cover; img.dataset.src = cover; img.decoding = 'async';
      fig.replaceChildren(img);
    }
    img.alt = alt ?? '';
    img.style.objectPosition = focus ?? '';
    img.title = 'Click to set the focus point: the spot the crop keeps in view';
  }
  /** The page in the preview without the site's header (and the banner over it): the editor is the frame now. */
  function plainPage() {
    try {
      const doc = $('#preview').contentDocument;
      if (!doc?.head || doc.getElementById('ed-plain')) return;
      const st = doc.createElement('style');
      st.id = 'ed-plain';
      st.textContent = `.site-header, [data-banner] { display: none !important; } html { --header-h: 0px !important; --banner-h: 0px !important; }`;
      doc.head.append(st);
      // A link clicked inside the preview swaps the head without a load; put the style back each time.
      doc.addEventListener('astro:after-swap', () => { if (!doc.getElementById('ed-plain')) doc.head.append(st); });
      // A post's cover: click a spot on it to make that the focus point the crop keeps in view.
      const focus = doc.createElement('style');
      focus.textContent = `.post-cover img, .post-prose > .im img, .post-prose > p > img:only-child { cursor: crosshair; }`;
      doc.head.append(focus);
      doc.addEventListener('click', (e) => {
        const img = e.target instanceof doc.defaultView.HTMLImageElement ? e.target : null;
        if (!img || write.on || !current?.path.startsWith('src/content/blog/')) return;
        if (img.closest('.post-cover')) { e.preventDefault(); e.stopPropagation(); setFocus(focusAt(img, e.clientX, e.clientY)); return; }
        // A picture on its own in the text: the nth one on the page is the nth single-picture line outside a container.
        const singles = [...doc.querySelectorAll('.post-prose > .im img, .post-prose > p > img:only-child')];
        const n = singles.indexOf(img);
        if (n < 0) return;
        e.preventDefault(); e.stopPropagation();
        setImageFocus(n, focusAt(img, e.clientX, e.clientY));
      }, true);
      for (const img of doc.querySelectorAll('.post-cover img')) img.title = 'Click to set the focus point: the spot the crop keeps in view';
    } catch {}
  }
  /** Where a click on a cropped (object-fit: cover) image lands on the whole image, as "x% y%". */
  function focusAt(img, cx, cy) {
    const r = img.getBoundingClientRect(), nw = img.naturalWidth || r.width, nh = img.naturalHeight || r.height;
    const k = Math.max(r.width / nw, r.height / nh), rw = nw * k, rh = nh * k;
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
    const ox = (r.width - rw) * (px ?? 0.5), oy = (r.height - rh) * (py ?? 0.5);
    const pct = (v) => Math.round(Math.min(1, Math.max(0, v)) * 100);
    return `${pct((cx - r.left - ox) / rw)}% ${pct((cy - r.top - oy) / rh)}%`;
  }
  /** Writes focus="x% y%" on the nth picture standing on its own line (a plain ![…](…) becomes ::image first). */
  function setImageFocus(n, v) {
    const lines = text.value.split('\n');
    let i = 0, depth = 0, k = -1, inFm = lines[0]?.trim() === '---', fence = false;
    for (; i < lines.length; i++) {
      const l = lines[i].trim();
      if (inFm) { if (i > 0 && l === '---') inFm = false; continue; }
      if (/^(```|~~~)/.test(l)) { fence = !fence; continue; }
      if (fence) continue;
      if (/^:::\w/.test(l)) { depth++; continue; }
      if (l === ':::') { depth = Math.max(0, depth - 1); continue; }
      if (depth) continue;
      if (/^::image(\[.*?\])?\{.*\}$/.test(l) || /^!\[[^\]]*\]\([^)]+\)$/.test(l)) { if (++k === n) break; }
    }
    if (k !== n || i >= lines.length) { status("Couldn't find that picture in the text.", 'err'); return; }
    let l = lines[i];
    const plain = l.trim().match(/^!\[([^\]]*)\]\(\s*(\S+?)(?:\s+"([^"]*)")?\s*\)$/);
    if (plain) l = `::image${plain[3] ? `[${plain[3]}]` : ''}{src="${plain[2]}" alt="${plain[1].replace(/"/g, "'")}"}`;
    l = / focus="[^"]*"/.test(l) ? l.replace(/ focus="[^"]*"/, ` focus="${v}"`) : l.replace(/\}\s*$/, ` focus="${v}"}`);
    lines[i] = l;
    text.value = lines.join('\n');
    sync();
    status(`Picture focus set to ${v}. Save to keep it.`, 'ok');
  }
  /** Writes coverFocus into the frontmatter: replaces the line, or adds it after coverAlt or cover. */
  function setFocus(v) {
    const value = text.value, line = `coverFocus: "${v}"`;
    const fm = value.match(/^---\r?\n[\s\S]*?\r?\n---/);
    if (!fm) return;
    let head = fm[0];
    if (/^coverFocus:.*$/m.test(head)) head = head.replace(/^coverFocus:.*$/m, line);
    else if (/^coverAlt:.*$/m.test(head)) head = head.replace(/^(coverAlt:.*)$/m, `$1\n${line}`);
    else if (/^cover:.*$/m.test(head)) head = head.replace(/^(cover:.*)$/m, `$1\n${line}`);
    else return;
    text.value = head + value.slice(fm[0].length);
    sync();
    status(`Focus point set to ${v}. Save to keep it.`, 'ok');
  }
  function liveBadge(on, error) {
    const u = $('#preview-url');
    u.classList.toggle('live', on);
    u.classList.toggle('err', !!error);
    u.title = error ? `The preview couldn't show your changes: ${error}` : on ? 'Showing your unsaved changes' : '';
  }
  // A page that loads (a save, the dev server reloading, ↻) starts from the saved file; put unsaved text back on it.
  $('#preview').addEventListener('load', () => {
    shown = null; liveBadge(false);
    plainPage();
    // (The dev server may reload it more than once after a save, so the place is kept for a few seconds.)
    if (keepScroll && Date.now() < keepScroll.until) { const { y } = keepScroll; setTimeout(() => { try { $('#preview').contentWindow.scrollTo(0, y); } catch {} }, 80); }
    if (write.on) write.loaded(); else if (current && fileDirty()) live();
  });
  // None, beside the editor, or below it (under the fold: the editor keeps the screen, scroll down to the page).
  const MODES = ['none', 'beside', 'below', 'write'];
  function previewMode(mode) {
    const split = $('#split');
    for (const m of MODES) split.classList.toggle(m, m === mode);
    for (const b of document.querySelectorAll('#preview-mode [data-mode]')) {
      const on = b.dataset.mode === mode;
      b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1;
    }
    localStorage.setItem('edit.preview', mode);
    canWrite();
    live(); // a preview that comes back on catches up with unsaved text
  }
  for (const b of document.querySelectorAll('#preview-mode [data-mode]')) b.onclick = () => previewMode(b.dataset.mode);
  // Arrow keys move along the switch, as in any radio group.
  $('#preview-mode').onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const now = MODES.indexOf(localStorage.getItem('edit.preview'));
    const next = MODES[(now + d + MODES.length) % MODES.length];
    previewMode(next); $(`#preview-mode [data-mode="${next}"]`).focus();
  };
  const was = localStorage.getItem('edit.preview'); // older versions stored '1' / '0'
  previewMode(MODES.includes(was) ? was : was === '0' ? 'none' : 'beside');

  /* ---------- Images: the button, dropping one on the editor, or pasting one ---------- */
  /** Saves the image next to the open file; returns the path to write in it (./images/x.jpg), or null. */
  async function uploadImageFile(file) {
    if (!current?.path.endsWith('.md')) return null;
    status(`Adding ${file.name || 'the image'}…`);
    const name = file.name || `pasted-${Date.now()}.${(file.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`;
    markSaved();
    if (file.size > 200e6) { status(`That file is ${Math.round(file.size / 1e6)} MB; images can be 200 MB at most.`, 'err'); return null; }
    let res, out;
    try {
      res = await fetch(api('image', { path: current.path, name }), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      out = await res.json();
    } catch (e) { status(`Couldn't add the image: ${e instanceof Error ? e.message : e}`, 'err'); return null; }
    if (!res.ok) { status(out.error, 'err'); return null; }
    status(`Added ${out.ref}${out.note ? ` (${out.note})` : ''}`, 'ok');
    return out.ref;
  }
  async function addImage(file) {
    const ref = await uploadImageFile(file);
    if (!ref) return;
    insertBlock(`![Describe the image](${ref})`);
    status(`Added ${ref}: describe it in the [brackets]`, 'ok');
  }
  /** Puts a block (an image, an embed…) in the text. A block is a paragraph of its own: it goes on a new line after
   *  the one the cursor is on. Never in the frontmatter (that would break the file): with the cursor up there, or not
   *  in the text yet (Write mode, nothing clicked), it goes at the end of the text instead. */
  function insertBlock(block) {
    if (write.on) { write.insertBlock(block); return; } // in the page, after the paragraph the cursor is in
    const { value } = text;
    const fm = value.match(/^---\r?\n[\s\S]*?\r?\n---[^\n]*(\n|$)/);
    const placed = document.activeElement === text || text.selectionEnd > 0;
    let at = value.indexOf('\n', text.selectionEnd);
    if (at < 0) at = value.length;
    if (!placed || write.on || (fm && text.selectionEnd < fm[0].length)) at = value.length;
    const md = `${value.slice(0, at).endsWith('\n\n') || at === 0 ? '' : value.slice(0, at).endsWith('\n') ? '\n' : '\n\n'}${block}\n`;
    if (write.on) {
      // The text box is hidden in Write mode: change it directly, then lay the page out again with the image in it.
      text.value = value.slice(0, at) + md + value.slice(at);
      sync(); write.loaded();
    } else {
      text.focus(); text.setSelectionRange(at, at);
      insert(md);
      sync();
    }
  }
  // Insert ▾: the menu of things to put in the text (edit-fields.js draws it).
  $('#image-btn').onclick = (e) => fields.insertMenu(e.currentTarget, { insertBlock, addImage, upload: uploadImageFile });
  $('#image-file').onchange = (e) => { if (e.target.files[0]) addImage(e.target.files[0]); e.target.value = ''; };
  const pane = $('#editor-pane');
  const hasImage = (e) => [...(e.dataTransfer?.items ?? [])].some((i) => i.type.startsWith('image/'));
  pane.ondragover = (e) => { if (current?.path.endsWith('.md') && hasImage(e)) { e.preventDefault(); pane.classList.add('over'); } };
  pane.ondragleave = () => pane.classList.remove('over');
  pane.ondrop = (e) => {
    pane.classList.remove('over');
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); addImage(f); }
  };
  text.addEventListener('paste', (e) => {
    const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
    if (f && current?.path.endsWith('.md')) { e.preventDefault(); addImage(f); }
  });

  /* ---------- New files ---------- */
  const dialog = $('#new-dialog'), form = $('#new-form');
  if (dialog) newFiles(); // only Content makes new files
  function newFiles() {
  let kind = 'blog', slugTouched = false;
  const slugify = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const KINDS = {
    blog: { title: 'New post', hint: '→ /blog/<slug>/ · starts as a draft' },
    project: { title: 'New project', hint: '→ /projects/<slug>/ · starts as a draft' },
    doc: { title: 'New doc', hint: '→ /backend/docs/<folder>/<slug>/' },
  };
  function setKind(k) {
    kind = k;
    $('#new-title').textContent = KINDS[kind].title;
    $('#slug-hint').textContent = KINDS[kind].hint;
    $('#folder-field').hidden = kind !== 'doc';
    for (const c of document.querySelectorAll('[data-kind]')) { c.classList.toggle('on', c.dataset.kind === kind); c.setAttribute('aria-checked', String(c.dataset.kind === kind)); }
  }
  for (const c of document.querySelectorAll('[data-kind]')) c.onclick = () => { setKind(c.dataset.kind); form.title.focus(); };
  for (const b of document.querySelectorAll('[data-new]')) b.onclick = () => {
    slugTouched = false; form.reset(); $('#new-error').textContent = '';
    form.folder.replaceChildren(el('option', { value: '', textContent: '(top level)' }), ...list.docFolders.map((f) => el('option', { value: f, textContent: f })));
    setKind(b.dataset.new);
    dialog.showModal(); form.title.focus();
  };
  form.title.oninput = () => { if (!slugTouched) form.slug.value = slugify(form.title.value); };
  form.slug.oninput = () => { slugTouched = true; };
  $('#new-cancel').onclick = () => dialog.close();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (dirty() && !confirm(`Discard your unsaved changes to ${current.path}?`)) return;
    markSaved();
    const r = await post('new', { kind, title: form.title.value, slug: form.slug.value, folder: form.folder.value, ...(lang() && { lang: lang() }) });
    if (!r.ok) { $('#new-error').textContent = r.error; return; }
    dialog.close();
    await loadList();
    await open(r.path, { force: true });
    fields.scaffold(); // the empty values become blanks to fill in
    status(fields.left().length ? `Created ${r.path}: fill in the highlighted fields, then save` : `Created ${r.path}`, 'ok');
  };

  }

  /* ---------- Start, and following the address (back/forward, a link to #<file>) ---------- */
  await Promise.all([loadList(), details?.load()]);
  const fromHash = () => decodeURIComponent(location.hash.slice(1));
  const isFile = (h) => h && h !== 'details';
  if (isFile(fromHash())) open(fromHash(), { force: true });
  else if (details) showDetails({ force: true });
  const onHash = () => {
    if (isFile(fromHash())) { if (fromHash() !== current?.path) open(fromHash()); }
    else if (details && current) showDetails();
  };
  addEventListener('hashchange', onHash);
  document.addEventListener('astro:before-swap', () => removeEventListener('hashchange', onHash), { once: true });
}
