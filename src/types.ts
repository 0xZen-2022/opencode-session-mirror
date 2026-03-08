export type BridgePlatform = "windows" | "macos" | "linux"

export type BridgePaths = {
  platform: BridgePlatform
  homeDir: string
  appDataDir: string
  bridgeRoot: string
  legacyMessageRoot: string
  legacyPartRoot: string
  manifestFile: string
  statusFile: string
  exportsRoot: string
  archivedExportsRoot: string
  importsRoot: string
}

export type BridgeConfig = {
  enabled: boolean
  autoExportOnIdle: boolean
  autoExportOnUpdate: boolean
  importLegacyOnStartup: boolean
  importExportsOnStartup: boolean
  maxSessionsPerImport: number
  maxMessagesPerSession: number
  mirrorAssistantRepliesAsContext: boolean
  bridgeRoot?: string
  legacyMessageRoot?: string
  legacyPartRoot?: string
  sessionTag: string
}

export type SessionMirrorSummary = {
  sessionID: string
  exportedAt: string
  directory: string
  title: string
  fileName?: string
  messageCount: number
  source: "opencode-sdk" | "legacy-json"
  importedIntoSessionID?: string
}

export type BridgeManifest = {
  version: 1
  generatedAt: string
  platform: BridgePlatform
  exports: SessionMirrorSummary[]
  imports: SessionMirrorSummary[]
}

export type MirrorMessage = {
  id: string
  role: string
  createdAt?: number
  text: string
}

export type MirroredSession = {
  version: 1
  source: "opencode-sdk" | "legacy-json"
  sessionID: string
  title: string
  directory: string
  exportedAt: string
  messages: MirrorMessage[]
  time?: {
    archived?: number
  }
}

export type LegacySessionRecord = {
  sessionID: string
  messages: MirrorMessage[]
}

export type ImportResult = {
  legacySessionID: string
  createdSessionID: string
  importedMessageCount: number
}

export type ExportMirrorRecord = {
  file: string
  session: MirroredSession
}
