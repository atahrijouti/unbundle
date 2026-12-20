# 0015 — Assembly without loading

## Why

- Page assembly read the site's files as well as assembling the page. Without the reading, assembly takes data and returns HTML, and its tests need no site on disk.

## Shape

- `producePage`, in `lib/page-assembly/produce.ts`, reads a page's files with `loadPage`, then has `assemblePage` turn them into HTML. The build and the dev server both use it.
- `assemblePage` takes the loaded page and the options, and returns the page's HTML or an error. It and the files it uses read no files.
- Messages stay the same.
