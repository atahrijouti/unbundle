import prettier from "prettier"
import type { UNBUNDLE_CONFIG } from "../config"
import { isRecord } from "../utils/functions"
import { failureMessage, typeMessage, valueMessage } from "../utils/errors"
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
    const expected = `one of: ${[...MODES].join(", ")}`
    if (typeof options.mode === "string") {
      return { error: valueMessage("mode", options.mode, expected) }
    }
    return { error: typeMessage("mode", options.mode, expected) }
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
      typeMessage("metadata export", siteMetadata.value, "an object", siteMetadata.displayPath),
    )
  }

  const { content, metadata: pageMetadata } = loadedPage.module
  if (content == null) {
    return fail(`Missing content export: ${loadedPage.displayPath}`)
  }
  if (typeof content !== "function") {
    return fail(typeMessage("content export", content, "a function", loadedPage.displayPath))
  }
  if (pageMetadata != null && !isRecord(pageMetadata)) {
    return fail(typeMessage("metadata export", pageMetadata, "an object", loadedPage.displayPath))
  }

  if (layout.metadata.value != null && !isRecord(layout.metadata.value)) {
    return fail(
      typeMessage(
        "metadata export",
        layout.metadata.value,
        "an object",
        layout.metadata.displayPath,
      ),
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
