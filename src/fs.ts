import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true })
}

export async function readJsonFile<T>(file: string): Promise<T | undefined> {
  try {
    const content = await readFile(file, "utf8")
    return JSON.parse(content) as T
  } catch {
    return undefined
  }
}

export async function writeJsonFile(file: string, value: unknown): Promise<void> {
  await ensureDir(path.dirname(file))
  await writeFile(file, JSON.stringify(value, null, 2), "utf8")
}

export async function listDirectories(root: string): Promise<string[]> {
  try {
    const entries = await readdir(root, { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(root, entry.name))
  } catch {
    return []
  }
}

export async function listFiles(root: string): Promise<string[]> {
  try {
    const entries = await readdir(root, { withFileTypes: true })
    return entries.filter((entry) => entry.isFile()).map((entry) => path.join(root, entry.name))
  } catch {
    return []
  }
}

export async function exists(target: string): Promise<boolean> {
  try {
    await stat(target)
    return true
  } catch {
    return false
  }
}

export async function removeFile(target: string): Promise<void> {
  try {
    await rm(target, { force: true })
  } catch {
    return
  }
}

export async function moveFile(source: string, destination: string): Promise<void> {
  await ensureDir(path.dirname(destination))
  try {
    await rename(source, destination)
  } catch {
    await removeFile(destination)
    await rename(source, destination)
  }
}
