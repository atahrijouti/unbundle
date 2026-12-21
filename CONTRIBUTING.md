# Contributing

## Building unbundle

- `mise.toml` sets the Node and pnpm versions, for development and releases alike; `mise install` installs them.
- `pnpm install`, then `pnpm build`, writes `dist/`: the browser helpers bundled into one file, and the two commands bundled for Node with their npm dependencies left out. The version in `package.json` is built in; it's what `unbundle-serve` prints.
- `pnpm format` formats every file; `pnpm check` checks formatting, types and lint without changing anything.
- `dist/` is ignored by git and never committed on `main`.
- `package.json` is `"private": true`, so it can't be published to npm. Installing unbundle builds nothing: there are no install scripts.

## Sample site

- `sample-site/` is a site that runs on this checkout: the pnpm workspace links it to unbundle, bins included. It uses every feature a site can use, each once.
- `pnpm sample` builds unbundle and starts the sample site's dev server. `pnpm sample:build` builds unbundle and writes the sample site to `sample-site/out/`. After a change to unbundle, restart the dev server.
- `pnpm check` covers it too, with its own `tsconfig.json` and ESLint config.
- The PR workflow runs `pnpm sample:build` after `pnpm check`, so a change that breaks a page of the sample site fails the PR.

## Changing unbundle

- **Proposals.** A change not built yet can be written down in `proposals/<name>.md`, from an idea to come back to up to a proposal ready to build. It can wait on `main` until there's time to build it. One that's abandoned is deleted.
- **Records.** Each change to what unbundle is meant to do, or to how it's worked on, has a record, `changes/<NNNN>-<name>.md` with the next number: why, what changes, and any breaking changes. A proposal, once built, moves there and becomes its record. Every record is in effect, except what a later record replaces; that record says so at its top.
- **Pull requests.** A change's PR holds its record, its tests and its code. It updates the sample site when the change adds or changes something a site can use, and removes the items it settles from `TODO.md`.
- **Tests** are the spec: each sits next to the code it covers, and its name says what that code does.
- Changes are weighed against `PRINCIPLES.md`, and use the terms in `CONTEXT.md`.
- **Error messages** are plain template literals in one of these shapes, with paths from `displayPath` in `lib/utils/messages.ts`:
  - A value of the wrong type: `<what> is <describe(value)>, not <expected>: <path>`, such as `config.layout is a number, not a string: src/site/about/index.ts`. `<what>` names the value by where it sits in its export, such as `metadata.description`.
  - A string that isn't allowed: the same, with the string in quotes, such as `config.layout is "../x", not a folder name: src/site/about/index.ts`.
  - Something missing: `Missing <what>: <path>`, such as `Missing layout file: src/layouts/nope/layout.html`.
  - A step that threw: `failureMessage(action, subject, err)`, which reads `<action> failed: <subject>`, then the error and its stack on the next lines.

## Releasing

Releasing is changing `version` in `package.json` and pushing to `main`. `.github/workflows/release.yml` runs on every push to `main`:

1. If the tag `v<version>` exists, it stops.
2. Otherwise it builds with the versions in `mise.toml`, commits `dist/` on top of the pushed commit as `Release v<version>`, tags that commit `v<version>`, and pushes only the tag. `main` doesn't move.
3. It creates a GitHub release for the tag, with generated notes.

Only one release runs at a time and none is cancelled. A newer push replaces a run that's still waiting, so the version in the newer commit is released and the one in between is skipped.
