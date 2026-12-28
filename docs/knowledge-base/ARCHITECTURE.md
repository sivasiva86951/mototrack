# Architecture

Last reviewed: `2026-12-28`

## High-Level Pattern

MotoTrack is a **local-first React SPA (PWA)** with a single optional Vercel serverless API route (`api/whatsapp-notify.ts`). There is **no custom relational backend**; persistence uses `localStorage` as the primary working store with silent background sync to Firebase (Cloud Firestore primary + Firebase Storage fallback).

```text
UI Pages (src/pages/*) + Shared Components (src/components/*)
        │
        ▼  useActiveVehicle() / useMotoTrack()
MotoTrackContext (src/store/MotoTrackContext.tsx)
   ├── localStorage persistence (mototrack_db_<userId>)
   ├── MotoTrackSyncController (src/services/syncEngine.ts)
   │      ├── Offline queue + exponential backoff retry
   │      ├── Bidirectional ID + tombstone merge (src/utils/dbMerge.ts)
   │      └── firebaseStorageService (Firestore primary + Storage fallback)
   ├── Domain engines (src/utils/calculations.ts, maintenanceEngine.ts, vehicleHealth.ts)
   └── Optional WhatsApp fetch('/api/whatsapp-notify') → CallMeBot / Meta Cloud API
```

## Directory Layout

| Path | Responsibility |
|---|---|
| `src/main.tsx` | React root + service worker registration (unregisters SW in `DEV`) |
| `src/App.tsx` | `MotionConfig`, `MotoTrackProvider`, `Toaster`, onboarding gates, hash page switcher |
| `src/store/MotoTrackContext.tsx` | Global auth, vehicle CRUD, expenses/fuel/odo/maint/accessories/docs/reminders/audit, sync lifecycle |
| `src/services/syncEngine.ts` | `MotoTrackSyncController` (queue, debounce, retry, online/offline listeners, silent status) |
| `src/services/firebaseStorageService.ts` | Firebase SDK init, Google Auth popup, Firestore read/write/snapshot, Storage JSON backup |
| `src/utils/` | Pure business logic (`calculations`, `maintenanceEngine`, `vehicleHealth`, `dbMerge`, `manualExtractor`, `pdfReport`, `tamilPdfReport`, `imageUtils`, `indianRegistration`, `whatsapp`, `categoryVisuals`) |
| `src/config/` | `expenseCategories.ts` (dynamic form schema), `fuelStations.ts` (brands + parse/compose) |
| `src/pages/` | 12 screen modules (see [MODULES.md](MODULES.md)) |
| `src/components/ui/` | Radix/shadcn UI primitives + `ConfirmDialog` + `Pagination` |
| `src/assets/` | `typography.css` (Manrope + Inter), `common.css` (shared layout, KPI, gauge, snake timeline, pagination) |
| `api/whatsapp-notify.ts` | Vercel serverless POST endpoint for CallMeBot / Meta WhatsApp API |
| `public/` | PWA manifest, icons, service worker (`mototrack-pwa-v4`) |

## State Management

- Single React Context (`MotoTrackContext`) holds `currentUser`, `db` (`UserDatabase`), `activeVehicle`, and vehicle-scoped derived slices (`vehicleExpenses`, `vehicleFuelLogs`, `vehicleOdometerLogs`, `vehicleMaintenanceLogs`, `vehicleAccessories`, `vehicleVaultDocuments`, `vehicleCustomReminders`, etc.).
- Mutations update React state immediately, persist to `localStorage`, record immutable `auditLogs` entries, and enqueue background sync via `syncController.enqueueChange()`.
- No Redux, Zustand, TanStack Query, or React Router is installed.

## Background Processes

1. **Silent Cloud Sync**: Debounced (`1200ms`) push on mutation, Firestore `onSnapshot` listener for real-time cross-device merge, `online`/`offline` listeners, exponential backoff retries (`[3s, 8s, 20s, 45s, 60s]`).
2. **Service Worker (`public/sw.js`)**: Caches shell assets under `mototrack-pwa-v4` for offline PWA launch.
3. **Owner Manual Extraction (`src/utils/manualExtractor.ts`)**: Runs client-side using `pdfjs-dist` (`pdf.worker.min.mjs`).

## Related Docs

[FIREBASE_SYNC.md](FIREBASE_SYNC.md) · [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) · [ROUTING.md](ROUTING.md) · [DECISIONS.md](DECISIONS.md)
