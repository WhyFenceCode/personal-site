// Shared by the two editor pages (edit-data.js, edit-content.js). Dev only.

/** document.createElement with properties and children in one go. */
export const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
};

/** /edit/api/<kind>, with the page's language when it has one (/en/backend/edit → lang=en). */
export const lang = () => location.pathname.match(/^\/([a-z]{2})\//)?.[1] ?? '';
export const api = (kind, params = {}) => {
  const q = new URLSearchParams({ ...(lang() && { lang: lang() }), ...params }).toString();
  return `/edit/api${kind ? `/${kind}` : ''}${q ? `?${q}` : ''}`;
};
export async function post(kind, body, params) {
  const res = await fetch(api(kind, params), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  let out = {};
  try { out = await res.json(); } catch {}
  return { ok: res.ok, ...out };
}

/* The page that's open registers itself: whether it has unsaved changes, and what Ctrl/⌘+S does. The listeners are
   added once; the site's client-side router swaps pages without reloading, so they look up the current page. */
let page = null, lastSave = 0;
export function register(p) { page = p; }
/** Call after writing a file, so the dev server's reload that follows doesn't throw the editor's state away. */
export function markSaved() { lastSave = Date.now(); }
// Any file change makes the dev server reload every open page. The editor stays put while it has unsaved changes,
// and just after its own saves (the reload those cause would reset the cursor and drop what was typed since). With
// nothing unsaved it reloads like any page, so changes made elsewhere (in your code editor, a git pull) show up and
// never get saved over. Vite reloads only pages a full-reload's .html path matches, so pointing it elsewhere keeps
// this page open; the worst a Vite change could do to this is reload as before.
import.meta.hot?.on('vite:beforeFullReload', (payload) => {
  if (page && (page.dirty() || Date.now() - lastSave < 4000)) payload.path = '/__edit-stays-open__.html';
});
addEventListener('beforeunload', (e) => { if (page?.dirty()) e.preventDefault(); });
// Leaving through the site's own links asks too. The client-side router can't be stopped, but when a navigation is
// prevented it hands it to the browser as a normal page load, and that brings up the browser's own "Leave site?"
// prompt from the beforeunload guard above, where you can stay.
document.addEventListener('astro:before-preparation', (e) => { if (page?.dirty()) e.preventDefault(); });
document.addEventListener('astro:after-swap', () => { page = null; });
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && page?.save) { e.preventDefault(); page.save(); }
});

/** Sets a status line: kind '' (neutral), 'ok' or 'err'. */
export function setStatus(node, text, kind = '') {
  node.textContent = text;
  node.title = text;
  node.classList.toggle('ed-ok', kind === 'ok');
  node.classList.toggle('ed-err', kind === 'err');
}

export const monthNow = () => new Date().toLocaleDateString('sv').slice(0, 7);
export const today = () => new Date().toLocaleDateString('sv');
export const monthLabel = (m, locale = 'en') => {
  const [y, mo] = String(m).split('-').map(Number);
  return mo ? new Date(Date.UTC(y, mo - 1)).toLocaleDateString(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }) : String(y);
};
