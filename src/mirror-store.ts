import path from "node:path"
import { ensureDir, listFiles, moveFile, readJsonFile, removeFile, writeJsonFile } from "./fs.js"
import type { BridgeManifest, BridgePaths, ExportMirrorRecord, MirroredSession, SessionMirrorSummary } from "./types.js"

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "session"
}

export function exportedSessionFileName(sessionID: string, title: string): string {
  return `${slugify(title)}--${sessionID}.json`
}

function emptyManifest(platform: BridgeManifest["platform"]): BridgeManifest {
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    platform,
    exports: [],
    imports: [],
  }
}

export async function loadManifest(paths: BridgePaths): Promise<BridgeManifest> {
  return (await readJsonFile<BridgeManifest>(paths.manifestFile)) || emptyManifest(paths.platform)
}

export async function saveManifest(paths: BridgePaths, manifest: BridgeManifest): Promise<void> {
  manifest.generatedAt = new Date().toISOString()
  await writeJsonFile(paths.manifestFile, manifest)
}

export async function writeExportedSession(paths: BridgePaths, session: MirroredSession): Promise<void> {
  await ensureDir(paths.exportsRoot)
  const fileName = exportedSessionFileName(session.sessionID, session.title)
  await cleanupExportedSession(paths, session.sessionID)
  await writeJsonFile(path.join(paths.exportsRoot, fileName), session)
}

export function exportedSessionSummary(session: MirroredSession): SessionMirrorSummary {
  return {
    sessionID: session.sessionID,
    exportedAt: session.exportedAt,
    directory: session.directory,
    title: session.title,
    fileName: exportedSessionFileName(session.sessionID, session.title),
    messageCount: session.messages.length,
    source: session.source,
  }
}

export async function writeImportedSession(paths: BridgePaths, session: MirroredSession): Promise<void> {
  await ensureDir(paths.importsRoot)
  await writeJsonFile(path.join(paths.importsRoot, `${session.sessionID}.json`), session)
}

export async function cleanupExportedSession(paths: BridgePaths, sessionID: string): Promise<void> {
  const files = [
    ...(await listFiles(paths.exportsRoot)),
    ...(await listFiles(paths.archivedExportsRoot)),
  ]

  for (const file of files) {
    if (path.basename(file).includes(sessionID)) {
      await removeFile(file)
    }
  }
}

export async function archiveExportedSession(paths: BridgePaths, sessionID: string, title: string): Promise<void> {
  const files = await listFiles(paths.exportsRoot)
  const source = files.find((file) => path.basename(file).includes(sessionID))
  if (!source) return
  const destination = path.join(paths.archivedExportsRoot, exportedSessionFileName(sessionID, title))
  await moveFile(source, destination)
}

export async function readExportedSessions(paths: BridgePaths): Promise<ExportMirrorRecord[]> {
  const files = (await listFiles(paths.exportsRoot)).filter((file) => file.endsWith(".json")).sort()
  const result: ExportMirrorRecord[] = []

  for (const file of files) {
    const session = await readJsonFile<MirroredSession>(file)
    if (!session) continue
    result.push({ file, session })
  }

  return result
}

export async function reconcileExportFiles(paths: BridgePaths): Promise<SessionMirrorSummary[]> {
  const exported = await readExportedSessions(paths)
  const summaries: SessionMirrorSummary[] = []

  for (const item of exported) {
    const expectedName = exportedSessionFileName(item.session.sessionID, item.session.title)
    const currentName = path.basename(item.file)

    if (currentName !== expectedName) {
      const destination = path.join(paths.exportsRoot, expectedName)
      await moveFile(item.file, destination)
      item.file = destination
    }

    summaries.push(exportedSessionSummary(item.session))
  }

  const manifest = await loadManifest(paths)
  manifest.exports = summaries.slice(0, 200)
  await saveManifest(paths, manifest)

  return summaries
}

export async function updateManifestEntries(
  paths: BridgePaths,
  key: "exports" | "imports",
  next: SessionMirrorSummary,
): Promise<void> {
  const manifest = await loadManifest(paths)
  const filtered = manifest[key].filter((entry) => entry.sessionID !== next.sessionID)
  manifest[key] = [next, ...filtered].slice(0, 200)
  await saveManifest(paths, manifest)
}

export async function removeManifestEntry(
  paths: BridgePaths,
  key: "exports" | "imports",
  sessionID: string,
): Promise<void> {
  const manifest = await loadManifest(paths)
  manifest[key] = manifest[key].filter((entry) => entry.sessionID !== sessionID)
  await saveManifest(paths, manifest)
}
