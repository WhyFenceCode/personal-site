# Projects, education and experience

Each entry is one Markdown file inside a language folder. The frontmatter (between the `---` lines) fills the
cards and tables; the body becomes the detail text.

## Education: `src/content/education/en/<name>.md`
```markdown
---
title: BSc Media Informatics
institution: University of Your City
kind: degree            # degree | exchange | certificate | course
start: 2013             # optional
end: 2016
grade: 3.9 GPA          # optional
highlight: Thesis on perceptual image quantisation.   # the one line shown on the home page
featured: true          # featured entries appear on the home page
order: 1                # lower comes first
courses: [Physics I, Calculus I]   # optional: "Relevant courses" chips on the home page and resume
---
Optional longer description.
```

The home page shows only `featured: true` entries, up to `show` in `home.yaml` (default 2). Everything appears
on the resume page. Degrees also appear on the resume timeline.

### Certifications
Certificates and short courses are education entries too, with `kind: certificate` (or `course`). They get their
own **Certifications** section on the home page (hidden until there's at least one) and their own list on the
resume page:

```markdown
---
title: Web Accessibility Specialist
institution: IAAP
kind: certificate
end: 2026-05            # when you attained it
expires: 2029-05        # optional: shown as "Expires" (or "Expired" once past)
url: https://www.credly.com/badges/…   # optional: a "Verify" link to the credential
---
```

## Projects: `src/content/projects/en/<slug>.md`
```markdown
---
title: Orbit
year: 2026
kind: Web app            # label on the card
category: web            # used by the filter buttons on the projects page
role: Design & build
stack: [Astro, Three.js]
summary: One sentence for cards and the page intro.
cover: ./orbit.jpg       # optional image next to this file; otherwise the live-site screenshot, then placeholder art
live: https://example.com   # optional: "Visit the site" button, screenshot cover and live preview
preview: true            # set false to never offer the interactive live preview
showcase: site           # the wide window under the title: site (default) | repo | none
repo: owner/name         # a public GitHub repository, shown in that window with showcase: repo
model: /models/orbit.glb # optional 3D model, pinned beside the story (see 3d-models.md)
client: Example Club     # optional facts shown beside the write-up
services: [Design, Development]
metrics:                 # optional big numbers above the write-up
  - { value: 97, label: "Lighthouse performance" }
  - { value: 3, label: "Teams updated automatically" }
featured: true           # featured first on the home page
order: 1
published: true          # false = a draft, only in `pnpm dev` (new ones from the editor start so); or a day, 2027-01-05, to go live then
links:
  - { label: Live site, url: "https://example.com" }
---
The case study, in Markdown. Headings, lists, images and tables all work, anywhere in the text.

::site{url="https://example.com"}

::repo{name="owner/name"}
```
The file name becomes the URL: `orbit.md` → `/en/projects/orbit/`.

### What goes where
- **The wide window under the title** is set by `showcase`: the live site or its screenshot (`site`), the GitHub
  repository viewer (`repo`, with `repo:` set), or nothing (`none`).
- **A 3D model pinned beside the story** is set by `model:` ([3d-models.md](3d-models.md)).
- **Everything else is placed in the case study**, wherever you want it, in any order: images (plain, with a caption
  via `::image`, or several in a `:::grid`), code snippets, websites (`::site{…}`), repositories (`::repo{…}`) and
  more 3D models (`::model{…}`). See [embeds.md](embeds.md).

Images go next to the project file, or in a folder beside it, and are written with a relative path:

```text
src/content/projects/en/foil-mk1.md
src/content/projects/en/images/PrePoMaxTest.png   →   ![PrePoMax results](./images/PrePoMaxTest.png)
```

Each one sits in the same frame as the website and model embeds (a thin line and 10px corners) and opens larger
when clicked.

### Live sites: screenshots and the interactive preview
- Run `pnpm shots` after adding a project with `live:`. It opens the site in a headless browser and saves three
  screenshots to `src/assets/screenshots/`: `<slug>.jpg` (1440×900, the project page's window), `<slug>-card.jpg`
  (1200×900, the 4:3 project cards, so responsive sites lay out to the card's shape) and `<slug>-tablet.jpg`
  (768×1024, the window on phones). Commit the images. `pnpm shots --all` re-captures every project;
  `pnpm shots <slug>` re-captures one. It also screenshots every `::site` embed that has no image of its own.
- On the project page a browser frame shows the project. If the live site allows being framed, the real site
  loads straight into the frame (visitors click once to interact with it); otherwise the screenshot is shown.
  Embedded sites (here and in `::site` embeds) are listed automatically in the privacy and cookie policies.
- In `pnpm dev` the check runs against `localhost`, so a site that only allows your real domain shows the
  screenshot locally. Add `http://localhost:4321` to its `frame-ancestors` if you want to see it live in dev.
- Whether a site can be framed is checked at build time from its `X-Frame-Options` and `Content-Security-Policy`
  headers. To allow it for a site you control, have it send:
  `Content-Security-Policy: frame-ancestors 'self' https://torstenyoung.com` and remove `X-Frame-Options: DENY`.

## Experience: `src/content/experience/en/<slug>.md`
```markdown
---
company: Studio Nord
role: Senior Product Designer
location: Remote
start: 2023-03
end: 2025-06            # leave out for a current role ("Now")
tags: [Product, Systems]
---
- One achievement per bullet.
- The first bullet is also shown on the resume timeline.
```

## Translations
Add the same file name under `de/` (or any language in `site.yaml`). Missing translations fall back to the
default language automatically, so you can translate gradually.
