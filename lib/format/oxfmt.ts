import type { FormatConfig } from "oxfmt"
import type { Formatter } from "../config"
import { requireInstalled } from "../utils/dependencies"

const loadOxfmt = async () => {
  requireInstalled("oxfmt", "oxfmtFormat")
  return import("oxfmt")
}

export const oxfmtFormat = (options: FormatConfig = {}): Formatter => {
  let oxfmtPromise: ReturnType<typeof loadOxfmt> | undefined
  return async (code, filePath) => {
    oxfmtPromise ??= loadOxfmt()
    const oxfmt = await oxfmtPromise
    const result = await oxfmt.format(filePath, code, options)
    const errors = result.errors.filter((error) => String(error.severity) === "Error")
    if (errors.length > 0) {
      throw new Error(errors.map((error) => error.codeframe ?? error.message).join("\n"))
    }
    return result.code
  }
}
