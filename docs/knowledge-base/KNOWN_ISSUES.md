# Known Issues & Technical Debt

Last reviewed: `2026-12-28`

## Known Limitations

| Area | Detail |
|---|---|
| Test runner | `tests/mototrack.test.ts` has no `"test"` script in `package.json`; stale assertion expects `'Default Motorcycle Schedule (Editable)'` while `getDefaultScheduleForVehicle` currently sets `'Default Schedule (Editable)'` (verify before running). |
| `html2canvas` dependency | Used by `src/utils/tamilPdfReport.ts` but not declared directly in `package.json` (`UNKNOWN` if hoisted/installed transitively). |
| Bundle size | Main chunk `dist/assets/index-*.js` is `~2.7 MB` (`~775 kB` gzipped) — Vite warns >500 kB; route/PDF lazy splitting not yet implemented. |
| Firestore 1 MB limit | Single document per user (`users/{uid}/mototrack/database`); base64 photos/PDFs may be stripped for Firestore writes (preserved locally / Storage fallback). |
| WhatsApp API auth | `api/whatsapp-notify.ts` has no caller auth/rate-limiting; `CALLMEBOT_API_KEY` env var must be added in Vercel for automated sends. |
| Live E2E testing | No automated Playwright E2E suite in repo (automated runs cannot authenticate with a personal Google account). |
| Firebase security rules | `.rules` files are **not** committed to the repo (`UNKNOWN` exact deployed rules). |

## Lint Warnings (0 Errors)

`oxlint` reports `28` pre-existing non-blocking warnings (`react(purity)` for `new Date()`/`Date.now()` defaults, `react(only-export-components)` on `button.tsx`/`badge.tsx`/`pagination.tsx`/`categoryVisuals.tsx`/`MotoTrackContext.tsx`, `react(set-state-in-effect)` in `AppShell`/`AuthScreen`/`ExpensesPage`/`SettingsPage`/`FirebaseStoragePanel`, `react(immutability)`/`react(refs)` in `MotoTrackContext.tsx`).

## Unused / Legacy Files

- `src/components/FirebaseStoragePanel.tsx` and `src/components/FirebaseGuideModal.tsx` are retained in repo but unused by active pages (replaced by quiet `BackupSyncPanel.tsx`).
- `FIREBASE_SETUP_GUIDE.md` remains in repo root for BYO-Firebase reference.
- `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg` appear to be leftover Vite starter assets (`UNKNOWN` if imported anywhere — check before deleting).
