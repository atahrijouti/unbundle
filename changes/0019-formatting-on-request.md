# 0019 — Formatting on request

Replaces the default format in 0018, and how a site turns formatting off.

## Why

- unbundle depends on Prettier, so every site installs it, even one that doesn't want its output formatted.
- A site should choose whether its output is formatted, and with which formatter, and install only that one.

## Shape

- Without `format`, scripts and pages aren't formatted.
- `format: oxfmtFormat({ semi: false })` formats with oxfmt, Oxc's formatter, using the options given and oxfmt's defaults for the rest. A site imports `oxfmtFormat` from `unbundle/format`. No config file is read, neither oxfmt's nor Prettier's.
- `format: prettierFormat({ semi: false })` formats with Prettier, using the site's Prettier config as it applies to the file the code comes from, then the options given. A site imports `prettierFormat` from `unbundle/format`.
- oxfmt and Prettier are optional peer dependencies: a site installs the one its helper uses. Without it, formatting fails with `Missing package: <package>`.
- A site can still pass its own `format`.
- The sample site formats with `oxfmtFormat()`, given the same options as the repository's Prettier config.

## Breaking changes

- Scripts and pages aren't formatted unless the site sets `format`; Prettier no longer formats them.
