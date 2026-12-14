import type { Metadata } from "../types"

export type PageResult = { html: string } | { error: string }

export type Mode = "development" | "production"

export type PageOptions = {
  mode: Mode
  append?: { scripts?: string }
}

export type ResolvedPageOptions = {
  mode: Mode
  append: { scripts: string }
}

export type CheckedPage = {
  title: string | undefined
  metadata: Metadata
  content: () => unknown
  modulePath: string
  pageDir: string
  pageUrl: string
  layoutDir: string
  layoutUrl: string
  layoutPath: string
}
