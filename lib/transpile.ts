import prettier from "prettier"
import fs from "node:fs"
import path from "node:path"
import { copyKeepingStructure, listAllFiles } from "./utils/fs"
import type { UNBUNDLE_CONFIG } from "./config"
import { logTag } from "./utils/functions"
import * as importMapUtils from "./utils/import-map"
import { pagesFolder } from "./utils/lib"
import * as messages from "./utils/messages"
import { toBrowserScript } from "./utils/browser-script"

export const copyNodeModulesDependencies = async (config: UNBUNDLE_CONFIG) => {
  let nodeModulesPromises: Promise<void>[] = []

  const importMap = await importMapUtils.read(`${config.srcFolder}/import-map.json`)
  if (importMap) {
    nodeModulesPromises = Object.values(importMap)
      .filter((target) => target.startsWith("./node_modules/"))
      .map((target) => {
        return copyKeepingStructure(target, "node_modules", `${config.distFolder}/node_modules`)
      })
  }

  await Promise.all(nodeModulesPromises)
}

export const prepareDist = async (config: UNBUNDLE_CONFIG) => {
  const [nodeModulesCopy] = await Promise.allSettled([copyNodeModulesDependencies(config)])

  const allFiles = listAllFiles(config.srcFolder)
  const tsFiles = allFiles.filter((f) => path.extname(f) === ".ts")
  const otherFiles = allFiles.filter((f) => path.extname(f) !== ".ts")

  await Promise.all(
    otherFiles.map((f) => copyKeepingStructure(f, config.srcFolder, config.distFolder)),
  )
  await transpileTsFiles(tsFiles, config)

  if (nodeModulesCopy.status === "rejected") throw nodeModulesCopy.reason
}

const isPageModule = (file: string, config: UNBUNDLE_CONFIG) =>
  path.basename(file) === "index.ts" &&
  path.resolve(file, "../..") === path.resolve(pagesFolder(config.srcFolder))

const transpileTsFile = async (file: string, config: UNBUNDLE_CONFIG) => {
  let source = await fs.promises.readFile(file, "utf-8")
  if (isPageModule(file, config) && source.includes("export const ready")) {
    source += `\ndocument.addEventListener("DOMContentLoaded", ready);\n`
  }

  const outputPath = path.join(
    config.distFolder,
    path.relative(config.srcFolder, file).replace(/\.ts$/, ".js"),
  )

  let code: string
  try {
    code = toBrowserScript(source).replace(/(from\s+["'][.][^"']*?)\.ts(["'])/g, "$1.js$2")
    const prettierConfig = (await prettier.resolveConfig(path.resolve(outputPath))) || {}
    code = await prettier.format(code, { parser: "babel", ...prettierConfig })
  } catch (err) {
    throw new Error(`Transpiling failed: ${messages.displayPath(file)}`, { cause: err })
  }

  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true })
  await fs.promises.writeFile(outputPath, code, "utf-8")
}

export const transpileTsFiles = async (files: string[], config: UNBUNDLE_CONFIG) => {
  const tsFiles = files.filter((f) => {
    if (path.extname(f) === ".ts") return true
    console.warn("transpileTsFiles: skipping non-.ts file:", f)
    return false
  })

  for (const f of tsFiles) {
    logTag("Transpile", path.relative(config.srcFolder, f))
  }

  await Promise.all(tsFiles.map((f) => transpileTsFile(f, config)))
}
