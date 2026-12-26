# 0020 — Node transform

Replaces the default transform in 0017.

## Why

- unbundle depends on esbuild, so every site installs it, even though Node can strip the types itself.
- Node already runs a site's `metadata.ts` and page modules at build time, and it only runs TypeScript whose types can be erased. Code the browser gets should follow the same rule, so a site writes one kind of TypeScript everywhere.

## Shape

- Without `transform`, unbundle strips types with Node's `stripTypeScriptTypes`. It removes the space the types took and leaves the spaces around them as written, and replaces `process.env.NODE_ENV` with the mode.
- `transform: nodeTransform({ define: { DEBUG: "false" } })` also replaces each name given with its value. The replacement goes by text, so a name inside a string or a comment is replaced too.
- A site writes TypeScript whose types can be erased: no enums, namespaces or parameter properties. A type-only import says so with `import type`. TypeScript's `erasableSyntaxOnly` and `verbatimModuleSyntax` catch the rest.
- Node warns that `stripTypeScriptTypes` is experimental, on every build.
- `transform: esbuildTransform({ target: "es2020" })` transforms with esbuild, using the options given on top of unbundle's. A `define` given adds to unbundle's `process.env.NODE_ENV`. A site imports `esbuildTransform` and `nodeTransform` from `unbundle/transform`.
- esbuild is an optional peer dependency. Without it, transforming fails with `Missing package: esbuild`.
- The sample site transforms with `esbuildTransform()`, and its tsconfig turns on `erasableSyntaxOnly`.

## Breaking changes

- Without `transform`, TypeScript that Node can't strip fails the build, and a type-only import without `import type` reaches the browser. A site that wants esbuild back installs it and sets `transform: esbuildTransform()`.
- The missing-package error says `Install it to use <helper>()` rather than `Install it to format with <helper>()`.
