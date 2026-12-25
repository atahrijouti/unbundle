import { stripTypeScriptTypes } from "node:module"

export default {
  transform: async (code) =>
    stripTypeScriptTypes(code).replaceAll(
      "process.env.NODE_ENV",
      JSON.stringify(process.env.NODE_ENV),
    ),
}
