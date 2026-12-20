# Blog

Posts are Markdown files. The blog page lists them newest first, each post gets its own page, and
`/blog/newest` always shows the latest one.

| Address | What it shows |
| --- | --- |
| `/en/blog/` | The latest post large, then every other post with a tag filter |
| `/en/blog/<slug>/` | One post |
| `/en/blog/newest/` (or just `/blog/newest`) | The latest post, at an address that never changes |

## 1. Create the file

Pick a short slug in lowercase with hyphens. It becomes the address. Then either:

- **One file:** `src/content/blog/en/my-first-build.md`, or
- **A folder**, when the post has images: `src/content/blog/en/my-first-build/index.md` with the images beside it.

The slug `newest` is taken; the build stops with a message if you use it.

## 2. Add the frontmatter

At the very top of the file:

```yaml
---
title: My first build
date: 2026-11-20
summary: One or two lines. Shown on the blog page and in link previews.
---
```

Optional fields:

| Field | Example | What it does |
| --- | --- | --- |
| `cover` | `./images/cover.jpg` | Image at the very top of the post, above the title. It's sized so the title and the first line of text fit on the first screen: a wide strip (up to 3:1), cropped around `coverFocus`; also on the post's card on the blog page. Put it in an `images/` folder next to the file. |
| `coverAlt` | `The hull on the bench` | Describes the cover for screen readers. |
| `coverFocus` | `"40% 25%"` | The spot to keep in view when the cover is cropped (x y, or `top`, `center`, `bottom`). Optional: without it the crop keeps the middle. In the editor, click the spot on the cover in the preview. |
| `model` | `/models/foil.glb` | Instead of an image: a 3D model to drag and spin above the title (file in `public/models/`). `modelAngle: { turn: 54, tilt: 26 }` sets where it starts. |
| `live` | `https://example.com` | Instead of an image: a website above the title, in the browser frame (it loads the real site when the site allows it; `preview: false` never does). |
| `repo` | `owner/name` | Instead of an image: a public GitHub repository above the title, in the repo viewer. |

Only one thing goes at the top: if a post has more than one of these, the first in the order `cover`, `model`, `live`,
`repo` wins. Only an image shows on the post's card on the blog page.
| `tags` | `[Sailing, Hardware]` | For the filter on the blog page. Not shown on the post itself. |
| `published` | `false` | When it goes live: `true` (now; the same as leaving it out), `false` (a draft: only in `pnpm dev`), `date` (on the post's `date`), or a day, like `2027-01-05`, or a moment, like `2027-01-05T13:00:00Z` (in UTC; the editor's picker takes your own time zone and converts it). A scheduled post goes live with the first build on or after its day; the site rebuilds every morning (09:17 UTC), see [scheduled rebuilds](../site/scheduled-rebuilds.md). The old `draft: true` still works and means `published: false`. |
| `updated` | `2026-12-02` | Adds an "Updated" date under the title. |

The `date` decides the order. The newest date is the "latest" post and what `/blog/newest` shows. Post numbers
(No. 1, No. 2…) are given in date order, oldest first.

## 3. Write the post

Normal Markdown below the frontmatter.

### Headings

Use `#` or `##` for sections and `###` below that. The page title is already the top heading, so if you use `#`,
every heading moves down one level automatically. Each section:

- gets an address you can link to, like `/en/blog/my-first-build/#the-hull`
- shows a `#` link when you hover it
- appears in the "On this page" list beside the post (when there are two or more)

### Images

| You write | Where the file is |
| --- | --- |
| `![The hull](./hull.jpg)` | Next to the post (use the folder layout). Resized and converted automatically. |
| `![Logo](/logo.svg)` | In `public/` |

Always write the alt text (the part in square brackets). Images sit in the same frame as the website and model embeds
(a thin line and 10px corners, the picture filling it), in their own colours.
Put an image anywhere: between paragraphs, before or after an embed. Readers can click any image to see it larger.

For a caption, use `::image`; for several images side by side, a grid:

```markdown
::image[The hull after its first coat]{src="./hull.jpg" alt="The hull on the bench"}

:::grid[Three test layups]
::image[Flax]{src="./a.jpg" alt="…"}
::image[Carbon]{src="./b.jpg" alt="…"}
::image[Basalt]{src="./c.jpg" alt="…"}
:::
```

Grids lay images out in rows that are each exactly the full width. A photo someone else took can carry its credit,
shown in the caption bar: `credit="Jane Doe" creditUrl="https://…" license="CC BY 4.0"`. More in
[embeds.md](embeds.md#an-image).

### Code

Code goes in a framed snippet with a Copy button. Wrap a code block in `:::snippet` to give it a name and a caption,
or show part of a real file next to the post:

````markdown
:::snippet[Each ply's angle]{title="layup/plies.py"}
```python
PLIES = [0, 45, -45, 90]
```
:::

::snippet[How the thickness is worked out]{src="./plies.py" lines="7-9"}
````

More in [embeds.md](embeds.md#a-code-snippet-snippet).

Images from other websites (`https://…`) aren't allowed: the build stops and says which one. Loading them would
send visitors' details to that website, which the privacy policy promises never happens. Download the image and put
it next to the post instead.

### Links

| You write | Goes to |
| --- | --- |
| `[the last post](../my-first-build/index.md)` | Another post, by its file (works on GitHub too) |
| `[that part](../my-first-build/index.md#the-hull)` | A section of another post |
| `[see above](#the-hull)` | A section of this post |
| `[projects](/en/projects/)` | Any page on the site |

### Websites, repositories and 3D models

Place a live website, a GitHub repository or a 3D model anywhere in the post, each on its own line:

```markdown
::site[A caption]{url="https://shaders.properties"}

::repo{name="WhyFenceCode/personal-site"}

::model[The Mark 1 foil]{src="/models/foil-builder.glb"}
```

Outside websites only load after the reader presses Continue. See [embeds.md](embeds.md) for everything they can do.

## 4. Check it

```bash
pnpm dev
```

Open http://localhost:4321/en/blog/. Drafts show here too. Every object you can put in a post (images, grids, code,
websites, repositories, 3D models) is shown live on [examples.md](examples.md), ready to copy.

## 5. Publish

Set `published: true` (or `date`, or a day), commit and push. The site rebuilds, the post appears at the top of the
blog page, and `/blog/newest` moves to it.

## RSS feed

The blog has an RSS feed at `/en/blog/rss.xml` (also `/rss.xml` and `/feed`), linked from the blog page and
found automatically by feed readers. It lists the 30 newest posts with their full text, and updates with every
build, so a published post reaches subscribers on the next rebuild. Drafts are never in it.

## Changing the blog page text

The labels ("Latest", "min read", the blog page lead…) are in `src/i18n/<lang>.yaml` under `blog:`.
