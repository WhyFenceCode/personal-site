// Every minute: reads the live site's /schedule.json (the moments scheduled posts and projects go live, written at
// each build) and starts a build when one has come. It keeps no state:
// - a moment fires in the one run that covers its minute;
// - if the site still hasn't been rebuilt since then (a build failed, or a run was missed), it tries again every
//   30 minutes for 6 hours. After that the daily rebuild picks it up.
const MIN = 60_000;
const RETRY_EVERY = 30, RETRY_FOR = 6 * 60; // minutes

/** The moments in the schedule that should start a build in the run for minute `at`. */
export function due(schedule, at) {
  const built = Date.parse(schedule.built ?? '') || 0;
  return (schedule.next ?? []).filter((iso) => {
    const t = Date.parse(iso);
    if (!(t <= at)) return false;
    if (t > at - MIN) return true; // its minute
    const late = Math.floor((at - t) / MIN);
    return built < t && late <= RETRY_FOR && late % RETRY_EVERY === 0;
  });
}

export default {
  async scheduled(event, env) {
    if (!env.DEPLOY_HOOK) { console.log('No DEPLOY_HOOK secret: nothing to do'); return; }
    const res = await fetch(`${env.SITE}/schedule.json?t=${event.scheduledTime}`, { cf: { cacheTtl: 0 } });
    if (!res.ok) { console.log(`schedule.json: HTTP ${res.status}`); return; }
    const schedule = await res.json();
    const hits = due(schedule, event.scheduledTime);
    if (!hits.length) { console.log(`Checked: ${schedule.next?.length ?? 0} scheduled, next ${schedule.next?.[0] ?? 'none'}; nothing due`); return; }
    const hook = await fetch(env.DEPLOY_HOOK, { method: 'POST' });
    console.log(`Build started for ${hits.join(', ')}: HTTP ${hook.status}`);
  },
};
