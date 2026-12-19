import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"
import prettier from "prettier"
import type { Metadata, Module } from "../types"
import { CONFIG } from "../config"
import { isRecord } from "../utils/functions"
import { LAYOUTS_FOLDER_NAME, PAGES_FOLDER_NAME, layoutsFolder, pagesFolder } from "../utils/lib"
import * as messages from "../utils/messages"
import { METADATA_KEYS, fillPlaceholders } from "./placeholders"
import type { CheckedPage, Mode, PageOptions, PageResult, ResolvedPageOptions } from "./types"

export type { PageOptions, PageResult }

const MODES: ReadonlySet<Mode> = new Set(["development", "production"])

const PAGE_OPTION_DEFAULTS = {
  append: { scripts: "" },
}

const resolveOptions = (options: PageOptions): ResolvedPageOptions | { error: string } => {
  if (!MODES.has(options.mode)) {
    let shownMode = messages.describe(options.mode)
    if (typeof options.mode === "string") shownMode = `"${options.mode}"`
    return { error: `mode is ${shownMode}, not one of: ${[...MODES].join(", ")}` }
  }
  return {
    mode: options.mode,
    append: { scripts: options.append?.scripts ?? PAGE_OPTION_DEFAULTS.append.scripts },
  }
}

const importModule = async <T>(filePath: string, cacheBuster: string): Promise<T | null> => {
  if (!fs.existsSync(filePath)) return null
  return import(pathToFileURL(filePath).href + cacheBuster)
}

export const assemblePage = async (pageName: string, options: PageOptions): Promise<PageResult> => {
  const unexpected = (err: unknown) => ({
    error: `Unexpected error while assembling the page: ${messages.errorDetails(err)}`,
  })

  const resolvedOptions = resolveOptions(options)
  if ("error" in resolvedOptions) return resolvedOptions

  let page: CheckedPage
  let layoutFile: string
  try {
    const checked = await checkPage(pageName)
    if ("error" in checked) return checked
    page = checked
    layoutFile = await fs.promises.readFile(page.layoutPath, "utf-8")
  } catch (err) {
    return unexpected(err)
  }

  let html: string
  try {
    const filled = await fillPlaceholders(layoutFile, page, resolvedOptions)
    if ("error" in filled) return filled
    html = filled.html
  } catch (err) {
    return unexpected(err)
  }

  try {
    return { html: await prettier.format(html, { parser: "html" }) }
  } catch (err) {
    return {
      error: `Formatting the HTML with Prettier failed: ${messages.displayPath(page.layoutPath)}\n${messages.errorDetails(err)}`,
    }
  }
}

const checkPage = async (pageName: string): Promise<CheckedPage | { error: string }> => {
  const fail = (error: string) => ({ error })
  const cacheBuster = `?t=${Date.now()}`

  const pageDir = path.resolve(pagesFolder(), pageName)
  const modulePath = path.join(pageDir, "index.ts")
  const siteMetadataPath = path.resolve(CONFIG.SRC_FOLDER, "metadata.ts")

  let siteMetadata: { metadata?: unknown } | null
  try {
    siteMetadata = await importModule(siteMetadataPath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(siteMetadataPath)}: ${err}`)
  }
  if (siteMetadata?.metadata == null) {
    return fail(`Missing metadata export: ${messages.displayPath(siteMetadataPath)}`)
  }
  if (!isRecord(siteMetadata.metadata)) {
    return fail(
      `metadata export is ${messages.describe(siteMetadata.metadata)}, not an object: ${messages.displayPath(siteMetadataPath)}`,
    )
  }

  let module: Record<string, unknown> | null
  try {
    module = await importModule(modulePath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(modulePath)}: ${err}`)
  }
  if (module == null) {
    return fail(`Can't access module: ${messages.displayPath(modulePath)}`)
  }
  if (module.content == null) {
    return fail(`Missing content export: ${messages.displayPath(modulePath)}`)
  }
  const content = module.content
  if (typeof content !== "function") {
    return fail(
      `content export is ${messages.describe(content)}, not a function: ${messages.displayPath(modulePath)}`,
    )
  }
  if (module.metadata != null && !isRecord(module.metadata)) {
    return fail(
      `metadata export is ${messages.describe(module.metadata)}, not an object: ${messages.displayPath(modulePath)}`,
    )
  }

  const layoutName = (module.config as Module["config"])?.layout ?? "main"
  const layoutDir = path.resolve(layoutsFolder(), layoutName)
  const layoutPath = path.join(layoutDir, "layout.html")
  const layoutMetadataPath = path.join(layoutDir, "metadata.ts")

  if (!fs.existsSync(layoutPath)) {
    return fail(`Can't access layout: ${messages.displayPath(layoutPath)}`)
  }

  let layoutMetadata: { metadata?: unknown } | null
  try {
    layoutMetadata = await importModule(layoutMetadataPath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(layoutMetadataPath)}: ${err}`)
  }
  if (layoutMetadata?.metadata != null && !isRecord(layoutMetadata.metadata)) {
    return fail(
      `metadata export is ${messages.describe(layoutMetadata.metadata)}, not an object: ${messages.displayPath(layoutMetadataPath)}`,
    )
  }

  const metadata: Record<string, unknown> = {}
  const sources: Record<string, string> = {}
  const levels = [
    { metadata: siteMetadata.metadata, displayPath: messages.displayPath(siteMetadataPath) },
    { metadata: layoutMetadata?.metadata, displayPath: messages.displayPath(layoutMetadataPath) },
    { metadata: module.metadata, displayPath: messages.displayPath(modulePath) },
  ]
  for (const level of levels) {
    if (!isRecord(level.metadata)) continue
    for (const [key, value] of Object.entries(level.metadata)) {
      metadata[key] = value
      sources[key] = level.displayPath
    }
  }

  const title = metadata.title
  if (title !== undefined && typeof title !== "string") {
    return fail(`title is ${messages.describe(title)}, not a string: ${sources.title}`)
  }
  for (const key of METADATA_KEYS) {
    if (key === "title") continue
    const value = metadata[key]
    if (value && typeof value !== "string") {
      return fail(`"${key}" is ${messages.describe(value)}, not a string: ${sources[key]}`)
    }
  }

  return {
    title,
    metadata: metadata as Metadata,
    content: content as () => unknown,
    modulePath,
    pageDir,
    pageUrl: `${CONFIG.BASE_URL}${PAGES_FOLDER_NAME}/${pageName}`,
    layoutDir,
    layoutUrl: `${CONFIG.BASE_URL}${LAYOUTS_FOLDER_NAME}/${layoutName}`,
    layoutPath,
  }
}
