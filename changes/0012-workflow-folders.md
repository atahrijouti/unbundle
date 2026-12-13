# 0012 — Workflow folders

## Why

- The code is organized around its workflows, so tests for each can sit next to it. `lib/server/` held them under one name that fits only the dev server: page assembly and the build run no server.

## Shape

- `lib/server/` is split by workflow:
  - `lib/page-assembly/` turns a page into its HTML. The build and the dev server both use it.
  - `lib/build/` is the `unbundle-build` command.
  - `lib/dev-server/` is the `unbundle-serve` command.
- What the workflows share, `config.ts`, `transpile.ts` and `utils/`, moves up to `lib/` as it is. Each moves on when tests show where it belongs.
- The client helpers in `lib/client/` and the ESLint plugin in `eslint/` stay where they are.
- The bins keep their names. They now point to `dist/dev-server/index.js` and `dist/build/index.js`.
