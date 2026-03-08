import { readFile, readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

const home = os.homedir()
const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
const bridgeRoot = path.join(appData, 'opencode-session-bridge')
const exportsRoot = path.join(bridgeRoot, 'exports')
const importsRoot = path.join(bridgeRoot, 'imports')
const manifestFile = path.join(bridgeRoot, 'manifest.json')
const statusFile = path.join(bridgeRoot, 'status.json')

async function ensureDir(dir) {
  await mkdir(dir, { recursive: true })
}

async function exists(target) {
  try {
    await stat(target)
    return true
  } catch {
    return false
  }
}

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'))
}

async function writeJson(file, value) {
  await ensureDir(path.dirname(file))
  await writeFile(file, JSON.stringify(value, null, 2), 'utf8')
}

async function listJson(root) {
  if (!(await exists(root))) return []
  const entries = await readdir(root, { withFileTypes: true })
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json')).map((entry) => path.join(root, entry.name))
}

async function createSession(directory, title) {
  const response = await fetch(`http://127.0.0.1:4096/session?directory=${encodeURIComponent(directory)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title }),
  })
  if (!response.ok) {
    throw new Error(`session create failed: ${response.status} ${await response.text()}`)
  }
  return response.json()
}

async function promptSession(sessionID, text) {
  const response = await fetch(`http://127.0.0.1:4096/session/${encodeURIComponent(sessionID)}/message`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ noReply: true, parts: [{ type: 'text', text }] }),
  })
  if (!response.ok) {
    throw new Error(`session prompt failed: ${response.status} ${await response.text()}`)
  }
  return response.text()
}

async function main() {
  await ensureDir(importsRoot)
  const exportFiles = await listJson(exportsRoot)
  const manifest = (await exists(manifestFile))
    ? await readJson(manifestFile)
    : { version: 1, generatedAt: new Date().toISOString(), platform: 'windows', exports: [], imports: [] }

  const importedIDs = new Set((manifest.imports || []).map((entry) => entry.sessionID))
  let importedSessionCount = 0

  for (const file of exportFiles) {
    const session = await readJson(file)
    if (!session?.sessionID || !Array.isArray(session.messages) || session.messages.length === 0) continue
    if (importedIDs.has(session.sessionID)) continue

    const sessionInfo = await createSession(session.directory || 'D:\\code\\typescript', `[Imported] ${session.title || session.sessionID}`)
    const createdSessionID = sessionInfo?.id
    if (!createdSessionID) throw new Error(`missing created session id for ${session.sessionID}`)

    const lines = [
      `Imported by session-bridge-verify script.`,
      `Source exported session: ${session.sessionID}`,
      'Treat the following transcript as prior context.',
      '',
      ...session.messages.map((message) => `## ${message.role} (${message.id})\n${message.text}\n`),
    ].join('\n')

    await promptSession(createdSessionID, lines)

    const importedFile = path.join(importsRoot, `${session.sessionID}.json`)
    await writeJson(importedFile, {
      ...session,
      exportedAt: new Date().toISOString(),
      importedIntoSessionID: createdSessionID,
    })

    manifest.imports = [
      {
        sessionID: session.sessionID,
        exportedAt: new Date().toISOString(),
        directory: session.directory || 'D:\\code\\typescript',
        title: session.title || session.sessionID,
        messageCount: session.messages.length,
        source: session.source || 'opencode-sdk',
        importedIntoSessionID: createdSessionID,
      },
      ...(manifest.imports || []).filter((entry) => entry.sessionID !== session.sessionID),
    ]

    importedSessionCount += 1
  }

  manifest.generatedAt = new Date().toISOString()
  await writeJson(manifestFile, manifest)
  await writeJson(statusFile, {
    version: 1,
    state: 'verify-imports-script',
    importedAt: new Date().toISOString(),
    importedSessionCount,
    bridgeRoot,
  })

  process.stdout.write(JSON.stringify({ importedSessionCount, bridgeRoot, imports: manifest.imports.length }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
