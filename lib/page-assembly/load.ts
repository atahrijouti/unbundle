import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"
import esbuild from "esbuild"
import { isRecord } from "../utils/functions"
import * as importMapUtils from "../utils/import-map"
import { LAYOUTS_FOLDER_NAME, PAGES_FOLDER_NAME, type UNBUNDLE_CONFIG } from "../config"
import { failureMessage } from "../utils/errors"
import * as messages from "../utils/messages"
import type { LoadedPage } from "./types"

const importModule = async (
  filePath: string,
  cacheBuster: string,
): Promise<Record<string, unknown> | null> => {
  if (!fs.existsSync(filePath)) return null
  return import(pathToFileURL(filePath).href + cacheBuster)
}

const compileSyncScript = async (
  dir: string,
): Promise<{ code: string | null } | { error: string }> => {
  const syncPath = path.join(dir, "sync.ts")
  if (!fs.existsSync(syncPath)) return { code: null }
  try {
    const result = await esbuild.build({
      entryPoints: [syncPath],
      logLevel: "warning",
      format: "esm",
      target: "esnext",
      platform: "browser",
      write: false,
      bundle: false,
      minify: false,
      charset: "utf8",
    })
    return { code: result.outputFiles[0]?.text ?? "" }
  } catch (err) {
    return {
      error: failureMessage("Compiling", messages.displayPath(syncPath), err),
    }
  }
}

export const loadPage = async (
  pageName: string,
  siteConfig: Pick<UNBUNDLE_CONFIG, "srcFolder" | "baseUrl">,
): Promise<LoadedPage | { error: string }> => {
  const fail = (error: string) => ({ error })
  const cacheBuster = `?t=${Date.now()}`

  const siteMetadataPath = path.resolve(siteConfig.srcFolder, "metadata.ts")
  let siteMetadataModule: Record<string, unknown> | null
  try {
    siteMetadataModule = await importModule(siteMetadataPath, cacheBuster)
  } catch (err) {
    return fail(failureMessage("Loading", messages.displayPath(siteMetadataPath), err))
  }
  if (siteMetadataModule == null) {
    return fail(`Missing site metadata file: ${messages.displayPath(siteMetadataPath)}`)
  }

  const pageDir = path.resolve(siteConfig.srcFolder, PAGES_FOLDER_NAME, pageName)
  const modulePath = path.join(pageDir, "index.ts")
  let pageModule: Record<string, unknown> | null
  try {
    pageModule = await importModule(modulePath, cacheBuster)
  } catch (err) {
    return fail(failureMessage("Loading", messages.displayPath(modulePath), err))
  }
  if (pageModule == null) {
    return fail(`Missing page file: ${messages.displayPath(modulePath)}`)
  }

  const pageConfig = pageModule.config
  if (pageConfig != null && !isRecord(pageConfig)) {
    return fail(
      `config export is ${messages.describe(pageConfig)}, not an object: ${messages.displayPath(modulePath)}`,
    )
  }
  const layout = pageConfig?.layout
  if (layout != null && typeof layout !== "string") {
    return fail(
      `config.layout is ${messages.describe(layout)}, not a string: ${messages.displayPath(modulePath)}`,
    )
  }

  const layoutName = layout ?? "main"
  if (layoutName !== path.basename(layoutName) || ["", ".", ".."].includes(layoutName)) {
    return fail(
      `config.layout is "${layoutName}", not a folder name: ${messages.displayPath(modulePath)}`,
    )
  }
  const layoutDir = path.resolve(siteConfig.srcFolder, LAYOUTS_FOLDER_NAME, layoutName)
  const layoutPath = path.join(layoutDir, "layout.html")
  const layoutMetadataPath = path.join(layoutDir, "metadata.ts")

  if (!fs.existsSync(layoutPath)) {
    return fail(`Missing layout file: ${messages.displayPath(layoutPath)}`)
  }

  let layoutMetadataModule: Record<string, unknown> | null
  try {
    layoutMetadataModule = await importModule(layoutMetadataPath, cacheBuster)
  } catch (err) {
    return fail(failureMessage("Loading", messages.displayPath(layoutMetadataPath), err))
  }

  const layoutSyncScript = await compileSyncScript(layoutDir)
  if ("error" in layoutSyncScript) return layoutSyncScript
  const pageSyncScript = await compileSyncScript(pageDir)
  if ("error" in pageSyncScript) return pageSyncScript

  let importMap: Record<string, string> | null
  try {
    importMap = await importMapUtils.read(path.join(siteConfig.srcFolder, "import-map.json"))
  } catch (err) {
    return fail((err as Error).message)
  }

  return {
    module: pageModule,
    displayPath: messages.displayPath(modulePath),
    url: `${siteConfig.baseUrl}${PAGES_FOLDER_NAME}/${pageName}`,
    hasStyles: fs.existsSync(path.join(pageDir, "styles.css")),
    syncScript: pageSyncScript.code,
    layout: {
      html: await fs.promises.readFile(layoutPath, "utf-8"),
      displayPath: messages.displayPath(layoutPath),
      url: `${siteConfig.baseUrl}${LAYOUTS_FOLDER_NAME}/${layoutName}`,
      metadata: {
        value: layoutMetadataModule?.metadata,
        displayPath: messages.displayPath(layoutMetadataPath),
      },
      hasStyles: fs.existsSync(path.join(layoutDir, "styles.css")),
      hasGlobalScript: fs.existsSync(path.join(layoutDir, "global.ts")),
      syncScript: layoutSyncScript.code,
    },
    siteMetadata: {
      value: siteMetadataModule.metadata,
      displayPath: messages.displayPath(siteMetadataPath),
    },
    importMap,
    baseUrl: siteConfig.baseUrl,
  }
}
