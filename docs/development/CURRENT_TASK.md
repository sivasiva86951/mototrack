# Current Task

Last updated: `2026-12-30`

## Active Task

Fix cross-device Web vs Mobile value divergence so all edited/deleted records converge identically across devices (`updatedAt` timestamps, `dbMerge.ts` audit-log healing & canonical non-media tie-breaker, pull-before-write `syncEngine.ts`, local `todayIso` in `vehicleHealth.ts`), update KB docs, push to GitHub, and deploy to Vercel.

## Relevant Files

- `src/types.ts`, `src/store/MotoTrackContext.tsx`, `src/utils/dbMerge.ts`, `src/services/syncEngine.ts`, `src/utils/vehicleHealth.ts`, `tests/mototrack.test.ts`
- `docs/knowledge-base/{FIREBASE_SYNC,DATABASE_SCHEMA,CHANGELOG}.md`, `docs/development/{CURRENT_TASK,PROGRESS}.md`

## Expected Behavior

- Editing or deleting any vehicle, schedule, fuel, odometer, expense, maintenance, accessory, manual doc, or reminder on Web or Mobile converges to the exact same values on both devices with zero Firestore echo loop and zero routine sync UI.
- Previously diverged records without `updatedAt` (e.g., `purchaseDate` affecting Vehicle Health percentages) converge via `auditLogs` timestamps/values or deterministic cloud tie-breaking.

## Implementation Status

- Completed: `types.ts`, `MotoTrackContext.tsx`, `dbMerge.ts`, `syncEngine.ts`, `vehicleHealth.ts`, `tests/mototrack.test.ts`, `npm run build` (`0` errors), `npm run lint` (`0` errors), standalone `jiti` merge & health verification (`ALL_MERGE_CHECKS_PASSED`), KB updated.
- Pending: user refresh on both Web and Mobile after deploy (and one-time re-save of `Purchase Date` only if the stale pre-fix device happened to overwrite cloud before this deploy).

## Next Likely User Tasks (Backlog)

- Configure `CALLMEBOT_API_KEY` in Vercel Environment Variables if automated WhatsApp sending is desired (manual user step).
- Fix stale test string in `tests/mototrack.test.ts` (`'Default Motorcycle Schedule (Editable)'` vs `'Default Schedule (Editable)'`) and add `"test"` script in `package.json`.
- Code-split heavy PDF/chart modules to bring main Vite bundle below `500 kB`.
- Remove unused legacy files (`FirebaseStoragePanel.tsx`, `FirebaseGuideModal.tsx`, starter SVGs/PNG) only if user confirms.
