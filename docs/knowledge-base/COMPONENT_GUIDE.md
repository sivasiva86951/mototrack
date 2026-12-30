# Component Guide

Last reviewed: `2026-12-30`

## UI Primitives (`src/components/ui/`)

| File | Exports & Usage |
|---|---|
| `button.tsx` | `Button`, `buttonVariants` |
| `badge.tsx` | `Badge`, `badgeVariants` |
| `card.tsx` | `Card` family |
| `input.tsx`, `label.tsx`, `separator.tsx`, `switch.tsx`, `table.tsx`, `tabs.tsx` | Radix/shadcn UI primitives |
| `dialog.tsx` | Portaled Radix Dialog (`z-[120]`) |
| `confirm-dialog.tsx` | `ConfirmDialog` — required for all delete confirmations |
| `select.tsx` | `ShadcnSelect` (accepts `string[]` or `{ value, label }[]`; `SelectContent` portaled at `z-[150]`) |
| `pagination.tsx` | `usePagination(items, defaultSize, resetKey)` + `<Pagination />` (`Showing 1 of 1` / `Showing 1–10 of 13`) |

## Shared Feature Components (`src/components/`)

| File | Purpose |
|---|---|
| `AppShell.tsx` | Fixed `100dvh` sidebar/header/mobile-bottom-nav shell, vehicle switcher, search, theme toggle |
| `QuickModals.tsx` | `ModalWrapper` (portaled `z-[100]`, no outside-click close), `AddExpenseModal`, `AddFuelModal`, `AddMaintenanceModal`, `AddVehicleModal`, `InstallPwaModal` |
| `DynamicExpenseForm.tsx` | Metadata-driven form from `src/config/expenseCategories.ts`; includes station dropdown + mandatory location for fuel/EV and bidirectional fuel↔expense syncing |
| `VehicleHealthCard.tsx` | Speedometer SVG radial cluster (`master` + `mini` dials using `useId()`, `0–100` numeric scale); displays both KM and overdue/soon days (`19d over · 50 km left`) |
| `AuditHistoryModal.tsx` | Portaled read-only immutable audit log viewer with vehicle/type/action/date filters |
| `ServiceScheduleManager.tsx` | Modal editor/importer for manufacturer service schedules (respects `kmOnly`) |
| `ManualReviewModal.tsx` | Portaled two-column review UI comparing extracted PDF manual specs vs page snapshots |
| `ManualExtractionLoader.tsx` | Processing indicator during PDF manual extraction |
| `BackupSyncPanel.tsx` | Quiet `Settings → Backup` panel (auto-backup switch, Google connect/disconnect, restore; zero sync badges) |
| `MotoTrackLogo.tsx` | Geometric "M" + speedometer arc SVG brand logo (`useId()` gradients) |
| `VehicleWizard.tsx`, `InitialExpenseSetup.tsx`, `InitialFuelSetup.tsx`, `AuthScreen.tsx`, `ProductTour.tsx`, `TourModal.tsx` | Onboarding & auth flow screens |
| `FirebaseStoragePanel.tsx`, `FirebaseGuideModal.tsx` | Legacy unused components (not imported by active routes — see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)) |

## Shared Hooks & Configs

- `useMotoTrack()` / `useActiveVehicle()` (`src/store/MotoTrackContext.tsx`) — primary state & CRUD accessors.
- `usePagination()` (`src/components/ui/pagination.tsx`) — auto-resetting, delete-clamped client pagination.
- `src/config/expenseCategories.ts` — dynamic category field schema (`requiredFields`, `optionalFields`, `hiddenFields`).
- `src/config/fuelStations.ts` — `getStationBrands(isEV)`, `parseStationName(raw, isEV)`, `composeStationName(brand, location)`.

## Shared Utilities (`src/utils/`)

| File | Responsibility |
|---|---|
| `calculations.ts` | `formatCurrency`, `formatFuelQuantity`, `computeFuelStats`, `computeDistanceTravelled`, `computeVehicleMetrics`, `computeExpenseSummaries`, `buildVehicleReminders`, `buildTimelineEvents`, `downloadCSV` |
| `urlCrypto.ts` | `encryptRoutePath`, `decryptRoutePath`, `parseLegacyHashRoute`, `isEncryptedPathname` (Web Crypto AES-256-GCM URL route encryption) |
| `maintenanceEngine.ts` | `getDefaultScheduleForVehicle`, `validateServiceScheduleItem`, `evaluateServiceSchedule`, `parseManualScheduleText`, date diff/add helpers |
| `vehicleHealth.ts` | `computeVehicleHealth` (8 component specs; KM & time worst-ratio evaluation) |
| `dbMerge.ts` | `mergeDatabases` (bidirectional per-record + tombstone merge) |
| `pdfReport.ts` | English ownership PDF (`jspdf` + `jspdf-autotable`) |
| `tamilPdfReport.ts` | Elder-friendly large-font Tamil PDF (`Noto Sans Tamil` + `html2canvas`) |
| `manualExtractor.ts` | `pdfjs-dist` coordinate-based line reconstruction & spec extraction |
| `imageUtils.ts` | Client-side vehicle/doc image compression |
| `indianRegistration.ts` | Indian plate formatting & validation (standard, DL, BH, 5-digit) |
| `whatsapp.ts` | One-tap `wa.me` builders + `/api/whatsapp-notify` caller |
| `categoryVisuals.tsx` | `SmartCategoryThumbnail` + `resolveCategoryVisual` (auto-artwork when no photo exists) |
