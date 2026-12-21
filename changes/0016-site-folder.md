# 0016 — Site folder

## Why

- unbundle calls what the author builds a site. The folder that holds the pages was named `app/`, the one place that called it an app.

## Shape

- The pages live in `site/` in the source folder: `src/site/<page>/` by default.
- Page modules are served under `<base URL>site/<page>/`.
- Messages that name the folder say `site`, such as `Can't list pages: src/site`.

## Breaking changes

- A site renames its `app/` folder to `site/`. A site without `site/` has no pages to list.
