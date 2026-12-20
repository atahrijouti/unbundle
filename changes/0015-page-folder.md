# 0015 — Page folder

Replaces `lib/page-assembly/` in 0012.

## Why

- `lib/page-assembly/` read the site's files as well as assembling the page, so its name said less than it did. Producing a page is the workflow; reading the files and assembling them are its steps. With the steps apart, assembly takes data and returns HTML, and its tests need no site on disk.

## Shape

- `lib/page/` produces a page's HTML. The build and the dev server both use it, through `producePage` in `lib/page/index.ts`.
  - `load.ts` reads the page's files: the site metadata, the page module, its layout, their sync scripts and the import map. It returns them as a `LoadedPage`. It checks only `config.layout`, which it needs to find the layout; assembly checks the rest.
  - `assemble.ts` checks a `LoadedPage` into a `Page`, then turns it into HTML. It and the files it uses read no files.
- `Page` is the checked page that assembly works on. Other stages of a page carry a prefix, such as `LoadedPage`.
- Messages stay the same.
