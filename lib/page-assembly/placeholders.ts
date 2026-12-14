import path from "node:path"
import fs from "node:fs"
import esbuild from "esbuild"
import type { Metadata } from "../types"
import { html } from "../client/tags"
import { CONFIG } from "../config"
import * as importMapUtils from "../utils/import-map"
import { escapeHtml } from "../utils/html"
import * as messages from "../utils/messages"
import type { CheckedPage, PageResult, ResolvedPageOptions } from "./types"

type Fill = () => Promise<PageResult>

const tagFor = (name: string) => {
  if (name === "title") return "{{title}}"
  return `<!-- {{${name}}} -->`
}

const PRODUCTION_ONLY_START = "production-only:start"
const PRODUCTION_ONLY_END = "production-only:end"

export const METADATA_KEYS = [
  "title",
  "description",
  "theme-color",
  "color-scheme",
  "manifest",
  "icon",
] as const satisfies (keyof Metadata)[]
type MetadataKey = (typeof METADATA_KEYS)[number]
const isMetadataKey = (key: string): key is MetadataKey =>
  (METADATA_KEYS as readonly string[]).includes(key)

const compileSyncScript = async (filePath: string) => {
  const result = await esbuild.build({
    entryPoints: [filePath],
    logLevel: "warning",
    format: "esm",
    target: "esnext",
    platform: "browser",
    write: false,
    bundle: false,
    minify: false,
    charset: "utf8",
  })

  return `<script>(() => {\n${result.outputFiles[0]?.text ?? ""}\n})()</script>`
}

const fillTitle = async (page: Pick<CheckedPage, "title">): Promise<PageResult> => ({
  html: escapeHtml(String(page.title)),
})

const fillSyncScripts = async (
  page: Pick<CheckedPage, "layoutDir" | "pageDir">,
): Promise<PageResult> => {
  let syncScriptsHtml = ""
  for (const dir of [page.layoutDir, page.pageDir]) {
    const syncPath = path.join(dir, "sync.ts")
    if (!fs.existsSync(syncPath)) continue
    try {
      syncScriptsHtml += await compileSyncScript(syncPath)
    } catch (err) {
      return { error: `Failed to compile ${messages.displayPath(syncPath)}: ${err}` }
    }
  }
  return { html: syncScriptsHtml }
}

const fillStyles = async (
  page: Pick<CheckedPage, "layoutDir" | "layoutUrl" | "pageDir" | "pageUrl">,
): Promise<PageResult> => {
  const layoutUrl = escapeHtml(page.layoutUrl)
  const pageUrl = escapeHtml(page.pageUrl)

  let stylesHtml = ""
  if (fs.existsSync(path.join(page.layoutDir, "styles.css"))) {
    stylesHtml += html`<link rel="stylesheet" href="${layoutUrl}/styles.css" />`
  }
  if (fs.existsSync(path.join(page.pageDir, "styles.css"))) {
    stylesHtml += html`<link rel="stylesheet" href="${pageUrl}/styles.css" />`
  }
  return { html: stylesHtml }
}

const fillScripts = async (
  page: Pick<CheckedPage, "layoutDir" | "layoutUrl" | "pageUrl">,
  appendScripts: string,
): Promise<PageResult> => {
  const layoutUrl = escapeHtml(page.layoutUrl)
  const pageUrl = escapeHtml(page.pageUrl)

  let importMap: Record<string, string> | null
  try {
    importMap = await importMapUtils.read(path.join(CONFIG.SRC_FOLDER, "import-map.json"))
  } catch (err) {
    return { error: (err as Error).message }
  }

  let scriptsHtml = ""

  if (importMap) {
    if (CONFIG.BASE_URL !== "/") {
      importMap = importMapUtils.prefixRelativePaths(importMap, CONFIG.BASE_URL)
    }
    const importMapJson = JSON.stringify(importMap).replaceAll("<", "\\u003c")

    scriptsHtml += html`<script type="importmap">
      {
        "imports": ${importMapJson}
      }
    </script>`
  }

  if (fs.existsSync(path.join(page.layoutDir, "global.ts"))) {
    scriptsHtml += html`<script type="module" src="${layoutUrl}/global.js"></script>`
  }

  scriptsHtml += html`<script type="module" src="${pageUrl}/index.js"></script>`

  scriptsHtml += appendScripts

  return { html: scriptsHtml }
}

const fillMetadata = async (page: Pick<CheckedPage, "metadata">): Promise<PageResult> => {
  const metaTags: string[] = []
  for (const [key, value] of Object.entries(page.metadata)) {
    if (!value || !isMetadataKey(key)) continue

    switch (key) {
      case "title":
        // filled in its own step; listed to keep the switch exhaustive
        break
      case "theme-color":
      case "color-scheme":
      case "description":
        metaTags.push(html`<meta name="${key}" content="${escapeHtml(value)}" />`)
        break
      case "manifest":
        metaTags.push(html`<link rel="manifest" href="${escapeHtml(value)}" />`)
        break
      case "icon":
        metaTags.push(html`<link rel="icon" href="${escapeHtml(value)}" type="image/png" />`)
        break
      default:
        key satisfies never
    }
  }

  return { html: metaTags.join("\n") }
}

const fillContent = async (
  page: Pick<CheckedPage, "content" | "modulePath">,
): Promise<PageResult> => {
  const content = page.content
  let contentHtml: unknown
  try {
    contentHtml = content()
  } catch (err) {
    return {
      error: `Calling content() failed: ${messages.displayPath(page.modulePath)}\n${messages.errorDetails(err)}`,
    }
  }
  if (typeof contentHtml !== "string") {
    if (contentHtml instanceof Promise) contentHtml.catch(() => {})
    return {
      error: `content() returned ${messages.describe(contentHtml)}, not a string: ${messages.displayPath(page.modulePath)}`,
    }
  }
  return { html: contentHtml }
}

export const fillPlaceholders = async (
  layoutFile: string,
  page: CheckedPage,
  options: ResolvedPageOptions,
): Promise<PageResult> => {
  const fills: Partial<Record<string, Fill>> = {
    title: () => fillTitle(page),
    "sync-scripts": () => fillSyncScripts(page),
    styles: () => fillStyles(page),
    scripts: () => fillScripts(page, options.append.scripts),
    metadata: () => fillMetadata(page),
    content: () => fillContent(page),
  }

  let layoutHtml = layoutFile

  if (options.mode !== "production") {
    const productionOnlyBlock = new RegExp(
      `${RegExp.escape(tagFor(PRODUCTION_ONLY_START))}[\\s\\S]*?${RegExp.escape(tagFor(PRODUCTION_ONLY_END))}`,
      "g",
    )
    layoutHtml = layoutHtml.replace(productionOnlyBlock, "")
  }

  const nameOfTag = new Map<string, string>()
  for (const name of [...Object.keys(fills), PRODUCTION_ONLY_START, PRODUCTION_ONLY_END]) {
    nameOfTag.set(tagFor(name), name)
  }
  const knownTag = new RegExp([...nameOfTag.keys()].map(RegExp.escape).join("|"), "g")

  const filled = new Map<string, string>()
  for (const [tag] of layoutHtml.matchAll(knownTag)) {
    const name = nameOfTag.get(tag) ?? ""
    const fill = fills[name]
    if (!fill || filled.has(name)) continue
    const result = await fill()
    if ("error" in result) return result
    filled.set(name, result.html)
  }

  return {
    html: layoutHtml.replace(knownTag, (tag) => filled.get(nameOfTag.get(tag) ?? "") ?? ""),
  }
}
