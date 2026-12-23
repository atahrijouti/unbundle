# 0017 — Types stripped by Node

## Why

- What the author writes should reach the site as written. esbuild prints a new file instead of editing the author's: comments and blank lines are dropped, exports move to the end of the file, `1_000_000` becomes `1e6`, and `/* @__PURE__ */` notes appear, in the page's HTML too when they come from a sync script.
- esbuild replaces `process.env.NODE_ENV` with `"development"`, in the build as well.

## Shape

- Node's `stripTypeScriptTypes` turns the source folder's TypeScript and the sync scripts into JavaScript. It only blanks out the types; Prettier then formats the result, as before.
- `process.env.NODE_ENV` is still replaced with its value, since browsers have no `process`. The value is now the real one: `"production"` in the build.
- An `export {}` in a sync script is removed, as before, since the script is inlined as a classic script.
- A file that can't be transpiled is reported as `Transpiling failed: <path>`, with Node's error as its cause.
- Node marks the function as experimental and warns on its first call. unbundle silences that one warning.
- esbuild becomes a dev dependency: it still builds unbundle itself.

## Breaking changes

- TypeScript that needs more than its types removed, such as `enum`, a `namespace` with code in it or parameter properties, fails in every file. Pages and metadata files already couldn't use it, since Node loads them the same way.
- Sites no longer get `esbuild` installed with unbundle.
