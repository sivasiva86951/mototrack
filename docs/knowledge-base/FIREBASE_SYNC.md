# Firebase Synchronization

Last reviewed: `2026-12-28` · Sources: [`src/services/syncEngine.ts`](../../src/services/syncEngine.ts), [`src/services/firebaseStorageService.ts`](../../src/services/firebaseStorageService.ts), [`src/utils/dbMerge.ts`](../../src/utils/dbMerge.ts).

## Core Principle

**Firebase is strictly internal infrastructure.** Synchronization runs **silently** in the background. Do **not** render routine sync badges, status banners, progress bars, Firestore paths, document IDs, or raw Firebase errors in normal app UI.

## Storage & Auth Modes

Configured via `mototrack_firebase_settings_<userId>` (managed quietly in `Settings → Backup` via `src/components/BackupSyncPanel.tsx`):

- `local`: Browser `localStorage` only; no cloud writes.
- `default`: Uses app env vars (`VITE_FIREBASE_*`) with Google sign-in.
- `byo`: User's own Firebase project config (stored locally; legacy UI panel `FirebaseStoragePanel.tsx` exists but is unused).

## Sync Lifecycle (`MotoTrackSyncController`)

1. **Startup (`initialize()`)**: Reads settings → verifies `getCurrentFirebaseUser` → pulls cloud doc → merges via `mergeDatabases()` → attaches real-time Firestore `onSnapshot` listener (`subscribeToCloudDatabase`).
2. **Create / Update / Delete**: UI mutates `MotoTrackContext` → immediately writes `localStorage` → calls `syncController.enqueueChange()` → persists pending count in `mototrack_sync_queue_<userId>` → debounces `1200ms` → calls `flushNow()`.
3. **Offline Handling**: Checks `navigator.onLine`; marks queue offline safely without blocking CRUD. Flushes automatically when browser fires `online` (`handleOnline()`).
4. **Retry Mechanism**: On error, increments `retries` and schedules retry via exponential backoff: `[3000, 8000, 20000, 45000, 60000]` ms.
5. **Restore**: `BackupSyncPanel` allows manual account connect, disconnect, and restore when switching devices.

## Conflict Resolution & Deletion Sync (`src/utils/dbMerge.ts`)

- **Per-record merge by `id`**: Compares `updatedAt || timestamp || createdAt` (newest wins).
- **Tombstones (`deletedIds`)**: Deletions store `{ [id]: deletedAtISO }`. Records with timestamp `<= deletedAt` are dropped on both local and cloud during merge so deleted items do not reappear on another device.
- **Immutable audit logs**: `auditLogs` merges with empty tombstone map `{}` (never deleted) and sorts descending by `timestamp`.
- **Media preservation**: Because Firestore documents have a **1 MB limit**, `firebaseStorageService.ts` strips large base64 media before writing to Firestore. During merge, local `imageUrl` / `meterImage` / `receiptUrl` / `fileDataUrl` are preserved if the cloud copy lacks them.

## Security Rules & Env Config

- **Firestore / Storage security rules**: Defined in the user's Firebase Console (`UNKNOWN` — not committed in this repo as `.rules` files). Expected scoping: per-authenticated `request.auth.uid == uid`.
- **Env variable names only**: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`. Never commit `.env.local` or hardcode credentials in docs.

## Known Limitations

- Single Firestore document per user (`users/{uid}/mototrack/database`) means base64 images/PDFs may be stripped for Firestore writes (kept locally / in Storage fallback).
- Same-second concurrent edits use simple key-count fallback when timestamps tie.
- If a user switches from `MotoTrack` `default` mode to a new device without signing into the same Google account or enabling Automatic Backup on device 1, records stay local only.
