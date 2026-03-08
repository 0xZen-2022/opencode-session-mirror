# OpenCode Session Mirror

Mirror, index, archive, and clean up OpenCode sessions across Desktop and TUI workflows.

> This project **does not replace** OpenCode's native project-scoped session sharing.
> It adds a **mirror / export / archive / cleanup layer** on top of the official behavior.

---

## Why this exists

OpenCode already lets Desktop and TUI see the same sessions **when they are in the same project scope**.

What OpenCode does **not** give you by default is a dedicated external session mirror layer for things like:

- readable exported JSON files
- a unified manifest index
- mirrored session cleanup
- archived mirror storage
- future backup / search / restore workflows

This plugin focuses on that missing layer.

---

## What this plugin does

- mirrors OpenCode sessions into a standalone storage directory
- creates and maintains a `manifest.json` index
- writes readable export filenames based on session title + session id
- cleans mirrored exports when source sessions are deleted
- moves archived mirrored sessions into `exports/archived/`
- keeps the mirror layer separate from OpenCode internal storage
- supports Windows, macOS, and Linux

---

## What this plugin does **not** claim

- It does **not** claim to fix native Desktop/TUI sharing.
- It does **not** claim to replace OpenCode's own project-scoped session model.
- It does **not** mutate OpenCode internal storage directly.

---

## Advantages over using OpenCode alone

### 1. Dedicated mirror layer
OpenCode manages sessions internally. This plugin gives you a separate mirror layer that is easier to inspect, export, back up, and process.

### 2. Readable export files
Instead of opaque artifacts only, mirrored sessions can be stored with readable filenames.

### 3. Manifest index
`manifest.json` acts as a lightweight index for mirrored sessions, making later tooling much easier.

### 4. Cleanup support
When a source session is deleted, the plugin can clean the mirrored export so your mirror folder does not grow forever.

### 5. Archive separation
Archived sessions can be moved out of the active export folder into `exports/archived/`.

---

## Project structure

- `src/index.ts` — plugin entry and event handling
- `src/config.ts` — cross-platform path resolution
- `src/fs.ts` — filesystem helpers
- `src/mirror-store.ts` — naming, indexing, archive handling, cleanup
- `src/opencode-store.ts` — OpenCode session bridge helpers
- `src/legacy-store.ts` — optional legacy session reader
- `src/tools.ts` — diagnostic and helper tools
- `scripts/verify-imports.mjs` — local verification helper

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/<your-name>/opencode-session-mirror.git
cd opencode-session-mirror
```

### 2. Install dependencies

```bash
npm install
```

### 3. Build the plugin

```bash
npm run typecheck
npm run build
```

### 4. Load it in OpenCode

You can load the built `dist/index.js` using any OpenCode-supported plugin loading workflow.

Typical approaches:

1. **Local wrapper file** that re-exports `dist/index.js`
2. **OpenCode plugin config** referencing the package
3. **Published npm package** after release

> Keep machine-specific wrapper files local. Do not commit them into this repository.

---

## Let an LLM install it for you

If your assistant can edit files and run terminal commands, you can give it a one-shot instruction like this:

```text
Install the OpenCode Session Mirror plugin from this repository.

Steps:
1. Clone the repo.
2. Run npm install.
3. Run npm run typecheck and npm run build.
4. Create a local OpenCode plugin wrapper that re-exports the built dist/index.js.
5. Do not commit any machine-specific absolute paths or generated mirror data.
6. Verify that manifest.json and readable export files are created after sending a message in OpenCode.
```

If your LLM supports OpenCode plugin config editing, you can also tell it:

```text
Install this as an OpenCode plugin, keep all machine-specific loader paths local, and verify the mirror export workflow without committing any local state.
```

---

## Typical mirror storage locations

### Windows
- `%APPDATA%\\opencode-session-mirror\\`

### macOS
- `~/Library/Application Support/opencode-session-mirror/`

### Linux
- `${XDG_DATA_HOME:-~/.local/share}/opencode-session-mirror/`

---

## Usage

After the plugin is loaded:

1. Open OpenCode Desktop or TUI.
2. Create or continue a session.
3. Wait until the session becomes idle or updates.
4. Check the mirror root.

You should see:

- `manifest.json`
- `status.json`
- exported session files

Expected behavior:

- export filenames become readable
- deleted sessions are removed from mirror exports
- archived sessions are moved to `exports/archived/`

---

## Verification checklist

### Plugin activity
- plugin loads successfully
- `status.json` is created
- `manifest.json` is created or updated

### Export behavior
- sending a message produces or updates a mirrored export
- the export file name is readable

### Cleanup behavior
- deleting a source session removes the mirrored export
- archiving a source session moves it into `exports/archived/`

### Safety behavior
- repository contains no personal absolute paths
- repository contains no generated mirror data

---

## Privacy and publishing safety

Before pushing to GitHub, make sure you do **not** include:

- local plugin wrapper files
- absolute machine paths
- generated mirror output
- local logs
- session JSON data created on your own machine
- `node_modules/`
- `dist/` if you do not want to publish build artifacts

This repository should contain **source code and documentation only**.

---

## Current status

- plugin load verified in a real OpenCode environment
- mirror export verified
- manifest generation verified
- readable naming implemented
- cleanup and archive logic implemented
- project-scoped visibility confirmed as official OpenCode behavior

---

## Roadmap

- full-text mirror search
- Markdown export
- JSONL export
- session backup / restore
- cross-project browsing tools
- richer archive management

---

## License

MIT
