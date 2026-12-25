import type { UNBUNDLE_CONFIG } from "../config"
import * as messages from "../utils/messages"
import { assemblePage } from "./assemble"
import { loadPage } from "./load"
import type { LoadedPage, Options, PageResult } from "./types"

export type { Options, PageResult }

export const producePage = async ({
  pageName,
  siteConfig,
  options,
}: {
  pageName: string
  siteConfig: UNBUNDLE_CONFIG
  options: Options
}): Promise<PageResult> => {
  let loadedPage: LoadedPage | { error: string }
  try {
    loadedPage = await loadPage(pageName, siteConfig)
  } catch (err) {
    return { error: messages.failureMessage("Loading the page", pageName, err) }
  }
  if ("error" in loadedPage) return loadedPage

  const assembledPage = await assemblePage(loadedPage, options)
  if ("error" in assembledPage) return assembledPage

  try {
    return { html: await siteConfig.format(assembledPage.html, loadedPage.layout.filePath) }
  } catch (err) {
    return {
      error: messages.failureMessage("Formatting the HTML", loadedPage.layout.displayPath, err),
    }
  }
}
