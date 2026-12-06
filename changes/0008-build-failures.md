# 0008 — Build failures

## Why

- It lays the road for "Tests from the spec", which comes soon after it in `TODO.md`. Those tests will run the two commands and read what an author sees: exit codes, command-line output, status codes, HTML. Today a test can't trust any of them: the build exits 0 when it fails, one failing page stops the rest, and an unchecked error stops the dev server. This change makes failures observable and stable enough to assert on.
- The build exits 0 when it fails, so neither the author nor CI can tell a broken site from a working one.
- A page that fails a check is written to the output folder as its error page, with live reload in it (`build/html`, `errors/page/error-page`).
- Any other error while producing a page, such as `content()` or a function `title` throwing, stops the build: no page HTML is written, not even for the pages that work, and it still exits 0 (`errors/page/unchecked`, `errors/build/exit`).
- Without a static folder, the build writes nothing to the output folder and exits 0 (`errors/static`).
- Some mistakes don't fail at all and ship wrong pages: an `async` `content` writes `[object Promise]` into the page, an `async` function `title` writes it into `<title>`, an object title writes `[object Object]`, and an import map that's an array ships as `"imports": [...]`.
- The same errors stop the dev server, since it produces pages the same way (`errors/dev-server/crash`).

## Shape

### Every error fails the page

Any error while producing a page fails that page, in both commands. There are two kinds.

**Contract errors.** The author didn't give unbundle what it expects. The message names the cause. Today's checks stay (`errors/page/checks`), a missing `content` export becomes 500 like the others, and these are added:

- `content` isn't a function.
- `content()` returns something other than a string, a Promise from an `async` `content` included.
- `title` is a value other than a string, a function or `undefined`, or a function `title` returns something other than a string, a Promise from an `async` function included (`metadata/title`).
- A `metadata` export, at any level, isn't an object, or is an array. On a layout or a page, `null` and `undefined` still mean no metadata; on the site, check 1 already covers them.
- `description`, `theme-color`, `color-scheme`, `manifest` or `icon` is a truthy value that isn't a string. Falsy values such as `0` or `false` are still skipped, as today (`metadata/tags/types`).

**Thrown errors.** The author's code, or a tool unbundle runs, threw. The message says which step and which file, followed by the original error and its stack trace:

- calling `content()`: the page's `index.ts`;
- calling a function `title`: the metadata file or the page's `index.ts` that set it (`metadata/title`);
- formatting the HTML with Prettier: the layout file.

Any other error while producing a page is caught too, reported as unexpected, with the original error and its stack trace.

Paths in messages, today's checks included, are relative to the site's root.

A missing `title` still shows as `undefined` (`metadata/required`).

All the new checks go into `errors/page/checks`.

### Import map

- The import map must be a `{ "<name>": "<path>" }` object of strings (`import-map/file/format`). It's checked where it's parsed, together with its JSON. In the build that's while filling the staging folder, so an invalid import map exits 1 before any page, as invalid JSON and non-string values already do (`errors/staging/build`). In the dev server it's logged at start and when an edit to it is synced, like invalid JSON, and the other files are still staged, so fixing the import map is enough (`errors/staging/dev-server`, `errors/staging/sync`). An import map that can't be read fails the same way.
- The dev server reads the import map again for each page, so there an invalid one fails the page, with the same message (`errors/import-map`).

### Build

- A page that fails gets no HTML file; the build goes on with the next page (`build/html`). Only the dev server shows error pages (`errors/page/error-page`).
- Each failed page is reported once, on stderr, as it fails, with the page, the reason and the file. Each page that succeeds still logs `Generated: <file>` on stdout.
- When every page succeeds, the build ends with `Build completed successfully!` on stdout and exits 0. Otherwise it ends with a summary on stderr, such as `2 of 5 pages failed: about, blog`, and exits 1.
- An error outside a page, while emptying the output folder, copying into it or writing a page's file, stops the build at once with exit code 1, like an error while filling the staging folder already does (`errors/build/exit`).
- An error nothing handles, such as a Promise rejected that nothing waits on, still stops the build with Node's own message and exit code 1 (`errors/unhandled`).
- A config that fails to load already exits 1; the spec says 1 instead of non-zero (`errors/build/exit`, `errors/config`).
- A missing `app/` folder already exits 1. It now says so, with `Can't list pages: src/app` instead of Node's error, right after loading the config (`errors/listing`).
- A missing static folder isn't an error: nothing is copied from it, and the build carries on (`errors/static`).

### Dev server

- It uses the same checks and messages. Every error while producing a page becomes an error page with status 500, contract or thrown, and the dev server keeps running (`errors/page/unchecked`, `errors/dev-server/crash`, `errors/import-map`).
- The error page escapes its message, so an error that quotes HTML, such as Prettier's, shows as text (`errors/page/error-page`).
- The error page shows its message in a `<pre>` instead of a `<p>`, so stack traces keep their lines (`errors/page/error-page`).
- A missing `app/` folder no longer stops it. It checks on every request: while the folder is missing, it logs `Can't list pages: src/app` and answers every request with the error page, with status 500 (`errors/listing`, `dev-server/serve/order`, `errors/dev-server/crash`).
- Its other crashes, such as an error nothing handles, stay as they are (`errors/unhandled`).

### CI

- The PR workflow runs `pnpm sample:build` after `pnpm check`, so a change that breaks a page of the sample site fails the PR. `CONTRIBUTING.md` says so under "Sample site".

### Tests

No tests yet: there are none to update. The sample site build in CI is the first automated check of behavior; "Tests from the spec" follows.

### Principles

`PRINCIPLES.md` gains a principle:

> **Same in the dev server and the build.** The dev server and the build produce pages the same way, with the same checks and the same messages. The dev server only adds what makes working on the site better, such as live reload and showing errors in the browser.

## Spec

Changes `build/html`, `dev-server/serve/order`, `dev-server/serve/requests`, `errors/page/checks`, `errors/page/error-page`, `errors/page/unchecked`, `errors/import-map`, `errors/static`, `errors/build/exit`, `errors/config`, `errors/dev-server/crash`, `metadata/required`, `metadata/title`, `metadata/tags/types`, `page/module/content` and `import-map/file/format`. Adds `errors/page/messages`, for how messages name the cause and the file, `errors/listing` and `errors/unhandled`.

## TODO.md

- Settles "Build failures" and "Sample site in CI".
- From "Dev server errors", settles `errors/page/unchecked`, `errors/page/checks` and the escaping half of `errors/page/error-page`, and narrows `errors/dev-server/crash` to errors outside producing a page. A missing `app/` folder is settled too (`errors/listing`).
- Replaces `metadata/required` under "Metadata output" with an item under "To decide":

  > **`metadata/required`** — Explore making `title` optional, with a missing title filling `{{title}}` with an empty string, and `description` optional the same way. Needs exploration first: a layout writes `<title>{{title}}</title>`, so an optional title can leave an empty `<title>` element, and that raises questions about behavior, about what the placeholder means, and about how authors will understand it.

- Adds under "To decide": allow a page without `content`, or a `content()` that returns `null` or `undefined`, filling `<!-- {{content}} -->` with nothing (`page/module/content`).

## Breaking changes

- A site that built before can now fail with exit code 1: a page that was written as an error page, a page that throws, a page whose `content()` doesn't return a string, a title that isn't a string or doesn't return one, a `metadata` export that isn't an object, a metadata value that isn't a string, or an import map that's an array.
- In the dev server, the same mistakes show an error page instead of stopping it or shipping a wrong page, and a missing `content` export is 500 instead of 400.

The version doesn't change.
