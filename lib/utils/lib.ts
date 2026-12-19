import fs from "node:fs"
import path from "node:path"
import { PAGES_FOLDER_NAME } from "../config"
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

export const pagesFolder = (srcFolder: string) => path.join(srcFolder, PAGES_FOLDER_NAME)

export const cantListPagesMessage = (srcFolder: string) =>
  `Can't list pages: ${displayPath(pagesFolder(srcFolder))}`

export const getPages = (srcFolder: string) => {
  return fs
    .readdirSync(pagesFolder(srcFolder))
    .filter((name) => fs.statSync(path.join(pagesFolder(srcFolder), name)).isDirectory())
}
