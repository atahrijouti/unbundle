import { stripTypeScriptTypes } from "node:module"

// Node warns on the first call that the function is experimental: make that call here, silenced
const { emitWarning } = process
process.emitWarning = () => {}
stripTypeScriptTypes("")
process.emitWarning = emitWarning

/** Turns TypeScript into JavaScript for the browser, which has no `process` */
export const toBrowserScript = (source: string) =>
  stripTypeScriptTypes(source).replace(
    /\bprocess\.env\.NODE_ENV\b/g,
    JSON.stringify(process.env.NODE_ENV),
  )
