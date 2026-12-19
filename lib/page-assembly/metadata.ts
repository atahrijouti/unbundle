import type { Metadata } from "../types"
import { isRecord } from "../utils/functions"
import * as messages from "../utils/messages"
import { METADATA_KEYS, isMetadataKey } from "./placeholders"

export type MetadataLevel = { metadata: unknown; displayPath: string }

export const mergeMetadata = (
  levels: MetadataLevel[],
): { metadata: Partial<Metadata> } | { error: string } => {
  const merged: Record<string, unknown> = {}
  const displayPaths: Record<string, string> = {}
  for (const level of levels) {
    if (!isRecord(level.metadata)) continue
    for (const [key, value] of Object.entries(level.metadata)) {
      merged[key] = value
      displayPaths[key] = level.displayPath
    }
  }

  for (const key of METADATA_KEYS) {
    const value = merged[key]
    if (value !== undefined && typeof value !== "string") {
      return {
        error: `metadata.${key} is ${messages.describe(value)}, not a string: ${displayPaths[key]}`,
      }
    }
  }

  const metadata: Partial<Metadata> = {}
  for (const [key, value] of Object.entries(merged)) {
    if (isMetadataKey(key) && typeof value === "string") metadata[key] = value
  }
  return { metadata }
}
