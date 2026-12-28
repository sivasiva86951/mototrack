# Current Task

Last updated: `2026-12-28`

## Active Task

Create and maintain the repository Knowledge Base (`AGENTS.md`, `docs/knowledge-base/*`, `docs/development/*`) so future AI coding agents can navigate MotoTrack efficiently with minimal token usage.

## Relevant Files

- `AGENTS.md`
- `docs/knowledge-base/*.md` (17 files)
- `docs/development/CURRENT_TASK.md`
- `docs/development/PROGRESS.md`

## Expected Behavior

- All docs accurately reflect verified repository source code (no imagined architecture, no secrets).
- Future agents follow `AGENTS.md` → `docs/knowledge-base/README.md` lookup table and read only task-relevant docs.

## Implementation Status

- Completed: repository inspection, `AGENTS.md`, all 17 knowledge-base docs, `CURRENT_TASK.md`, `PROGRESS.md`.
- Pending: none for the knowledge-base task.

## Next Likely User Tasks (Backlog)

- Configure `CALLMEBOT_API_KEY` in Vercel Environment Variables if automated WhatsApp sending is desired (manual user step).
- Fix stale test string in `tests/mototrack.test.ts` (`'Default Motorcycle Schedule (Editable)'` vs `'Default Schedule (Editable)'`) and add `"test"` script in `package.json`.
- Code-split heavy PDF/chart modules to bring main Vite bundle below `500 kB`.
- Remove unused legacy files (`FirebaseStoragePanel.tsx`, `FirebaseGuideModal.tsx`, starter SVGs/PNG) only if user confirms.
