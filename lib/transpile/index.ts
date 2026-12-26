import fs from "node:fs"
import path from "node:path"
import { copyKeepingStructure, listAllFiles } from "../utils/fs"
import type { UNBUNDLE_CONFIG } from "../config"
import { logTag } from "../utils/functions"
import * as importMapUtils from "../utils/import-map"
import { pagesFolder } from "../utils/lib"
import * as messages from "../utils/messages"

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
  const throwAs = (action: string) => (err: unknown) => {
    throw new Error(messages.failureMessage(action, messages.displayPath(file), err), {
      cause: err,
    })
  }

  const code = await fs.promises.readFile(file, "utf-8")
  let browserCode = await Promise.try(() => config.transform(code, file)).catch(
    throwAs("Transforming"),
  )
  if (isPageModule(file, config) && code.includes("export const ready")) {
    browserCode += `\ndocument.addEventListener("DOMContentLoaded", ready);\n`
  }

  const withJsImports = browserCode.replace(/(from\s+["'][.][^"']*?)\.ts(["'])/g, "$1.js$2")

  const outputPath = path.resolve(
    config.distFolder,
    path.relative(config.srcFolder, file).replace(/\.ts$/, ".js"),
  )
  const formatted = await Promise.try(() => config.format(withJsImports, file)).catch(
    throwAs("Formatting"),
  )

  await fs.promises.mkdir(path.dirname(outputPath), { recursive: true })
  await fs.promises.writeFile(outputPath, formatted, "utf-8")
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
