# The edit page

An editor for the site, built into the site: forms for the data you keep by hand, and a Markdown editor with
the real page beside it. It only exists while the dev server runs:

```bash
pnpm dev
```

then open <http://localhost:4321/en/backend/edit/> (or just `/edit`, which leads there), or go to **Backend**
(`/en/backend/`, linked in the footer) and pick **Edit**. It isn't part of the built site: nothing of it is in
`dist/`, and the live site has no `/backend/edit`.

Everything about the site itself lives under `/backend/`: the docs at `/backend/docs/`, the brand kit at
`/backend/brandkit/` and the editor at `/backend/edit/`. The old addresses (`/docs/…`, `/en/docs/brand/`, `/edit/…`)
redirect there for good, so typing `/docs` always works. Moving between backend pages never plays the page
transition.

The editor fills the window like an app: no site header or footer, just a sidebar down the left and the page on the
right. The sidebar starts with **← Backend** (back to the backend page), then the four pages: **Data**, **Content**,
**Legal** and **Theme**. In Content the editor and its preview stretch to the bottom of the window.

## Data
Forms for the hand-kept lists, so you don't have to remember each file's format.

| Part | What you can do | Writes to |
| --- | --- | --- |
| Reading | Update the page you're on; **Finished it** moves the current book to Finished with this month; **Start** a book from the pile; add, reorder and remove books | `src/data/reading.txt` |
| Strava | Drop the export `.zip` (or its `activities.csv`) and it runs `pnpm strava:import` on it; add a single activity by hand; or edit the JSON directly | `src/data/training.json` |
| Listening | The song on repeat and the most-played artists. Saving sets `updated` to this month | `src/config/activities.yaml` |
| Places | Add, reorder and remove places | `src/data/places.txt` |

Press **Save changes** in the bar that slides up (or Ctrl/⌘+S). The Strava parts save on their own: the import
as soon as you drop the file, an added activity when you press **Add**, and the JSON with **Save JSON**.

## Content
Every Markdown and settings file the site is made from (except the legal pages, which have their own page),
grouped in the sidebar: blog posts (drafts marked), projects, resume entries, pages, **site text**, the docs, and
the YAML settings in `src/config`. Site text is `src/i18n/<language>.yaml`: every heading, label and button on the
site (section titles and their small headings over them, the home page subheading `hero.tagline`, the
navigation…); it previews the home page. Pick one and it opens
beside a preview of its page. For Markdown files the preview follows what you type before you save (a moment
after you stop): your text, rendered the way the site renders it, in place of the page's own, with the title too.
Saving reloads the real page. The preview leaves out the site's header, since the editor is the frame.

Everything for the open file is in one row at the top: its path, word count and saved state, the formatting
tools, **Insert ▾**, the view switch (**None · Beside · Below · Write**), ↻ to reload the preview, **Open ↗** to
open the page in its own tab, and **Save**. The text and the page sit side by side with one line between them, no
boxes.

- **Save** with the button or Ctrl/⌘+S. The editor stays where you are: cursor, scroll and anything typed since.
- **New:** **+ New** makes a blog post (in its own folder so images can sit beside it), a project
  or a docs page from a template, and opens it. The slug is filled in from the title.
- **Insert ▾** puts a block in the text, on a new line after the one the cursor is on (at the end if the cursor
  is in the frontmatter, or in Write mode): an **Image**, an **Image grid** (pick several), a **Website**
  (`::site`), a **GitHub repo** (`::repo`, owner/name or its link), a **3D model** (`::model`, from
  `public/models/` or upload one) or a **Code snippet** (`:::snippet`). How each one looks and its options are in
  [Embeds](../writing/embeds.md).
- **Images:** **Insert ▾ → Image**, drag one onto the editor, or paste one, from anywhere on your computer. It's copied
  into an `images/` folder beside the file (`blog/en/<post>/images/`, or `projects/en/images/`) and a Markdown
  image goes on the line after the cursor (at the end of the text if the cursor is in the frontmatter); write what
  it shows in the `[brackets]`. A name that's taken gets `-2`, `-3`… rather than replacing a file.
  Big photos are shrunk as they're added: at most 2560px on the long side, turned the way the camera held them,
  so a 30 MB camera JPEG goes in as about 1 MB. Every image is committed and git keeps it forever, and the site
  never shows anything bigger anyway. Anything over 200 MB is refused, with a message saying so.
- **Writing:** Ctrl/⌘+B bold, Ctrl/⌘+I italic, Ctrl/⌘+K link, and the H button for a heading. Tab indents
  (Esc then Tab moves on). The bar over the editor counts words and reading time.
- **Mistakes are caught:** a page in `src/content` must keep its `---` frontmatter, so an emptied page isn't
  saved (delete the file in your code editor to remove one). A save whose YAML (the frontmatter, or a settings file) doesn't parse is refused with
  the line it trips on, so a typo can't leave the dev server broken. The file stays as it was.
- **Drafts:** new posts and projects start as drafts (`published: false`): they show under `pnpm dev` but aren't
  built into the site. Docs pages have no drafts.
- **Scheduling:** **+ Field → Published** (or the chip on a blank) offers Now, Not yet (draft), On its date (posts:
  the post's `date:`) and On a day. A scheduled one shows its day in the sidebar and goes live with the first build
  on or after it (the site rebuilds every morning).
- **Publish:** in an open draft post or project, a **↑ Publish** chip sits just after its `published: false` line; it
  sets `published: true` and saves (an old `draft: true` line is taken out instead). A
  draft's tag in the sidebar is highlighted too and reads **Publish** under the pointer; clicking it opens the
  post and publishes it. Either way it goes live once you commit and push.
- **Preview** switch: **None** (just the editor), **Beside** (the page next to it), **Below** (the editor keeps
  the screen and the page waits under it: scroll down to see it) or **Write** (below). It remembers your choice.
  **Open ↗** opens the page in its own tab. Settings files preview the home page.
- **Write:** type in the page itself and the Markdown is written for you. The page takes the editor's place, its
  text across the whole width; click in and write. Enter starts a new paragraph. Empty spots (an empty title or
  summary, the line you're on, a post with no text yet) show a small grey prompt behind a grey block. The cursor
  is the block from the site's intro, in the accent colour: it moves along as you type, and on an empty spot it
  sits in colour in front of the prompt until you start writing.
  - **The toolbar** (in the top row, in place of the Markdown tools): what the line you're in is (**Paragraph**, **Heading**, **Subheading**,
    **Small heading**, **Quote**, **Bulleted list**, **Numbered list**), then bold, italic, strike-through and link.
    Ctrl/⌘+B, I, K and S work in the page too.
  - **The title and summary** at the top of a post or project can be typed into as well; they go in the
    frontmatter.
  - **What can't be typed into** stays exactly as written in the file: embeds (`::model`, `::site`, `::repo`,
    images, grids), code, tables and HTML. You can delete them or write around them; to change one, switch to
    Beside or Below.
  - **Untouched text keeps its Markdown** word for word. Only the paragraphs, headings and lists you change are
    written fresh (bold as `**`, italic as `*`, lists with `-`).
  - **Other frontmatter** (tags, dates, the cover, published) is filled in from Beside or Below. When the frontmatter
    has blanks left, a **N fields to fill in** note shows over the page; clicking it switches to Beside.
  - Pasted text comes in plain, without the styles it had elsewhere. Saving reloads the page and keeps your place
    in it, but the cursor starts over: click back in to carry on.
  - Settings, site text and Legal's details have no page to write in, so Write shows the editor there.
- **Fields to fill in:** in the frontmatter, `«Label»` is a blank, drawn as a highlighted chip with a dashed
  outline. Click it (or put the cursor in it and press Enter) for a picker that fits the field: a date picker
  with **Today**, a month or year, Yes/No, a list of choices, comma-separated tags, a text box. The value goes in
  as correct YAML (quoted where it needs to be). **Remove field** takes an optional field out.
  - **+ Field** (over the editor) lists the fields this kind of file can have and doesn't yet, with what each
    does; picking one adds it as a blank, in the usual order.
  - **New** posts and projects open with their empty fields as blanks, including the **cover** (posts) or
    **picture** (projects). A post's cover is an image or nothing (that's all a post's frontmatter allows; a
    model, repo or site can still go in the text with `::model`, `::repo` and `::site`). A project's picture is
    an **Image** (upload), a **3D model** (pick one from `public/models/` or upload a `.glb`), the **Live site**
    (asks for its address), a **GitHub repo** (the repo viewer on top; paste the link or type owner/name),
    **Art** (pick one of the drawings) or **Nothing** (no window on top). Picking an image as a post's cover
    also asks you to describe it.
  - A file isn't saved while a blank is left (the build would fail on it); the status says which.
- Deleting or renaming a file isn't done here: do that in your code editor.

## Legal
The same editor, for the legal pages only (privacy, cookies, accessibility, imprint), with **Details** at the top
of the list: the `legal:` block of `src/config/site.yaml` that those pages fill in (owner, jurisdiction, host,
mailing address, last updated, and whether to show an imprint). One Save writes whatever has changed: the
details, the open page, or both.

## Theme
The look of the site, and the looks it changes into on certain days (all of it in [Themes](../site/themes.md)).
(It used to be called Style; `/backend/edit/style` still leads here.)

- **Today:** which look a visitor sees on a day (today, or any date you pick) and why. **Wear it here** puts
  that look on the editor page; **Home page with it ↗** opens the home page in it.
- **Everyday look:** the look when no date matches: the default, or one of the profiles.
- **Default:** the accent colour (`theme.accent` in `site.yaml`): a picker, a hex field and suggestions that all
  stand out enough on the grey, with its contrast and a preview. The editor wears the colour as you pick. The
  comment after it (`# soft blue-violet`) is dropped when you save a different colour, since it would no longer
  be true. The other lines of `site.yaml` and their comments stay as they are.
- **Profiles:** a card each, with its colours, a pattern for the accent marks (**Stripes**, **Dot grid**,
  **Checks** or **Split**, in the accent, the second colour and white), the cursor (**Invert** as usual, **Accent**, **Pattern** or any **Colour**), and its
  own home page subheading (empty keeps the usual one). A sample under each shows the result. **+ New profile**
  asks for a name and starts from the default's colour.
- **Dates:** which profile is on when: a day or a range, every year or only once. A range can run over New Year.
  The row that's on for the "Today" date is marked; when two match, the lower one wins (↑ moves a row up).

One **Save changes** writes both files: the accent line of `site.yaml` and `src/config/themes.yaml` (its comments
at the top stay; the rest is written out fresh).

## Good to know
- **Publishing:** the editor only changes files in your project. Commit and push them as usual.
- **Unsaved changes are guarded:** closing the tab or following a link asks first, and switching files too.
  While you have unsaved changes the page won't reload itself when files change; with none, it does, so edits
  you make elsewhere (in your code editor, a `git pull`) show up and never get saved over.
- **Your comments stay.** The comment block at the top of `reading.txt` and `places.txt` is kept; the lines
  below it are rewritten from the form (finished books sorted newest first). In `activities.yaml` only the
  three listening lines change. Files keep their line endings.
- **Pinned places** (`@lat,lng`) are kept, and shown in the note field's placeholder.
- **Adding an activity by hand** puts its km on its week's total (weeks start on Monday) and updates the
  last activity, and the longest if it's longer than the current one within the 26 weeks the graph shows.
  The "From my Strava export" date doesn't change. There's no undo button: take it back out in the JSON.
- **Editing the JSON** is checked before it's written: every key in `weeks` must be a Monday with a number of km,
  and `longest` needs `km`, `date` and `type`. A mistake is shown under the editor and the file stays as it was.
- **A new import replaces `training.json`**, so activities added by hand that aren't in the export are lost.
- **The Strava export** is uploaded to a temporary file, imported, and deleted. It never lands in the project.
- **Only the editor can save, and only those files.** The dev server only listens on your own computer, it
  refuses saves sent from any other website open in your browser, and it reads and writes nothing but the files
  listed above (no `..`, nothing outside `src/content`, `docs`, `README.md`, `src/config` and the data files).

## How it's built
- `src/dev/pages/`: the four pages (`data`, `content`, `legal`, `theme`); Content and Legal are both
  `src/dev/ContentEditor.astro`. They're not in `src/pages`: the `devEditor()`
  integration in `astro.config.mjs` adds them as routes under `astro dev` only, so a build never sees them.
- `src/dev/EditShell.astro` and `edit.css`: the frame (a full-height sidebar and the page, without the site's header
  and footer: `chrome={false}` on `Base.astro`) and the editor's styles, made from the docs page's parts.
- `src/dev/edit-data.js`, `edit-content.js`, `edit-site.js`, `edit-common.js`: what runs in the browser.
  `edit-fields.js` has the frontmatter blanks and pickers, and each collection's fields (kept in step with
  `src/content.config.ts`: a new field there needs a line there too).
- `src/dev/edit-plugin.mjs` (with `edit-content.mjs`): that integration, and the server side it adds under
  `astro dev`: a Vite plugin that answers `/edit/api/…` and does the reading and writing.
