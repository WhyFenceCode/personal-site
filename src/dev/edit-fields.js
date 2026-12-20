// Frontmatter fields for the content editor (edit-content.js): blanks to fill in, shown as chips in the text.
//
// A blank is «Label» in the frontmatter, e.g. `date: «Date»`. The editor draws a chip over it; clicking it (or Enter
// with the cursor in it) opens a picker for that field: a date picker, a choice of values, the card image… and the
// picked value replaces the blank. "+ Field" adds a field the file doesn't have yet, as a blank. A file can't be
// saved while a blank is left (the build would fail on it); remove a field from its picker instead.
// The fields mirror the collections' schemas in src/content.config.ts.
import { el, api, setStatus } from './edit-common.js';

/* ---------- The fields of each kind of file ---------- */
const BLOG = [
  { key: 'title', label: 'Title', kind: 'text', need: true },
  { key: 'date', label: 'Date', kind: 'date', need: true, hint: 'Published on; newest posts come first' },
  { key: 'updated', label: 'Updated', kind: 'date', hint: 'When you last changed it a lot' },
  { key: 'summary', label: 'Summary', kind: 'long', need: true, hint: 'One or two lines: on the blog page and in link previews' },
  { key: 'cover', label: 'Cover', kind: 'header', hint: 'What goes at the top of the post: an image, a 3D model, a site or a repo' },
  { key: 'coverAlt', label: 'Describe the image', kind: 'text', hint: 'For screen readers: what the cover shows' },
  { key: 'coverFocus', label: 'Focus point', kind: 'focus', hint: 'The spot to keep in view when the cover is cropped: click it on the image' },
  { key: 'model', label: '3D model', kind: 'model', hint: 'A .glb in public/models/ to drag and spin at the top' },
  { key: 'live', label: 'Live site', kind: 'url', hint: 'A website, in the browser frame at the top' },
  { key: 'repo', label: 'GitHub repo', kind: 'repo', hint: 'A public repo at the top: owner/name, or paste its GitHub link' },
  { key: 'tags', label: 'Tags', kind: 'list', hint: 'For the filter on the blog page' },
  { key: 'published', label: 'Published', kind: 'publish', hint: 'When it goes live: now, never yet (a draft), on its date, or on a day you pick' },
];
const ARTS = ['orbit', 'strata', 'tidal', 'ledger', 'arc', 'meridian', 'portrait', 'harbour'];
const PROJECTS = [
  { key: 'title', label: 'Title', kind: 'text', need: true },
  { key: 'year', label: 'Year', kind: 'year', need: true },
  { key: 'kind', label: 'Kind', kind: 'text', need: true, hint: 'A label on the card, e.g. "Web app"' },
  { key: 'category', label: 'Category', kind: 'text', need: true, hint: 'For the filter on the projects page' },
  { key: 'role', label: 'Role', kind: 'text', need: true, hint: 'What you did, e.g. "Lead engineer"' },
  { key: 'client', label: 'Client', kind: 'text' },
  { key: 'stack', label: 'Stack', kind: 'list', hint: 'Tools and languages' },
  { key: 'services', label: 'Services', kind: 'list' },
  { key: 'summary', label: 'Summary', kind: 'long', need: true, hint: 'One line, on the card and in link previews' },
  { key: 'cover', label: 'Picture', kind: 'header', hint: 'What the project\'s card and the top of its page show' },
  { key: 'model', label: '3D model', kind: 'model', hint: 'A .glb in public/models/ to spin on the card' },
  { key: 'live', label: 'Live site', kind: 'url', hint: 'The site itself: "Visit the site", screenshot and live preview' },
  { key: 'repo', label: 'GitHub repo', kind: 'repo', hint: 'A public repo: owner/name, or paste its GitHub link' },
  { key: 'showcase', label: 'Top of the page', kind: 'enum', options: ['site', 'repo', 'none'], hint: 'site = the browser frame, repo = the repo viewer (needs repo), none' },
  { key: 'art', label: 'Placeholder art', kind: 'enum', options: ARTS, hint: 'Drawn when there is no cover, model or screenshot' },
  { key: 'featured', label: 'Featured', kind: 'bool', hint: 'Featured projects come first on the home page' },
  { key: 'order', label: 'Order', kind: 'number', hint: 'Lower comes first (default 100)' },
  { key: 'preview', label: 'Live preview', kind: 'bool', hint: 'No = never offer the interactive preview' },
  { key: 'published', label: 'Published', kind: 'publish', hint: 'When it goes live: now, never yet (a draft), or on a day you pick' },
];
const EXPERIENCE = [
  { key: 'company', label: 'Company', kind: 'text', need: true },
  { key: 'role', label: 'Role', kind: 'text', need: true },
  { key: 'location', label: 'Location', kind: 'text' },
  { key: 'start', label: 'Start', kind: 'month', need: true },
  { key: 'end', label: 'End', kind: 'month', hint: 'Leave out for "now"' },
  { key: 'tags', label: 'Tags', kind: 'list' },
];
const EDUCATION = [
  { key: 'title', label: 'Title', kind: 'text', need: true, hint: 'Degree or certificate' },
  { key: 'institution', label: 'Institution', kind: 'text', need: true },
  { key: 'kind', label: 'Kind', kind: 'enum', options: ['degree', 'exchange', 'certificate', 'course'] },
  { key: 'start', label: 'Start', kind: 'month' },
  { key: 'end', label: 'End', kind: 'month', need: true, hint: 'For a certificate: when you got it' },
  { key: 'grade', label: 'Grade', kind: 'text' },
  { key: 'highlight', label: 'Highlight', kind: 'text', hint: 'The one line on the home page' },
  { key: 'courses', label: 'Courses', kind: 'list' },
  { key: 'url', label: 'Verify link', kind: 'url' },
  { key: 'expires', label: 'Expires', kind: 'month' },
  { key: 'featured', label: 'Featured', kind: 'bool' },
  { key: 'order', label: 'Order', kind: 'number' },
];
const PAGES = [
  { key: 'title', label: 'Title', kind: 'text', need: true },
  { key: 'description', label: 'Description', kind: 'long' },
  { key: 'lead', label: 'Lead', kind: 'long', hint: 'The intro line under the title' },
];
const LEGAL = [{ key: 'title', label: 'Title', kind: 'text', need: true }, { key: 'order', label: 'Order', kind: 'number' }];
const KINDS = [
  [/^src\/content\/blog\//, BLOG], [/^src\/content\/projects\//, PROJECTS], [/^src\/content\/experience\//, EXPERIENCE],
  [/^src\/content\/education\//, EDUCATION], [/^src\/content\/pages\//, PAGES], [/^src\/content\/legal\//, LEGAL],
];
export const fieldsOf = (path) => KINDS.find(([r]) => r.test(path ?? ''))?.[1] ?? null;

/* ---------- YAML values ---------- */
const RESERVED = /^(true|false|yes|no|on|off|null|~)$/i;
/** A string as YAML: bare when that reads back as the same string, otherwise in double quotes. */
export function yamlStr(s, inFlow = false) {
  s = String(s).trim();
  const bare = s && /^[\p{L}_(]/u.test(s) && !/[:#]\s|[:#]$|\s#|["'\n\t]|^[-?:,[\]{}#&*!|>%@`]/u.test(s) && !RESERVED.test(s) && !(inFlow && /[,[\]{}]/.test(s));
  return bare ? s : JSON.stringify(s);
}
const yamlList = (s) => `[${String(s).split(',').map((x) => x.trim()).filter(Boolean).map((x) => yamlStr(x, true)).join(', ')}]`;

const ICON = { publish: '↑', focus: '⌖', repo: '⌥', date: '▦', month: '▦', year: '#', number: '#', bool: '◐', list: '≡', enum: '▾', header: '▣', model: '◆', url: '↗', text: '✎', long: '✎' };

/* ---------- Where things are in the text ---------- */
const BLANK = /«([^«»\n]{1,60})»/g;
/** A date or date-and-time value as the editor shows it, in your own time zone: "Dec 21, 2026" or "Dec 21, 2026, 3:00 PM". */
function niceWhen(v) {
  const s = String(v).replace(/^["']|["']$/g, '');
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return new Date(`${s}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
  const d = new Date(s);
  return isNaN(+d) ? s : d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
/** A date value split into your local day and time ("" when it has no time), for the pickers. */
function localParts(v) {
  const s = String(v ?? '').replace(/^["']|["']$/g, '');
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return [s, ''];
  const d = new Date(s);
  if (isNaN(+d)) return [new Date().toLocaleDateString('sv'), ''];
  return [d.toLocaleDateString('sv'), d.toTimeString().slice(0, 5)];
}
/** A local day and (optional) time from the pickers, as the file keeps it: the day alone, or the moment in UTC. */
function toUtc(day, time) {
  if (!day) return null;
  if (!time) return day;
  return new Date(`${day}T${time}`).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
/** What a filled-in field's pill says. */
function niceValue(f, v) {
  const s = v.replace(/^["']|["']$/g, '');
  if (f.kind === 'date') return niceWhen(v);
  if (f.kind === 'publish') return s === 'true' ? 'Published' : s === 'false' ? 'Draft' : s === 'date' ? 'On its date' : `On ${niceWhen(v)}`;
  if (f.kind === 'header' || f.kind === 'model') return s.split('/').pop();
  if (f.kind === 'bool') return s === 'true' ? 'Yes' : 'No';
  return s;
}
/** The frontmatter's text range (between the --- lines), or null. */
function frontmatter(value) {
  const m = value.match(/^---\n([\s\S]*?)\n---(\n|$)/);
  return m ? { start: 4, end: 4 + m[1].length } : null;
}
/** Every blank in the frontmatter: where it is, its label, and the field on its line. */
function blanksIn(value, fields) {
  const fm = frontmatter(value);
  if (!fm) return [];
  const out = [];
  for (const m of value.slice(fm.start, fm.end).matchAll(BLANK)) {
    const start = fm.start + m.index;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const key = value.slice(lineStart, start).match(/^\s*(?:-\s+)?([\w-]+)\s*:/)?.[1];
    const field = fields?.find((f) => f.key === key) ?? { key, label: m[1], kind: 'text' };
    out.push({ start, end: start + m[0].length, label: m[1], field });
  }
  return out;
}
/** Fields with a value already, one line each, that have a picker: a pill sits over the value, to change it. */
const PILLED = new Set(['date', 'publish', 'header', 'model', 'url', 'repo', 'enum', 'bool', 'focus', 'month', 'year', 'number']);
function filledIn(value, fields, skipLine) {
  const fm = frontmatter(value);
  if (!fm || !fields) return [];
  const out = [], body = value.slice(fm.start, fm.end);
  for (const m of body.matchAll(/^([\w-]+)([ \t]*:[ \t]*)([^\n]*?)[ \t]*$/gm)) {
    const field = fields.find((f) => f.key === m[1]);
    if (!field || !PILLED.has(field.kind) || !m[3] || m[3].includes('«') || /^[|>[{]$/.test(m[3])) continue;
    const lineStart = fm.start + m.index, start = lineStart + m[1].length + m[2].length;
    if (lineStart === skipLine) continue;
    if (field.kind === 'publish' && /^false$/.test(m[3])) continue; // the Publish chip sits there instead
    out.push({ start, end: start + m[3].length, label: niceValue(field, m[3]), value: m[3], field, filled: true });
  }
  return out;
}
/** The keys the frontmatter has (top level only). */
const keysIn = (value) => {
  const fm = frontmatter(value);
  return fm ? [...value.slice(fm.start, fm.end).matchAll(/^([\w-]+)\s*:/gm)].map((m) => m[1]) : [];
};
/** The whole line (and its indented or "- " continuation lines) of a top-level key: [start, end) including the newline. */
function lineOf(value, key) {
  const fm = frontmatter(value);
  if (!fm) return null;
  const m = value.slice(fm.start, fm.end + 1).match(new RegExp(`^${key}\\s*:.*\\n(?:(?:[ \\t]+|- ).*\\n)*`, 'm'));
  return m ? [fm.start + m.index, fm.start + m.index + m[0].length] : null;
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * Sets up the blanks for the editor's textarea.
 * ctx: { text, current() (the open file or null), sync(), status(text, kind), addImage(file) → ref }
 */
export function frontmatterFields(ctx) {
  const { text } = ctx;
  const fields = () => fieldsOf(ctx.current()?.path);

  /* ---- The chips: a copy of the text laid over the textarea, everything but the blanks see-through ---- */
  const wrap = text.parentElement;
  const marks = el('div', { className: 'ed-marks', ariaHidden: 'true' });
  const inner = el('div', { className: 'ed-marks-in' });
  marks.append(inner); wrap.append(marks);
  let blanks = [];
  // The line the cursor is on shows its plain text, so it can be typed into; other filled-in lines get their pill.
  const caretLine = () => (document.activeElement === text ? text.value.lastIndexOf('\n', text.selectionStart - 1) + 1 : -1);
  let drawnLine = -2;
  function draw() {
    drawnLine = caretLine();
    blanks = ctx.current() ? [...blanksIn(text.value, fields()), ...filledIn(text.value, fields(), drawnLine)].sort((x, y) => x.start - y.start) : [];
    // A draft post or project: a Publish card just after its published: false (or old draft: true) line.
    const fm = fields() === BLOG || fields() === PROJECTS ? frontmatter(text.value) : null;
    const draft = fm && /^(?:published:[ \t]*false|draft:[ \t]*true)[ \t]*$/m.exec(text.value.slice(fm.start, fm.end));
    const draftEnd = draft ? fm.start + draft.index + draft[0].length : -1;
    if (!blanks.length && draftEnd < 0) { inner.replaceChildren(); marks.hidden = true; return; }
    marks.hidden = false;
    let html = '', at = 0;
    const marksAt = [...blanks.map((b, i) => ({ at: b.start, b, i })), ...(draftEnd >= 0 ? [{ at: draftEnd, publish: true }] : [])].sort((x, y) => x.at - y.at);
    marksAt.forEach(({ b, i, publish }) => {
      if (publish) {
        html += esc(text.value.slice(at, draftEnd));
        html += `<span class="ed-publish-at"><button type="button" class="ed-publish" title="Set published: true and save. It goes live once you commit and push.">Publish</button></span>`;
        at = draftEnd;
        return;
      }
      html += esc(text.value.slice(at, b.start));
      if (b.filled) {
        html += `<span class="ed-val" data-i="${i}">${esc(b.value)}<button type="button" class="ed-valpill" data-i="${i}" title="Change ${esc(b.field.label)}"><i>${ICON[b.field.kind] ?? '✎'}</i>${esc(b.label)}</button></span>`;
        at = b.end;
        return;
      }
      html += `<span class="ed-fill" data-i="${i}" data-kind="${b.field.kind}" title="${esc(b.field.hint ?? `Fill in ${b.field.label}`)}"><i data-icon="${ICON[b.field.kind] ?? '✎'}">«</i>${esc(b.label)}<i>»</i></span>`;
      at = b.end;
    });
    inner.innerHTML = html + esc(text.value.slice(at)) + '\n';
    place();
  }
  // Same box as the textarea's text: its width without the scrollbar, its padding and type (copied, so the two
  // always wrap lines at the same places), scrolled along with it.
  const COPY = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'wordSpacing', 'tabSize', 'textIndent'];
  function place() {
    const cs = getComputedStyle(text);
    for (const k of COPY) inner.style[k] = cs[k];
    inner.style.width = `${text.clientWidth}px`;
    inner.style.transform = `translate(${-text.scrollLeft}px, ${-text.scrollTop}px)`;
  }
  text.addEventListener('input', draw);
  // Moving the cursor onto or off a filled-in line swaps its pill for the text, or back.
  const moved = () => { if (caretLine() !== drawnLine) draw(); };
  for (const ev of ['keyup', 'mouseup', 'focus', 'blur']) text.addEventListener(ev, moved);
  text.addEventListener('scroll', () => { place(); close(); });
  new ResizeObserver(place).observe(text);
  inner.addEventListener('mousedown', (e) => {
    if (e.target.closest('.ed-publish')) { e.preventDefault(); ctx.publish(); return; }
    const chip = e.target.closest('.ed-fill, .ed-valpill');
    if (!chip) return;
    e.preventDefault();
    openPicker(blanks[+chip.dataset.i], chip);
  });
  // Enter with the cursor in a blank opens its picker.
  text.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = blanks.findIndex((b) => !b.filled && text.selectionStart > b.start && text.selectionStart < b.end);
    if (i < 0) return;
    e.preventDefault();
    openPicker(blanks[i], inner.querySelector(`[data-i="${i}"]`));
  });

  /* ---- Editing the text (through the browser's own undo) ---- */
  function replace(start, end, s) {
    text.focus({ preventScroll: true });
    text.setSelectionRange(start, end);
    document.execCommand('insertText', false, s);
    draw(); ctx.sync();
  }
  /** Opens the picker of the blank that starts at or after `from` on the same line, after the text has been redrawn. */
  function openNext(from) {
    setTimeout(() => {
      const i = blanks.findIndex((b) => b.start >= from && !text.value.slice(from, b.start).includes('\n'));
      if (i >= 0) openPicker(blanks[i], inner.querySelector(`[data-i="${i}"]`));
    }, 0);
  }
  const setValue = (b, v) => { replace(b.start, b.end, v); close(); text.setSelectionRange(b.start + v.length, b.start + v.length); };
  /** Swaps the blank's whole line for other lines (which may hold blanks of their own; the first one opens). */
  function setLines(b, lines) {
    const [s, e] = lineOf(text.value, b.field.key) ?? [b.start, b.end];
    close();
    replace(s, e, lines);
    if (lines.includes('«')) openNext(s);
  }
  /** The card choice: a blank for that field in place of the choice, or, if the file has it already, just drop the choice. */
  function swap(b, key, label) {
    if (!keysIn(text.value).includes(key)) return setLines(b, `${key}: «${label}»\n`);
    setLines(b, '');
    ctx.status(`This file already has ${key}: change it on its own line`, 'ok');
  }
  /** The repo viewer on top: repo (a blank, unless the file has one) and showcase: repo. */
  function repoTop(b) {
    const have = keysIn(text.value);
    const lines = (have.includes('repo') ? '' : 'repo: «GitHub repo»\n') + (have.includes('showcase') ? '' : 'showcase: repo\n');
    setLines(b, lines);
    if (have.includes('showcase')) ctx.status('Set showcase: repo on its own line to show the repo on top', 'ok');
  }
  /** No window on top: showcase: none (the card falls back to art). */
  function nothingTop(b) {
    if (keysIn(text.value).includes('showcase')) { setLines(b, ''); ctx.status('Set showcase: none on its own line', 'ok'); return; }
    setLines(b, 'showcase: none\n');
  }
  /** Adds a field the file doesn't have, in the schema's order, as a blank, and opens its picker. */
  function addField(f) {
    const all = fields(), have = keysIn(text.value);
    const before = all.slice(0, all.indexOf(f)).reverse().find((x) => have.includes(x.key));
    const fm = frontmatter(text.value);
    const at = before ? lineOf(text.value, before.key)[1] : fm ? fm.start : 0;
    const line = `${f.key}: «${f.label}»\n`;
    close();
    replace(at, at, fm ? line : `---\n${line}---\n\n`);
    openNext(fm ? at : 4);
  }

  /* ---- The picker: a small card under the chip ---- */
  let pop = null;
  function close() { pop?.remove(); pop = null; document.removeEventListener('mousedown', outside, true); }
  const outside = (e) => { if (pop && !pop.contains(e.target) && !e.target.closest?.('.ed-fill, .ed-valpill, #fields-btn')) close(); };
  function popAt(anchor, ...kids) {
    close();
    pop = el('div', { className: 'ed-pop', role: 'dialog' }, ...kids);
    pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); text.focus(); } });
    document.body.append(pop);
    const r = anchor.getBoundingClientRect(), w = pop.offsetWidth;
    pop.style.left = `${Math.max(12, Math.min(r.left, innerWidth - w - 12)) + scrollX}px`;
    const below = r.bottom + 8 + pop.offsetHeight < innerHeight;
    pop.style.top = `${(below ? r.bottom + 8 : Math.max(12, r.top - 8 - pop.offsetHeight)) + scrollY}px`;
    document.addEventListener('mousedown', outside, true);
    setTimeout(() => pop?.querySelector('input, textarea, button.ed-pick')?.focus(), 0);
  }
  const head = (f) => el('div', { className: 'ed-pop-head' },
    el('p', { className: 'mono', textContent: f.label }),
    el('code', { textContent: `${f.key}:` }),
    f.hint && el('p', { className: 'ed-hint', textContent: f.hint }));
  const removeBtn = (b) => el('button', { type: 'button', className: 'ed-chip', textContent: 'Remove field', title: 'Take this line out of the frontmatter', onclick: () => setLines(b, '') });
  const actions = (b, ...kids) => el('div', { className: 'ed-pop-acts' }, b.field.need ? null : removeBtn(b), el('span', { style: 'flex:1' }), ...kids);
  const pick = (label, on, sub) => el('button', { type: 'button', className: 'ed-pick', onclick: on }, el('b', { textContent: label }), sub && el('span', { textContent: sub }));

  /** An input with an Apply button; Enter applies (Ctrl/⌘+Enter in a text box). */
  function inputPicker(b, input, toValue) {
    const apply = () => { const v = toValue(input.value); if (v != null) setValue(b, v); };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (input.tagName !== 'TEXTAREA' || e.ctrlKey || e.metaKey)) { e.preventDefault(); apply(); }
    });
    return [input, actions(b, el('button', { type: 'button', className: 'btn ed-btn', textContent: 'Apply', onclick: apply }))];
  }
  const today = () => new Date().toLocaleDateString('sv');
  const KIND = {
    text: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'text', placeholder: b.field.label }), (v) => (v.trim() ? yamlStr(v) : null)),
    url: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'url', placeholder: 'https://' }), (v) => (/^https?:\/\/\S+$/.test(v.trim()) ? v.trim() : (ctx.status('That needs to be a full address, starting with https://', 'err'), null))),
    long: (b) => inputPicker(b, el('textarea', { className: 'ed-in ed-area', rows: 3, placeholder: 'Ctrl/⌘+Enter to apply' }), (v) => (v.trim() ? yamlStr(v.replace(/\s*\n\s*/g, ' ')) : null)),
    repo: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'text', placeholder: 'owner/name' }), (v) => {
      const m = v.trim().replace(/\.git$/, '').match(/^(?:https?:\/\/github\.com\/)?([\w.-]+\/[\w.-]+)\/?$/);
      if (!m) { ctx.status('A repo is owner/name, like withastro/astro, or its GitHub link', 'err'); return null; }
      return m[1];
    }),
    list: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'text', placeholder: 'Comma, separated, values' }), yamlList),
    // A day, and a time if you want one: picked in your own time zone, kept in the file in UTC.
    date: (b) => {
      const [d0, t0] = b.filled ? localParts(b.value) : [today(), ''];
      const day = el('input', { className: 'ed-in', type: 'date', value: d0 });
      const time = el('input', { className: 'ed-in', type: 'time', value: t0, title: 'Optional. Your time zone; saved in UTC' });
      const apply = () => { const v = toUtc(day.value, time.value); if (v) setValue(b, v); };
      for (const i of [day, time]) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
      return [el('div', { className: 'ed-pick-row' }, day, time),
        el('p', { className: 'ed-hint', textContent: `Time is optional, in your time zone (${Intl.DateTimeFormat().resolvedOptions().timeZone}); it's saved in UTC.` }),
        actions(b,
          el('button', { type: 'button', className: 'ed-chip', textContent: 'Now', onclick: () => setValue(b, toUtc(today(), new Date().toTimeString().slice(0, 5))) }),
          el('button', { type: 'button', className: 'btn ed-btn', textContent: 'Apply', onclick: apply }))];
    },
    month: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'month', value: today().slice(0, 7) }), (v) => (v ? `"${v}"` : null)),
    year: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'number', value: new Date().getFullYear(), min: 1990, max: 2100, style: 'width:120px;text-align:left' }), (v) => (/^\d{4}$/.test(v) ? v : null)),
    number: (b) => inputPicker(b, el('input', { className: 'ed-in', type: 'number', value: 100, style: 'width:120px;text-align:left' }), (v) => (v !== '' && isFinite(+v) ? String(+v) : null)),
    bool: (b) => [el('div', { className: 'ed-picks two' }, pick('Yes', () => setValue(b, 'true')), pick('No', () => setValue(b, 'false'))), actions(b)],
    enum: (b) => [el('div', { className: 'ed-picks' }, b.field.options.map((o) => pick(o, () => setValue(b, o)))), actions(b)],
    model: (b) => modelPicker(b, (p) => setValue(b, p)),
    // When it goes live: now, a draft, on the post's date, or on a day picked here.
    publish: (b) => {
      const blog = fieldsOf(ctx.current()?.path) === BLOG;
      const when = b.filled && /^["']?\d{4}-/.test(b.value) ? localParts(b.value) : [today(), ''];
      const day = el('input', { className: 'ed-in', type: 'date', value: when[0] });
      const time = el('input', { className: 'ed-in', type: 'time', value: when[1], title: 'Optional. Your time zone; saved in UTC' });
      return [el('div', { className: 'ed-picks' },
        pick('Now', () => setValue(b, 'true'), 'Live once you commit and push'),
        pick('Not yet (draft)', () => setValue(b, 'false'), 'Only under pnpm dev'),
        blog && pick('On its date', () => setValue(b, 'date'), 'Goes live on the post\'s date: field'),
        el('div', { className: 'ed-pick-row' }, el('b', { textContent: 'On a day' }), day, time,
          el('button', { type: 'button', className: 'btn ed-btn', textContent: 'Set', onclick: () => { const v = toUtc(day.value, time.value); if (v) setValue(b, v); } }))),
        el('p', { className: 'ed-hint', textContent: 'The time is optional, in your time zone, saved in UTC. It goes live with the first build after that moment: the site rebuilds every morning (09:17 UTC).' }),
        actions(b)];
    },
    // Click the spot on the cover that has to stay in view; it's saved as "x% y%".
    focus: (b) => {
      const src = ctx.coverSrc();
      if (!src) return [el('p', { className: 'ed-hint', textContent: 'Add a cover image first (and let the preview show it), then pick its focus point here.' }), actions(b)];
      const dot = el('i', { className: 'ed-focus-dot', hidden: true });
      const img = el('img', { src, alt: '' });
      const box = el('div', { className: 'ed-focus', title: 'Click the spot to keep in view' }, img, dot);
      box.onclick = (e) => {
        const r = img.getBoundingClientRect();
        const x = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 100);
        const y = Math.round(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * 100);
        setValue(b, `"${x}% ${y}%"`);
      };
      box.onmousemove = (e) => {
        const r = img.getBoundingClientRect();
        dot.hidden = false; dot.style.left = `${e.clientX - r.left}px`; dot.style.top = `${e.clientY - r.top}px`;
      };
      box.onmouseleave = () => { dot.hidden = true; };
      return [box, el('div', { className: 'ed-picks' }, ['top', 'center', 'bottom'].map((o) => pick(o, () => setValue(b, o)))), actions(b)];
    },
    header: (b) => {
      const blog = fieldsOf(ctx.current().path) === BLOG;
      const image = () => choose('image/*', async (file) => {
        const ref = await ctx.addImage(file);
        if (!ref) return;
        const alt = blog && !keysIn(text.value).includes('coverAlt') ? `\ncoverAlt: «Describe the image»` : '';
        setLines(b, `cover: ${ref}${alt}\n`);
      });
      const picks = blog
        ? [
            pick('Image', image, 'Upload one: it goes in the post\'s images/ folder, and shows on its card'),
            pick('3D model', () => swap(b, 'model', '3D model'), 'A .glb to drag and spin'),
            pick('Live site', () => swap(b, 'live', 'Live site'), 'A website, in the browser frame'),
            pick('GitHub repo', () => swap(b, 'repo', 'GitHub repo'), 'The repo viewer: files, README and code'),
            pick('No cover', () => setLines(b, ''), 'Just the title'),
          ]
        : [
            pick('Image', image, 'Upload a picture or screenshot'),
            pick('3D model', () => swap(b, 'model', '3D model'), 'A .glb that spins on the card'),
            pick('Live site', () => swap(b, 'live', 'Live site'), 'Its screenshot, and a live preview'),
            pick('GitHub repo', () => repoTop(b), 'The repo viewer at the top of the page'),
            pick('Art', () => swap(b, 'art', 'Placeholder art'), 'One of the site\'s drawings, on the card'),
            pick('Nothing', () => nothingTop(b), 'No window at the top; the card shows art'),
          ];
      return [el('div', { className: 'ed-picks' }, picks)];
    },
  };
  /** Opens the system file picker, then calls back with the file. */
  /** Asks for a file. The input is kept in the page until it answers: one that isn't can be thrown away by the
   *  browser before it reports the file, and then nothing happens. */
  function choose(accept, then, multiple = false) {
    const input = el('input', { type: 'file', accept, hidden: true, multiple });
    document.body.append(input);
    input.onchange = () => { const fs = [...input.files]; input.remove(); if (fs.length) then(multiple ? fs : fs[0]); };
    input.addEventListener('cancel', () => input.remove());
    input.click();
  }
  function modelPicker(b, done) {
    const list = el('div', { className: 'ed-picks' }, el('p', { className: 'ed-hint', textContent: 'Loading the models…' }));
    fetch(api('models')).then((r) => r.json()).then(({ models }) => {
      list.replaceChildren(...models.map((m) => pick(m.split('/').pop(), () => done(m), m)));
      if (!models.length) list.append(el('p', { className: 'ed-hint', textContent: 'No models in public/models/ yet.' }));
    });
    const upload = el('button', { type: 'button', className: 'ed-chip', textContent: 'Upload .glb…', onclick: () => choose('.glb', async (file) => {
      ctx.status(`Adding ${file.name}…`);
      let res, out;
      try {
        res = await fetch(api('model', { name: file.name }), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
        out = await res.json();
      } catch (e) { ctx.status(`Couldn't add the model: ${e instanceof Error ? e.message : e}`, 'err'); return; }
      if (!res.ok) { ctx.status(out.error, 'err'); return; }
      ctx.status(`Added ${out.path}`, 'ok'); done(out.path);
    }) });
    return [list, actions(b, upload)];
  }
  function openPicker(b, anchor) {
    if (!b || !anchor) return;
    popAt(anchor, head(b.field), ...(KIND[b.field.kind] ?? KIND.text)(b));
  }

  /* ---- "+ Field": the fields this file doesn't have yet ---- */
  const btn = document.getElementById('fields-btn');
  btn.onclick = () => {
    if (pop) { close(); return; }
    const have = keysIn(text.value);
    const missing = (fields() ?? []).filter((f) => !have.includes(f.key));
    popAt(btn,
      el('div', { className: 'ed-pop-head' }, el('p', { className: 'mono', textContent: 'Add a field' }), el('p', { className: 'ed-hint', textContent: missing.length ? 'It goes in as a blank to fill in.' : 'This file has every field.' })),
      el('div', { className: 'ed-fieldlist' }, missing.map((f) => el('button', { type: 'button', className: 'ed-pick row', onclick: () => addField(f) },
        el('b', { textContent: f.label }), el('code', { textContent: f.key }), f.hint && el('span', { textContent: f.hint })))));
  };

  /* ---- Insert ▾: a block for the text: an image, a grid of them, a website, a repo, a 3D model, a code snippet ---- */
  const attr = (s) => String(s).replace(/"/g, '\\"');
  /** A small form in the menu: one input, Insert puts what toBlock makes of its value. */
  function insertForm(anchor, title, hint, input, toBlock, put) {
    const go = () => { const blk = toBlock(input.value.trim()); if (blk) { close(); put(blk); } };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    popAt(anchor, el('div', { className: 'ed-pop-head' }, el('p', { className: 'mono', textContent: title }), el('p', { className: 'ed-hint', textContent: hint })),
      input, el('div', { className: 'ed-pop-acts' }, el('span', { style: 'flex:1' }), el('button', { type: 'button', className: 'btn ed-btn', textContent: 'Insert', onclick: go })));
  }
  function insertMenu(anchor, { insertBlock, addImage, upload }) {
    const put = (blk, note) => { insertBlock(blk); ctx.status(note ?? 'Inserted. For a caption under it, add [Your caption] right after its name, like ::site[…]', 'ok'); };
    const NOFIELD = { field: { need: true } };
    const items = [
      pick('Image', () => { close(); choose('image/*', (f) => addImage(f)); }, 'Upload one: it goes in the post\'s images/ folder'),
      pick('Image grid', () => { close(); choose('image/*', async (files) => {
        const refs = [];
        for (const f of files) { const ref = await upload(f); if (ref) refs.push(ref); }
        if (!refs.length) return;
        put(`:::grid[A caption for the grid]\n${refs.map((r) => `::image{src="${r}" alt="Describe the image"}`).join('\n')}\n:::`, `Added ${refs.length} images in a grid: describe each one`);
      }, true); }, 'Pick several images: they sit side by side in rows'),
      pick('Website', () => insertForm(anchor, 'Website', 'Its address. It shows in the browser frame, live when the site allows it.',
        el('input', { className: 'ed-in', type: 'url', placeholder: 'https://' }),
        (v) => (/^https?:\/\/\S+$/.test(v) ? `::site{url="${attr(v)}"}` : (ctx.status('That needs to be a full address, starting with https://', 'err'), null)), put), 'A site in the browser frame'),
      pick('GitHub repo', () => insertForm(anchor, 'GitHub repo', 'owner/name, or paste its GitHub link. Its files, README and code, in the repo viewer.',
        el('input', { className: 'ed-in', type: 'text', placeholder: 'owner/name' }),
        (v) => {
          const m = v.replace(/\.git$/, '').match(/^(?:https?:\/\/github\.com\/)?([\w.-]+\/[\w.-]+)\/?$/);
          return m ? `::repo{name="${m[1]}"}` : (ctx.status('A repo is owner/name, like withastro/astro, or its GitHub link', 'err'), null);
        }, put), 'The repo viewer'),
      pick('Several repos', () => {
        const list = el('textarea', { className: 'ed-in', rows: 4, placeholder: 'owner/name\nowner/other' });
        const about = el('input', { type: 'checkbox' });
        const go = () => {
          const names = list.value.split(/[\s,]+/).filter(Boolean).map((v) => v.replace(/\.git$/, '').match(/^(?:https?:\/\/github\.com\/)?([\w.-]+\/[\w.-]+)\/?$/)?.[1]);
          if (names.length < 2 || names.some((n) => !n)) { ctx.status('Put two or more repos, one a line: owner/name or their GitHub links', 'err'); return; }
          close();
          put(`:::repos[A caption for the repos]${about.checked ? '{about}' : ''}\n${about.checked ? 'A line or two about them (optional).\n\n' : ''}${names.map((n) => `::repo{name="${n}"}`).join('\n')}\n:::`,
            about.checked ? 'Inserted: write a line about them in the About tab, or delete it to keep just the list' : 'Inserted: a tab for each repo');
        };
        popAt(anchor, el('div', { className: 'ed-pop-head' }, el('p', { className: 'mono', textContent: 'Several repos' }), el('p', { className: 'ed-hint', textContent: 'One a line: owner/name or a GitHub link. Each gets a tab in one viewer.' })),
          list,
          el('label', { className: 'ed-check' }, about, ' Add an About tab: a short list of them that opens each tab'),
          el('div', { className: 'ed-pop-acts' }, el('span', { style: 'flex:1' }), el('button', { type: 'button', className: 'btn ed-btn', textContent: 'Insert', onclick: go })));
        list.focus();
      }, 'Repos in tabs, with an optional About'),
      pick('3D model', () => {
        popAt(anchor, el('div', { className: 'ed-pop-head' }, el('p', { className: 'mono', textContent: '3D model' }), el('p', { className: 'ed-hint', textContent: 'A .glb from public/models/, or upload one. Readers can drag to spin it.' })),
          ...modelPicker(NOFIELD, (src) => { close(); put(`::model{src="${attr(src)}"}`); }));
      }, 'A .glb to drag and spin'),
      pick('Code snippet', () => { close(); put(':::snippet[A caption]{title="file.py"}\n```py\n\n```\n:::', 'Inserted a snippet: set its file name and language, and paste the code'); }, 'Code with a file name and copy button'),
    ];
    popAt(anchor, el('div', { className: 'ed-pop-head' }, el('p', { className: 'mono', textContent: 'Insert' }), el('p', { className: 'ed-hint', textContent: 'Goes on a new line after the one the cursor is on.' })),
      el('div', { className: 'ed-picks' }, items));
  }

  return {
    insertMenu,
    /** After a file opens: redraw, and show "+ Field" only where there are fields. */
    opened() { close(); btn.hidden = !fields(); draw(); },
    /** The labels of the blanks still left, so save can refuse. */
    left: () => blanksIn(text.value, fields()).map((b) => b.label),
    /** Turns a fresh template's empty values into blanks (after New), unsaved. */
    scaffold() {
      const f = fields();
      if (!f) return;
      let v = text.value;
      const fm = frontmatter(v);
      if (!fm) return;
      let head = v.slice(fm.start, fm.end);
      for (const x of f) head = head.replace(new RegExp(`^${x.key}: (""|\\[\\])$`, 'm'), `${x.key}: «${x.label}»`);
      // The card / cover choice, after the summary.
      const cover = f.find((x) => x.kind === 'header');
      if (cover && !/^(cover|model|live|art):/m.test(head)) head = head.replace(/^(summary:.*)$/m, `$1\n${cover.key}: «${cover.label}»`);
      v = v.slice(0, fm.start) + head + v.slice(fm.end);
      replace(0, text.value.length, v);
      text.setSelectionRange(0, 0); text.scrollTop = 0;
    },
    draw,
  };
}
