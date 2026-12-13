import path from "node:path"

export const displayPath = (filePath: string) =>
  path.relative(process.cwd(), filePath).split(path.sep).join("/")

export const errorDetails = (err: unknown) => {
  if (err instanceof Error) {
    return err.stack ?? String(err)
  }
  return String(err)
}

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
