import path from "node:path"
import type { Options } from "prettier"
import type { Formatter } from "../config"
import { requireInstalled } from "../utils/dependencies"

const loadPrettier = async () => {
  requireInstalled("prettier", "prettierFormat")
  return (await import("prettier")).default
}

export const prettierFormat = (options: Options = {}): Formatter => {
  let prettierPromise: ReturnType<typeof loadPrettier> | undefined
  return async (code, filePath) => {
    prettierPromise ??= loadPrettier()
    const prettier = await prettierPromise
    const config = (await prettier.resolveConfig(filePath)) || {}
    let parser = "babel"
    if (path.extname(filePath) === ".html") parser = "html"
    return prettier.format(code, { ...config, ...options, parser })
  }
}
