import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"
import { esbuildTransform } from "./transform/esbuild"
import { prettierFormat } from "./format/prettier"

export const PAGES_FOLDER_NAME = "site"
export const LAYOUTS_FOLDER_NAME = "layouts"

export type Transform = (code: string, filePath: string) => string | Promise<string>
export type Format = (code: string, filePath: string) => string | Promise<string>

const DEFAULTS = {
  baseUrl: "/",
  srcFolder: "src",
  outDir: "out",
  distFolder: "dist",
  publicFolder: "public",
  port: 3000,
  host: undefined as string | undefined,
  transform: esbuildTransform as Transform,
  format: prettierFormat as Format,
}

export type UNBUNDLE_CONFIG = typeof DEFAULTS

export const loadConfig = async (): Promise<UNBUNDLE_CONFIG> => {
  let siteConfig = {}
  if (fs.existsSync("./unbundle.config.js")) {
    siteConfig = (await import(pathToFileURL(path.resolve("./unbundle.config.js")).href)).default
  }
  if (siteConfig == null || typeof siteConfig !== "object") return { ...DEFAULTS }

  const config = { ...DEFAULTS, ...siteConfig }
  if (!config.baseUrl?.endsWith("/")) {
    config.baseUrl += "/"
  }
  return config
}
