# 0018 — Format

## Why

- unbundle formats every script and page with Prettier, and a site can't choose another formatter or turn formatting off.
- Prettier finds its options by file path, and what unbundle formats isn't a file on disk: a script is its `.ts` file turned into JavaScript in memory, and a page is assembled from its layout and other pieces. Formatting each as the source file it comes from gives one rule a site can rely on.

## Shape

- Config key `format`: a function that takes code and the absolute path of the file it comes from, and returns it formatted, or a promise of it. It formats each script, given its `.ts` file's path, and each page's HTML, given its layout file's path.
- Without it, Prettier formats each script and page with the site's Prettier config, as it applies to the file it comes from.
- A site turns formatting off with `format: (code) => code`.
- A page whose formatting fails reads `Formatting the HTML failed: <layout file>`, without naming Prettier.

## Breaking changes

- Pages are formatted with the site's Prettier config; they used to get Prettier's defaults.
- Prettier overrides by file name match a script's `.ts` file; they used to match the `.js` file it becomes.
