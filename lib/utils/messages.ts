import path from "node:path"

export const displayPath = (filePath: string) =>
  path.relative(process.cwd(), filePath).split(path.sep).join("/")

export const describe = (value: unknown) => {
  if (value === null) return "null"
  if (value === undefined) return "undefined"
  if (Array.isArray(value)) return "an array"
  if (value instanceof Promise) return "a Promise"
  if (typeof value === "object") return "an object"
  return `a ${typeof value}`
}
