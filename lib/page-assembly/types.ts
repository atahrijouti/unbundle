import type { Metadata } from "../types"

export type PageResult = { html: string } | { error: string }

export type Site = { srcFolder: string; baseUrl: string }

export type Mode = "development" | "production"

export type PageOptions = {
  mode: Mode
  append?: { scripts?: string }
}

export type ResolvedPageOptions = {
  mode: Mode
  append: { scripts: string }
}

export type CompiledScript = { code: string } | { error: string }

export type LoadedPage = {
  module: Record<string, unknown>
  source: string
  url: string
  hasStyles: boolean
  syncScript: CompiledScript | null
  layout: {
    file: string
    source: string
    url: string
    metadata: { value: unknown; source: string }
    hasStyles: boolean
    hasGlobalScript: boolean
    syncScript: CompiledScript | null
  }
  siteMetadata: { value: unknown; source: string }
  importMap: { value: Record<string, string> | null } | { error: string }
  baseUrl: string
}

export type ResolvedPage = {
  metadata: Partial<Metadata>
  content: () => unknown
  source: string
  url: string
  hasStyles: boolean
  syncScript: CompiledScript | null
  layout: Omit<LoadedPage["layout"], "metadata">
  importMap: LoadedPage["importMap"]
  baseUrl: string
}
