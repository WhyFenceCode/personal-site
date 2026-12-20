# Docs

How this site is put together and how to change it. Everything is edited in YAML and Markdown files in the
repository; push to `main` and the site rebuilds. The same pages are on the site at `/en/backend/docs/`, with the
[brand kit](/en/backend/brandkit/) for how things should look. Both hang off the [backend](/en/backend/) page, which
switches between the docs, the brand kit and (under `pnpm dev` only) the [editor](home-page/edit-page.md).

## Writing

| Guide | For |
| --- | --- |
| [Blog](writing/blog.md) | Writing a post: files, frontmatter, headings, images, links, the RSS feed, `/blog/newest` |
| [Embeds: images, grids, code, websites, repositories and models](writing/embeds.md) | Images and `::image`, `:::grid`, code snippets, `::site`, `::repo` and `::model`: anywhere in a post or case study |
| [Examples: every object, live](writing/examples.md) | Each object rendered, with the Markdown that made it, ready to copy |
| [Projects, education and experience](writing/projects-and-resume.md) | Project pages, the top window (`showcase`), screenshots, and the resume's entries |
| [3D models](writing/3d-models.md) | A model to spin, pinned beside a project or placed anywhere; from Fusion to the web |

## Home page

| Guide | Block |
| --- | --- |
| [Sections and blocks](home-page/sections.md) | The order of the home page, and every block's data source |
| [The edit page](home-page/edit-page.md) | `localhost:4321/edit` (dev server only): forms for books, Strava, listening and places, and a Markdown editor with live preview for posts, projects, docs and settings |
| [Link previews](home-page/link-previews.md) | The card a link to any page unfurls into (Discord, iMessage, X…): its name in the site's style, made by the build |
| [Programming](home-page/programming.md) | The GitHub commit calendar |
| [Reading](home-page/reading.md) | Books, from a text file |
| [Listening](home-page/listening.md) | The record and top artists |
| [Distance moved](home-page/running-and-cycling.md) | Weekly distance from a Strava export |
| [Places](home-page/places.md) | The globe of places you've been |
| [Photography](home-page/photography.md) | The link card and the top banner |
| [Languages](home-page/languages.md) | The languages you speak |

## Running the site

| Guide | For |
| --- | --- |
| [Look and feel](site/look-and-feel.md) | Accent colour, ink, the intro, motion and the interactive extras |
| [Themes](site/themes.md) | Looks for certain days (a holidays theme): colours, candy-cane stripes, the cursor, the home subheading |
| [Launching on Cloudflare Pages](site/deploy-cloudflare.md) | Hosting, the domain, checking a launch |
| [Scheduled rebuilds](site/scheduled-rebuilds.md) | Keeping GitHub, repos and reading data fresh |

The repository's own readme, with where every file lives, is the [overview](../README.md).
