import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"

export const PAGES_FOLDER_NAME = "app"
export const LAYOUTS_FOLDER_NAME = "layouts"

const SRC_FOLDER = "src"
const OUT_DIR = "out"
const DIST_FOLDER = "dist"
const PUBLIC_FOLDER = "public"

const DEFAULTS = {
  BASE_URL: "/",
  SRC_FOLDER,
  OUT_DIR,
  DIST_FOLDER,
  PUBLIC_FOLDER,
  PORT: 3000,
  HOST: undefined as string | undefined,
}

export type UNBUNDLE_CONFIG = typeof DEFAULTS

export const loadConfig = async (): Promise<UNBUNDLE_CONFIG> => {
  let appConfig = {}
  if (fs.existsSync("./unbundle.config.js")) {
    appConfig = (await import(pathToFileURL(path.resolve("./unbundle.config.js")).href)).default
  }
  if (appConfig == null || typeof appConfig !== "object") return { ...DEFAULTS }

  const config = { ...DEFAULTS, ...appConfig }
  if (!config.BASE_URL?.endsWith("/")) {
    config.BASE_URL += "/"
  }
  return config
}
