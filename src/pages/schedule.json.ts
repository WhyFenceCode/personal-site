// /schedule.json: the moments a scheduled post or project goes live, from `published:` (a day, a moment, or the
// post's `date`). Written at every build; workers/scheduler reads it every minute and starts a build once one has
// come. Times only: no titles or addresses, so it doesn't give away what's coming.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { liveFrom } from '../lib/content';

export const GET: APIRoute = async () => {
  const now = Date.now();
  const entries = [...(await getCollection('blog')), ...(await getCollection('projects'))];
  const next = [...new Set(entries
    .map((e) => liveFrom(e.data as Parameters<typeof liveFrom>[0]))
    .filter((at): at is Date => at instanceof Date && at.getTime() > now)
    .map((at) => at.toISOString()))].sort();
  return new Response(JSON.stringify({ built: new Date(now).toISOString(), next }, null, 2), { headers: { 'Content-Type': 'application/json' } });
};
