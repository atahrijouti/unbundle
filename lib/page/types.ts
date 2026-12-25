import type { Metadata } from "../types"

export type PageResult = { html: string } | { error: string }

export type Mode = "development" | "production"

export type Options = {
  mode: Mode
  append?: { scripts?: string }
}

export type ResolvedOptions = {
  mode: Mode
  append: { scripts: string }
}

export type LoadedPage = {
  module: Record<string, unknown>
  displayPath: string
  url: string
  hasStyles: boolean
  syncScript: string | null
  layout: {
    html: string
    filePath: string
    displayPath: string
    url: string
    metadata: { value: unknown; displayPath: string }
    hasStyles: boolean
    hasGlobalScript: boolean
    syncScript: string | null
  }
  siteMetadata: { value: unknown; displayPath: string }
  importMap: Record<string, string> | null
  baseUrl: string
}

export type Page = {
  metadata: Partial<Metadata>
  content: () => unknown
  displayPath: string
  url: string
  hasStyles: boolean
  syncScript: string | null
  layout: Omit<LoadedPage["layout"], "metadata" | "filePath">
  importMap: LoadedPage["importMap"]
  baseUrl: string
}
