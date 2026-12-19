import esbuild from "esbuild"
import prettier from "prettier"
import fs from "node:fs"
import path from "node:path"
import { copyKeepingStructure, listAllFiles } from "./utils/fs"
import type { UNBUNDLE_CONFIG } from "./config"
import { logTag } from "./utils/functions"
import * as importMapUtils from "./utils/import-map"
import { pagesFolder } from "./utils/lib"

export const copyNodeModulesDependencies = async (config: UNBUNDLE_CONFIG) => {
  let nodeModulesPromises: Promise<void>[] = []

  const importMap = await importMapUtils.read(`${config.SRC_FOLDER}/import-map.json`)
  if (importMap) {
    nodeModulesPromises = Object.values(importMap)
      .filter((target) => target.startsWith("./node_modules/"))
      .map((target) => {
        return copyKeepingStructure(target, "node_modules", `${config.DIST_FOLDER}/node_modules`)
      })
  }

  await Promise.all(nodeModulesPromises)
}

export const prepareDist = async (config: UNBUNDLE_CONFIG) => {
  const [nodeModulesCopy] = await Promise.allSettled([copyNodeModulesDependencies(config)])

  const allFiles = listAllFiles(config.SRC_FOLDER)
  const tsFiles = allFiles.filter((f) => path.extname(f) === ".ts")
  const otherFiles = allFiles.filter((f) => path.extname(f) !== ".ts")

  await Promise.all(
    otherFiles.map((f) => copyKeepingStructure(f, config.SRC_FOLDER, config.DIST_FOLDER)),
  )
  await transpileTsFiles(tsFiles, config)

  if (nodeModulesCopy.status === "rejected") throw nodeModulesCopy.reason
}

export const transpileTsFiles = async (files: string[], config: UNBUNDLE_CONFIG) => {
  const tsFiles = files.filter((f) => {
    if (path.extname(f) === ".ts") return true
    console.warn("transpileTsFiles: skipping non-.ts file:", f)
    return false
  })

  for (const f of tsFiles) {
    logTag("Transpile", path.relative(config.SRC_FOLDER, f))
  }

  const esbuildPromise = esbuild.build({
    logLevel: "warning",
    entryPoints: tsFiles,
    outdir: config.DIST_FOLDER,
    outbase: config.SRC_FOLDER,
    format: "esm",
    target: "esnext",
    platform: "browser",
    write: false,
    bundle: false,
    minify: false,
    charset: "utf8",
    plugins: [
      {
        name: "append-ready",
        setup(build) {
          const pagesDir = path
            .resolve(pagesFolder(config.SRC_FOLDER))
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
          const pageEntry = new RegExp(String.raw`^${pagesDir}[/\\][^/\\]+[/\\]index\.ts$`)
          build.onLoad({ filter: pageEntry }, async (args) => {
            const source = await fs.promises.readFile(args.path, "utf-8")
            if (source.includes("export const ready")) {
              const modifiedSource = `${source}

              document.addEventListener("DOMContentLoaded", ready);
            `

              return {
                contents: modifiedSource,
                loader: "ts",
              }
            }
            return null
          })
        },
      },
      {
        name: "rewrite-ts-imports",
        setup(build) {
          build.onEnd(async (result) => {
            if (!result.outputFiles) return
            for (const file of result.outputFiles) {
              if (file.path.endsWith(".js")) {
                file.contents = new TextEncoder().encode(
                  file.text.replace(/(from\s+["'][.][^"']*?)\.ts(["'])/g, "$1.js$2"),
                )
              }
            }
          })
        },
      },
      {
        name: "prettier-format",
        setup(build) {
          build.onEnd(async (result) => {
            if (!result.outputFiles) {
              return
            }

            for (const file of result.outputFiles) {
              let text = file.text
              if (file.path.endsWith(".js")) {
                const config = (await prettier.resolveConfig(file.path)) || {}
                text = await prettier.format(text, { parser: "babel", ...config })
              }
              await fs.promises.mkdir(path.dirname(file.path), { recursive: true })
              await fs.promises.writeFile(file.path, text, "utf-8")
            }
          })
        },
      },
    ],
  })

  await esbuildPromise
}
