import { stripTypeScriptTypes } from "node:module"
import type { Transformer } from "../config"

const isWhitespace = (char: string | undefined) => char !== undefined && /\s/.test(char)

const removeTypeGaps = (code: string, stripped: string) => {
  const isBlanked = (i: number) => isWhitespace(stripped[i]) && !isWhitespace(code[i])
  let result = ""
  let copied = 0
  for (let i = 0; i < stripped.length; i++) {
    if (!isBlanked(i)) continue
    let end = i + 1
    for (let j = end; isWhitespace(stripped[j]); j++) {
      if (isBlanked(j)) end = j + 1
    }
    result += stripped.slice(copied, i)
    copied = end
    i = end - 1
  }
  return result + stripped.slice(copied)
}

const replaceDefines = (code: string, define: Record<string, string>) => {
  const keys = Object.keys(define).sort((a, b) => b.length - a.length)
  const pattern = new RegExp(
    `(?<![\\w$.\\xA0-\\uFFFF])(?:${keys.map(RegExp.escape).join("|")})(?![\\w$\\xA0-\\uFFFF])`,
    "g",
  )
  return code.replace(pattern, (key) => define[key])
}

export const nodeTransform =
  (options: { define?: Record<string, string> } = {}): Transformer =>
  (code) =>
    replaceDefines(removeTypeGaps(code, stripTypeScriptTypes(code)), {
      "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV),
      ...options.define,
    })
