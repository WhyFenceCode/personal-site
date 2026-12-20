// The Theme page's profiles and dates (src/config/themes.yaml), inside initSite (edit-site.js), which keeps the
// default accent. Saves through /edit/api/themes (edit-plugin.mjs putThemes). The same date logic as the site's
// (lib/theme.ts profileOn), so "Today" says what a visitor would see.
import { el, post, markSaved, today } from './edit-common.js';

const HEX = /^#[0-9a-f]{6}$/i;
const slug = (s) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const HOLIDAYS = { label: 'Holidays', accent: '#C8102E', accent2: '#1E7B3C', pattern: 'candycane', cursor: 'pattern' };

/** Which profile is on for a YYYY-MM-DD day (as lib/theme.ts profileOn), and the schedule entry that put it there. */
function profileOn(day, t) {
  const md = day.slice(5);
  let on = t.everyday, by = null;
  t.schedule.forEach((s, i) => {
    const to = s.to || s.from, y = day.slice(0, 4);
    const hit = s.from.length > 5 || to.length > 5
      ? day >= (s.from.length > 5 ? s.from : `${y}-${s.from}`) && day <= (to.length > 5 ? to : `${y}-${to}`)
      : s.from <= to ? md >= s.from && md <= to : md >= s.from || md <= to;
    if (hit && (s.profile === 'default' || t.profiles[s.profile])) { on = s.profile; by = i; }
  });
  return { on, by };
}
const fmt = (d) => {
  const [y, m, dd] = d.length > 5 ? d.split('-') : [null, ...d.split('-')];
  const s = new Date(Date.UTC(2024, +m - 1, +dd)).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return y ? `${s}, ${y}` : s;
};
const describe = (s) => `${fmt(s.from)}${s.to && s.to !== s.from ? ` – ${fmt(s.to)}` : ''}${s.from.length > 5 ? '' : ', every year'}`;

/**
 * root: the page. onChange: called on every edit. accent(): the default accent as it stands.
 * Returns load(themes), save() → { ok, error }, dirty().
 */
export function themesForm(root, onChange, { accent }) {
  const $ = (s) => root.querySelector(s);
  const html = document.documentElement;
  let t = null, dirty = false, wearing = false;
  const tagline = root.dataset.tagline ?? '';
  const changed = () => { dirty = true; onChange(); renderToday(); };
  const names = () => ['default', ...Object.keys(t.profiles)];
  const labelOf = (n) => (n === 'default' ? 'Default' : t.profiles[n]?.label || n);

  /* ---------- Today ---------- */
  $('#th-day').value = today();
  $('#th-day').oninput = () => renderToday();
  function renderToday() {
    if (!t) return;
    const day = $('#th-day').value || today();
    const { on, by } = profileOn(day, t);
    $('#th-on').textContent = labelOf(on);
    $('#th-why').textContent = by == null ? (on === 'default' ? 'No date matches, and the everyday look is the default.' : 'No date matches: it\'s the everyday look.') : `From the dates: ${describe(t.schedule[by])}.`;
    $('#th-open').href = `/?theme=${on}`;
    if (wearing) wear(on);
    for (const r of root.querySelectorAll('[data-date-row]')) r.classList.toggle('ed-on-now', +r.dataset.dateRow === by);
  }
  /** Puts a profile's look on this page (the same variables lib/theme.ts sets on the site). */
  function wear(name) {
    const p = t.profiles[name];
    const set = (k, v) => (v ? html.style.setProperty(k, v) : html.style.removeProperty(k));
    set('--accent', p ? p.accent : accent());
    set('--accent-2', p?.accent2 || p?.accent);
    if (p?.pattern === 'candycane') html.dataset.pattern = 'candycane'; else delete html.dataset.pattern;
    const c = p?.cursor ?? 'invert';
    if (c === 'invert') { delete html.dataset.cursor; html.style.removeProperty('--cursor-fill'); }
    else { html.dataset.cursor = HEX.test(c) ? 'color' : c; set('--cursor-fill', c === 'accent' ? 'var(--accent)' : c === 'pattern' ? 'var(--accent-fill)' : c); }
  }
  function unwear() {
    for (const k of ['--accent-2', '--cursor-fill']) html.style.removeProperty(k);
    html.style.setProperty('--accent', accent());
    delete html.dataset.pattern; delete html.dataset.cursor;
  }
  $('#th-wear').onclick = () => {
    wearing = !wearing;
    $('#th-wear').setAttribute('aria-pressed', String(wearing));
    if (wearing) renderToday(); else unwear();
  };
  // Leaving the editor page: the site's own script puts today's look back.
  document.addEventListener('astro:before-swap', () => { if (wearing) unwear(); }, { once: true });

  $('#th-everyday').onchange = (e) => { t.everyday = e.target.value; changed(); };

  /* ---------- Profiles ---------- */
  /** A colour: the round swatch (system picker) and its hex. */
  function colour(value, set, { optional = false } = {}) {
    const pick = el('input', { type: 'color', value: (HEX.test(value) ? value : '#888888').toLowerCase() });
    const hex = el('input', { className: 'ed-in mono', maxLength: 7, spellcheck: false, value: value ?? '', placeholder: optional ? 'Same as accent' : '#C8102E' });
    const sw = el('label', { className: 'ed-swatch small', style: `--sw:${HEX.test(value) ? value : 'transparent'}` }, pick);
    pick.oninput = () => { hex.value = pick.value.toUpperCase(); sw.style.setProperty('--sw', pick.value); set(pick.value.toUpperCase()); };
    hex.oninput = () => {
      let v = hex.value.trim(); if (v && !v.startsWith('#')) v = `#${v}`;
      if (HEX.test(v)) { pick.value = v.toLowerCase(); sw.style.setProperty('--sw', v); set(v.toUpperCase()); }
      else if (!v && optional) { sw.style.setProperty('--sw', 'transparent'); set(''); }
    };
    return el('div', { className: 'ed-accent' }, sw, hex);
  }
  /** A row of chips, one on. */
  const choice = (options, value, set) => {
    const box = el('div', { className: 'ed-chips', role: 'radiogroup' });
    const render = (v) => box.replaceChildren(...options.map(([val, label]) => el('button', {
      type: 'button', className: `ed-chip${v === val ? ' on' : ''}`, role: 'radio', ariaChecked: String(v === val), textContent: label,
      onclick: () => { set(val); render(val); },
    })));
    render(value);
    return box;
  };
  function profileCard(name) {
    const p = t.profiles[name];
    const demo = el('div', { className: 'ed-accent-demo ed-theme-demo', ariaHidden: 'true' },
      el('span', { className: 'ed-demo-eyebrow', textContent: 'Section' }),
      el('span', { className: 'ed-demo-name' }, 'Torsten Young', el('i', { textContent: '.' })),
      el('span', { className: 'ed-demo-bar' }),
      el('span', { className: 'ed-demo-live' }, el('i'), 'Live'),
      el('span', { className: 'ed-demo-cursor', title: 'The cursor' }));
    const paint = () => {
      demo.style.setProperty('--accent', p.accent);
      demo.style.setProperty('--accent-2', p.accent2 || p.accent);
      demo.dataset.pattern = p.pattern;
      demo.dataset.cursor = p.cursor === 'invert' ? 'invert' : HEX.test(p.cursor) ? 'color' : p.cursor;
      demo.style.setProperty('--cursor-c', HEX.test(p.cursor) ? p.cursor : 'var(--accent)');
    };
    const edit = (k) => (v) => { if (v === '' || v == null) delete p[k]; else p[k] = v; paint(); changed(); };
    const cursorHex = HEX.test(p.cursor) ? p.cursor : '#0B0B0B';
    const cursorColour = colour(cursorHex, (v) => { p.cursor = v; paint(); changed(); });
    cursorColour.hidden = !HEX.test(p.cursor);
    const label = el('input', { className: 'ed-in ed-profile-label', value: p.label ?? '', placeholder: name, oninput: (e) => { edit('label')(e.target.value.trim()); renderSelects(); } });
    const sub = el('textarea', { className: 'ed-in ed-area', rows: 2, value: p.tagline ?? '', placeholder: tagline.replace(/<br\s*\/?>/g, ' / '), oninput: (e) => edit('tagline')(e.target.value.trim()) });
    const card = el('article', { className: 'ed-card ed-profile' },
      el('div', { className: 'ed-line' }, label, el('code', { className: 'muted', textContent: name }),
        el('button', { type: 'button', className: 'ed-icon danger', ariaLabel: `Delete ${labelOf(name)}`, title: 'Delete this profile (and its dates)', textContent: '✕',
          onclick: () => {
            if (!confirm(`Delete the ${labelOf(name)} profile${t.schedule.some((s) => s.profile === name) ? ' and its dates' : ''}?`)) return;
            delete t.profiles[name];
            t.schedule = t.schedule.filter((s) => s.profile !== name);
            if (t.everyday === name) t.everyday = 'default';
            render(); changed();
          } })),
      el('div', { className: 'ed-form' },
        el('div', { className: 'ed-field' }, el('span', { className: 'mono', textContent: 'Accent' }), colour(p.accent, (v) => { p.accent = v; paint(); changed(); })),
        el('div', { className: 'ed-field' }, el('span', { className: 'mono' }, 'Second colour ', el('small', { textContent: 'for patterns' })), colour(p.accent2, edit('accent2'), { optional: true })),
        el('div', { className: 'ed-field' }, el('span', { className: 'mono', textContent: 'Pattern on accent marks' }),
          choice([['none', 'None'], ['candycane', 'Candy cane']], p.pattern ?? 'none', (v) => { p.pattern = v; paint(); changed(); })),
        el('div', { className: 'ed-field' }, el('span', { className: 'mono', textContent: 'Cursor' }),
          choice([['invert', 'Invert'], ['accent', 'Accent'], ['pattern', 'Pattern'], ['color', 'Colour']], HEX.test(p.cursor) ? 'color' : p.cursor ?? 'invert', (v) => {
            cursorColour.hidden = v !== 'color';
            p.cursor = v === 'color' ? cursorColour.querySelector('.ed-in').value.toUpperCase() || '#0B0B0B' : v;
            paint(); changed();
          }), cursorColour),
        el('label', { className: 'ed-field ed-wide' }, el('span', { className: 'mono' }, 'Home page subheading ', el('small', { textContent: 'empty keeps the usual one · <br> for a new line' })), sub)),
      demo);
    paint();
    return card;
  }
  function renderSelects() {
    const opts = (v) => names().map((n) => el('option', { value: n, textContent: labelOf(n), selected: n === v }));
    $('#th-everyday').replaceChildren(...opts(t.everyday));
    for (const sel of root.querySelectorAll('[data-date-profile]')) sel.replaceChildren(...opts(t.schedule[+sel.dataset.dateProfile].profile));
    renderToday();
  }
  function addProfile(preset) {
    let label = preset?.label ?? prompt('Name the profile, e.g. Halloween');
    if (!label?.trim()) return;
    let name = slug(label) || 'theme', n = 2;
    while (name === 'default' || t.profiles[name]) name = `${slug(label) || 'theme'}-${n++}`;
    t.profiles[name] = preset ? { ...preset } : { label: label.trim(), accent: accent(), pattern: 'none', cursor: 'invert' };
    render(); changed();
    root.querySelector('#th-profiles').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('#th-add').onclick = () => addProfile();
  $('#th-add-holidays').onclick = () => addProfile(HOLIDAYS);

  /* ---------- Dates ---------- */
  const year = () => ($('#th-day').value || today()).slice(0, 4);
  /** A schedule day as a date for the picker: MM-DD gets this year (a "to" before its "from" gets the next). */
  const asDate = (d, after) => (d.length > 5 ? d : `${after && after.slice(5) > d ? +year() + 1 : year()}-${d}`);
  function dateRow(s, i) {
    const every = s.from.length <= 5;
    const from = el('input', { className: 'ed-in', type: 'date', value: asDate(s.from) });
    const to = el('input', { className: 'ed-in', type: 'date', value: s.to ? asDate(s.to, asDate(s.from)) : '', title: 'Leave empty for one day' });
    const yearly = el('input', { type: 'checkbox', checked: every });
    const note = el('span', { className: 'mono muted ed-date-note', textContent: describe(s) });
    const sync = () => {
      if (!from.value) return;
      const cut = (v) => (yearly.checked ? v.slice(5) : v);
      s.from = cut(from.value);
      if (to.value && to.value !== from.value) s.to = cut(to.value); else delete s.to;
      note.textContent = describe(s);
      changed();
    };
    from.onchange = to.onchange = yearly.onchange = sync;
    const pick = el('select', { className: 'ed-in', ariaLabel: 'Profile', onchange: (e) => { s.profile = e.target.value; changed(); } });
    pick.dataset.dateProfile = i;
    const row = el('div', { className: 'ed-row cols-date' },
      pick, from, to,
      el('label', { className: 'ed-check', title: 'Every year (otherwise only in the year picked)' }, yearly, 'Every year'),
      el('div', { className: 'ed-acts' }, note,
        el('button', { type: 'button', className: 'ed-icon', ariaLabel: 'Move up', title: 'Move up (lower wins)', textContent: '↑', disabled: i === 0, onclick: () => { [t.schedule[i - 1], t.schedule[i]] = [t.schedule[i], t.schedule[i - 1]]; render(); changed(); } }),
        el('button', { type: 'button', className: 'ed-icon danger', ariaLabel: 'Remove', title: 'Remove these dates', textContent: '✕', onclick: () => { t.schedule.splice(i, 1); render(); changed(); } })));
    row.dataset.dateRow = i;
    return row;
  }
  $('#th-add-date').onclick = () => {
    const first = Object.keys(t.profiles)[0];
    if (!first) { alert('Make a profile first: the dates turn one on.'); return; }
    t.schedule.push({ profile: first, from: today().slice(5) });
    render(); changed();
  };

  function render() {
    const names = Object.keys(t.profiles);
    $('#th-profiles').replaceChildren(...(names.length ? names.map(profileCard) : [el('p', { className: 'ed-empty', textContent: 'No profiles yet.' })]));
    $('#th-dates').replaceChildren(...(t.schedule.length ? t.schedule.map(dateRow) : [el('p', { className: 'ed-empty', textContent: 'No dates: the everyday look is on every day.' })]));
    renderSelects();
  }

  return {
    dirty: () => dirty,
    // This page starts in the default look, whatever today's is, so the colours here read as the default's.
    load(themes) { t = structuredClone(themes); dirty = false; if (!wearing) unwear(); render(); },
    async save() {
      if (!dirty) return { ok: true };
      markSaved();
      const r = await post('themes', t);
      if (r.ok) dirty = false;
      return r;
    },
    rewear: () => { if (wearing) renderToday(); },
  };
}
