import os from "node:os"
import path from "node:path"
import type { BridgeConfig, BridgePaths, BridgePlatform } from "./types.js"

const DEFAULT_CONFIG: BridgeConfig = {
  enabled: true,
  autoExportOnIdle: true,
  autoExportOnUpdate: false,
  importLegacyOnStartup: false,
  importExportsOnStartup: false,
  maxSessionsPerImport: 20,
  maxMessagesPerSession: 200,
  mirrorAssistantRepliesAsContext: true,
  sessionTag: "session-bridge",
}

function platform(): BridgePlatform {
  switch (process.platform) {
    case "win32":
      return "windows"
    case "darwin":
      return "macos"
    default:
      return "linux"
  }
}

function appDataRoot(homeDir: string, current: BridgePlatform): string {
  if (current === "windows") {
    return process.env.APPDATA || path.join(homeDir, "AppData", "Roaming")
  }
  if (current === "macos") {
    return path.join(homeDir, "Library", "Application Support")
  }
  return process.env.XDG_DATA_HOME || path.join(homeDir, ".local", "share")
}

export function resolvePaths(config?: Partial<BridgeConfig>): BridgePaths {
  const current = platform()
  const homeDir = os.homedir()
  const appDataDir = appDataRoot(homeDir, current)
  const bridgeRoot = config?.bridgeRoot || path.join(appDataDir, "opencode-session-bridge")
  const legacyMessageRoot = config?.legacyMessageRoot || path.join(homeDir, ".opencode", "messages")
  const legacyPartRoot = config?.legacyPartRoot || path.join(homeDir, ".opencode", "parts")

  return {
    platform: current,
    homeDir,
    appDataDir,
    bridgeRoot,
    legacyMessageRoot,
    legacyPartRoot,
    manifestFile: path.join(bridgeRoot, "manifest.json"),
    statusFile: path.join(bridgeRoot, "status.json"),
    exportsRoot: path.join(bridgeRoot, "exports"),
    archivedExportsRoot: path.join(bridgeRoot, "exports", "archived"),
    importsRoot: path.join(bridgeRoot, "imports"),
  }
}

export function resolveConfig(raw?: Partial<BridgeConfig>): BridgeConfig {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
  }
}
