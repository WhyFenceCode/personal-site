# Reading

For physical books: you keep a plain text file, the site does the rest. Or let
[the edit page](edit-page.md) write the file for you.

## The file: `src/data/reading.txt`
One book per line. Lines starting with `#` are ignored. Fields are separated by `|`.

```text
now      The Shape of Design | Frank Chimero | 120/220
2026-09  Piranesi | Susanna Clarke
2026-07  Thinking with Type | Ellen Lupton
want     The Timeless Way of Building | Christopher Alexander
```

| Start of line | Meaning |
| --- | --- |
| `now` | What you're reading. Page progress (`120/220`) is optional and drives the progress bar. |
| `2026-09` | Finished, with year and month (or just `2026`). |
| `want` | On the pile. Shown as "Up next" (first 5, in file order) and counted in the total. |

Only the first `now` line is used. Finished books are sorted by date automatically, so add lines anywhere.

## What the block shows
- Spines of your most recently finished books, up to 8. It's one overall list, not reset each year.
- "X of Y books read", where Y is every book in the file (finished, current and `want`). Queue books
  up as far ahead as you like; they just raise the total.
- The current book with its progress bar.
- "Up next": the first 5 `want` books.

## Workflow tip
Update the page number when you sit down to read and the site is current. With a daily rebuild
([scheduled-rebuilds.md](../site/scheduled-rebuilds.md)) you can even edit the file on GitHub from your phone.

A badly formatted line is skipped and named in the build log; it never breaks the build.
