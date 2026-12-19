import fs from "node:fs"
import { isRecord } from "./functions"
import { failureMessage, typeMessage } from "./errors"
import * as messages from "./messages"

export const read = async (filePath: string): Promise<Record<string, string> | null> => {
  if (!fs.existsSync(filePath)) return null

  const displayPath = messages.displayPath(filePath)
  let text: string
  try {
    text = await fs.promises.readFile(filePath, "utf-8")
  } catch (err) {
    throw new Error(failureMessage("Loading", displayPath, err), { cause: err })
  }

  let importMap: unknown
  try {
    importMap = JSON.parse(text)
  } catch (err) {
    throw new Error(failureMessage("Parsing JSON", displayPath, err), {
      cause: err,
    })
  }

  if (!isRecord(importMap)) {
    throw new Error(typeMessage("Import map", importMap, "an object of strings", displayPath))
  }
  for (const [name, target] of Object.entries(importMap)) {
    if (typeof target !== "string") {
      throw new Error(typeMessage(`Import map entry "${name}"`, target, "a string", displayPath))
    }
  }

  return importMap as Record<string, string>
}

export const prefixRelativePaths = (importMap: Record<string, string>, baseUrl: string) =>
  Object.fromEntries(
    Object.entries(importMap).map(([name, target]) => [name, target.replace(/^\.\//, baseUrl)]),
  )
