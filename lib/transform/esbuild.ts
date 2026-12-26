import type { TransformOptions } from "esbuild"
import type { Transformer } from "../config"
import { requireInstalled } from "../utils/dependencies"

const loadEsbuild = async () => {
  requireInstalled("esbuild", "esbuildTransform")
  return import("esbuild")
}

export const esbuildTransform = (options: TransformOptions = {}): Transformer => {
  let esbuildPromise: ReturnType<typeof loadEsbuild> | undefined
  return async (code, filePath) => {
    esbuildPromise ??= loadEsbuild()
    const esbuild = await esbuildPromise
    const result = await esbuild.transform(code, {
      sourcefile: filePath,
      loader: "ts",
      logLevel: "warning",
      format: "esm",
      target: "esnext",
      platform: "browser",
      charset: "utf8",
      ...options,
      define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV), ...options.define },
    })
    return result.code
  }
}
