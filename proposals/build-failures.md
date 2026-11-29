# Build failures

## Why

- The build exits 0 when it fails, so neither the author nor CI can tell a broken site from a working one.
- A page that fails a check is written to the output folder as its error page, with live reload in it (`build/html`, `errors/page/error-page`).
- Any other error while producing a page, such as `content()` throwing, stops the build: no page HTML is written, not even for the pages that work, and it still exits 0 (`errors/page/unchecked`, `errors/build/exit`).
- Without a static folder, the build writes nothing to the output folder and exits 0 (`errors/static`).
- Some mistakes don't fail at all and ship wrong pages: an `async` `content` writes `[object Promise]` into the page.
- The same errors stop the dev server, since it produces pages the same way (`errors/dev-server/crash`).

## Shape

### Every error fails the page

Any error while producing a page fails that page, in both commands. There are two kinds.

**Contract errors.** The author didn't give unbundle what it expects. The message names the cause. Today's checks stay (`errors/page/checks`), and these are added:

- `content` isn't a function.
- `content()` returns something other than a string, a Promise from an `async` `content` included.
- A `metadata` export, at any level, isn't an object.
- `description`, `theme-color`, `color-scheme`, `manifest` or `icon` is a truthy value that isn't a string. Falsy values such as `0` or `false` are still skipped, as today (`metadata/tags/types`).
- The import map isn't a `{ "<name>": "<path>" }` object of strings, whatever the base URL (`import-map/file/format`).

**Thrown errors.** The author's code, or a tool unbundle runs, threw. The message says which step and which file, followed by the original error:

- calling `content()`;
- calling a function `title` (`metadata/title`);
- parsing the import map;
- formatting the HTML with Prettier.

Any other error while producing a page is caught too, reported as unexpected, with the original error.

Nothing else changes about metadata: a missing `title` still shows as `undefined` (`metadata/required`).

### Build

- A page that fails gets no HTML file; the build goes on with the next page (`build/html`). Only the dev server shows error pages (`errors/page/error-page`).
- Each failed page is reported on the command line as it fails, with the page, the reason and the file. The build ends with a summary, such as `2 of 5 pages failed: about, blog`, and exits 1.
- An error outside a page, while emptying the output folder, copying into it or writing a page's file, stops the build at once with exit code 1, like an error while filling the staging folder already does (`errors/build/exit`).
- A missing static folder isn't an error: nothing is copied from it, and the build carries on (`errors/static`).

### Dev server

- It uses the same checks and messages. Every error while producing a page becomes an error page, with status 500 for the new checks, and the dev server keeps running (`errors/page/unchecked`, `errors/dev-server/crash`, `errors/import-map`).
- The error page escapes its message, so an error that quotes HTML, such as Prettier's, shows as text (`errors/page/error-page`).
- Its other crashes, such as a missing `app/` folder, stay as they are.

### CI

- The PR workflow runs `pnpm sample:build` after `pnpm check`, so a change that breaks a page of the sample site fails the PR. `CONTRIBUTING.md` says so under "Sample site".

### Principles

`PRINCIPLES.md` gains a principle:

> **Same in development and production.** The dev server and the build produce pages the same way, with the same checks and the same messages. Development only adds what makes working on the site better, such as live reload and showing errors in the browser.

## Spec

Changes `build/html`, `errors/page/checks`, `errors/page/error-page`, `errors/page/unchecked`, `errors/import-map`, `errors/static`, `errors/build/exit`, `errors/dev-server/crash`, `metadata/tags/types`, `page/module/content` and `import-map/file/format`.

## TODO.md

- Settles "Build failures" and "Sample site in CI".
- From "Dev server errors", settles `errors/page/unchecked` and the escaping half of `errors/page/error-page`, and narrows `errors/dev-server/crash` to errors outside producing a page.
- Replaces `metadata/required` under "Metadata output" with an item under "To decide":

  > **`metadata/required`** — Explore making `title` optional, with a missing title filling `{{title}}` with an empty string, and `description` optional the same way. Needs exploration first: a layout writes `<title>{{title}}</title>`, so an optional title can leave an empty `<title>` element, and that raises questions about behavior, about what the placeholder means, and about how authors will understand it.

- Adds under "To decide": allow a page without `content`, or a `content()` that returns `null` or `undefined`, filling `<!-- {{content}} -->` with nothing (`page/module/content`).

## Breaking changes

- A site that built before can now fail with exit code 1: a page that was written as an error page, a page that throws, a page whose `content()` doesn't return a string, a `metadata` export that isn't an object, a metadata value that isn't a string, or an import map value that isn't a string.
- In the dev server, the same mistakes show an error page instead of stopping it or shipping a wrong page.

The version doesn't change.
