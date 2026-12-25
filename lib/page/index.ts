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
  siteConfig: Pick<UNBUNDLE_CONFIG, "srcFolder" | "baseUrl" | "transform">
  options: Options
}): Promise<PageResult> => {
  let loadedPage: LoadedPage | { error: string }
  try {
    loadedPage = await loadPage(pageName, siteConfig)
  } catch (err) {
    return { error: messages.failureMessage("Loading the page", pageName, err) }
  }
  if ("error" in loadedPage) return loadedPage
  return assemblePage(loadedPage, options)
}
