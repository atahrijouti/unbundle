import { oxfmtFormat } from "unbundle/format"
import { esbuildTransform } from "unbundle/transform"

export default {
  transform: esbuildTransform(),
  format: oxfmtFormat({
    semi: false,
    bracketSameLine: true,
  }),
}
