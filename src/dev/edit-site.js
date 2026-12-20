// src/config/site.yaml in the editor: the Theme page (/<lang>/backend/edit/theme: the default accent colour, plus the
// profiles and dates of themes.yaml through edit-theme.js), and the legal details
// form that the Legal page shows as its "Details" (legalForm, used by edit-content.js). Saves through /edit/api.
import { api, post, register, markSaved, setStatus, today } from './edit-common.js';
import { themesForm } from './edit-theme.js';

export async function initSite(root) {
  const $ = (s) => root.querySelector(s);
  let site, dirty = false;

  // The save bar shows while there are changes, and for a few seconds after news (saved, an error).
  let idleTimer;
  const status = (t, k) => {
    setStatus($('#status'), t, k);
    const bar = $('.ed-savebar');
    bar.classList.remove('idle');
    clearTimeout(idleTimer);
    if (!dirty && k !== 'err') idleTimer = setTimeout(() => { if (!dirty) bar.classList.add('idle'); }, k === 'ok' ? 3500 : 0);
  };
  let accentDirty = false;
  const changed = () => { dirty = true; status('Unsaved changes'); $('#save').disabled = false; };
  const accentChanged = () => { accentDirty = true; changed(); };
  register({ dirty: () => dirty, save });
  const themes = themesForm(root, changed, { accent: () => site.accent });

  /* ---------- Colour ---------- */
  const html = document.documentElement;
  const HEX = /^#[0-9a-f]{6}$/i;
  // WCAG contrast against the paper (--bg). Non-text marks like focus rings and underlines want 3:1.
  const lum = (hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const paper = () => { const v = getComputedStyle(html).getPropertyValue('--bg').trim(); return HEX.test(v) ? v : '#E6E6E6'; };
  let savedAccent = '';

  function setAccent(c, { from } = {}) {
    c = c.toUpperCase();
    site.accent = c;
    if (from !== 'picker') $('#accent').value = c.toLowerCase();
    if (from !== 'hex') $('#accent-hex').value = c;
    // While picking, this page itself wears the colour; leaving the page puts the saved one back.
    html.style.setProperty('--accent', c);
    $('#accent-reset').hidden = c === savedAccent;
    for (const b of root.querySelectorAll('.ed-preset')) b.setAttribute('aria-pressed', String(b.dataset.color.toUpperCase() === c));
    const r = contrast(c, paper());
    setStatus($('#accent-contrast'), r < 3 ? `${r.toFixed(1)}:1 on the grey: focus rings and markers will be hard to see (aim for 3:1)` : `${r.toFixed(1)}:1 contrast on the grey`, r < 3 ? 'err' : '');
  }
  function initColour() {
    document.addEventListener('astro:before-swap', () => html.style.removeProperty('--accent'), { once: true });
    $('#accent').oninput = (e) => { setAccent(e.target.value, { from: 'picker' }); accentChanged(); };
    $('#accent-hex').oninput = (e) => {
      let v = e.target.value.trim();
      if (v && !v.startsWith('#')) v = `#${v}`;
      if (HEX.test(v)) { setAccent(v, { from: 'hex' }); accentChanged(); }
    };
    $('#accent-hex').onblur = (e) => { if (!HEX.test(e.target.value.trim().replace(/^(?!#)/, '#'))) e.target.value = site.accent; };
    $('#accent-reset').onclick = () => { setAccent(savedAccent); accentChanged(); };
    for (const b of root.querySelectorAll('.ed-preset')) b.onclick = () => { setAccent(b.dataset.color); accentChanged(); };
  }
  function renderColour() { savedAccent = site.accent.toUpperCase(); setAccent(site.accent); }

  /* ---------- Load and save ---------- */
  async function load() {
    const data = await (await fetch(api(''))).json();
    site = data.site;
    renderColour();
    themes.load(data.themes);
    status('Everything is saved');
  }
  async function save() {
    if (!dirty) return;
    $('#save').disabled = true; status('Saving…');
    markSaved();
    if (accentDirty) {
      const r = await post('accent', { accent: site.accent }); // only the accent line; the rest of site.yaml stays
      if (!r.ok) { status(`Couldn't save: ${r.error}`, 'err'); $('#save').disabled = false; return; }
      accentDirty = false;
    }
    const r = await themes.save();
    if (!r.ok) { status(`Couldn't save the themes: ${r.error}`, 'err'); $('#save').disabled = false; return; }
    dirty = false;
    await load(); // re-read, so the page shows exactly what's in the file now
    status('Saved', 'ok');
  }
  $('#save').onclick = save;
  initColour();
  try { await load(); } catch (e) { status(`Couldn't load: ${e}`, 'err'); }
}

/**
 * The legal block of site.yaml as a form inside `box` (the Legal page's Details). onChange runs on every edit.
 * Returns load() and save(), which give { ok, error }, and dirty().
 */
export function legalForm(box, onChange) {
  const $ = (s) => box.querySelector(s);
  let legal = null, dirty = false;
  const bind = (id, key, get = (e) => e.target.value) => { $(id).oninput = $(id).onchange = (e) => { legal[key] = get(e); dirty = true; onChange(); }; };
  bind('#legal-owner', 'owner');
  bind('#legal-jurisdiction', 'jurisdiction');
  bind('#legal-hosting', 'hosting');
  bind('#legal-updated', 'updated');
  bind('#legal-address', 'address', (e) => e.target.value.split('\n'));
  bind('#legal-imprint', 'imprint', (e) => e.target.checked);
  $('#legal-today').onclick = () => { $('#legal-updated').value = legal.updated = today(); dirty = true; onChange(); };
  function render() {
    $('#legal-owner').value = legal.owner; $('#legal-jurisdiction').value = legal.jurisdiction;
    $('#legal-hosting').value = legal.hosting; $('#legal-updated').value = legal.updated;
    $('#legal-address').value = legal.address.join('\n'); $('#legal-imprint').checked = legal.imprint;
  }
  return {
    dirty: () => dirty,
    async load() { legal = (await (await fetch(api(''))).json()).site.legal; dirty = false; render(); },
    async save() {
      markSaved();
      const r = await post('legal', { legal }); // only the legal lines; the rest of site.yaml stays
      if (r.ok) await this.load();
      return r;
    },
  };
}
