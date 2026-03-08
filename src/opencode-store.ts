import type { MirrorMessage, MirroredSession } from "./types.js"

function makeMessageID(): string {
  return `mirror-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

type SessionInfo = {
  id?: string
  title?: string
  time?: {
    archived?: number
  }
}

type SessionMessage = {
  info?: {
    id?: string
    role?: string
    createdAt?: number
    created_at?: number
  }
  parts?: Array<{
    type?: string
    text?: string
    content?: string
  }>
}

function toText(parts: SessionMessage["parts"]): string {
  return (parts || [])
    .map((part) => part.text || part.content || "")
    .join("\n")
    .trim()
}

function toMirrorMessage(message: SessionMessage): MirrorMessage | undefined {
  const text = toText(message.parts)
  if (!text) return undefined
  const createdAt = message.info?.createdAt || message.info?.created_at
  const result: MirrorMessage = {
    id: message.info?.id || makeMessageID(),
    role: message.info?.role || "unknown",
    text,
  }

  if (createdAt !== undefined) {
    result.createdAt = createdAt
  }

  return result
}

export async function exportOpencodeSession(client: any, sessionID: string, directory: string): Promise<MirroredSession> {
  const sessionResponse = await client.session.get({ path: { id: sessionID } })
  const messagesResponse = await client.session.messages({ path: { id: sessionID } })

  const session = ((sessionResponse as { data?: SessionInfo }).data || {}) as SessionInfo
  const messages = (((messagesResponse as { data?: SessionMessage[] }).data) || []) as SessionMessage[]
  const normalized = messages.map(toMirrorMessage).filter((item): item is MirrorMessage => Boolean(item))

  const mirrored: MirroredSession = {
    version: 1,
    source: "opencode-sdk",
    sessionID,
    title: session.title || sessionID,
    directory,
    exportedAt: new Date().toISOString(),
    messages: normalized,
  }

  if (session.time !== undefined) {
    mirrored.time = session.time
  }

  return mirrored
}

export async function importLegacySessionIntoOpencode(
  client: any,
  directory: string,
  sessionID: string,
  messages: MirrorMessage[],
  mirrorAssistantRepliesAsContext: boolean,
  sessionTag: string,
): Promise<{ createdSessionID: string; importedMessageCount: number }> {
  const title = `[Imported] ${sessionID}`
  const created = await client.session.create({
    query: {
      directory,
    },
    body: {
      title,
    },
  })
  const createdSessionID = (created as { data?: { id?: string } }).data?.id
  if (!createdSessionID) {
    throw new Error(`Failed to create OpenCode session for legacy session ${sessionID}`)
  }

  const lines: string[] = [
    `Imported by ${sessionTag}.`,
    `Source legacy session: ${sessionID}`,
    "Treat the following transcript as prior context.",
    "",
  ]

  for (const message of messages) {
    if (!mirrorAssistantRepliesAsContext && message.role === "assistant") continue
    lines.push(`## ${message.role} (${message.id})`)
    lines.push(message.text)
    lines.push("")
  }

  await client.session.prompt({
    path: { id: createdSessionID },
    body: {
      noReply: true,
      parts: [{ type: "text", text: lines.join("\n") }],
    },
  })

  return {
    createdSessionID,
    importedMessageCount: messages.length,
  }
}

export async function materializeMirroredSessionIntoOpencode(
  client: any,
  directory: string,
  mirroredSessionID: string,
  title: string,
  messages: MirrorMessage[],
  mirrorAssistantRepliesAsContext: boolean,
  sessionTag: string,
): Promise<{ createdSessionID: string; importedMessageCount: number }> {
  return importLegacySessionIntoOpencode(
    client,
    directory,
    mirroredSessionID,
    messages,
    mirrorAssistantRepliesAsContext,
    sessionTag,
  )
}
