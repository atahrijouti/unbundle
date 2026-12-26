import { stripTypeScriptTypes } from "node:module"
import { oxfmtFormat } from "unbundle/format"

export default {
  transform: async (code) =>
    stripTypeScriptTypes(code).replaceAll(
      "process.env.NODE_ENV",
      JSON.stringify(process.env.NODE_ENV),
    ),
  format: oxfmtFormat({
    semi: false,
    bracketSameLine: true,
  }),
}
