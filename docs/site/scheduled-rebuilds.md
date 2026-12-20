# Scheduled rebuilds

The site is static: GitHub activity, the code viewers' repositories, the place lookups, the newest blog post and
the "this year" reading count are worked out when the site **builds**, not when someone visits. To keep them fresh,
rebuild on a schedule. Daily is plenty.

**This is already set up:** `.github/workflows/rebuild.yml` runs every day at 09:17 UTC once the `CF_DEPLOY_HOOK`
secret exists (until then it skips quietly). The steps below are how it was made, and what to check if it stops.

## Cloudflare Pages (recommended if you host there)

1. In the Cloudflare dashboard: **Workers & Pages → your project → Settings → Builds → Deploy hooks → Add**.
   Name it `daily`, branch `main`. Copy the URL.
2. **Treat that URL as a secret.** Anyone with it can trigger builds. Don't paste it into any file in the repo.
3. In GitHub: **repo → Settings → Secrets and variables → Actions → New repository secret**,
   name `CF_DEPLOY_HOOK`, value = the URL.
4. Create `.github/workflows/rebuild.yml` (this file is safe to commit: it only references the secret by name):

```yaml
name: Daily rebuild
on:
  schedule:
    - cron: "17 9 * * *"   # every day at 09:17 UTC
  workflow_dispatch: {}     # adds a "Run workflow" button
permissions: {}             # the job needs no access to the repo
jobs:
  rebuild:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Cloudflare build
        run: curl -fsS -X POST "$HOOK" > /dev/null
        env:
          HOOK: ${{ secrets.CF_DEPLOY_HOOK }}
```

GitHub masks secret values in logs, and `curl -fsS … > /dev/null` doesn't print the response.

## Scheduled posts: a build at the right minute

A post or project with `published:` set to a day, a moment or `date` only goes live when the site is built after that
time. So it isn't left waiting for the daily rebuild:

- Every build writes **`/schedule.json`**: the upcoming moments, in UTC, and when it was built. Times only, no titles
  or addresses (`src/pages/schedule.json.ts`).
- The **`site-scheduler` Worker** (`workers/scheduler/`) reads it every minute and calls the deploy hook in the run
  that covers a moment's minute. A post set for 13:00 UTC is live a few minutes later, once the build finishes.
- It keeps no state. If the site still hasn't been rebuilt since the moment (a build failed, a run was missed), it
  tries again every 30 minutes for 6 hours, then leaves it to the daily rebuild.

Cost on the free plan: ~1,440 Worker runs a day (the limit is 100,000), the `schedule.json` reads are free static
requests, and you only get a build when something is due (Pages allows 500 builds a month).

Setting it up (from the repo folder, logged in to Cloudflare with `npx wrangler login`):

```sh
npx wrangler secret put DEPLOY_HOOK --config workers/scheduler/wrangler.jsonc   # paste the deploy hook URL
npx wrangler deploy --config workers/scheduler/wrangler.jsonc
```

Use the same deploy hook as the daily rebuild, or make a second one named `scheduled` (Settings → Builds → Deploy
hooks). To watch it: `npx wrangler tail site-scheduler`.

## Netlify or Vercel
Both have "build hooks" / "deploy hooks" in the project settings. Same workflow, different URL.

## Build secrets on the host
Any build secrets you add later go in the **host's** environment variables, not in GitHub, because the host runs
the build:

- Cloudflare Pages: **Settings → Variables and Secrets → Add**, type **Secret** (encrypted), for Production
  (and Preview if you want previews to show live data).
- Netlify: **Site configuration → Environment variables**.
- Vercel: **Settings → Environment Variables**.

`pnpm build` ends with a secret scan (`scripts/check-secrets.mjs`) that fails the deploy if any of these values
show up in the published files.
