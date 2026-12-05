import path from "node:path"

export const relativePath = (filePath: string) =>
  path.relative(process.cwd(), filePath).split(path.sep).join("/")

export const errorDetails = (err: unknown) =>
  err instanceof Error ? (err.stack ?? String(err)) : String(err)

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

export const describe = (value: unknown) => {
  if (value === null) return "null"
  if (value === undefined) return "undefined"
  if (Array.isArray(value)) return "an array"
  if (value instanceof Promise) return "a Promise"
  if (typeof value === "object") return "an object"
  return `a ${typeof value}`
}

export const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
