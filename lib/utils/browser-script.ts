import esbuild from "esbuild"

export const toBrowserScript = async (source: string, displayPath: string): Promise<string> => {
  const { code } = await esbuild.transform(source, {
    sourcefile: displayPath,
    loader: "ts",
    logLevel: "warning",
    format: "esm",
    target: "esnext",
    platform: "browser",
    charset: "utf8",
    define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV) },
  })
  return code
}
