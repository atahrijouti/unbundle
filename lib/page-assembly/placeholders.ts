import type { Metadata } from "../types"
import { html } from "../client/tags"
import * as importMapUtils from "../utils/import-map"
import { escapeHtml } from "../utils/html"
import { failureMessage } from "../utils/errors"
import * as messages from "../utils/messages"
import type { PageResult, ResolvedPage, ResolvedOptions } from "./types"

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
export const isMetadataKey = (key: string): key is MetadataKey =>
  (METADATA_KEYS as readonly string[]).includes(key)

const fillTitle = async (page: Pick<ResolvedPage, "metadata">): Promise<PageResult> => ({
  html: escapeHtml(page.metadata.title ?? ""),
})

const fillSyncScripts = async (
  page: Pick<ResolvedPage, "layout" | "syncScript">,
): Promise<PageResult> => {
  let syncScriptsHtml = ""
  for (const syncScript of [page.layout.syncScript, page.syncScript]) {
    if (syncScript == null) continue
    syncScriptsHtml += `<script>(() => {\n${syncScript}\n})()</script>`
  }
  return { html: syncScriptsHtml }
}

const fillStyles = async (
  page: Pick<ResolvedPage, "layout" | "url" | "hasStyles">,
): Promise<PageResult> => {
  const layoutUrl = escapeHtml(page.layout.url)
  const pageUrl = escapeHtml(page.url)

  let stylesHtml = ""
  if (page.layout.hasStyles) {
    stylesHtml += html`<link rel="stylesheet" href="${layoutUrl}/styles.css" />`
  }
  if (page.hasStyles) {
    stylesHtml += html`<link rel="stylesheet" href="${pageUrl}/styles.css" />`
  }
  return { html: stylesHtml }
}

const fillScripts = async (
  page: Pick<ResolvedPage, "layout" | "url" | "importMap" | "baseUrl">,
  appendScripts: string,
): Promise<PageResult> => {
  const layoutUrl = escapeHtml(page.layout.url)
  const pageUrl = escapeHtml(page.url)

  let importMap = page.importMap

  let scriptsHtml = ""

  if (importMap) {
    if (page.baseUrl !== "/") {
      importMap = importMapUtils.prefixRelativePaths(importMap, page.baseUrl)
    }
    const importMapJson = JSON.stringify(importMap).replaceAll("<", "\\u003c")

    scriptsHtml += html`<script type="importmap">
      {
        "imports": ${importMapJson}
      }
    </script>`
  }

  if (page.layout.hasGlobalScript) {
    scriptsHtml += html`<script type="module" src="${layoutUrl}/global.js"></script>`
  }

  scriptsHtml += html`<script type="module" src="${pageUrl}/index.js"></script>`

  scriptsHtml += appendScripts

  return { html: scriptsHtml }
}

const fillMetadata = async (page: Pick<ResolvedPage, "metadata">): Promise<PageResult> => {
  const metaTags: string[] = []
  for (const [key, value] of Object.entries(page.metadata)) {
    if (value === undefined || !isMetadataKey(key)) continue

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
  page: Pick<ResolvedPage, "content" | "displayPath">,
): Promise<PageResult> => {
  const content = page.content
  let contentHtml: unknown
  try {
    contentHtml = content()
  } catch (err) {
    return {
      error: failureMessage("Calling content()", page.displayPath, err),
    }
  }
  if (typeof contentHtml !== "string") {
    if (contentHtml instanceof Promise) contentHtml.catch(() => {})
    return {
      error: `content() returned ${messages.describe(contentHtml)}, not a string: ${page.displayPath}`,
    }
  }
  return { html: contentHtml }
}

export const fillPlaceholders = async (
  page: ResolvedPage,
  options: ResolvedOptions,
): Promise<PageResult> => {
  const fills: Partial<Record<string, Fill>> = {
    title: () => fillTitle(page),
    "sync-scripts": () => fillSyncScripts(page),
    styles: () => fillStyles(page),
    scripts: () => fillScripts(page, options.append.scripts),
    metadata: () => fillMetadata(page),
    content: () => fillContent(page),
  }

  let layoutHtml = page.layout.html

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

  const htmlByName = new Map<string, string>()
  for (const [tag] of layoutHtml.matchAll(knownTag)) {
    const name = nameOfTag.get(tag) ?? ""
    const fill = fills[name]
    if (!fill || htmlByName.has(name)) continue
    const placeholderHtml = await fill()
    if ("error" in placeholderHtml) return placeholderHtml
    htmlByName.set(name, placeholderHtml.html)
  }

  return {
    html: layoutHtml.replace(knownTag, (tag) => htmlByName.get(nameOfTag.get(tag) ?? "") ?? ""),
  }
}
