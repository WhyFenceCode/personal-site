# The edit page

A form for the data you keep by hand, so you don't have to remember each file's format. It only exists
while the dev server runs:

```bash
pnpm dev
```

then open <http://localhost:4321/edit>. It isn't part of the built site: nothing of it is in `dist/`, and the
live site has no `/edit`.

## What it edits

| Part | What you can do | Writes to |
| --- | --- | --- |
| Reading | Update the page you're on; **Finished it** moves the current book to Finished with this month; **Start** a book from the pile; add, reorder and remove books | `src/data/reading.txt` |
| Strava | Drop the export `.zip` (or its `activities.csv`) and it runs `pnpm strava:import` on it | `src/data/training.json` |
| Listening | The song on repeat and the most-played artists. Saving sets `updated` to this month | `src/config/activities.yaml` |
| Places | Add, reorder and remove places | `src/data/places.txt` |

Press **Save changes** (or Ctrl/⌘+S) to write the files; the Strava import writes as soon as you drop the file.
The site in your other tab reloads on its own when a file changes.

## Good to know
- **Publishing:** the page only changes files in your project. Commit and push them as usual.
- **Your comments stay.** The comment block at the top of `reading.txt` and `places.txt` is kept; the lines
  below it are rewritten from the form (finished books sorted newest first). In `activities.yaml` only the
  three listening lines change.
- **Pinned places** (`@lat,lng`) are kept, and shown in the note field's placeholder.
- **The Strava export** is uploaded to a temporary file, imported, and deleted. It never lands in the project.
- **Only this page can save.** The dev server only listens on your own computer, and it refuses saves sent
  from any other website open in your browser.
- The code is `src/dev/edit-plugin.mjs` (the server side, a Vite plugin that runs only under `astro dev`)
  and `src/dev/edit.html` (the page).
