import fs from "node:fs"
import path from "node:path"
import { CONFIG } from "../config"
import { displayPath } from "./messages"

export const SERVED_MIME_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
}

export const PAGES_FOLDER_NAME = "app"
export const LAYOUTS_FOLDER_NAME = "layouts"

export const pagesFolder = () => path.join(CONFIG.SRC_FOLDER, PAGES_FOLDER_NAME)

export const layoutsFolder = () => path.join(CONFIG.SRC_FOLDER, LAYOUTS_FOLDER_NAME)

export const cantListPagesMessage = () => `Can't list pages: ${displayPath(pagesFolder())}`

export const getPages = () => {
  return fs
    .readdirSync(pagesFolder())
    .filter((name) => fs.statSync(path.join(pagesFolder(), name)).isDirectory())
}
