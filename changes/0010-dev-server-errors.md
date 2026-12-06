# 0010 — Dev server errors

## Why

- An error while answering a request outside producing a page stops the dev server: a file in the static or staging folder that can't be read, or a path `new URL` rejects, such as `//`.

## Shape

- Every request is answered inside one `try`/`catch`. An error that escapes it gets the error page, with status 500 and the message `Unexpected error while answering the request:` followed by the original error and its stack trace, also logged, and the dev server keeps running (`errors/dev-server/crash`, `dev-server/serve/order`).
- That error page is named after the request's path as received, since the path may be what failed to parse. The error page now escapes its name as well as its message (`errors/page/error-page`).
- Error pages keep live reload in every mode: only the dev server shows them, and they're where a reload is most wanted once the fix lands.

## Spec

Changes `errors/dev-server/crash`, `errors/page/error-page` and `dev-server/serve/order`.

## TODO.md

- Settles "Dev server errors": `errors/dev-server/crash` is built, and `errors/page/error-page` ("Live reload only in development") and `errors/staging/sync` ("Don't reload after a failed sync") are dropped.
- Replaces `errors/staging/dev-server` with an item under "To decide":

  > **`errors/staging/dev-server`** — Explore keeping track of transpilation errors and ways to display them on screen.

## Breaking changes

None for sites.
