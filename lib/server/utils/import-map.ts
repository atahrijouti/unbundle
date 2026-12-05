import fs from "node:fs"
import { describe, isObject, relativePath } from "./messages"

export const readImportMap = async (filePath: string): Promise<Record<string, string> | null> => {
  if (!fs.existsSync(filePath)) return null

  const file = relativePath(filePath)
  let importMap: unknown
  try {
    importMap = JSON.parse(await fs.promises.readFile(filePath, "utf-8"))
  } catch (err) {
    throw new Error(`Import map isn't valid JSON: ${file}: ${(err as Error).message}`, {
      cause: err,
    })
  }

  if (!isObject(importMap)) {
    throw new Error(`Import map is ${describe(importMap)}, not an object of strings: ${file}`)
  }
  for (const [name, target] of Object.entries(importMap)) {
    if (typeof target !== "string") {
      throw new Error(`Import map entry "${name}" is ${describe(target)}, not a string: ${file}`)
    }
  }

  return importMap as Record<string, string>
}
