import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"
import esbuild from "esbuild"
import { isRecord } from "../utils/functions"
import * as importMapUtils from "../utils/import-map"
import { LAYOUTS_FOLDER_NAME, PAGES_FOLDER_NAME } from "../config"
import * as messages from "../utils/messages"
import type { CompiledScript, LoadedPage, Site } from "./types"

const importModule = async (
  filePath: string,
  cacheBuster: string,
): Promise<Record<string, unknown> | null> => {
  if (!fs.existsSync(filePath)) return null
  return import(pathToFileURL(filePath).href + cacheBuster)
}

const compileSyncScript = async (dir: string): Promise<CompiledScript | null> => {
  const syncPath = path.join(dir, "sync.ts")
  if (!fs.existsSync(syncPath)) return null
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
    return { error: `Failed to compile ${messages.displayPath(syncPath)}: ${err}` }
  }
}

const readImportMap = async (srcFolder: string): Promise<LoadedPage["importMap"]> => {
  try {
    return { value: await importMapUtils.read(path.join(srcFolder, "import-map.json")) }
  } catch (err) {
    return { error: (err as Error).message }
  }
}

export const loadPage = async (
  pageName: string,
  site: Site,
): Promise<LoadedPage | { error: string }> => {
  const fail = (error: string) => ({ error })
  const cacheBuster = `?t=${Date.now()}`

  const siteMetadataPath = path.resolve(site.srcFolder, "metadata.ts")
  let siteMetadata: Record<string, unknown> | null
  try {
    siteMetadata = await importModule(siteMetadataPath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(siteMetadataPath)}: ${err}`)
  }

  const pageDir = path.resolve(site.srcFolder, PAGES_FOLDER_NAME, pageName)
  const modulePath = path.join(pageDir, "index.ts")
  let module: Record<string, unknown> | null
  try {
    module = await importModule(modulePath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(modulePath)}: ${err}`)
  }
  if (module == null) {
    return fail(`Can't access module: ${messages.displayPath(modulePath)}`)
  }

  const config = module.config
  if (config != null && !isRecord(config)) {
    return fail(
      `config export is ${messages.describe(config)}, not an object: ${messages.displayPath(modulePath)}`,
    )
  }
  const layout = config?.layout
  if (layout != null && typeof layout !== "string") {
    return fail(
      `layout is ${messages.describe(layout)}, not a string: ${messages.displayPath(modulePath)}`,
    )
  }

  const layoutName = layout ?? "main"
  const layoutDir = path.resolve(site.srcFolder, LAYOUTS_FOLDER_NAME, layoutName)
  const layoutPath = path.join(layoutDir, "layout.html")
  const layoutMetadataPath = path.join(layoutDir, "metadata.ts")

  if (!fs.existsSync(layoutPath)) {
    return fail(`Can't access layout: ${messages.displayPath(layoutPath)}`)
  }

  let layoutMetadata: Record<string, unknown> | null
  try {
    layoutMetadata = await importModule(layoutMetadataPath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(layoutMetadataPath)}: ${err}`)
  }

  return {
    module,
    source: messages.displayPath(modulePath),
    url: `${site.baseUrl}${PAGES_FOLDER_NAME}/${pageName}`,
    hasStyles: fs.existsSync(path.join(pageDir, "styles.css")),
    syncScript: await compileSyncScript(pageDir),
    layout: {
      file: await fs.promises.readFile(layoutPath, "utf-8"),
      source: messages.displayPath(layoutPath),
      url: `${site.baseUrl}${LAYOUTS_FOLDER_NAME}/${layoutName}`,
      metadata: {
        value: layoutMetadata?.metadata,
        source: messages.displayPath(layoutMetadataPath),
      },
      hasStyles: fs.existsSync(path.join(layoutDir, "styles.css")),
      hasGlobalScript: fs.existsSync(path.join(layoutDir, "global.ts")),
      syncScript: await compileSyncScript(layoutDir),
    },
    siteMetadata: {
      value: siteMetadata?.metadata,
      source: messages.displayPath(siteMetadataPath),
    },
    importMap: await readImportMap(site.srcFolder),
    baseUrl: site.baseUrl,
  }
}
