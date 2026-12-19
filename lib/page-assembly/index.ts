import prettier from "prettier"
import type { Metadata } from "../types"
import { isRecord } from "../utils/functions"
import * as messages from "../utils/messages"
import { loadPage } from "./load"
import { METADATA_KEYS, fillPlaceholders, isMetadataKey } from "./placeholders"
import type {
  LoadedPage,
  Mode,
  PageOptions,
  PageResult,
  ResolvedPage,
  ResolvedPageOptions,
  Site,
} from "./types"

export type { PageOptions, PageResult, Site }
export { loadPage }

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

export const producePage = async (
  pageName: string,
  site: Site,
  options: PageOptions,
): Promise<PageResult> => {
  const resolvedOptions = resolveOptions(options)
  if ("error" in resolvedOptions) return resolvedOptions

  let loaded: LoadedPage | { error: string }
  try {
    loaded = await loadPage(pageName, site)
  } catch (err) {
    return { error: `Unexpected error while loading the page: ${messages.errorDetails(err)}` }
  }
  if ("error" in loaded) return loaded
  return assemblePage(loaded, resolvedOptions)
}

export const assemblePage = async (
  loaded: LoadedPage,
  options: ResolvedPageOptions,
): Promise<PageResult> => {
  const page = resolvePage(loaded)
  if ("error" in page) return page

  let html: string
  try {
    const filled = await fillPlaceholders(page, options)
    if ("error" in filled) return filled
    html = filled.html
  } catch (err) {
    return { error: `Unexpected error while assembling the page: ${messages.errorDetails(err)}` }
  }

  try {
    return { html: await prettier.format(html, { parser: "html" }) }
  } catch (err) {
    return {
      error: `Formatting the HTML with Prettier failed: ${page.layout.source}\n${messages.errorDetails(err)}`,
    }
  }
}

const resolvePage = (loaded: LoadedPage): ResolvedPage | { error: string } => {
  const fail = (error: string) => ({ error })
  const { siteMetadata, layout } = loaded

  if (siteMetadata.value == null) {
    return fail(`Missing metadata export: ${siteMetadata.source}`)
  }
  if (!isRecord(siteMetadata.value)) {
    return fail(
      `metadata export is ${messages.describe(siteMetadata.value)}, not an object: ${siteMetadata.source}`,
    )
  }

  const { content, metadata: pageMetadata } = loaded.module
  if (content == null) {
    return fail(`Missing content export: ${loaded.source}`)
  }
  if (typeof content !== "function") {
    return fail(`content export is ${messages.describe(content)}, not a function: ${loaded.source}`)
  }
  if (pageMetadata != null && !isRecord(pageMetadata)) {
    return fail(
      `metadata export is ${messages.describe(pageMetadata)}, not an object: ${loaded.source}`,
    )
  }

  if (layout.metadata.value != null && !isRecord(layout.metadata.value)) {
    return fail(
      `metadata export is ${messages.describe(layout.metadata.value)}, not an object: ${layout.metadata.source}`,
    )
  }

  const metadata: Record<string, unknown> = {}
  const sources: Record<string, string> = {}
  const levels = [
    { metadata: siteMetadata.value, source: siteMetadata.source },
    { metadata: layout.metadata.value, source: layout.metadata.source },
    { metadata: pageMetadata, source: loaded.source },
  ]
  for (const level of levels) {
    if (!isRecord(level.metadata)) continue
    for (const [key, value] of Object.entries(level.metadata)) {
      metadata[key] = value
      sources[key] = level.source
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

  const resolvedMetadata: Partial<Metadata> = {}
  for (const [key, value] of Object.entries(metadata)) {
    if (isMetadataKey(key) && typeof value === "string") resolvedMetadata[key] = value
  }

  return {
    metadata: resolvedMetadata,
    content: content as () => unknown,
    source: loaded.source,
    url: loaded.url,
    hasStyles: loaded.hasStyles,
    syncScript: loaded.syncScript,
    layout: {
      file: layout.file,
      source: layout.source,
      url: layout.url,
      hasStyles: layout.hasStyles,
      hasGlobalScript: layout.hasGlobalScript,
      syncScript: layout.syncScript,
    },
    importMap: loaded.importMap,
    baseUrl: loaded.baseUrl,
  }
}
