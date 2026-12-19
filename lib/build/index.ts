#!/usr/bin/env node

import fs from "node:fs"
import { producePage } from "../page-assembly"
import { prepareDist } from "../transpile"
import { cantListPagesMessage, getPages, pagesFolder } from "../utils/lib"
import { folderExists, remakeDir } from "../utils/fs"
import { loadConfig } from "../config"

process.env.NODE_ENV ??= "production"

const config = await loadConfig()

const noPagesFolder = !folderExists(pagesFolder(config.srcFolder))
if (noPagesFolder) {
  console.error(cantListPagesMessage(config.srcFolder))
  process.exit(1)
}

const pages = getPages(config.srcFolder)
const site = { srcFolder: config.srcFolder, baseUrl: config.baseUrl }

const build = async () => {
  console.log("Starting build process...")

  await fs.promises.rm(config.outDir, { recursive: true, force: true })
  await fs.promises.mkdir(config.outDir, { recursive: true })
  await remakeDir(config.distFolder)

  try {
    await prepareDist(config)
  } catch (err) {
    console.error("Error preparing dist:", err)
    process.exit(1)
  }

  if (fs.existsSync(config.publicFolder)) {
    await fs.promises.cp(config.publicFolder, config.outDir, { recursive: true })
  }
  await fs.promises.cp(config.distFolder, config.outDir, { recursive: true })

  const failed: string[] = []
  for (const pageName of pages) {
    const page = await producePage(pageName, site, { mode: "production" })
    if ("error" in page) {
      console.error(`Failed: ${pageName}: ${page.error}`)
      failed.push(pageName)
      continue
    }
    let fileName = pageName
    if (pageName === "home") {
      fileName = "index"
    }
    const outputFile = `${config.outDir}/${fileName}.html`
    await fs.promises.writeFile(outputFile, page.html, "utf-8")
    console.log(`Generated: ${outputFile}`)
  }

  if (failed.length > 0) {
    console.error(`${failed.length} of ${pages.length} pages failed: ${failed.join(", ")}`)
    process.exit(1)
  }

  console.log("Build completed successfully!")
}

build().catch((err) => {
  console.error(err)
  process.exit(1)
})
