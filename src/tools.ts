import { tool } from "@opencode-ai/plugin/tool"
import { readLegacySessions } from "./legacy-store.js"
import { loadManifest } from "./mirror-store.js"
import type { BridgeConfig, BridgePaths } from "./types.js"

type ToolDeps = {
  config: BridgeConfig
  paths: BridgePaths
  importLegacySessions: () => Promise<{ importedSessionCount: number }>
  importExportedSessions: () => Promise<{ importedSessionCount: number }>
}

export function createBridgeTools(deps: ToolDeps) {
  return {
    session_bridge_status: tool({
      description: "Show session bridge status, platform paths, and known import/export counts.",
      args: {},
      async execute() {
        const manifest = await loadManifest(deps.paths)
        const legacySessions = await readLegacySessions(deps.paths, deps.config)

        return JSON.stringify(
          {
            enabled: deps.config.enabled,
            platform: deps.paths.platform,
            bridgeRoot: deps.paths.bridgeRoot,
            legacyMessageRoot: deps.paths.legacyMessageRoot,
            exports: manifest.exports.length,
            imports: manifest.imports.length,
            detectedLegacySessions: legacySessions.length,
          },
          null,
          2,
        )
      },
    }),
    session_bridge_import_legacy: tool({
      description: "Import detected legacy ~/.opencode/messages sessions into OpenCode sessions.",
      args: {},
      async execute() {
        const result = await deps.importLegacySessions()
        return JSON.stringify(result, null, 2)
      },
    }),
    session_bridge_import_exports: tool({
      description: "Import mirrored bridge export sessions into official OpenCode sessions.",
      args: {},
      async execute() {
        const result = await deps.importExportedSessions()
        return JSON.stringify(result, null, 2)
      },
    }),
  }
}
