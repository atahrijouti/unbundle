# unbundle

## Where things are

- `README.md`: what unbundle is, and how a site installs it.
- `CONTEXT.md`: the terms.
- `PRINCIPLES.md`: what unbundle is for, and how to decide on a change.
- `TODO.md`: the backlog.
- `proposals/`: backlog ideas fleshed out, one file each, kept until there's time to build them.
- `changes/`: changes in effect, numbered: what each one changed and why.
- `CONTRIBUTING.md`: how to build, check, release and change unbundle. Follow it.
- `lib/`: the code.
  - `page/`: produces a page's HTML. `load.ts` reads the page's files; `assemble.ts` turns what was read into HTML, without reading any files.
  - `transpile/`: writes the dist folder: the source folder with its TypeScript transpiled for the browser, plus the `node_modules` files the import map points to.
  - `transform/`: turning TypeScript into JavaScript; `node.ts` is the default transform, and `esbuild.ts` transforms with esbuild when a site asks for it. `index.ts` is what a site imports from `unbundle/transform`.
  - `format/`: formatting scripts and pages; `oxfmt.ts` and `prettier.ts` format with oxfmt and Prettier, when a site asks for them. `index.ts` is what a site imports from `unbundle/format`.
  - `build/`: `unbundle-build`, which builds the site.
  - `dev-server/`: `unbundle-serve`, the dev server.
  - `client/`: the helpers a site imports.
- `eslint/`: the ESLint plugin.
- `sample-site/`: a site that runs on this checkout and uses every feature a site can use.

## Working here

- After any change, run `pnpm format`, then `pnpm check`. It must pass before a PR is opened.
- Throwaway files go in `scratch/`, never in a temp folder elsewhere, so the maintainer can inspect them. Git ignores `scratch/`, and so does `pnpm check`.
