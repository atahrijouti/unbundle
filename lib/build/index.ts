#!/usr/bin/env node

import fs from "node:fs"
import { assemblePage } from "../page-assembly"
import { prepareDist } from "../transpile"
import { cantListPagesMessage, getPages, pagesFolder } from "../utils/lib"
import { folderExists, remakeDir } from "../utils/fs"
import { CONFIG } from "../config"

process.env.NODE_ENV ??= "production"

const noPagesFolder = !folderExists(pagesFolder())
if (noPagesFolder) {
  console.error(cantListPagesMessage())
  process.exit(1)
}

const pages = getPages()

const build = async () => {
  console.log("Starting build process...")

  await fs.promises.rm(CONFIG.OUT_DIR, { recursive: true, force: true })
  await fs.promises.mkdir(CONFIG.OUT_DIR, { recursive: true })
  await remakeDir(CONFIG.DIST_FOLDER)

  try {
    await prepareDist()
  } catch (err) {
    console.error("Error preparing dist:", err)
    process.exit(1)
  }

  if (fs.existsSync(CONFIG.PUBLIC_FOLDER)) {
    await fs.promises.cp(CONFIG.PUBLIC_FOLDER, CONFIG.OUT_DIR, { recursive: true })
  }
  await fs.promises.cp(CONFIG.DIST_FOLDER, CONFIG.OUT_DIR, { recursive: true })

  const failed: string[] = []
  for (const pageName of pages) {
    const page = await assemblePage(pageName, { mode: "production" })
    if ("error" in page) {
      console.error(`Failed: ${pageName}: ${page.error}`)
      failed.push(pageName)
      continue
    }
    let fileName = pageName
    if (pageName === "home") {
      fileName = "index"
    }
    const outputFile = `${CONFIG.OUT_DIR}/${fileName}.html`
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
