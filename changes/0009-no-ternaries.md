# 0009 — No ternaries

## Why

- Ternaries nest into expressions that are hard to read, such as a branch holding a `JSON.stringify` of an `Object.fromEntries` of a `.map` with a block body.
- They're hard to grep: a condition and its two outcomes have no keyword to search for, unlike `if` and `else`.

## Shape

- ESLint's `no-ternary` rule is an error in the root `eslint.config.js` and in the sample site's. ESLint uses the config nearest each file, so the sample site's files are linted with its own config only and need the rule there too. `pnpm check` runs ESLint, so a ternary fails the PR in CI.
- The 11 ternaries there today are rewritten as `if` statements, with the same behavior: 8 in `lib/server/`, 3 in the sample site.
- The base URL rewrite of the import map moves to `lib/server/utils/import-map.ts`, next to reading it, as `prefixRelativePaths`, called only when the base URL isn't `/`; `readImportMap` becomes `read`. Both are imported as `importMapUtils`.
- Sites aren't affected: the ESLint plugin's recommended config doesn't gain the rule.
- Throwaway sites and scripts go in `scratch/` at the repo's root, so the maintainer can inspect them. Git ignores it, the root `tsconfig.json` excludes it and the root ESLint config ignores it, so `pnpm check` skips it too. `AGENTS.md` and `CONTRIBUTING.md` say so.
- No spec rule changes. Settles "No ternaries" in `TODO.md`.

## Breaking changes

None for sites.
