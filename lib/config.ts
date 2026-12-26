import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"
import { esbuildTransform } from "./transform/esbuild"

export const PAGES_FOLDER_NAME = "site"
export const LAYOUTS_FOLDER_NAME = "layouts"

export type Transformer = (code: string, filePath: string) => string | Promise<string>
export type Formatter = (code: string, filePath: string) => string | Promise<string>

export type UNBUNDLE_CONFIG = {
  baseUrl: string
  srcFolder: string
  outDir: string
  distFolder: string
  publicFolder: string
  port: number
  host: string | undefined
  transform: Transformer
  format: Formatter
}

const DEFAULTS: UNBUNDLE_CONFIG = {
  baseUrl: "/",
  srcFolder: "src",
  outDir: "out",
  distFolder: "dist",
  publicFolder: "public",
  port: 3000,
  host: undefined,
  transform: esbuildTransform,
  format: (code) => code,
}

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
