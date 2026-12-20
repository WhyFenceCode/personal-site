# Embeds: images, grids, code, websites, repositories and models

Objects you can place anywhere in Markdown, in blog posts, project case studies and the docs: images (on their own or
in a grid), code snippets, a website in a browser frame, a GitHub repository you can browse, and a 3D model you can
spin. Each sits exactly where you write it, between paragraphs and the others, as many as you like, and they all share
one frame: a thin line and 10px corners.

**Captions are always optional.** Leave out the `[…]` and there's simply no caption
bar; the larger view then shows the image on its own. Credits work the same way: only there when you add one.

**See them all live:** [examples.md](examples.md) shows every object rendered, each with the Markdown that made it.

They're written as directives (the same idea as Starlight's), so the files stay plain `.md`:

```markdown
Some text about the project.

::image[Displacement under race load]{src="./images/fea.png" alt="The foil coloured by displacement"}

:::grid[The three test layups]
::image[Layup A]{src="./images/a.jpg" alt="…"}
::image[Layup B]{src="./images/b.jpg" alt="…"}
::image[Layup C]{src="./images/c.jpg" alt="…"}
:::

::site[The docs site, live]{url="https://shaders.properties"}

::repo{name="WhyFenceCode/extracurricular-api"}

::model[The Mark 1 foil]{src="/models/foil-builder.glb"}
```

| Object | Write | Section |
| --- | --- | --- |
| An image | `![alt](./file.png)` or `::image[Caption]{src="…" alt="…"}` | [An image](#an-image) |
| Several images | `:::grid` … `:::` | [A grid of images](#a-grid-of-images-grid) |
| Code | `::snippet` (or a plain fenced block) | [A code snippet](#a-code-snippet-snippet) |
| A website | `::site{url="…"}` | [A website](#a-website-site) |
| A repository | `::repo{name="owner/name"}` | [A repository](#a-repository-repo) |
| Several repositories | `:::repos` … `:::` | [Several repositories](#several-repositories-repos) |
| A 3D model | `::model{src="/models/….glb"}` | [A 3D model](#a-3d-model-model) |

## An image

Two ways. A plain Markdown image:

```markdown
![FEA results: displacement along the foil](./images/fea-results.png)
```

Or `::image`, which adds a caption bar under it (in the same style as the model viewer's):

```markdown
::image[Displacement under race load, ×2.5 so it shows]{src="./images/fea-results.png" alt="The foil coloured by displacement, red at the tips"}
::image[A smaller one]{src="./images/detail.jpg" alt="…" size="small"}
```

| Part | What it does |
| --- | --- |
| `[…]` | The caption, shown under the image and in the larger view. Optional. |
| `src="…"` | The image, next to the Markdown file or in a folder beside it (`./images/…`), or `/file.png` from `public/`. |
| `alt="…"` | What the image shows, for screen readers and if it can't load. Always write it (it falls back to the caption). |
| `size="small"` | Half the width, centred. Without it, the image is the full width of the text. |
| `focus="60% 40%"` | The spot kept in view when the picture is cropped (across, then down). A picture on its own is cropped once it would be taller than 85% of the screen; without `focus` the middle stays. In the editor's preview, click the picture to set it. |
| `credit="…"` | Who took it, for a photo that isn't yours: "Photo: Jane Doe" on the right of the caption bar. Optional. |
| `creditUrl="https://…"` | Where it came from: the credit becomes a link to it. Optional. |
| `license="…"` | Its licence, after the credit: "Photo: Jane Doe ↗ · CC BY 4.0". Optional. |

**Someone else's photo.** Public photos usually need credit, and some licences (like Creative Commons BY) require the
name, a link and the licence. Download the photo, put it next to the file, and credit it:

```markdown
::image[Kingston harbour at dusk]{src="./images/harbour.jpg" alt="Boats in the harbour at sunset" credit="Jane Doe" creditUrl="https://unsplash.com/photos/abc123" license="Unsplash License"}
```

The credit shows in the caption bar and in the larger view. Check each photo's licence before using it: "free to
use" sites (Unsplash, Pexels) need no credit but welcome it, Creative Commons ones need it, and Wikimedia files list
theirs on the file page.

**Where to put the file.** Next to the post or project file, or in a folder beside it:

```text
src/content/projects/en/foil-mk1.md
src/content/projects/en/images/PrePoMaxTest.png   →  ![PrePoMax results](./images/PrePoMaxTest.png)
src/content/blog/en/my-post/index.md
src/content/blog/en/my-post/hull.jpg               →  ![The hull](./hull.jpg)
```

Images are resized and converted to a modern format when the site builds, and load as they scroll into view. Images
from other websites (`https://…`) don't work: the build stops and says so, because loading them would tell that
website who's reading. Download the image and put it next to the file instead.

**How it looks.** The same frame as the other embeds: a thin line and 10px corners, the picture filling it edge to edge
(its corners cut to the curve, so keep anything important away from them). Photos show in their own colours.

**Click to see it larger.** Every image in a post, case study or doc opens in a larger view when clicked (or focused
and Enter pressed): a dark screen with the picture as big as it fits and its caption underneath. The arrows, or ← and
→, move to the page's other images (or, in a grid, that grid's), and Esc, Close or a click outside the picture closes it.
Images inside a website frame, code viewer or 3D model don't open; they have their own behaviour.

## A grid of images: `:::grid`

```markdown
:::grid[The three test layups, after curing]
::image[Layup A: flax]{src="./images/a.jpg" alt="A flax layup on the bench"}
::image[Layup B: carbon]{src="./images/b.jpg" alt="…"}
![Layup C](./images/c.jpg)
::image[The vacuum rig]{src="./images/rig.jpg" alt="…"}
:::
```

The grid fills its width, and how depends on the pictures' shapes:

- **Mostly wide pictures: rows.** About three pictures' widths to a row, split so rows come out even. Each row is
  exactly the full width, and its height follows from the page width and the pictures' shapes, so they're barely
  cropped and grow on wide screens.
- **Mostly tall pictures: staggered columns.** Two or three columns, each picture at its own shape and added to the
  shortest column, so the columns end at different heights.

| Part | What it does |
| --- | --- |
| `:::grid` … `:::` | Opens and closes the grid. Every image between them, `::image` or plain `![…](…)`, goes in. |
| `[…]` after `:::grid` | A caption under the whole grid. Optional. |
| `layout="rows"` / `layout="columns"` | Picks the layout instead of going by the pictures' shapes. |
| `rows="2"` | How many rows (rows layout). Fewer rows means bigger pictures. |
| each image's `[…]` | Its caption, shown in the larger view (not on the grid, so nothing covers the pictures). |
| each image's `credit`, `creditUrl`, `license` | As for `::image`. Shown in the larger view, and every credit is listed once under the grid ("Photos: Jane Doe ↗, Sam Lee ↗ · CC BY 4.0"). |

Clicking an image opens the larger view, and the arrows step through that grid. Image sizes are read when the site
builds, so the grid is laid out before anything loads and doesn't jump.

## A code snippet: `::snippet`

Code sits in the same frame as everything else: a bar on top with its name (or language) and a **Copy** button, the
highlighted code, and a caption bar under it when there's a caption. Two ways to write one.

Around a code block, with `:::snippet` and a closing `:::` (like a grid):

````markdown
:::snippet[Each ply's angle, in degrees]{title="layup/plies.py"}
```python
PLIES = [0, 45, -45, 90]
```
:::
````

Or straight from a file next to the Markdown, so the snippet always matches the real code:

```markdown
::snippet[How the thickness is worked out]{src="./plies.py" lines="7-9"}
```

| Part | What it does |
| --- | --- |
| `[…]` | A caption under the code. Optional. |
| `title="…"` | The name in the bar, like a filename. Optional; for `src` it's the file's name. |
| `src="./file"` | Read the code from this file (next to the Markdown, or `/path` from the repository root). |
| `lines="7-9"` | Only these lines of the file (`lines="12"` for one). Optional. |
| `lang="python"` | The language for highlighting, if the file's extension doesn't say. Optional. |

A plain fenced code block (` ```python ` … ` ``` `) gets the same frame, with the language in the bar and Copy.
Copy puts the code on the clipboard exactly as written.

## A website: `::site`

```markdown
::site{url="https://example.com"}
::site[A caption under it]{url="https://example.com"}
::site{url="https://example.com" image="./example.jpg" alt="The home page of example.com"}
::site{url="https://example.com" live="false"}
```

| Part | What it does |
| --- | --- |
| `url="…"` | The website. Required. |
| `[…]` | A caption under the frame. Optional. |
| `image="./file.jpg"` | Your own screenshot, next to the Markdown file. Shown until (or instead of) the live site. |
| `alt="…"` | Describes the screenshot for screen readers. |
| `live="false"` | Never load the real site; just the screenshot. |

**How it behaves.** It's the same frame as at the top of project pages:

- If the website allows being shown in a frame (checked when the site builds), it can load the real site, scaled to
  fit. For any other website, nothing loads until the reader presses **Continue** on a card that says what loading it
  means (that website sees the visit and may set cookies). Your own sites (torstenyoung.com) load straight away.
- If it can't be framed, or `live="false"`, the screenshot is shown, with the address linking to the site.
- With no screenshot and no live site, the frame shows a link to it.

**Screenshots, automatically.** Run `pnpm shots` and every `::site` without an `image="…"` gets a 1440×900
screenshot in `src/assets/screenshots/sites/`, which the frame then uses. Commit the images. `pnpm shots --all`
re-takes them all.

**Privacy.** Every website used in a `::site` is listed automatically in the privacy and cookie policies.

## A repository: `::repo`

```markdown
::repo{name="WhyFenceCode/personal-site"}
::repo[WhyFenceCode/personal-site]
::repo{name="WhyFenceCode/personal-site@dev"}
```

Its file tree on the left, the README on the right; any file opens when clicked, with syntax highlighting and line
numbers, plus a "View on GitHub" link. Like opening the repo on GitHub, in the site's own style. In a narrow column
(like a blog post) the file list folds behind a **Files** button. `@dev` picks a branch; without it, the default branch.

The older form still works too:

````markdown
```repo
WhyFenceCode/personal-site
```
````

**How it works:**

- Everything is fetched **when the site builds**, never by a reader's browser, so reading a page contacts no other
  company. Each file becomes a small page on this site (`/repos/<owner>/<name>/<path>.html`), downloaded only when
  someone opens it.
- **Shown:** text and code up to 100 KB, Markdown files (rendered like the README), images up to 400 KB.
- **Listed, with a link to GitHub instead:** bigger files, binaries (PDFs, models, fonts…), generated files like
  `pnpm-lock.yaml`, and any text files past the first 300.
- **READMEs:** links to other files open in the viewer and the repo's own images show. Images from other websites,
  like shields.io badges, are left out (their alt text stays), again so nothing loads from elsewhere.
- **Public repositories only.** A private or misspelled one shows a plain link to GitHub, and the build log says why.
- **Freshness:** it shows the repo as it was at the last build. The daily rebuild
  ([scheduled-rebuilds.md](../site/scheduled-rebuilds.md)) keeps it current.
- **Speed:** the first build with a new repo downloads its files (up to a minute). After that they're cached in
  `node_modules/.cache/site-repos` by content, so only changed files are fetched again.
- **GitHub's limit:** without a token GitHub allows 60 requests an hour; each repo uses 2 per build, cached for 10
  minutes. If a build ever warns about it, add a `GITHUB_TOKEN` build variable with a token that has no scopes.

## Several repositories: `:::repos`

```markdown
:::repos[The code behind the boat]{about}
The firmware runs on the boat; the dashboard shows what it sends back.

::repo{name="WhyFenceCode/foil-firmware"}
::repo{name="WhyFenceCode/foil-dashboard"}
:::
```

One frame with a tab for each repo; each tab is the usual repo viewer (above). The label in `[…]` is a caption under
it (optional).

- **About tab (optional):** add `{about}`, or write any text inside before the `::repo` lines, and an **About** tab
  comes first: your text, then a short list of the repos made from GitHub (description, language, stars). Clicking
  one opens its tab. Without either, it opens on the first repo.
- Tabs are named after the repos. Arrow keys move between them.
- In the editor: **Insert ▾ → Several repos** (one per line, and a box for the About tab).

## A 3D model: `::model`

```markdown
::model{src="/models/foil-builder.glb"}
::model[The Mark 1 foil, as built]{src="/models/foil-builder.glb"}
::model{src="/models/foil-builder.glb" turn="144" tilt="10"}
```

| Part | What it does |
| --- | --- |
| `src="…"` | The model, a `.glb` file in `public/models/`. Required. |
| `[…]` | A caption under it. Optional. |
| `turn="…"` | Where it starts, spun around its vertical axis, in degrees (default 54). |
| `tilt="…"` | How far its top tips towards you, in degrees (default 26). |

A wide window (16:9) in the same frame as the other embeds. Drag to spin it, up and down to tip it; it also turns
gently as the page scrolls. It's lit like the name on the home page, with an accent rim light, and centres and sizes
whatever you give it. The 3D code only downloads on pages that have a model, and each model only starts when it
scrolls near the screen.

This is in addition to the model **pinned beside a project's story** (`model:` in the frontmatter): use that for the
project's main part, and `::model` for others along the way (a prototype, a part on its own). How to export one from
Fusion and keep it small: [3d-models.md](3d-models.md).

## At the top of a project page

Project pages have a wide window under the title. Choose what fills it in the frontmatter:

```yaml
showcase: site    # default: the browser frame with the live site or its screenshot (needs live: or a cover)
showcase: repo    # the repository viewer instead (needs repo: owner/name)
showcase: none    # nothing
```

Everything else goes in the case study: images, `::site`, `::repo` and `::model`. See
[projects-and-resume.md](projects-and-resume.md).

## A directive by accident?

Only `::image`, `:::grid`, `::snippet`, `::site`, `::repo` and `::model` mean anything. Anything else that looks like a directive (`TODO:fix` in a sentence, or a
line starting `::`) is left exactly as you wrote it.

## Changing them

- The frame's HTML and the framing check: `src/lib/frame.mjs` · its look: `src/styles/frame.css` · Continue and
  scaling: `src/scripts/frame.ts` · the card's text: `src/i18n/<lang>.yaml` → `projects.preview`
- The repository viewer: `src/lib/repos.mjs` (limits at the top) · `src/styles/repo.css` · `src/scripts/repo.ts`
- The 3D model: `src/scripts/model-viewer.ts` (shared with the pinned one) · `src/scripts/model-embed.ts` · its frame
  in `src/styles/frame.css` · "Drag to spin": `src/i18n/<lang>.yaml` → `projects.modelHint`
- Images and grids: `src/lib/images.mjs` (how rows and columns are chosen is there) · their look in `src/styles/frame.css` ·
  the plain image frame: `.prose-site img` in `src/styles/global.css` · the larger view: `src/scripts/lightbox.ts`
- Code snippets: `snippetNodes` and `codeNodes` in `src/lib/embeds.mjs` · `.cb` in `src/styles/frame.css` · Copy: `src/scripts/code.ts`
- Editing any of these Markdown plugins re-renders every page on the next build (`pluginsVersion` in
  `astro.config.mjs`). A running `pnpm dev` loads them once, so restart it after editing them.
- Reading the directives: `src/lib/embeds.mjs`
