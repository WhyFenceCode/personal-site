---
title: How to write a post
date: 2026-11-19
summary: A reference for writing posts here. It's a draft, so it only shows in pnpm dev.
tags: [Guide]
draft: true
---

This post is a cheat sheet. It stays a draft, so it shows when you run `pnpm dev` and is never published.

# Where posts live

Each post is a Markdown file in `src/content/blog/en/`. Either:

- one file, `src/content/blog/en/my-post.md`, or
- a folder with the images beside it, `src/content/blog/en/my-post/index.md`.

The file or folder name is the address: `/en/blog/my-post/`. The name `newest` is taken.

## Frontmatter

```yaml
---
title: Starting a blog
date: 2026-11-20          # newest date is the latest post, and what /blog/newest shows
summary: One or two lines for the blog page and link previews.
cover: ./cover.jpg        # optional, next to the file
coverAlt: What the cover shows
tags: [Meta]              # optional, used by the filter on the blog page
draft: true               # optional, only shown in pnpm dev
updated: 2026-12-01       # optional
---
```

# Headings

Write sections with `#` or `##`; both work. The page title is already the top heading, so when a post uses `#`, every heading moves down one level. Each section gets an address and a `#` link on hover, and the list on the left follows along as you scroll.

## A smaller heading

### And a label

Use these sparingly.

# Images

Put the image next to the post and link it with a relative path. It's resized and served as a modern format automatically:

![This site on a tablet](./phone.jpg)

Images in `public/` work too, with a path from the site root: `![Logo](/favicon.svg)`. Images from other websites (`https://…`) stop the build, because loading them would tell that website who is reading: download them instead. Photos are shown in greyscale, as the brand kit asks.

# Embeds: websites, repositories and models

Three kinds of object can go anywhere in a post, between paragraphs and images, as many as you like. Each is one line on its own.

A website in a browser frame. Outside websites only load after the reader presses Continue, so nothing loads from them until they choose to:

```markdown
::site[The Iris shader docs]{url="https://shaders.properties"}
```

::site[The Iris shader docs]{url="https://shaders.properties"}

The text in square brackets is an optional caption. Add `image="./shot.jpg"` to use your own screenshot (next to the post), or run `pnpm shots` to take one automatically. `live="false"` keeps it to the screenshot.

A GitHub repository, with its files and README, like opening it on GitHub:

```markdown
::repo{name="WhyFenceCode/extracurricular-api"}
```

::repo{name="WhyFenceCode/extracurricular-api"}

A 3D model to drag and spin (the file in `public/models/`), with an optional caption and starting angle:

```markdown
::model[The Mark 1 foil]{src="/models/foil-builder.glb" turn="54" tilt="26"}
```

::model[The Mark 1 foil]{src="/models/foil-builder.glb" turn="54" tilt="26"}

Images keep working anywhere around them, in the same frame as the embeds:

![This site on a tablet](./phone.jpg)

# Images with captions, grids and code

An image with a caption bar under it. Click any image on the page to see it larger:

```markdown
::image[The photo site, as it opens]{src="./photosite.jpg" alt="The photo site's home page" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com" license="All rights reserved"}
```

::image[The photo site, as it opens]{src="./photosite.jpg" alt="The photo site's home page" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com" license="All rights reserved"}

`credit`, `creditUrl` and `license` are for photos someone else took (and, like the caption, all optional).

A grid: justified rows, every row exactly the full width. Click one to step through the grid:

```markdown
:::grid[Three sites, three shapes]
::image[Photo site, desktop]{src="./photosite.jpg" alt="The photo site on a desktop" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com"}
::image[Extracurricular API]{src="./api-card.jpg" alt="The API's documentation page"}
::image[Iris docs on a tablet]{src="./iris-tablet.jpg" alt="The Iris docs on a tablet"}
::image[This site on a tablet]{src="./phone.jpg" alt="This site on a tablet"}
:::
```

:::grid[Three sites, three shapes]
::image[Photo site, desktop]{src="./photosite.jpg" alt="The photo site on a desktop" credit="Torsten Young" creditUrl="https://photos.torstenyoung.com"}
::image[Extracurricular API]{src="./api-card.jpg" alt="The API's documentation page"}
::image[Iris docs on a tablet]{src="./iris-tablet.jpg" alt="The Iris docs on a tablet"}
::image[This site on a tablet]{src="./phone.jpg" alt="This site on a tablet"}
:::

A code snippet with a name, a caption and a Copy button, around a code block:

````markdown
:::snippet[Each ply's angle, in degrees]{title="layup/plies.py"}
```python
PLIES = [0, 45, -45, 90]
```
:::
````

:::snippet[Each ply's angle, in degrees]{title="layup/plies.py"}
```python
PLIES = [0, 45, -45, 90]
```
:::

Or straight from a file next to the post, here only lines 7 to 9:

```markdown
::snippet[How the thickness is worked out]{src="./plies.py" lines="7-9"}
```

::snippet[How the thickness is worked out]{src="./plies.py" lines="7-9"}

# Links

- Another post, by its file, the same as on GitHub: [Starting a blog](../hello-blog/index.md), or [one of its sections](../hello-blog/index.md#what-to-expect).
- A section of this post: [back to Headings](#headings).
- Anywhere on the site: [projects](/en/projects/).

# Everything else

> Quotes are set large, with an accent rule.

Inline `code`, **bold**, *italics*, lists, tables and code blocks all work.

| Thing | Where |
| --- | --- |
| Posts | `src/content/blog/<lang>/` |
| Text on the blog page | `src/i18n/<lang>.yaml` → `blog` |
