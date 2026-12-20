/**
 * Theme profiles in the browser (src/config/themes.yaml). The site is built once, so which look is on is decided
 * where it's shown: a small script in the <head> (Base.astro) reads the date and, before anything is drawn, sets the
 * colours on <html>:
 *   --accent, --accent-2   the profile's colours
 *   data-theme             the profile's name ("default" for the everyday look)
 *   data-pattern           stripes | dots | checks | split: a pattern on the accent marks (--accent-fill, global.css)
 *   data-cursor, --cursor-fill   accent | pattern | color: the cursor dot is filled instead of inverting
 * and, when the profile replaces the home page's subheading, shows its text instead (data-theme-text in Hero.astro).
 * ?theme=<name> in the address shows a profile on any day (the editor's preview uses it).
 * The client-side router replaces <html>'s attributes on every page change, so it runs again after each swap.
 */
import { themes } from './config';

/** What the script needs: the profiles' colours and the schedule. */
export const themeData = {
  everyday: themes.everyday,
  profiles: Object.fromEntries(Object.entries(themes.profiles).map(([name, p]) => [name, {
    accent: p.accent, accent2: p.accent2 ?? p.accent, pattern: p.pattern, cursor: p.cursor, tagline: !!p.tagline,
  }])),
  schedule: themes.schedule,
};

/** The profiles that replace the home page's subheading, as [name, html]. */
export const taglineOverrides = Object.entries(themes.profiles).filter(([, p]) => p.tagline).map(([name, p]) => [name, p.tagline!] as const);

/**
 * Which profile is on for a day, given as YYYY-MM-DD: the last schedule entry that covers it, else the everyday
 * look. MM-DD entries repeat every year, and may run over New Year (12-20 → 01-02).
 * (The same logic is written out in themeScript below, which runs in the browser.)
 */
export function profileOn(day: string, data = themeData): string {
  const md = day.slice(5);
  let on = data.everyday;
  for (const s of data.schedule) {
    const to = s.to ?? s.from;
    const hit = s.from.length > 5 || to.length > 5
      ? day >= (s.from.length > 5 ? s.from : `${day.slice(0, 4)}-${s.from}`) && day <= (to.length > 5 ? to : `${day.slice(0, 4)}-${to}`)
      : s.from <= to ? md >= s.from && md <= to : md >= s.from || md <= to;
    if (hit) on = s.profile;
  }
  return on;
}

/** The <head> script: picks the profile and puts it on <html>; again after each client-side page change. */
export const themeScript = (data = themeData) => `(()=>{
const T=${JSON.stringify(data).replace(/</g, '\\u003c')};
function on(day){const md=day.slice(5);let p=T.everyday;for(const s of T.schedule){const to=s.to||s.from;const y=day.slice(0,4);
const hit=s.from.length>5||to.length>5?day>=(s.from.length>5?s.from:y+'-'+s.from)&&day<=(to.length>5?to:y+'-'+to):s.from<=to?md>=s.from&&md<=to:md>=s.from||md<=to;if(hit)p=s.profile}return p}
function apply(){const r=document.documentElement,d=new Date();
const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
let name=new URLSearchParams(location.search).get('theme')||on(day);const p=T.profiles[name];if(!p)name='default';
r.dataset.theme=name;window.__theme=name;
const old=document.getElementById('theme-text');if(old)old.remove();
if(!p){['--accent','--accent-2','--cursor-fill'].forEach(k=>r.style.removeProperty(k));delete r.dataset.pattern;delete r.dataset.cursor;return}
r.style.setProperty('--accent',p.accent);r.style.setProperty('--accent-2',p.accent2);
if(p.pattern!=='none')r.dataset.pattern=p.pattern;else delete r.dataset.pattern;
const c=p.cursor;if(c==='invert'){delete r.dataset.cursor;r.style.removeProperty('--cursor-fill')}
else{r.dataset.cursor=c[0]==='#'?'color':c;r.style.setProperty('--cursor-fill',c==='accent'?'var(--accent)':c==='pattern'?'var(--accent-fill)':c)}
if(p.tagline){const s=document.createElement('style');s.id='theme-text';
s.textContent='[data-theme-text]{display:none!important}[data-theme-text="'+name+'"]{display:inline!important}';document.head.append(s)}}
apply();document.addEventListener('astro:after-swap',apply);
})();`;
