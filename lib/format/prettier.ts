import path from "node:path"
import prettier from "prettier"
import type { Format } from "../config"

export const prettierFormat: Format = async (code, filePath) => {
  const config = (await prettier.resolveConfig(filePath)) || {}
  let parser = "babel"
  if (path.extname(filePath) === ".html") parser = "html"
  return prettier.format(code, { ...config, parser })
}
