import prettier from "prettier"
import type { UNBUNDLE_CONFIG } from "../config"
import { isRecord } from "../utils/functions"
import { failureMessage } from "../utils/errors"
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
    return { error: failureMessage("Loading the page", pageName, err) }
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
    return { error: failureMessage("Assembling the page", loadedPage.displayPath, err) }
  }

  try {
    return { html: await prettier.format(html, { parser: "html" }) }
  } catch (err) {
    return {
      error: failureMessage(
        "Formatting the HTML with Prettier",
        resolvedPage.layout.displayPath,
        err,
      ),
    }
  }
}

const resolvePage = (loadedPage: LoadedPage): ResolvedPage | { error: string } => {
  const fail = (error: string) => ({ error })
  const { siteMetadata, layout } = loadedPage

  if (siteMetadata.value == null) {
    return fail(`Missing metadata export: ${siteMetadata.displayPath}`)
  }
  if (!isRecord(siteMetadata.value)) {
    return fail(
      `metadata export is ${messages.describe(siteMetadata.value)}, not an object: ${siteMetadata.displayPath}`,
    )
  }

  const { content, metadata: pageMetadata } = loadedPage.module
  if (content == null) {
    return fail(`Missing content export: ${loadedPage.displayPath}`)
  }
  if (typeof content !== "function") {
    return fail(
      `content export is ${messages.describe(content)}, not a function: ${loadedPage.displayPath}`,
    )
  }
  if (pageMetadata != null && !isRecord(pageMetadata)) {
    return fail(
      `metadata export is ${messages.describe(pageMetadata)}, not an object: ${loadedPage.displayPath}`,
    )
  }

  if (layout.metadata.value != null && !isRecord(layout.metadata.value)) {
    return fail(
      `metadata export is ${messages.describe(layout.metadata.value)}, not an object: ${layout.metadata.displayPath}`,
    )
  }

  const mergedMetadata = mergeMetadata([
    { metadata: siteMetadata.value, displayPath: siteMetadata.displayPath },
    { metadata: layout.metadata.value, displayPath: layout.metadata.displayPath },
    { metadata: pageMetadata, displayPath: loadedPage.displayPath },
  ])
  if ("error" in mergedMetadata) return mergedMetadata

  return {
    metadata: mergedMetadata.metadata,
    content: content as () => unknown,
    displayPath: loadedPage.displayPath,
    url: loadedPage.url,
    hasStyles: loadedPage.hasStyles,
    syncScript: loadedPage.syncScript,
    layout: {
      html: layout.html,
      displayPath: layout.displayPath,
      url: layout.url,
      hasStyles: layout.hasStyles,
      hasGlobalScript: layout.hasGlobalScript,
      syncScript: layout.syncScript,
    },
    importMap: loadedPage.importMap,
    baseUrl: loadedPage.baseUrl,
  }
}
