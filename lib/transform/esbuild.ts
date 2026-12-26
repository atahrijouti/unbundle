import esbuild from "esbuild"
import type { Transformer } from "../config"

export const esbuildTransform: Transformer = async (code, filePath) => {
  const result = await esbuild.transform(code, {
    sourcefile: filePath,
    loader: "ts",
    logLevel: "warning",
    format: "esm",
    target: "esnext",
    platform: "browser",
    charset: "utf8",
    define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV) },
  })
  return result.code
}
