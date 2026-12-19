import type { Metadata } from "../types"
import { isRecord } from "../utils/functions"
import * as messages from "../utils/messages"
import { METADATA_KEYS, isMetadataKey } from "./placeholders"

export type MetadataLevel = { metadata: unknown; source: string }

export const mergeMetadata = (
  levels: MetadataLevel[],
): { metadata: Partial<Metadata> } | { error: string } => {
  const merged: Record<string, unknown> = {}
  const sources: Record<string, string> = {}
  for (const level of levels) {
    if (!isRecord(level.metadata)) continue
    for (const [key, value] of Object.entries(level.metadata)) {
      merged[key] = value
      sources[key] = level.source
    }
  }

  const title = merged.title
  if (title !== undefined && typeof title !== "string") {
    return { error: `title is ${messages.describe(title)}, not a string: ${sources.title}` }
  }
  for (const key of METADATA_KEYS) {
    if (key === "title") continue
    const value = merged[key]
    if (value && typeof value !== "string") {
      return {
        error: `"${key}" is ${messages.describe(value)}, not a string: ${sources[key]}`,
      }
    }
  }

  const metadata: Partial<Metadata> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (isMetadataKey(key) && typeof value === "string") metadata[key] = value
  }
  return { metadata }
}
