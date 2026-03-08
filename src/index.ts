import type { Plugin } from "@opencode-ai/plugin"
import { resolveConfig, resolvePaths } from "./config.js"
import { ensureDir, writeJsonFile } from "./fs.js"
import { readLegacySessions } from "./legacy-store.js"
import {
  archiveExportedSession,
  cleanupExportedSession,
  exportedSessionSummary,
  readExportedSessions,
  reconcileExportFiles,
  removeManifestEntry,
  updateManifestEntries,
  writeExportedSession,
  writeImportedSession,
} from "./mirror-store.js"
import { exportOpencodeSession, importLegacySessionIntoOpencode, materializeMirroredSessionIntoOpencode } from "./opencode-store.js"
import { createBridgeTools } from "./tools.js"
import type { BridgeConfig, MirroredSession } from "./types.js"

async function log(client: any, level: "debug" | "info" | "warn" | "error", message: string, extra?: unknown) {
  await client.app.log({
    body: {
      service: "opencode-session-bridge",
      level,
      message,
      extra,
    },
  })
}

async function exportSession(client: any, directory: string, sessionID: string, bridgeConfig: BridgeConfig) {
  const paths = resolvePaths(bridgeConfig)
  const mirrored = await exportOpencodeSession(client, sessionID, directory)

  const archivedAt = mirrored as MirroredSession & { time?: { archived?: number } }
  if (archivedAt.time?.archived) {
    await archiveExportedSession(paths, mirrored.sessionID, mirrored.title)
    await updateManifestEntries(paths, "exports", {
      ...exportedSessionSummary({
        ...mirrored,
        title: `[Archived] ${mirrored.title}`,
        exportedAt: new Date(archivedAt.time.archived).toISOString(),
      }),
    })
    return
  }

  await writeExportedSession(paths, mirrored)
  await updateManifestEntries(paths, "exports", exportedSessionSummary(mirrored))
  await writeJsonFile(paths.statusFile, {
    version: 1,
    state: "exported",
    sessionID,
    exportedAt: mirrored.exportedAt,
    bridgeRoot: paths.bridgeRoot,
    directory,
  })
}

async function importLegacySessions(client: any, directory: string, bridgeConfig: BridgeConfig) {
  const paths = resolvePaths(bridgeConfig)
  const legacySessions = await readLegacySessions(paths, bridgeConfig)
  let importedSessionCount = 0

  for (const legacy of legacySessions) {
    const imported = await importLegacySessionIntoOpencode(
      client,
      directory,
      legacy.sessionID,
      legacy.messages,
      bridgeConfig.mirrorAssistantRepliesAsContext,
      bridgeConfig.sessionTag,
    )

    const mirrored: MirroredSession = {
      version: 1,
      source: "legacy-json",
      sessionID: legacy.sessionID,
      title: `[Imported] ${legacy.sessionID}`,
      directory,
      exportedAt: new Date().toISOString(),
      messages: legacy.messages,
    }

    await writeImportedSession(paths, mirrored)
    await updateManifestEntries(paths, "imports", {
      sessionID: legacy.sessionID,
      exportedAt: mirrored.exportedAt,
      directory,
      title: mirrored.title,
      messageCount: mirrored.messages.length,
      source: mirrored.source,
      importedIntoSessionID: imported.createdSessionID,
    })
    importedSessionCount += 1
  }

  await writeJsonFile(paths.statusFile, {
    version: 1,
    state: "imported",
    importedAt: new Date().toISOString(),
    importedSessionCount: legacySessions.length,
    bridgeRoot: paths.bridgeRoot,
    directory,
  })

  return {
    importedSessionCount,
  }
}

async function importExportedSessions(client: any, directory: string, bridgeConfig: BridgeConfig) {
  const paths = resolvePaths(bridgeConfig)
  const exportedSessions = await readExportedSessions(paths)
  const manifest = await (await import("./mirror-store.js")).loadManifest(paths)
  const importedIDs = new Set(manifest.imports.map((entry) => entry.sessionID))
  let importedSessionCount = 0

  for (const item of exportedSessions) {
    if (importedIDs.has(item.session.sessionID)) continue
    if (item.session.messages.length === 0) continue

    const imported = await materializeMirroredSessionIntoOpencode(
      client,
      item.session.directory || directory,
      item.session.sessionID,
      item.session.title,
      item.session.messages,
      bridgeConfig.mirrorAssistantRepliesAsContext,
      bridgeConfig.sessionTag,
    )

    await writeImportedSession(paths, {
      ...item.session,
      source: "opencode-sdk",
      exportedAt: new Date().toISOString(),
    })

    await updateManifestEntries(paths, "imports", {
      sessionID: item.session.sessionID,
      exportedAt: new Date().toISOString(),
      directory: item.session.directory || directory,
      title: item.session.title,
      messageCount: item.session.messages.length,
      source: item.session.source,
      importedIntoSessionID: imported.createdSessionID,
    })

    importedSessionCount += 1
  }

  await writeJsonFile(paths.statusFile, {
    version: 1,
    state: "imported-exports",
    importedAt: new Date().toISOString(),
    importedSessionCount,
    bridgeRoot: paths.bridgeRoot,
    directory,
  })

  return {
    importedSessionCount,
  }
}

function getEventSessionID(event: { type: string; properties?: Record<string, unknown> }): string | undefined {
  const properties = event.properties || {}
  const direct = properties.sessionID
  if (typeof direct === "string") return direct

  const info = properties.info
  if (typeof info === "object" && info !== null) {
    const candidate = (info as { id?: unknown }).id
    if (typeof candidate === "string") return candidate
  }

  return undefined
}

type PluginRuntimeConfig = Partial<BridgeConfig> | undefined

export function createSessionBridgePlugin(runtimeConfig?: PluginRuntimeConfig): Plugin {
  return async ({ client, directory }) => {
    const config = resolveConfig(runtimeConfig)
    const paths = resolvePaths(config)

    await ensureDir(paths.bridgeRoot)
    await ensureDir(paths.exportsRoot)
    await ensureDir(paths.archivedExportsRoot)
    await ensureDir(paths.importsRoot)
    await reconcileExportFiles(paths)
    await writeJsonFile(paths.statusFile, {
      version: 1,
      state: "initialized",
      initializedAt: new Date().toISOString(),
      platform: paths.platform,
      bridgeRoot: paths.bridgeRoot,
      legacyMessageRoot: paths.legacyMessageRoot,
      directory,
    })
    await log(client, "info", "Session bridge initialized", {
      platform: paths.platform,
      bridgeRoot: paths.bridgeRoot,
      legacyMessageRoot: paths.legacyMessageRoot,
    })

    return {
      tool: createBridgeTools({
        config,
        paths,
        importLegacySessions: () => importLegacySessions(client, directory, config),
        importExportedSessions: () => importExportedSessions(client, directory, config),
      }),
      event: async ({ event }) => {
        if (!config.enabled) return

        if (event.type === "server.connected" && config.importLegacyOnStartup) {
          const result = await importLegacySessions(client, directory, config)
          await log(client, "info", "Imported legacy sessions on startup")
          await writeJsonFile(paths.statusFile, {
            version: 1,
            state: "imported",
            importedAt: new Date().toISOString(),
            importedSessionCount: result.importedSessionCount,
            bridgeRoot: paths.bridgeRoot,
            directory,
          })
        }

        if (event.type === "server.connected" && config.importExportsOnStartup) {
          const result = await importExportedSessions(client, directory, config)
          await log(client, "info", "Imported mirrored export sessions on startup", result)
        }

        const sessionID = getEventSessionID(event as { type: string; properties?: Record<string, unknown> })
        if (!sessionID) return

        if (event.type === "session.deleted") {
          await cleanupExportedSession(paths, sessionID)
          await removeManifestEntry(paths, "exports", sessionID)
          return
        }

        if ((event.type === "session.idle" || event.type === "session.status") && config.autoExportOnIdle) {
          await exportSession(client, directory, sessionID, config)
          return
        }

        if (
          (event.type === "session.updated" || event.type === "session.created") &&
          config.autoExportOnUpdate
        ) {
          await exportSession(client, directory, sessionID, config)
        }
      },
    }
  }
}

export const SessionBridgePlugin: Plugin = createSessionBridgePlugin()

export default SessionBridgePlugin
