import path from "node:path"
import { listDirectories, listFiles, readJsonFile } from "./fs.js"
import type { BridgeConfig, BridgePaths, LegacySessionRecord, MirrorMessage } from "./types.js"

type LegacyMessageFile = {
  id?: string
  role?: string
  createdAt?: number
  created_at?: number
  text?: string
  content?: string
  message?: { text?: string; content?: string }
}

function pickText(input: LegacyMessageFile): string {
  return input.text || input.content || input.message?.text || input.message?.content || ""
}

function normalizeMessage(file: string, input: LegacyMessageFile): MirrorMessage | undefined {
  const text = pickText(input).trim()
  if (!text) return undefined

  const createdAt = input.createdAt || input.created_at

  const message: MirrorMessage = {
    id: input.id || path.basename(file, path.extname(file)),
    role: input.role || "unknown",
    text,
  }

  if (createdAt !== undefined) {
    message.createdAt = createdAt
  }

  return message
}

export async function readLegacySessions(paths: BridgePaths, config: BridgeConfig): Promise<LegacySessionRecord[]> {
  const sessions = await listDirectories(paths.legacyMessageRoot)
  const limited = sessions.slice(0, config.maxSessionsPerImport)
  const result: LegacySessionRecord[] = []

  for (const sessionDir of limited) {
    const files = (await listFiles(sessionDir)).filter((file) => file.endsWith(".json")).sort()
    const messages: MirrorMessage[] = []

    for (const file of files.slice(0, config.maxMessagesPerSession)) {
      const parsed = await readJsonFile<LegacyMessageFile>(file)
      if (!parsed) continue
      const message = normalizeMessage(file, parsed)
      if (message) messages.push(message)
    }

    if (messages.length === 0) continue
    result.push({
      sessionID: path.basename(sessionDir),
      messages,
    })
  }

  return result
}
