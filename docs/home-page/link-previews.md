# Link previews

When a link to the site is pasted into Discord, iMessage, Slack, WhatsApp, LinkedIn or X, it unfurls into a
card: the page's name in the site's style, like the title at the top of each page. Every page gets its own, made
by the build, so a new post or project has one without doing anything.

The card is 1200×630 and has:

- your name with the accent full stop at the top left, and the section (Blog, Projects, Docs…) at the top right
  on a page inside one
- the page's title in the condensed heading type with the accent ring, as big as it fits, on up to three lines
- a rule, and the page's address under it

The home page shows your name. The colours are the light ones, with the accent from `site.yaml`
(`theme.accent`, or the Theme page of the [editor](edit-page.md)). Link previews always use the default
look, not a [theme profile](../site/themes.md), since they're made once when the site builds.

## How it works

- Every page names its card in its `<head>` (`src/layouts/Base.astro`): `og:image` points at
  `/og/<the page's path>.png`, e.g. `/og/en/blog/first-semester.png`, along with its size, a text alternative,
  and `twitter:card` set to a large image.
- After `astro build`, the `og-cards` step in `astro.config.mjs` reads each built page's title and draws its card
  (`src/lib/og.mjs`). The letters are real outlines from the site's own font files, turned into a PNG with sharp,
  so it needs no browser and runs on the hosted build as well. The build log says how many it made.
- The cards only exist in the built site, not under `pnpm dev`. To see them, run `pnpm build` and open
  `dist/og/`.

## Good to know

- **The title** is the page's own title (the part after "Torsten Young | " in the browser tab).
- **Apps cache previews.** After changing a title, an app may show the old card for a while. Most refresh within
  a day; LinkedIn and Facebook have "post inspector" / "sharing debugger" pages that refresh it on demand.
- **The width of the type** is a close match, not exact: the heading font's file is variable, and the library
  that reads it can't set its width, so the card narrows the default instance to 90% instead of the site's 87.5%
  width setting.
