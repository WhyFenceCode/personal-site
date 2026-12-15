// /<lang>/edit: books, Strava, listening, places, and the accent colour and legal details in site.yaml. Reads and writes through /edit/api (src/dev/edit-plugin.mjs).
import { el, api, post, register, markSaved, setStatus, monthNow, today, monthLabel } from './edit-common.js';

export async function initData(root) {
  const $ = (s) => root.querySelector(s);
  let data;
  const dirty = new Set();
  let jsonDirty = false;
  // The save bar shows while there are changes, and for a few seconds after news (saved, imported, an error).
  let idleTimer;
  const status = (t, k) => {
    setStatus($('#status'), t, k);
    const bar = $('.ed-savebar');
    bar.classList.remove('idle');
    clearTimeout(idleTimer);
    if (!dirty.size && k !== 'err') idleTimer = setTimeout(() => { if (!dirty.size) bar.classList.add('idle'); }, k === 'ok' ? 3500 : 0);
  };
  const changed = (kind) => { dirty.add(kind); status(`Unsaved: ${[...dirty].join(', ')}`); $('#save').disabled = false; };
  register({ dirty: () => dirty.size > 0 || jsonDirty, save });

  /** A text input bound to obj[key]; marks `kind` unsaved when edited. */
  const field = (obj, key, kind, label, { type = 'text', after, cls = '' } = {}) => el('input', {
    className: `ed-in ${cls}`, type, value: obj[key] ?? '', placeholder: label, ariaLabel: label,
    oninput: (e) => { obj[key] = type === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value; changed(kind); after?.(); },
  });
  const icon = (label, title, onclick, cls = '') => el('button', { type: 'button', className: `ed-icon ${cls}`, textContent: label, title, ariaLabel: title, onclick });
  const chip = (label, title, onclick, cls = '') => el('button', { type: 'button', className: `ed-chip ${cls}`, textContent: label, title, onclick });
  const move = (list, i, d, kind, render) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; changed(kind); render(); };
  const empty = (t) => el('p', { className: 'ed-empty', textContent: t });
  const count = (id, t) => { const n = root.closest('body').querySelector(`[data-count="${id}"]`); if (n) n.textContent = t; };

  /* ---------- Reading ---------- */
  function renderReading() {
    const r = data.reading;
    const total = r.finished.length + (r.current ? 1 : 0) + r.want.length;
    $('#reading-count').textContent = `${r.finished.length} of ${total} read`;
    count('reading', `${r.finished.length}/${total}`);

    const cur = $('#current');
    if (r.current) {
      const c = r.current;
      const bar = el('div', { className: 'ed-bar' }, el('i'));
      const pct = el('span', { className: 'mono muted' });
      const sync = () => {
        const p = c.page && c.pages ? Math.min(100, Math.round((c.page / c.pages) * 100)) : null;
        bar.firstChild.style.width = p == null ? '0' : `${p}%`; pct.textContent = p == null ? '' : `${p}%`;
      };
      cur.replaceChildren(el('div', { className: 'ed-card' },
        el('div', { className: 'cols-two', style: 'display:grid;gap:4px 16px' }, field(c, 'title', 'reading', 'Title'), field(c, 'author', 'reading', 'Author')),
        el('div', { className: 'ed-progress' },
          el('span', { className: 'mono muted', textContent: 'Page' }), field(c, 'page', 'reading', '—', { type: 'number', after: sync }),
          el('span', { className: 'mono muted', textContent: 'of' }), field(c, 'pages', 'reading', '—', { type: 'number', after: sync }), bar, pct),
        el('div', { className: 'ed-chips', style: 'justify-content:end' },
          chip('Back to the pile', 'Put it back on top of Up next', () => { r.want.unshift({ title: c.title, author: c.author }); r.current = null; changed('reading'); renderReading(); }),
          chip(`Finished it · ${monthLabel(monthNow())}`, 'Move it to Finished with this month', () => { r.finished.unshift({ title: c.title, author: c.author, finished: monthNow() }); r.current = null; changed('reading'); renderReading(); }, 'solid'))));
      sync();
    } else cur.replaceChildren(empty('Nothing right now. Start a book from the pile below.'));

    $('#want').replaceChildren(...(r.want.length ? r.want.map((b, i) => el('div', { className: 'ed-row cols-book' },
      field(b, 'title', 'reading', 'Title'), field(b, 'author', 'reading', 'Author'),
      el('div', { className: 'ed-acts' },
        icon('↑', 'Move up', () => move(r.want, i, -1, 'reading', renderReading)),
        icon('↓', 'Move down', () => move(r.want, i, 1, 'reading', renderReading)),
        chip('Start', r.current ? `Start reading (puts "${r.current.title}" back on the pile)` : 'Start reading', () => {
          const [book] = r.want.splice(i, 1);
          if (r.current) r.want.unshift({ title: r.current.title, author: r.current.author });
          r.current = { ...book, page: null, pages: null }; changed('reading'); renderReading();
        }),
        icon('✕', 'Remove', () => { r.want.splice(i, 1); changed('reading'); renderReading(); }, 'danger'))))
      : [empty('The pile is empty.')]));

    $('#finished').replaceChildren(...(r.finished.length ? r.finished.map((b, i) => el('div', { className: 'ed-row cols-done' },
      field(b, 'title', 'reading', 'Title'), field(b, 'author', 'reading', 'Author'), field(b, 'finished', 'reading', 'Month', { type: 'month' }),
      el('div', { className: 'ed-acts' }, icon('✕', 'Remove', () => { r.finished.splice(i, 1); changed('reading'); renderReading(); }, 'danger'))))
      : [empty('None yet.')]));
  }
  $('#add-want').onsubmit = (e) => { e.preventDefault(); const f = e.target; data.reading.want.push({ title: f.title.value.trim(), author: f.author.value.trim() }); f.reset(); f.title.focus(); changed('reading'); renderReading(); };
  $('#add-finished').onsubmit = (e) => { e.preventDefault(); const f = e.target; data.reading.finished.unshift({ title: f.title.value.trim(), author: f.author.value.trim(), finished: f.finished.value }); f.reset(); f.finished.value = monthNow(); f.title.focus(); changed('reading'); renderReading(); };
  $('#add-finished').finished.value = monthNow();

  /* ---------- Listening ---------- */
  function renderListening() {
    const l = data.listening;
    $('#listening-meta').textContent = l.updated ? `Updated ${monthLabel(l.updated)} · saving sets this month` : '';
    count('listening', l.updated ? monthLabel(l.updated) : '');
    $('#song').value = l.song; $('#artist').value = l.artist;
    $('#artists').replaceChildren(...(l.topArtists.length ? l.topArtists.map((name, i) => {
      const o = { name };
      return el('div', { className: 'ed-row cols-artist' },
        el('span', { className: 'n muted', textContent: String(i + 1).padStart(2, '0') }),
        field(o, 'name', 'listening', 'Artist', { after: () => { l.topArtists[i] = o.name; } }),
        el('div', { className: 'ed-acts' },
          icon('↑', 'Move up', () => move(l.topArtists, i, -1, 'listening', renderListening)),
          icon('↓', 'Move down', () => move(l.topArtists, i, 1, 'listening', renderListening)),
          icon('✕', 'Remove', () => { l.topArtists.splice(i, 1); changed('listening'); renderListening(); }, 'danger')));
    }) : [empty('No artists yet.')]));
  }
  $('#song').oninput = (e) => { data.listening.song = e.target.value; changed('listening'); };
  $('#artist').oninput = (e) => { data.listening.artist = e.target.value; changed('listening'); };
  $('#add-artist').onsubmit = (e) => { e.preventDefault(); data.listening.topArtists.push(e.target.name.value.trim()); e.target.reset(); changed('listening'); renderListening(); };

  /* ---------- Places ---------- */
  function renderPlaces() {
    const p = data.places;
    $('#places-count').textContent = `${p.length} places`;
    count('places', String(p.length));
    $('#place-list').replaceChildren(...(p.length ? p.map((pl, i) => el('div', { className: 'ed-row cols-place' },
      field(pl, 'name', 'places', 'City, Country'), field(pl, 'year', 'places', 'Year'), field(pl, 'note', 'places', pl.pin ? `Note · pinned ${pl.pin}` : 'Note'),
      el('div', { className: 'ed-acts' },
        icon('↑', 'Move up', () => move(p, i, -1, 'places', renderPlaces)),
        icon('↓', 'Move down', () => move(p, i, 1, 'places', renderPlaces)),
        icon('✕', 'Remove', () => { p.splice(i, 1); changed('places'); renderPlaces(); }, 'danger'))))
      : [empty('No places yet.')]));
  }
  $('#add-place').onsubmit = (e) => { e.preventDefault(); const f = e.target; data.places.unshift({ name: f.name.value.trim(), year: f.year.value.trim(), note: f.note.value.trim(), pin: '' }); f.reset(); f.year.value = new Date().getFullYear(); f.name.focus(); changed('places'); renderPlaces(); };
  $('#add-place').year.value = new Date().getFullYear();

  /* ---------- Strava ---------- */
  function renderTraining() {
    const t = data.training;
    if (!jsonDirty) $('#training-json').value = t.raw || '';
    $('#training-meta').textContent = [t.importedAt ? `Imported ${t.importedAt}` : 'Never imported', t.lastActivity && `last activity ${t.lastActivity}`].filter(Boolean).join(' · ');
    count('strava', t.lastActivity ?? '');
    const warn = $('#training-warn');
    warn.hidden = t.source === 'import';
    warn.textContent = 'training.source is "static" in activities.yaml, so the site shows the numbers typed there and ignores this data.';
  }
  async function uploadStrava(file) {
    const name = file.name.toLowerCase();
    const ext = name.endsWith('.csv') ? 'csv' : name.endsWith('.zip') ? 'zip' : null;
    const log = $('#strava-log');
    log.hidden = false;
    if (!ext) { log.textContent = "That isn't a .zip or .csv."; return; }
    if (jsonDirty && !confirm('Importing replaces training.json and drops your unsaved JSON edits. Go on?')) return;
    log.textContent = `Importing ${file.name} (${(file.size / 1e6).toFixed(1)} MB)…`;
    status('Importing the Strava export…');
    try {
      markSaved();
      const res = await fetch(api('strava', { type: ext, ...($('#miles').checked && { miles: '1' }) }), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      const out = await res.json();
      log.textContent = out.log || out.error || '';
      if (out.training) { data.training = out.training; if (res.ok) jsonDirty = false; renderTraining(); }
      status(res.ok ? 'Strava imported: training.json updated' : 'Strava import failed', res.ok ? 'ok' : 'err');
    } catch (e) { log.textContent = String(e); status('Strava import failed', 'err'); }
  }
  const drop = $('#drop');
  $('#strava-file').onchange = (e) => { if (e.target.files[0]) uploadStrava(e.target.files[0]); e.target.value = ''; };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) uploadStrava(e.dataTransfer.files[0]); };

  const act = $('#add-activity');
  act.date.value = today();
  act.onsubmit = async (e) => {
    e.preventDefault();
    if (jsonDirty && !confirm('Adding saves training.json and drops your unsaved JSON edits. Go on?')) return;
    const type = act.type.value.trim() || 'Activity';
    markSaved();
    const r = await post('activity', { date: act.date.value, km: act.km.value, type });
    if (r.training) data.training = r.training;
    if (r.ok) { jsonDirty = false; renderTraining(); status(`Added ${act.km.value} km ${type} on ${act.date.value}`, 'ok'); act.km.value = ''; }
    else status(r.error, 'err');
  };
  const jsonMsg = (t, k) => setStatus($('#json-msg'), t, k);
  $('#training-json').oninput = () => { jsonDirty = true; jsonMsg('Unsaved JSON edits'); };
  $('#json-reset').onclick = () => { jsonDirty = false; renderTraining(); jsonMsg('Back to what the file says.'); };
  $('#json-save').onclick = async () => {
    markSaved();
    const r = await post('training-json', { json: $('#training-json').value });
    if (r.training) data.training = r.training;
    if (r.ok) { jsonDirty = false; renderTraining(); jsonMsg('Saved src/data/training.json', 'ok'); }
    else jsonMsg(r.error, 'err');
  };

  /* ---------- Colour and legal (site.yaml) ---------- */
  const html = document.documentElement;
  // While picking, this page itself wears the colour; leaving the page puts the saved one back.
  const showAccent = (c) => html.style.setProperty('--accent', c);
  document.addEventListener('astro:before-swap', () => html.style.removeProperty('--accent'), { once: true });
  const HEX = /^#[0-9a-f]{6}$/i;
  // WCAG contrast against the paper (--bg). Non-text marks like focus rings and underlines want 3:1.
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const paper = () => { const v = getComputedStyle(html).getPropertyValue('--bg').trim(); return HEX.test(v) ? v : '#E6E6E6'; };
  function setAccent(c, { from } = {}) {
    const site = data.site;
    c = c.toUpperCase();
    site.accent = c;
    if (from !== 'picker') $('#accent').value = c.toLowerCase();
    if (from !== 'hex') $('#accent-hex').value = c;
    showAccent(c);
    $('#accent-reset').hidden = c === savedAccent;
    for (const b of document.querySelectorAll('.ed-preset')) b.setAttribute('aria-pressed', String(b.dataset.color.toUpperCase() === c));
    const r = contrast(c, paper());
    setStatus($('#accent-contrast'), r < 3 ? `${r.toFixed(1)}:1 on the grey: focus rings and markers will be hard to see (aim for 3:1)` : `${r.toFixed(1)}:1 contrast on the grey`, r < 3 ? 'err' : '');
    count('site', c);
  }
  let savedAccent = '';
  function renderSite() {
    const { accent, legal } = data.site;
    savedAccent = accent.toUpperCase();
    setAccent(accent);
    $('#legal-owner').value = legal.owner; $('#legal-jurisdiction').value = legal.jurisdiction;
    $('#legal-hosting').value = legal.hosting; $('#legal-updated').value = legal.updated;
    $('#legal-address').value = legal.address.join('\n'); $('#legal-imprint').checked = legal.imprint;
  }
  $('#accent').oninput = (e) => { setAccent(e.target.value, { from: 'picker' }); changed('site'); };
  $('#accent-hex').oninput = (e) => {
    let v = e.target.value.trim();
    if (v && !v.startsWith('#')) v = `#${v}`;
    if (HEX.test(v)) { setAccent(v, { from: 'hex' }); changed('site'); }
  };
  $('#accent-hex').onblur = (e) => { if (!HEX.test(e.target.value.trim().replace(/^(?!#)/, '#'))) e.target.value = data.site.accent; };
  $('#accent-reset').onclick = () => { setAccent(savedAccent); changed('site'); };
  for (const b of document.querySelectorAll('.ed-preset')) b.onclick = () => { setAccent(b.dataset.color); changed('site'); };
  const legalField = (id, key, get = (e) => e.target.value) => { $(id).oninput = $(id).onchange = (e) => { data.site.legal[key] = get(e); changed('site'); }; };
  legalField('#legal-owner', 'owner');
  legalField('#legal-jurisdiction', 'jurisdiction');
  legalField('#legal-hosting', 'hosting');
  legalField('#legal-updated', 'updated');
  legalField('#legal-address', 'address', (e) => e.target.value.split('\n'));
  legalField('#legal-imprint', 'imprint', (e) => e.target.checked);
  $('#legal-today').onclick = () => { $('#legal-updated').value = data.site.legal.updated = today(); changed('site'); };

  /* ---------- Load and save ---------- */
  async function load() {
    data = await (await fetch(api(''))).json();
    renderReading(); renderListening(); renderPlaces(); renderTraining(); renderSite();
    status('Everything is saved');
  }
  async function save() {
    if (!dirty.size) return;
    $('#save').disabled = true; status('Saving…');
    const failed = [];
    for (const kind of [...dirty]) {
      markSaved();
      const r = await post(kind, data[kind]);
      if (r.ok) dirty.delete(kind); else failed.push(`${kind}: ${r.error}`);
    }
    if (failed.length) { status(`Couldn't save ${failed.join('; ')}`, 'err'); $('#save').disabled = false; return; }
    await load(); // re-read, so the page shows exactly what's in the files now
    status('Saved', 'ok');
  }
  $('#save').onclick = save;
  try { await load(); } catch (e) { status(`Couldn't load: ${e}`, 'err'); }
}
