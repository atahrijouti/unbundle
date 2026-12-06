import path from "node:path"
import fs from "node:fs"
import { pathToFileURL } from "node:url"
import esbuild from "esbuild"
import prettier from "prettier"
import type { Metadata, Module } from "../types"
import { html } from "../client/tags"
import { CONFIG } from "./config"
import { readImportMap } from "./utils/import-map"
import { isRecord } from "./utils/functions"
import * as messages from "./utils/messages"

const HMR_STRING = `<script>
  {
    const ws = new WebSocket(location.origin.replace(/^http/, "ws"));
    ws.onmessage = function (event) {
        if (event.data === "reload") {
            console.log("File change detected, reloading page...");
            window.location.reload();
        }
    };
    ws.onerror = function (error) {
        console.error("WebSocket error:", error);
    };
    ws.onclose = function () {
        console.log("WebSocket connection closed");
        setTimeout(()=>{ window.location.reload(); }, 1000)
    };
  }
  </script>`

const METADATA_KEYS = [
  "title",
  "description",
  "theme-color",
  "color-scheme",
  "manifest",
  "icon",
] as const satisfies (keyof Metadata)[]
type MetadataKey = (typeof METADATA_KEYS)[number]
const isMetadataKey = (key: string): key is MetadataKey =>
  (METADATA_KEYS as readonly string[]).includes(key)

const assembleMetadata = (metadata: Metadata) => {
  const metaTags: string[] = []
  for (const [key, value] of Object.entries(metadata)) {
    if (!value || !isMetadataKey(key)) continue

    switch (key) {
      case "title":
        // filled in its own step; listed to keep the switch exhaustive
        break
      case "theme-color":
      case "color-scheme":
      case "description":
        // prettier-ignore
        metaTags.push(html`<meta name="${key}" content="${value.replaceAll('"', "&quot;").replaceAll("'", "&#39;")}" />`)
        break
      case "manifest":
        metaTags.push(html`<link rel="manifest" href="${value}" />`)
        break
      case "icon":
        metaTags.push(html`<link rel="icon" href="${value}" type="image/png" />`)
        break
      default:
        key satisfies never
    }
  }

  return metaTags.join("\n")
}

export type PageResult = { html: string } | { error: string }

export const errorPageHtml = (pageName: string, message: string) =>
  `<title>${pageName} - 500</title><pre>${messages.escapeHtml(message)}</pre>${HMR_STRING}`

const importModule = async <T>(filePath: string, cacheBuster: string): Promise<T | null> => {
  if (!fs.existsSync(filePath)) return null
  return import(pathToFileURL(filePath).href + cacheBuster)
}

const compileSyncScript = async (filePath: string) => {
  const result = await esbuild.build({
    entryPoints: [filePath],
    logLevel: "warning",
    format: "esm",
    target: "esnext",
    platform: "browser",
    write: false,
    bundle: false,
    minify: false,
    charset: "utf8",
  })

  return `<script>(() => {\n${result.outputFiles[0]?.text ?? ""}\n})()</script>`
}

export const producePage = async (pageName: string): Promise<PageResult> => {
  try {
    return await assemblePage(pageName)
  } catch (err) {
    return { error: `Unexpected error while producing the page: ${messages.errorDetails(err)}` }
  }
}

const assemblePage = async (pageName: string): Promise<PageResult> => {
  const fail = (error: string) => ({ error })
  const cacheBuster = process.env.NODE_ENV === "development" ? `?t=${Date.now()}` : ""

  const pageDir = path.resolve(`./src/app/${pageName}`)
  const modulePath = path.join(pageDir, "index.ts")
  const siteMetadataPath = path.resolve("./src/metadata.ts")

  let siteMetadata: { metadata?: unknown } | null
  try {
    siteMetadata = await importModule(siteMetadataPath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(siteMetadataPath)}: ${err}`)
  }
  if (siteMetadata?.metadata == null) {
    return fail(`Missing metadata export: ${messages.displayPath(siteMetadataPath)}`)
  }
  if (!isRecord(siteMetadata.metadata)) {
    return fail(
      `metadata export is ${messages.describe(siteMetadata.metadata)}, not an object: ${messages.displayPath(siteMetadataPath)}`,
    )
  }

  let module: Record<string, unknown> | null
  try {
    module = await importModule(modulePath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(modulePath)}: ${err}`)
  }
  if (module == null) {
    return fail(`Can't access module: ${messages.displayPath(modulePath)}`)
  }
  if (module.content == null) {
    return fail(`Missing content export: ${messages.displayPath(modulePath)}`)
  }
  const content = module.content
  if (typeof content !== "function") {
    return fail(
      `content export is ${messages.describe(content)}, not a function: ${messages.displayPath(modulePath)}`,
    )
  }
  if (module.metadata != null && !isRecord(module.metadata)) {
    return fail(
      `metadata export is ${messages.describe(module.metadata)}, not an object: ${messages.displayPath(modulePath)}`,
    )
  }

  const layoutName = (module.config as Module["config"])?.layout ?? "main"
  const layoutDir = path.resolve(`./src/layouts/${layoutName}`)
  const layoutPath = path.join(layoutDir, "layout.html")
  const layoutMetadataPath = path.join(layoutDir, "metadata.ts")

  if (!fs.existsSync(layoutPath)) {
    return fail(`Can't access layout: ${messages.displayPath(layoutPath)}`)
  }

  let layoutMetadata: { metadata?: unknown } | null
  try {
    layoutMetadata = await importModule(layoutMetadataPath, cacheBuster)
  } catch (err) {
    return fail(`Failed to load ${messages.displayPath(layoutMetadataPath)}: ${err}`)
  }
  if (layoutMetadata?.metadata != null && !isRecord(layoutMetadata.metadata)) {
    return fail(
      `metadata export is ${messages.describe(layoutMetadata.metadata)}, not an object: ${messages.displayPath(layoutMetadataPath)}`,
    )
  }

  let syncScriptsHtml = ""
  for (const dir of [layoutDir, pageDir]) {
    const syncPath = path.join(dir, "sync.ts")
    if (!fs.existsSync(syncPath)) continue
    try {
      syncScriptsHtml += await compileSyncScript(syncPath)
    } catch (err) {
      return fail(`Failed to compile ${messages.displayPath(syncPath)}: ${err}`)
    }
  }

  const metadata: Record<string, unknown> = {}
  const sources: Record<string, string> = {}
  const levels = [
    { metadata: siteMetadata.metadata, displayPath: messages.displayPath(siteMetadataPath) },
    { metadata: layoutMetadata?.metadata, displayPath: messages.displayPath(layoutMetadataPath) },
    { metadata: module.metadata, displayPath: messages.displayPath(modulePath) },
  ]
  for (const level of levels) {
    if (!isRecord(level.metadata)) continue
    for (const [key, value] of Object.entries(level.metadata)) {
      metadata[key] = value
      sources[key] = level.displayPath
    }
  }

  const title = metadata.title
  if (title !== undefined && typeof title !== "string" && typeof title !== "function") {
    return fail(
      `title is ${messages.describe(title)}, not a string or a function: ${sources.title}`,
    )
  }
  for (const key of METADATA_KEYS) {
    if (key === "title") continue
    const value = metadata[key]
    if (value && typeof value !== "string") {
      return fail(`"${key}" is ${messages.describe(value)}, not a string: ${sources[key]}`)
    }
  }

  let importMap: Record<string, string> | null
  try {
    importMap = await readImportMap("./src/import-map.json")
  } catch (err) {
    return fail((err as Error).message)
  }

  const layoutUrl = `${CONFIG.BASE_URL}layouts/${layoutName}`
  const pageUrl = `${CONFIG.BASE_URL}app/${pageName}`

  let stylesHtml = ""
  if (fs.existsSync(path.join(layoutDir, "styles.css"))) {
    stylesHtml += html`<link rel="stylesheet" href="${layoutUrl}/styles.css" />`
  }
  if (fs.existsSync(path.join(pageDir, "styles.css"))) {
    stylesHtml += html`<link rel="stylesheet" href="${pageUrl}/styles.css" />`
  }

  let scriptsHtml = ""

  if (importMap) {
    const renderImportmap =
      CONFIG.BASE_URL === "/"
        ? JSON.stringify(importMap)
        : JSON.stringify(
            Object.fromEntries(
              Object.entries(importMap).map(([key, val]) => {
                let newVal = val
                if (val.startsWith("./")) {
                  newVal = val.replace(/^\.\//, CONFIG.BASE_URL)
                }
                return [key, newVal]
              }),
            ),
          )

    scriptsHtml += html`<script type="importmap">
      {
        "imports": ${renderImportmap}
      }
    </script>`
  }

  if (fs.existsSync(path.join(layoutDir, "global.ts"))) {
    scriptsHtml += html`<script type="module" src="${layoutUrl}/global.js"></script>`
  }

  scriptsHtml += html`<script type="module" src="${pageUrl}/index.js"></script>`

  if (process.env.NODE_ENV === "development") {
    scriptsHtml += HMR_STRING
  }

  let assembledHtml = await fs.promises.readFile(layoutPath, "utf-8")

  if (typeof title === "function") {
    let titleError: string | undefined
    assembledHtml = assembledHtml.replace("{{title}}", (...args: unknown[]) => {
      let value: unknown
      try {
        value = (title as (...args: unknown[]) => unknown)(...args)
      } catch (err) {
        titleError = `Calling title() failed: ${sources.title}\n${messages.errorDetails(err)}`
        return ""
      }
      if (typeof value !== "string") {
        if (value instanceof Promise) value.catch(() => {})
        titleError = `title() returned ${messages.describe(value)}, not a string: ${sources.title}`
        return ""
      }
      return value
    })
    if (titleError) return fail(titleError)
  } else {
    assembledHtml = assembledHtml.replace("{{title}}", String(title))
  }
  assembledHtml = assembledHtml.replace("<!-- {{sync-scripts}} -->", syncScriptsHtml)
  assembledHtml = assembledHtml.replace("<!-- {{styles}} -->", stylesHtml)
  assembledHtml = assembledHtml.replace("<!-- {{scripts}} -->", scriptsHtml)
  assembledHtml = assembledHtml.replace(
    "<!-- {{metadata}} -->",
    assembleMetadata(metadata as Metadata),
  )

  let contentHtml: unknown
  try {
    contentHtml = content()
  } catch (err) {
    return fail(
      `Calling content() failed: ${messages.displayPath(modulePath)}\n${messages.errorDetails(err)}`,
    )
  }
  if (typeof contentHtml !== "string") {
    if (contentHtml instanceof Promise) contentHtml.catch(() => {})
    return fail(
      `content() returned ${messages.describe(contentHtml)}, not a string: ${messages.displayPath(modulePath)}`,
    )
  }
  assembledHtml = assembledHtml.replace("<!-- {{content}} -->", contentHtml)

  if (process.env.NODE_ENV !== "production") {
    assembledHtml = assembledHtml.replace(
      /<!-- {{production-only:start}} -->[\s\S]*?<!-- {{production-only:end}} -->/g,
      "",
    )
  }

  if (process.env.NODE_ENV !== "development") {
    const HTML_COMMENT_REGEX = /<!--\s*{{[^}]+}}\s*-->/g
    assembledHtml = assembledHtml.replace(HTML_COMMENT_REGEX, "")
  }

  let formattedHtml: string
  try {
    formattedHtml = await prettier.format(assembledHtml, { parser: "html" })
  } catch (err) {
    return fail(
      `Formatting the HTML with Prettier failed: ${messages.displayPath(layoutPath)}\n${messages.errorDetails(err)}`,
    )
  }

  return { html: formattedHtml }
}
