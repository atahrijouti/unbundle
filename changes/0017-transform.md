# 0017 — Transform

## Why

- unbundle turns TypeScript into JavaScript with esbuild, and a site can't choose another tool, such as one that takes more care over browser compatibility.

## Shape

- Config key `transform`: a function that takes a file's code and its absolute path, and returns its JavaScript, or a promise of it. It runs on every `.ts` file the browser gets, sync scripts included.
- Without it, esbuild turns TypeScript into JavaScript as before, and replaces `process.env.NODE_ENV` with the mode.
- The `ready` listener used to be appended to a page's module before turning TypeScript into JavaScript; it's now appended after, so a site's transform gets the file as written.
- The sample site transforms with Node's `stripTypeScriptTypes`.

## Breaking changes

None: without `transform`, pages are produced as before, except that the `ready` listener now comes after the module's exports.
