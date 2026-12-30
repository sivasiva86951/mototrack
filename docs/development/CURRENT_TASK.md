# Current Task

Last updated: `2026-12-30`

## Active Task

Encrypt all MotoTrack URL paths (`/r/<base64url>`) with per-browser AES-256-GCM (`crypto.subtle`), verify reload/Back/legacy-hash/tamper behavior, update KB docs, push to GitHub, and publish to Vercel.

## Relevant Files

- `src/utils/urlCrypto.ts`, `src/App.tsx`, `public/sw.js`
- `docs/knowledge-base/{ROUTING,DECISIONS,COMPONENT_GUIDE,CHANGELOG}.md`, `docs/development/{CURRENT_TASK,PROGRESS}.md`

## Expected Behavior

- Every route displays `/r/<encrypted>` with no plaintext page names or query actions; hard reload & Back/Forward work; legacy `#hash` upgrades in-place; invalid/foreign tokens fall back safely to `dashboard`.

## Implementation Status

- Completed: `urlCrypto.ts`, `App.tsx`, `sw.js` (`mototrack-pwa-v5`), `npm run build` & `npm run lint` (`0` errors), all 7 headless Chromium encrypted-URL tests passed, KB updated.
- Pending: none.

## Next Likely User Tasks (Backlog)

- Configure `CALLMEBOT_API_KEY` in Vercel Environment Variables if automated WhatsApp sending is desired (manual user step).
- Fix stale test string in `tests/mototrack.test.ts` (`'Default Motorcycle Schedule (Editable)'` vs `'Default Schedule (Editable)'`) and add `"test"` script in `package.json`.
- Code-split heavy PDF/chart modules to bring main Vite bundle below `500 kB`.
- Remove unused legacy files (`FirebaseStoragePanel.tsx`, `FirebaseGuideModal.tsx`, starter SVGs/PNG) only if user confirms.
