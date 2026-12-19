# 0014 — Config key names

Replaces the key names `PORT` and `HOST` in 0005.

## Why

- Authors write the config keys in `unbundle.config.js`. Their constant-case names were left over from when they were constants in `config.ts`.

## Shape

- The config keys are named in camelCase:
  - `BASE_URL` becomes `baseUrl`.
  - `SRC_FOLDER` becomes `srcFolder`.
  - `OUT_DIR` becomes `outDir`.
  - `DIST_FOLDER` becomes `distFolder`.
  - `PUBLIC_FOLDER` becomes `publicFolder`.
  - `PORT` becomes `port`.
  - `HOST` becomes `host`.
- Defaults and behavior stay the same.

## Breaking changes

- A site with an `unbundle.config.js` renames its keys. The old names no longer have any effect.
