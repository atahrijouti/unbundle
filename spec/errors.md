# Errors

What happens when something fails, in the build and in the dev server.

## Page checks

- **`errors/page/checks`** — Producing a page runs these checks in order, in the build and in the dev server; the first that fails fails the page, and its message is the one reported:
  1. The site metadata file is missing, fails to load, doesn't export `metadata`, or its `metadata` isn't an object or is an array.
  2. The page's `index.ts` is missing or fails to load.
  3. The module doesn't export `content`, its `content` isn't a function, or its `metadata` is neither `null`, `undefined` nor an object, or is an array.
  4. The layout has no layout file.
  5. The layout's `metadata.ts` fails to load, or its `metadata` is neither `null`, `undefined` nor an object, or is an array.
  6. A `sync.ts` fails to compile, with esbuild's message.
  7. The title isn't a string, a function or `undefined` (see `metadata/title`).
  8. A `description`, `theme-color`, `color-scheme`, `manifest` or `icon` is truthy and isn't a string (see `metadata/tags/types`).
  9. The import map is invalid (see `errors/import-map`).
  10. A function title throws, or returns something other than a string, a Promise from an `async` function included. It's only called when the layout file has `{{title}}` (see `layout/placeholders/missing`).
  11. `content()` throws, or returns something other than a string, a Promise from an `async` `content` included (see `page/module/content`).
  12. Prettier fails to format the HTML (see `layout/format`).

  In the build, a `sync.ts` that doesn't compile never gets this far: it fails while filling the staging folder (see `errors/staging/build`). So does an invalid import map (see `errors/import-map`).

- **`errors/page/messages`** — A message says what went wrong and in which file, with the path relative to the site's root. When a value is wrong, it says what kind of value it got and what was expected, such as `content() returned a Promise, not a string: src/app/about/index.ts`. A site `metadata` export or a `content` export that is `null` or `undefined` is reported as missing, such as `Missing metadata export: src/metadata.ts`, the same message as a missing site metadata file. When something throws, it says which step failed, followed by the original error: its message when a file fails to load or compile, and its stack trace too when author code or Prettier throws while running. An error whose stack has no frames, such as Node's errors from reading a file, shows only its message, with paths as Node wrote them. A Prettier failure names the layout file, even when the HTML that fails came from `content()`.
- **`errors/page/error-page`** — In the dev server, a page that fails gets `<title><page> - 500</title><pre><message></pre>` instead of the layout, unformatted, with status 500, and the message is logged. The page name and the message are escaped, so an error that quotes HTML shows as text. The page includes live reload, in every mode. The build writes no error pages (see `build/html`).

## Unchecked page errors

- **`errors/page/unchecked`** — Any other error while producing a page fails it too, with the message `Unexpected error while producing the page:` followed by the original error and its stack trace.

## Listing pages

- **`errors/listing`** — When `<source folder>/app/` is missing or isn't a folder, pages can't be listed (see `page/folder/listing`), and the message is `Can't list pages: <source folder>/app`, such as `Can't list pages: src/app`. The build logs it on stderr and exits 1 right after loading the config, before anything else (see `errors/build/exit`). The dev server checks on every request: while the folder is missing, it logs the message and answers every request with the error page, named after the page the URL would name, with status 500 (see `errors/page/error-page`), and keeps running.

## Unhandled errors

- **`errors/unhandled`** — An error nothing in unbundle handles, such as a Promise rejected that nothing waits on, stops either command at once with Node's own message and exit code 1. In the build, the remaining pages aren't produced and no summary is printed.

## Staging folder

- **`errors/staging/transpile`** — All the `.ts` files of one fill or sync are transpiled together: a syntax error in one, a `sync.ts` included, stops all of them from being written. Other files are still copied.
- **`errors/staging/build`** — In the build, any error while filling the staging folder, such as a syntax error or an invalid import map, is logged as `Error preparing dist:` and exits with code 1, before any page is produced.
- **`errors/staging/dev-server`** — In the dev server, errors while filling the staging folder at start are logged as `Error preparing dist:`, and the dev server starts anyway.
- **`errors/staging/sync`** — When a sync fails, such as on a syntax error or an invalid import map, the error is logged as `Error during transpilation:`, and open pages reload anyway.

## Import map

- **`errors/import-map`** — An import map that can't be read, isn't valid JSON, or isn't an object of strings (see `import-map/file/format`), fails the build while filling the staging folder, with exit code 1 (see `errors/staging/build`). In the dev server it's only logged, at start or when an edit to it is synced, and the other files of that fill or sync are still copied and transpiled (see `errors/staging/dev-server`, `errors/staging/sync`). Each page reads the import map again, so in the dev server every page that passes the checks before it then fails with the same message (see `errors/page/checks`).

## Static folder

- **`errors/static`** — A missing static folder isn't an error: the build copies nothing from it and carries on.

## Config

- **`errors/config`** — A config that fails to load stops either command with exit code 1.

## Build exit code

- **`errors/build/exit`** — A missing `app/` folder, a config that fails to load, or an error while filling the staging folder exits 1 before any page is produced (see `errors/listing`, `errors/config`, `errors/staging/build`). An error while emptying the output folder, copying into it, or writing a page's file is logged and stops the build at once, with exit code 1. When every page succeeds, the build ends with `Build completed successfully!` on stdout and exits 0. When any page fails, it ends with `<failed> of <total> pages failed: <pages>` on stderr, such as `2 of 5 pages failed: about, blog`, and exits 1. An error nothing handles stops it sooner (see `errors/unhandled`).

## Dev server crash

- **`errors/dev-server/crash`** — Failing to empty the staging folder, or a missing source folder, at start stops the dev server, and so does any error nothing handles (see `errors/unhandled`). Open pages then reload once and show the browser's error page (see `dev-server/reload/reconnect`). An error while producing a page doesn't stop it (see `errors/page/error-page`), and neither does a missing `app/` folder (see `errors/listing`). Nor does any other error while answering a request, such as a file that can't be read or a path `new URL` rejects, like `//`: the request gets the error page, named after the URL as requested, query string included, with status 500 and the message `Unexpected error while answering the request:` followed by the original error and its stack trace (see `errors/page/error-page`).
