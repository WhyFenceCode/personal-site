# Themes

The site has one everyday look, set in `site.yaml` (`theme.accent` and the rest). On top of it you can make
**profiles**: other looks, like a red and green holidays theme with candy-cane stripes, and give them **dates**,
so the site changes on those days by itself. The easiest way is the Theme page of the [editor](../home-page/edit-page.md)
(`pnpm dev`, then `/backend/edit/theme`); everything is in `src/config/themes.yaml` if you'd rather write it.

```yaml
everyday: default
profiles:
  holidays:
    label: Holidays
    accent: "#C8102E"
    accent2: "#1E7B3C"
    pattern: stripes
    cursor: pattern
    tagline: Happy holidays<br>from Kingston
schedule:
  - { profile: holidays, from: 12-01, to: 01-01 }
```

## What a profile changes
| Setting | What it does |
| --- | --- |
| `accent` | The accent colour: focus rings, link underlines, the section squares, live dots, the outline behind headings, the 3D light on the name |
| `accent2` | A second colour, for the pattern (leave out to use the accent) |
| `pattern` | A pattern on the accent marks (the squares before section names, heading underlines, link underlines, live and status dots, the logo's full stop, a pattern cursor), in the accent, the second colour and white: `none`, `stripes` (diagonal, like a candy cane), `dots` (a dot grid), `checks` (a checkerboard) or `split` (half and half, corner to corner). Link underlines are too thin for dots or checks, so those get dashes in the two colours |
| `cursor` | The cursor dot: `invert` (the usual black-and-white swap), `accent`, `pattern` (striped) or a hex colour |
| `tagline` | Replaces the subheading at the top of the home page. `<br>` for a new line. Leave out to keep the usual one (site text, `hero.tagline`) |
| `label` | Its name in the editor |

A profile's name (the key, `holidays`) is lowercase letters, numbers and dashes.

## When it's on
- `schedule` lists when each profile is on. `from` and `to` are `MM-DD` to repeat every year (`12-01`), or
  `YYYY-MM-DD` for once (`2027-03-14`). Leave out `to` for a single day. A yearly range can run over New Year
  (`from: 12-20, to: 01-02`).
- When two entries cover the same day, the later one in the list wins: put a short one (Christmas Day) after a
  long one (all of December).
- On other days the site shows `everyday`: `default` (the look in `site.yaml`) or a profile's name.
- **Each visitor sees it by their own date**, so it changes at their midnight. It's decided in their browser when
  a page opens, so a theme starts and stops on time without rebuilding the site.

## Trying one out
Add `?theme=<name>` to any address (`/?theme=holidays`, `/?theme=default`) to see a profile on any day. On the
Theme page, pick a date under **Today** to see which look is on then, and **Wear it here** or **Home page with it**.

## Good to know
- The build checks `themes.yaml`: a colour that isn't a 6-digit hex, a date that isn't one, or a date naming a
  profile that doesn't exist stops the build with a message saying which.
- [Link previews](../home-page/link-previews.md) and the GitHub profile images always use the default look:
  they're made once, when the site builds.
- The subheading override is the same in every language.
- How it works: `src/lib/theme.ts` puts a small script in each page's `<head>` (`layouts/Base.astro`) that picks the
  profile and sets `--accent`, `--accent-2` and `data-pattern` / `data-cursor` on `<html>`. Accent marks are painted
  with `--accent-fill` (`styles/global.css`), which the pattern turns into stripes.
