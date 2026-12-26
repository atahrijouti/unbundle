import esbuild from "esbuild"

await esbuild.build({
  entryPoints: ["lib/client/index.ts"],
  outfile: "dist/client/index.js",
  bundle: true,
  format: "esm",
})

await esbuild.build({
  entryPoints: [
    "lib/dev-server/index.ts",
    "lib/build/index.ts",
    "lib/format/index.ts",
    "lib/transform/index.ts",
  ],
  outdir: "dist",
  outbase: "lib",
  bundle: true,
  format: "esm",
  platform: "node",
  packages: "external",
})
