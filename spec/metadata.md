# Metadata

## Levels

- **`metadata/levels`** — Metadata is declared at three levels:

  | Level  | Where                                      | Exports                       |
  | ------ | ------------------------------------------ | ----------------------------- |
  | Site   | `src/metadata.ts`, required                | `metadata: Metadata`          |
  | Layout | `src/layouts/<name>/metadata.ts`, optional | `metadata: Partial<Metadata>` |
  | Page   | the page's module, optional                | `metadata: Partial<Metadata>` |

- **`metadata/export`** — Metadata comes only from each level's `metadata` export. A layout's `metadata.ts` that loads but has no `export const metadata` is ignored, without a warning.
- **`metadata/keys`** — The keys:

  ```ts
  type Metadata = {
    title: string
    description: string
    manifest?: string
    "theme-color"?: string
    "color-scheme"?: string
    icon?: string
  }
  ```

- **`metadata/required`** — `title` and `description` are required by the type only. Nothing checks at runtime that they're set; only their types are checked (see `errors/page/checks`).
- **`metadata/merge`** — A page's metadata is the site's, overridden entry by entry by its layout's, then by its own. An entry set to `""` or `undefined` overrides too, so it has no value and renders no tag. In development, edits show on the next request (see `page/module/fresh`).
- **`metadata/no-defaults`** — unbundle adds no metadata of its own.

## Title

- **`metadata/title`** — The title fills the title placeholder (see `layout/placeholders/form`). Without a title, the page shows the text `undefined` there. A function title is called with three arguments: the text `{{title}}`, its position in the layout file, and the layout file's text. The string it returns becomes the title. Any other title that isn't a string, and a function title that throws or doesn't return a string, fails the page (see `errors/page/checks`).

## Tags

- **`metadata/tags/keys`** — `<!-- {{metadata}} -->` gets one tag per entry whose value isn't falsy. Entries with other keys render nothing:

  | Key            | Tag                                             |
  | -------------- | ----------------------------------------------- |
  | `description`  | `<meta name="description" content="…" />`       |
  | `theme-color`  | `<meta name="theme-color" content="…" />`       |
  | `color-scheme` | `<meta name="color-scheme" content="…" />`      |
  | `manifest`     | `<link rel="manifest" href="…" />`              |
  | `icon`         | `<link rel="icon" href="…" type="image/png" />` |

- **`metadata/tags/types`** — `description`, `theme-color`, `color-scheme`, `manifest` and `icon` must be strings. Falsy values such as `0` or `false` are skipped, like `""`; any other value that isn't a string, such as a number or an object, fails the page (see `errors/page/checks`).
- **`metadata/tags/order`** — Tags come out in the order their keys first appear: the site's keys in the order the site wrote them, then keys only the layout adds, then keys only the page adds. A layout or page that overrides a key changes its value, not its position.
- **`metadata/tags/escaping`** — In the three `<meta>` values, `"` becomes `&quot;` and `'` becomes `&#39;`. Formatting (see `layout/format`) then turns `&quot;` back into `"` inside a single-quoted attribute, so only `&#39;` shows in the finished HTML. Nothing else is escaped (`&`, `<`, `>`); the title and the `<link>` hrefs aren't escaped at all.
- **`metadata/tags/urls`** — `manifest` and `icon` are written as given. The base URL isn't added.
