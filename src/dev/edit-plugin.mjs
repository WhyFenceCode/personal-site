/**
 * The server side of the dev-only editor, and the integration that adds it (devEditor, in astro.config.mjs).
 * Under `astro dev` only, it adds two pages as routes:
 *   /<lang>/backend/edit          src/dev/pages/data.astro     books, Strava, listening, places
 *   /<lang>/backend/edit/content  src/dev/pages/content.astro  Markdown and settings files (see edit-content.mjs)
 *   /<lang>/backend/edit/legal    src/dev/pages/legal.astro    the legal pages, and the legal details in site.yaml
 *   /<lang>/backend/edit/theme    src/dev/pages/theme.astro    the accent colour in site.yaml, and theme profiles in themes.yaml
 * and a Vite plugin that answers their /edit/api/… requests and sends /edit and /edit/content to the first language.
 * A build doesn't add either, so none of the editor ends up in dist/.
 *
 * Data files are rewritten from the form: the comment block at the top of reading.txt and places.txt is kept,
 * everything below it is regenerated. activities.yaml is edited in place, so its comments and layout stay.
 * A dropped Strava export goes to a temp file, scripts/strava-import.mjs runs on it, and the file is deleted.
 */
import { readFileSync, writeFileSync, createWriteStream, rmSync, mkdtempSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument, parse, Document } from 'yaml';
import { listFiles, readFile, saveFile, newFile, uploadImage, listModels, uploadModel, renderPreview } from './edit-content.mjs';

const file = (p) => new URL(`../${p}`, import.meta.url);
const READING = file('data/reading.txt');
const PLACES = file('data/places.txt');
const ACTIVITIES = file('config/activities.yaml');
const SITE = file('config/site.yaml');
const THEMES = file('config/themes.yaml');
// The site's first language: the content editor previews docs and settings in it.
const DEFAULT_LANG = parse(readFileSync(SITE, 'utf8')).languages?.[0] ?? 'en';

/* public/_redirects, read the way Cloudflare reads it: the first rule that matches wins; ":name" matches one part
   of the address and "*" the rest (":splat" in the target). Re-read on every request, so edits show at once. */
function redirectFor(pathname) {
  if (/^\/(@|src\/|node_modules\/|_astro\/|edit\/api)/.test(pathname)) return null; // the dev server's own files
  let text;
  try { text = readFileSync(new URL('../../public/_redirects', import.meta.url), 'utf8'); } catch { return null; }
  for (const line of text.split('\n')) {
    const [from, to, code] = line.replace(/#.*/, '').trim().split(/\s+/);
    if (!from || !to) continue;
    const names = [];
    const rx = new RegExp('^' + from.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; })
      .replace(/\*$/, () => { names.push('splat'); return '(.*)'; }) + '$');
    const m = pathname.match(rx);
    if (!m) continue;
    let location = to;
    names.forEach((n, i) => { location = location.replace(`:${n}`, m[i + 1]); });
    return { location, code: Number(code) || 301 };
  }
  return null;
}
const TRAINING = file('data/training.json');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const read = (u) => readFileSync(u, 'utf8');
/** Writes text with the line endings the file already uses (some are CRLF on Windows), so a save doesn't touch every line. */
const write = (u, text) => {
  const crlf = existsSync(u) && read(u).includes('\r\n');
  writeFileSync(u, crlf ? text.replace(/\r?\n/g, '\r\n') : text);
};
const dataLines = (raw) => raw.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const fields = (s) => s.split('|').map((f) => f.trim());
// A "|" or a line break inside a value would break the one-line-per-entry format.
const clean = (v) => String(v ?? '').replace(/[|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();

/** The comment block (and blank lines) at the top of a file, kept as-is on every save. */
function header(raw) {
  const out = [];
  for (const l of raw.split(/\r?\n/)) { if (l.trim() && !l.trim().startsWith('#')) break; out.push(l); }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  return out.length ? out.join('\n') + '\n\n' : '';
}

// ---- reading.txt (same rules as src/lib/lists.ts) ----
function getReading() {
  const r = { current: null, finished: [], want: [] };
  for (const line of dataLines(read(READING))) {
    const m = line.match(/^(\S+)\s+(.*)$/);
    if (!m) continue;
    const tag = m[1].toLowerCase();
    const [title, author = '', progress] = fields(m[2]);
    if (tag === 'now') {
      if (r.current) continue; // only the first `now` is used by the site
      const p = progress?.match(/(\d+)\s*\/\s*(\d+)/);
      r.current = { title, author, page: p ? +p[1] : null, pages: p ? +p[2] : null };
    } else if (tag === 'want') r.want.push({ title, author });
    else if (/^\d{4}(-\d{2})?$/.test(tag)) r.finished.push({ title, author, finished: tag });
  }
  r.finished.sort((a, b) => (b.finished > a.finished ? 1 : -1));
  return r;
}
function putReading(r) {
  const book = (b) => [clean(b.title), clean(b.author)].join(' | ');
  const out = [];
  const c = r.current;
  if (c && clean(c.title)) {
    const page = parseInt(c.page, 10), pages = parseInt(c.pages, 10);
    out.push(`now ${book(c)}${page >= 0 && pages > 0 ? ` | ${page}/${pages}` : ''}`);
  }
  const finished = (r.finished ?? []).filter((b) => clean(b.title) && /^\d{4}(-\d{2})?$/.test(b.finished));
  finished.sort((a, b) => (b.finished > a.finished ? 1 : -1));
  for (const b of finished) out.push(`${b.finished} ${book(b)}`);
  for (const b of (r.want ?? []).filter((b) => clean(b.title))) out.push(`want ${book(b)}`);
  write(READING, header(read(READING)) + out.join('\n') + '\n');
}

// ---- places.txt (same rules as src/lib/lists.ts) ----
function getPlaces() {
  return dataLines(read(PLACES)).map((line) => {
    const [name, ...rest] = fields(line);
    const pin = rest.find((x) => x.startsWith('@')) ?? '';
    const year = rest.find((x) => /^\d{4}$/.test(x)) ?? '';
    const note = rest.find((x) => x !== pin && x !== year) ?? '';
    return { name, year, note, pin };
  });
}
function putPlaces(list) {
  const out = (list ?? []).filter((p) => clean(p.name)).map((p) => {
    const year = /^\d{4}$/.test(clean(p.year)) ? clean(p.year) : '';
    const pin = /^@-?[\d.]+\s*,\s*-?[\d.]+$/.test(clean(p.pin)) ? clean(p.pin) : '';
    return [clean(p.name), year, clean(p.note), pin].filter(Boolean).join(' | ');
  });
  write(PLACES, header(read(PLACES)) + out.join('\n') + '\n');
}

// ---- listening, in activities.yaml ----
function getListening() {
  const l = parseDocument(read(ACTIVITIES)).toJS()?.listening ?? {};
  return { song: l.nowPlaying?.song ?? '', artist: l.nowPlaying?.artist ?? '', topArtists: l.topArtists ?? [], updated: l.updated ? String(l.updated) : '' };
}
// A YAML scalar: plain when that reads back as the same string, double-quoted otherwise.
const scalar = (v) => {
  const t = String(v ?? '').trim();
  return /^[\p{L}\p{N}][\p{L}\p{N} .'’&()!?/-]*$/u.test(t) && !/^(\d|(true|false|null|yes|no|on|off)$)/i.test(t) && !/ $/.test(t) ? t : JSON.stringify(t);
};
/**
 * Rewrites only the updated / nowPlaying / topArtists lines of the listening block, keeping their trailing
 * comments; every other line of activities.yaml stays byte for byte. Falls back to a full YAML rewrite if
 * those lines aren't in the expected one-line form.
 */
function putListening(l) {
  const now = new Date();
  const updated = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const song = String(l.song ?? '').trim(), artist = String(l.artist ?? '').trim();
  const artists = (l.topArtists ?? []).map((a) => String(a).trim()).filter(Boolean);
  const values = {
    updated,
    nowPlaying: `{ song: ${JSON.stringify(song)}, artist: ${scalar(artist)} }`,
    topArtists: `[${artists.map(scalar).join(', ')}]`,
  };
  const raw = read(ACTIVITIES);
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.split(/\r?\n/);
  const start = lines.findIndex((x) => /^listening:\s*(#.*)?$/.test(x));
  let end = lines.findIndex((x, i) => i > start && /^\S/.test(x) && !x.startsWith('#'));
  if (end < 0) end = lines.length;
  const seen = new Set();
  if (start >= 0) for (let i = start + 1; i < end; i++) {
    const m = lines[i].match(/^(\s+)(updated|nowPlaying|topArtists):(\s*)(.*?)(\s+#.*)?$/);
    if (!m) continue;
    lines[i] = `${m[1]}${m[2]}:${m[3] || ' '}${values[m[2]]}${m[5] ?? ''}`;
    seen.add(m[2]);
  }
  const text = lines.join(nl);
  const check = parseDocument(text).toJS()?.listening;
  if (seen.size === 3 && check?.nowPlaying?.song === song && check?.nowPlaying?.artist === artist && JSON.stringify(check?.topArtists) === JSON.stringify(artists)) {
    return writeFileSync(ACTIVITIES, text);
  }
  const doc = parseDocument(raw);
  doc.setIn(['listening', 'updated'], updated);
  doc.setIn(['listening', 'nowPlaying'], doc.createNode({ song, artist }, { flow: true }));
  const seq = doc.createNode(artists); seq.flow = true;
  doc.setIn(['listening', 'topArtists'], seq);
  write(ACTIVITIES, doc.toString({ lineWidth: 0, flowCollectionPadding: false }));
}

// ---- site.yaml: the accent colour and the legal block ----
const LEGAL_KEYS = ['owner', 'jurisdiction', 'imprint', 'address', 'hosting', 'updated'];
const getSite = () => getSiteFrom(parseDocument(read(SITE)).toJS() ?? {});
/**
 * Replaces the `  key: value` lines of top-level blocks, keeping each line's indent and trailing comment, so
 * the rest of the file (and its comments) stays byte for byte. values: { block: { key: yamlText } }.
 * Returns the new text and the block.key pairs it didn't find.
 */
function setLines(raw, values) {
  const lines = raw.split(/\r?\n/);
  const missing = [];
  for (const [block, kv] of Object.entries(values)) {
    const start = lines.findIndex((x) => new RegExp(`^${block}:\\s*(#.*)?$`).test(x));
    let end = lines.findIndex((x, i) => i > start && /^\S/.test(x) && !x.startsWith('#'));
    if (end < 0) end = lines.length;
    const seen = new Set();
    if (start >= 0) for (let i = start + 1; i < end; i++) {
      const m = lines[i].match(/^(\s+)([\w-]+):(\s*)(.*?)(\s+#.*)?$/);
      if (!m || !(m[2] in kv) || seen.has(m[2])) continue;
      // A value that is itself a quoted string containing " #" would be split wrongly above: leave those to the fallback.
      lines[i] = `${m[1]}${m[2]}:${m[3] || ' '}${kv[m[2]]}${m[5] ?? ''}`;
      seen.add(m[2]);
    }
    for (const k of Object.keys(kv)) if (!seen.has(k)) missing.push(`${block}.${k}`);
  }
  return { text: lines.join(raw.includes('\r\n') ? '\r\n' : '\n'), missing };
}
function putSite(b) {
  const accent = String(b.accent ?? '').trim();
  if (!/^#[0-9a-f]{6}$/i.test(accent)) throw new Error(`The accent must be a 6-digit hex colour like #7E76D0, not "${accent}"`);
  const l = b.legal ?? {};
  const legal = {
    owner: String(l.owner ?? '').trim(), jurisdiction: String(l.jurisdiction ?? '').trim(), imprint: !!l.imprint,
    address: (l.address ?? []).map((a) => String(a).trim()).filter(Boolean), hosting: String(l.hosting ?? '').trim(),
    updated: String(l.updated ?? '').trim(),
  };
  if (!legal.owner) throw new Error('The legal owner (your name) is needed: the legal pages name it');
  if (legal.updated && !isDay(legal.updated)) throw new Error(`"Last updated" must be a date like 2026-11-20, not "${legal.updated}"`);
  const yaml = {
    theme: { accent: JSON.stringify(accent.toUpperCase()) },
    legal: {
      owner: scalar(legal.owner), jurisdiction: scalar(legal.jurisdiction), imprint: String(legal.imprint),
      address: `[${legal.address.map(scalar).join(', ')}]`, hosting: JSON.stringify(legal.hosting),
      ...(legal.updated && { updated: legal.updated }),
    },
  };
  const raw = read(SITE);
  let { text, missing } = setLines(raw, yaml);
  // The accent line's comment names the colour ("soft blue-violet"): once the colour changes it would be wrong, so it goes.
  if (accent.toUpperCase() !== String(getSite().accent).toUpperCase()) text = text.replace(/^(\s+accent:\s*"#[0-9A-Fa-f]{6}")[ \t]+#[^\r\n]*/m, '$1');
  const want = { accent: accent.toUpperCase(), legal: { ...legal, updated: legal.updated || getSite().legal.updated } };
  const ok = (t) => {
    const y = parseDocument(t).toJS() ?? {};
    return JSON.stringify(getSiteFrom(y)) === JSON.stringify(want);
  };
  if (!missing.length && ok(text)) return writeFileSync(SITE, text);
  // Lines not in the expected one-line form: set the values through the YAML library instead (comments mostly kept).
  const doc = parseDocument(raw);
  doc.setIn(['theme', 'accent'], want.accent);
  for (const k of LEGAL_KEYS) {
    if (k === 'updated' && !legal.updated) continue;
    if (k === 'address') { const seq = doc.createNode(legal.address); seq.flow = true; doc.setIn(['legal', k], seq); }
    else doc.setIn(['legal', k], legal[k]);
  }
  const out = doc.toString({ lineWidth: 0, flowCollectionPadding: false });
  if (!ok(out)) throw new Error('Couldn\'t write site.yaml so it reads back the same: nothing was saved');
  write(SITE, out);
}
// The same shape as getSite, from already-parsed YAML (to check a write before it's made).
function getSiteFrom(y) {
  const l = y.legal ?? {};
  return {
    accent: y.theme?.accent ?? '',
    legal: {
      owner: l.owner ?? '', jurisdiction: l.jurisdiction ?? '', imprint: !!l.imprint, address: (l.address ?? []).map(String),
      hosting: l.hosting ?? '', updated: l.updated instanceof Date ? l.updated.toISOString().slice(0, 10) : String(l.updated ?? ''),
    },
  };
}

// ---- Strava: what's imported now, and running the import on an uploaded export ----
function getTraining() {
  const source = parseDocument(read(ACTIVITIES)).toJS()?.training?.source ?? 'static';
  const raw = existsSync(TRAINING) ? read(TRAINING) : '';
  const t = raw ? JSON.parse(raw) : {};
  return { source, importedAt: t.importedAt ?? null, lastActivity: t.lastActivity ?? null, longest: t.longest ?? null, raw };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (s) => typeof s === 'string' && DAY.test(s) && !Number.isNaN(+new Date(`${s}T00:00:00Z`));
/** Monday (UTC) of the week a YYYY-MM-DD day falls in: the key training.json uses for weekly totals. */
const weekOf = (s) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const round1 = (n) => Math.round(n * 10) / 10;

/** Checks a training.json object; returns a list of problems (empty when it's fine). */
function trainingProblems(t) {
  const out = [];
  if (!t || typeof t !== 'object' || Array.isArray(t)) return ['The file must be one JSON object.'];
  if (t.importedAt != null && !isDay(t.importedAt)) out.push('importedAt must be a date like "2026-10-27".');
  if (!t.weeks || typeof t.weeks !== 'object' || Array.isArray(t.weeks)) out.push('weeks must be an object like { "2026-10-19": 14.4 }.');
  else for (const [k, v] of Object.entries(t.weeks)) {
    if (!isDay(k)) out.push(`weeks: "${k}" isn't a date like "2026-10-19".`);
    else if (weekOf(k) !== k) out.push(`weeks: "${k}" isn't a Monday (that week starts ${weekOf(k)}).`);
    if (typeof v !== 'number' || !(v >= 0)) out.push(`weeks: "${k}" needs a number of km, 0 or more.`);
  }
  if (t.longest != null) {
    const l = t.longest;
    if (typeof l !== 'object' || typeof l.km !== 'number' || !(l.km > 0) || !isDay(l.date) || typeof l.type !== 'string') out.push('longest must look like { "km": 7, "date": "2026-10-07", "type": "Run" }.');
  }
  if (t.lastActivity != null && !isDay(t.lastActivity)) out.push('lastActivity must be a date like "2026-10-24".');
  return out;
}
/** Writes training.json with its keys in the import script's order and the weeks sorted, as the import does. */
function writeTraining(t) {
  const weeks = Object.fromEntries(Object.entries(t.weeks).sort(([a], [b]) => (a < b ? -1 : 1)));
  const out = { importedAt: t.importedAt, weeks, longest: t.longest, lastActivity: t.lastActivity };
  for (const k of Object.keys(t)) if (!(k in out)) out[k] = t[k];
  write(TRAINING, JSON.stringify(out, null, 2) + '\n');
}

/** The whole file, typed by hand on the page. */
function putTrainingJson(body) {
  let t;
  try { t = JSON.parse(body.json); } catch (e) { throw new Error(`Not valid JSON: ${e.message}`); }
  const problems = trainingProblems(t);
  if (problems.length) throw new Error(problems.join(' '));
  writeTraining(t);
}

/** One activity added by hand: its km go onto its week, and it can become the last or the longest. */
function addActivity(a) {
  const date = String(a.date ?? ''), km = Number(a.km), type = String(a.type ?? '').trim().replace(/[\s-]+(.)/g, (_, c) => c.toUpperCase()) || 'Activity';
  if (!isDay(date)) throw new Error('Pick a date.');
  if (!(km > 0) || km > 1000) throw new Error('Distance must be more than 0 km.');
  const t = existsSync(TRAINING) ? JSON.parse(read(TRAINING)) : { weeks: {} };
  t.weeks ??= {};
  const w = weekOf(date);
  t.weeks[w] = round1((t.weeks[w] ?? 0) + km);
  if (!t.lastActivity || date > t.lastActivity) t.lastActivity = date;
  // Same rule as the import: the longest single activity within the 26 weeks the graph shows.
  const since = weekOf(new Date(Date.now() - 25 * 7 * 864e5).toISOString().slice(0, 10));
  if (date >= since && (!t.longest || t.longest.date < since || km > t.longest.km)) t.longest = { km: round1(km), date, type };
  const problems = trainingProblems(t);
  if (problems.length) throw new Error(`training.json has a problem, fix it in the JSON editor first: ${problems.join(' ')}`);
  writeTraining(t);
}
/** Streams the upload to a temp file (exports with GPS files run to hundreds of MB), imports it, deletes it. */
function importStrava(req, ext, miles) {
  const dir = mkdtempSync(join(tmpdir(), 'strava-'));
  const path = join(dir, `export.${ext}`);
  const done = () => rmSync(dir, { recursive: true, force: true });
  return new Promise((resolve) => {
    const out = createWriteStream(path);
    req.pipe(out);
    req.on('error', () => { done(); resolve({ ok: false, log: 'Upload failed.' }); });
    out.on('finish', () => {
      const args = [join(ROOT, 'scripts/strava-import.mjs'), path, ...(miles ? ['--miles'] : [])];
      execFile(process.execPath, args, { cwd: ROOT }, (err, stdout, stderr) => {
        done();
        resolve({ ok: !err, log: (stdout + stderr).trim() });
      });
    });
  });
}

// ---- themes.yaml: theme profiles and their dates (the Theme page) ----
const HEXC = /^#[0-9a-f]{6}$/i, NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/, MD = /^(\d{4}-)?(\d{2})-(\d{2})$/;
const getThemes = () => {
  const y = parse(read(THEMES)) ?? {};
  return { everyday: y.everyday ?? 'default', profiles: y.profiles ?? {}, schedule: (y.schedule ?? []).map((s) => ({ ...s, from: String(s.from), ...(s.to != null && { to: String(s.to) }) })) };
};
/** Checks a theme set from the editor and writes themes.yaml: its comment header as it is, then the values. */
function putThemes(b) {
  const errs = [];
  const profiles = {};
  for (const [name, p] of Object.entries(b.profiles ?? {})) {
    if (!NAME.test(name) || name === 'default') { errs.push(`"${name}" can't be a profile's name: lowercase letters, numbers and dashes (and not "default")`); continue; }
    const out = {};
    if (String(p.label ?? '').trim()) out.label = String(p.label).trim();
    if (!HEXC.test(p.accent ?? '')) errs.push(`${name}: the accent must be a hex colour like #C8102E`);
    out.accent = String(p.accent ?? '').toUpperCase();
    if (p.accent2) { if (!HEXC.test(p.accent2)) errs.push(`${name}: the second colour must be a hex colour`); out.accent2 = String(p.accent2).toUpperCase(); }
    out.pattern = ['stripes', 'dots', 'checks', 'split'].includes(p.pattern) ? p.pattern : 'none';
    const c = String(p.cursor ?? 'invert');
    if (!['invert', 'accent', 'pattern'].includes(c) && !HEXC.test(c)) errs.push(`${name}: the cursor is invert, accent, pattern or a hex colour`);
    out.cursor = HEXC.test(c) ? c.toUpperCase() : c;
    if (String(p.tagline ?? '').trim()) out.tagline = String(p.tagline).trim();
    profiles[name] = out;
  }
  const known = (n) => n === 'default' || n in profiles;
  const everyday = String(b.everyday ?? 'default');
  if (!known(everyday)) errs.push(`The everyday look "${everyday}" isn't a profile`);
  const realDay = (d) => { const m = d.match(MD); if (!m) return false; const t = new Date(`${m[1] ? m[1].slice(0, 4) : '2024'}-${m[2]}-${m[3]}T00:00:00Z`); return t.getUTCMonth() + 1 === +m[2] && t.getUTCDate() === +m[3]; };
  const schedule = (b.schedule ?? []).map((s, i) => {
    const from = String(s.from ?? '').trim(), to = String(s.to ?? '').trim();
    if (!known(s.profile)) errs.push(`Date ${i + 1}: pick a profile`);
    if (!realDay(from)) errs.push(`Date ${i + 1}: "${from}" isn't a day (MM-DD, or YYYY-MM-DD for once)`);
    if (to && !realDay(to)) errs.push(`Date ${i + 1}: "${to}" isn't a day`);
    if (to && (from.length > 5) !== (to.length > 5)) errs.push(`Date ${i + 1}: from and to must both repeat every year, or both have a year`);
    if (to && from.length > 5 && to < from) errs.push(`Date ${i + 1}: it ends before it starts`);
    return { profile: s.profile, from, ...(to && to !== from && { to }) };
  });
  if (errs.length) throw new Error(errs.join(' · '));
  const raw = read(THEMES);
  const header = raw.split(/\r?\n/).filter((l, i, a) => a.slice(0, i + 1).every((x) => x.startsWith('#') || !x.trim())).join('\n');
  const doc = new Document({ everyday, profiles, schedule });
  for (const item of doc.get('schedule').items) item.flow = true;
  if (!schedule.length) doc.get('schedule').flow = true;
  if (!Object.keys(profiles).length) doc.get('profiles').flow = true;
  // Quoted hex colours, so a YAML reader never mistakes one for a comment.
  for (const p of doc.get('profiles').items ?? []) for (const kv of p.value.items) if (/^#/.test(String(kv.value.value))) kv.value.type = 'QUOTE_DOUBLE';
  write(THEMES, `${header.trimEnd()}\n${doc.toString({ lineWidth: 0, flowCollectionPadding: true })}`);
}

const handlers = { file: saveFile, new: (b) => newFile({ lang: DEFAULT_LANG, ...b }), reading: putReading, places: putPlaces, listening: putListening, 'training-json': putTrainingJson, activity: addActivity,
  // The Theme and Legal pages each save their own part of site.yaml; the other part is written back as it is.
  accent: (b) => putSite({ ...getSite(), accent: b.accent }),
  legal: (b) => putSite({ ...getSite(), legal: b.legal }),
  themes: putThemes };

/**
 * The editor as an Astro integration: under `astro dev` it adds the two pages as routes and this file's Vite plugin.
 * Under `astro build` it does nothing at all, so no page, script or style of the editor gets into dist/.
 * @returns {import('astro').AstroIntegration}
 */
export function devEditor() {
  return {
    name: 'dev-editor',
    hooks: {
      'astro:config:setup': ({ command, config, injectRoute, updateConfig }) => {
        if (command !== 'dev') return;
        injectRoute({ pattern: '/[lang]/backend/edit', entrypoint: new URL('./pages/data.astro', import.meta.url) });
        injectRoute({ pattern: '/[lang]/backend/edit/content', entrypoint: new URL('./pages/content.astro', import.meta.url) });
        injectRoute({ pattern: '/[lang]/backend/edit/legal', entrypoint: new URL('./pages/legal.astro', import.meta.url) });
        injectRoute({ pattern: '/[lang]/backend/edit/theme', entrypoint: new URL('./pages/theme.astro', import.meta.url) });
        updateConfig({ vite: { plugins: [devEdit(config.markdown)] } });
      },
    },
  };
}

/**
 * @param {import('astro').AstroConfig['markdown']} markdown the site's Markdown settings, for the live preview
 * @returns {import('vite').Plugin}
 */
function devEdit(markdown) {
  return {
    name: 'dev-edit',
    apply: 'serve',
    configureServer(server) {
      // A post saved from the editor: the preview already shows what was typed (Write mode, or the live preview), so
      // the dev server's "reload every page" that follows a content change is skipped once, and the page, the cursor
      // and your place in it stay. Anything else (code, settings, a save from your code editor) reloads as usual.
      let quietUntil = 0;
      const hush = (target) => {
        if (!target?.send || target.send.__hushed) return;
        const send = target.send.bind(target);
        target.send = (payload, ...rest) => {
          const type = typeof payload === 'string' ? payload : payload?.type;
          if (type === 'full-reload' && Date.now() < quietUntil) return;
          return send(payload, ...rest);
        };
        target.send.__hushed = true;
      };
      hush(server.ws);
      hush(server.environments?.client?.hot);
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://x');
        const send = (code, body, type = 'application/json') => {
          res.statusCode = code;
          res.setHeader('Content-Type', `${type}; charset=utf-8`);
          res.setHeader('Cache-Control', 'no-store');
          res.end(type === 'application/json' ? JSON.stringify(body) : body);
        };
        // The pages are /<lang>/backend/edit[/content|/legal|/theme] (src/dev/pages/). The old and short addresses
        // (/edit, /en/backend/edit/…, /backend/edit without a language, and /edit/style from when Theme was called Style)
        // all lead there, for good.
        const old = url.pathname.match(/^(?:\/([a-z]{2}))?(?:\/backend)?\/edit(?:\/(content|legal|theme|style))?\/?$/);
        if (old && !/^\/[a-z]{2}\/backend\/edit(\/(content|legal|theme))?\/$/.test(url.pathname)) {
          const page = old[2] === 'style' ? 'theme' : old[2];
          res.statusCode = 301;
          res.setHeader('Location', `/${old[1] ?? DEFAULT_LANG}/backend/edit/${page ? `${page}/` : ''}${url.search}`);
          return res.end();
        }
        // public/_redirects is only read by the host, so under `pnpm dev` the same short addresses (/docs, /brandkit…)
        // are followed here too, and work the same on both.
        const to = redirectFor(url.pathname);
        if (to) { res.statusCode = to.code; res.setHeader('Location', to.location); return res.end(); }
        if (!url.pathname.startsWith('/edit/api')) return next();
        // Only this page may write: another site open in the browser can't post here, because it would have
        // to send a non-form content type from a different origin, which the browser won't do without asking us first.
        const origin = req.headers.origin;
        const sameOrigin = !origin || origin === `http://${req.headers.host}`;

        if (req.method === 'GET' && url.pathname === '/edit/api') {
          try { return send(200, { reading: getReading(), places: getPlaces(), listening: getListening(), training: getTraining(), site: getSite(), themes: getThemes() }); }
          catch (e) { return send(500, { error: String(e) }); }
        }
        const kind = url.pathname.slice('/edit/api/'.length);
        const lang = /^[a-z]{2}$/.test(url.searchParams.get('lang') ?? '') ? url.searchParams.get('lang') : DEFAULT_LANG;
        // ---- the content editor ----
        if (req.method === 'GET' && (kind === 'files' || kind === 'file')) {
          try { return send(200, kind === 'files' ? listFiles(lang) : readFile(url.searchParams.get('path'), lang)); }
          catch (e) { return send(400, { error: e.message }); }
        }
        if (req.method === 'GET' && kind === 'models') return send(200, { models: listModels() });
        if (req.method === 'POST' && kind === 'model') {
          if (!sameOrigin || req.headers['content-type'] !== 'application/octet-stream') return send(403, { error: 'forbidden' });
          return Promise.resolve().then(() => uploadModel(req, url.searchParams.get('name')))
            .then((r) => send(200, r), (e) => send(400, { error: e.message }));
        }
        if (req.method === 'POST' && kind === 'image') {
          if (!sameOrigin || req.headers['content-type'] !== 'application/octet-stream') return send(403, { error: 'forbidden' });
          return Promise.resolve().then(() => uploadImage(req, url.searchParams.get('path'), url.searchParams.get('name')))
            .then((r) => send(200, r), (e) => send(400, { error: e.message }));
        }
        if (req.method === 'POST' && kind === 'strava') {
          const ext = url.searchParams.get('type') === 'csv' ? 'csv' : 'zip';
          if (!sameOrigin || req.headers['content-type'] !== 'application/octet-stream') return send(403, { error: 'forbidden' });
          return importStrava(req, ext, url.searchParams.has('miles')).then((r) => send(r.ok ? 200 : 400, { ...r, training: getTraining() }));
        }
        // The content editor's live preview: unsaved Markdown, rendered (nothing is written).
        if (req.method === 'POST' && kind === 'render') {
          if (!sameOrigin || !String(req.headers['content-type']).startsWith('application/json')) return send(403, { error: 'forbidden' });
          let body = '';
          req.on('data', (c) => { body += c; if (body.length > 2e6) req.destroy(); });
          req.on('end', () => {
            Promise.resolve().then(() => renderPreview(JSON.parse(body), markdown))
              .then((r) => send(200, r), (e) => send(400, { error: e instanceof Error ? e.message : String(e) }));
          });
          return;
        }
        if (req.method !== 'POST' || !handlers[kind]) return send(404, { error: 'not found' });
        if (!sameOrigin || !String(req.headers['content-type']).startsWith('application/json')) return send(403, { error: 'forbidden' });
        let body = '';
        req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
        req.on('end', () => {
          try {
            const b = JSON.parse(body);
            if (kind === 'file' && b.quiet && /\.md$/.test(b.path ?? '')) quietUntil = Date.now() + 4000;
            const r = handlers[kind](b);
            send(200, kind === 'file' || kind === 'new' ? r : { ok: true, training: getTraining() });
          }
          catch (e) { send(400, { error: e instanceof Error ? e.message : String(e) }); }
        });
      });
    },
  };
}
