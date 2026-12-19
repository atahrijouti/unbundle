import prettier from "prettier"
import type { UNBUNDLE_CONFIG } from "../config"
import { isRecord } from "../utils/functions"
import * as messages from "../utils/messages"
import { loadPage } from "./load"
import { mergeMetadata } from "./metadata"
import { fillPlaceholders } from "./placeholders"
import type { LoadedPage, Mode, Options, PageResult, ResolvedPage, ResolvedOptions } from "./types"

export type { Options, PageResult }
export { loadPage }

const MODES: ReadonlySet<Mode> = new Set(["development", "production"])

const DEFAULTS = {
  append: { scripts: "" },
}

const resolveOptions = (options: Options): ResolvedOptions | { error: string } => {
  if (!MODES.has(options.mode)) {
    let shownMode = messages.describe(options.mode)
    if (typeof options.mode === "string") shownMode = `"${options.mode}"`
    return { error: `mode is ${shownMode}, not one of: ${[...MODES].join(", ")}` }
  }
  return {
    mode: options.mode,
    append: { scripts: options.append?.scripts ?? DEFAULTS.append.scripts },
  }
}

export const producePage = async ({
  pageName,
  siteConfig,
  options,
}: {
  pageName: string
  siteConfig: Pick<UNBUNDLE_CONFIG, "srcFolder" | "baseUrl">
  options: Options
}): Promise<PageResult> => {
  const resolvedOptions = resolveOptions(options)
  if ("error" in resolvedOptions) return resolvedOptions

  let loadedPage: LoadedPage | { error: string }
  try {
    loadedPage = await loadPage(pageName, siteConfig)
  } catch (err) {
    return { error: `Unexpected error while loading the page: ${messages.errorDetails(err)}` }
  }
  if ("error" in loadedPage) return loadedPage
  return assemblePage(loadedPage, resolvedOptions)
}

export const assemblePage = async (
  loadedPage: LoadedPage,
  options: ResolvedOptions,
): Promise<PageResult> => {
  const resolvedPage = resolvePage(loadedPage)
  if ("error" in resolvedPage) return resolvedPage

  let html: string
  try {
    const filledPage = await fillPlaceholders(resolvedPage, options)
    if ("error" in filledPage) return filledPage
    html = filledPage.html
  } catch (err) {
    return { error: `Unexpected error while assembling the page: ${messages.errorDetails(err)}` }
  }

  try {
    return { html: await prettier.format(html, { parser: "html" }) }
  } catch (err) {
    return {
      error: `Formatting the HTML with Prettier failed: ${resolvedPage.layout.source}\n${messages.errorDetails(err)}`,
    }
  }
}

const resolvePage = (loadedPage: LoadedPage): ResolvedPage | { error: string } => {
  const fail = (error: string) => ({ error })
  const { siteMetadata, layout } = loadedPage

  if (siteMetadata.value == null) {
    return fail(`Missing metadata export: ${siteMetadata.source}`)
  }
  if (!isRecord(siteMetadata.value)) {
    return fail(
      `metadata export is ${messages.describe(siteMetadata.value)}, not an object: ${siteMetadata.source}`,
    )
  }

  const { content, metadata: pageMetadata } = loadedPage.module
  if (content == null) {
    return fail(`Missing content export: ${loadedPage.source}`)
  }
  if (typeof content !== "function") {
    return fail(
      `content export is ${messages.describe(content)}, not a function: ${loadedPage.source}`,
    )
  }
  if (pageMetadata != null && !isRecord(pageMetadata)) {
    return fail(
      `metadata export is ${messages.describe(pageMetadata)}, not an object: ${loadedPage.source}`,
    )
  }

  if (layout.metadata.value != null && !isRecord(layout.metadata.value)) {
    return fail(
      `metadata export is ${messages.describe(layout.metadata.value)}, not an object: ${layout.metadata.source}`,
    )
  }

  const merged = mergeMetadata([
    { metadata: siteMetadata.value, source: siteMetadata.source },
    { metadata: layout.metadata.value, source: layout.metadata.source },
    { metadata: pageMetadata, source: loadedPage.source },
  ])
  if ("error" in merged) return merged

  return {
    metadata: merged.metadata,
    content: content as () => unknown,
    source: loadedPage.source,
    url: loadedPage.url,
    hasStyles: loadedPage.hasStyles,
    syncScript: loadedPage.syncScript,
    layout: {
      file: layout.file,
      source: layout.source,
      url: layout.url,
      hasStyles: layout.hasStyles,
      hasGlobalScript: layout.hasGlobalScript,
      syncScript: layout.syncScript,
    },
    importMap: loadedPage.importMap,
    baseUrl: loadedPage.baseUrl,
  }
}
