# Build

## Command

- **`build/command`** — `unbundle-build` reads the source folder, the static folder and the config. It lists the pages once, when it starts (see `page/folder/listing`), and fills the staging folder (see `staging/fill`).

## Output folder

- **`build/out-reset`** — The output folder is emptied first.
- **`build/write`** — The static folder, then the staging folder, then each page's HTML are written to the output folder; a later file wins over an earlier one with the same name.
- **`build/html`** — Pages are produced one at a time, in the order the folders are listed. A page that succeeds is written and logs `Generated: <file>` on stdout. A page that fails gets no HTML file: `Failed: <page>: <message>` goes to stderr as it fails, and the build goes on with the next page (see `errors/page/checks`, `errors/build/exit`).
