# Testing

## Goal

Validate that the plugin loads in OpenCode, exports mirrored sessions, and keeps the mirror store organized.

## Automated checks already completed

- `npm install`
- `npm run typecheck`
- `npm run build`

## Manual validation

### 1. Plugin load

- Restart OpenCode Desktop or TUI.
- Trigger any normal session workflow.
- Check that the plugin-created mirror directory exists.

### 2. Export validation

- Create or continue a session until it becomes idle.
- Inspect the platform-specific mirror root.
- Confirm a JSON export file exists.
- Confirm the file name is readable.
- Inspect `manifest.json`.
- Inspect `status.json`.
- Confirm `state` becomes `initialized` or `exported`.

### 3. Optional legacy detection validation

- Confirm a legacy source exists if you plan to test legacy import.
- Use `session_bridge_status`.
- Confirm `detectedLegacySessions` is greater than zero if legacy sessions exist.

### 4. Cleanup validation

- Delete a source session and confirm the mirrored export is removed.
- Archive a source session and confirm the mirrored export moves into `exports/archived/`.

### 5. Safety validation

- Confirm no unrelated OpenCode config values were changed.
- Confirm the repository itself does not contain personal machine paths or generated session data.

## Known limitations

- Legacy import is implemented in code but not enabled by default.
- Export currently relies on session lifecycle events such as `session.idle`, `session.status`, `session.updated`, and `session.deleted`.
- This version mirrors session content into a normalized JSON store rather than mutating OpenCode internal storage.
