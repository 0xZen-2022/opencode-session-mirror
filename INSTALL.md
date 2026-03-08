# Install

## Build

```bash
npm install
npm run typecheck
npm run build
```

## Load the plugin

Load the built `dist/index.js` through your preferred OpenCode plugin mechanism.

Recommended options:

1. a local wrapper plugin file that re-exports the built plugin
2. a package reference in your OpenCode plugin config
3. an npm package after publishing

## Important publishing rule

Do **not** commit machine-specific loader files or absolute paths into the repository.

Examples of things that should stay local:

- local plugin wrapper files
- absolute filesystem paths
- local mirror output
- local logs

## Verification checklist

1. Open OpenCode Desktop or TUI.
2. Start or resume a session.
3. Allow the plugin to initialize.
4. Confirm the mirror root is created for your platform.
5. Confirm export files appear under the mirror root.
6. Confirm `manifest.json` is updated.
7. Confirm export filenames are readable.
8. Delete or archive a session and confirm the mirror store is cleaned or reorganized.
