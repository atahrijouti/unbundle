import esbuild from "esbuild"

export const toBrowserScript = async (source: string, sourcefile: string): Promise<string> => {
  const { code } = await esbuild.transform(source, {
    sourcefile,
    loader: "ts",
    logLevel: "warning",
    format: "esm",
    target: "esnext",
    platform: "browser",
    charset: "utf8",
    tsconfigRaw: { compilerOptions: { verbatimModuleSyntax: true } },
    define: { "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV) },
  })
  return code
}
