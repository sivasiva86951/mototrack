# Changelog

Last reviewed: `2026-12-28` (derived from `git log`).

## 2026-12-28

- `docs` — Created root `AGENTS.md`, full `docs/knowledge-base/` (17 files), and `docs/development/` continuity files (`CURRENT_TASK.md`, `PROGRESS.md`).
- `ee48b11` — Showed overdue/soon day count alongside remaining km on `VehicleHealthCard` dials (e.g., `19d over · 50 km left`).
- `8b1cec6` — Added `src/config/fuelStations.ts` petroleum/EV station dropdown + mandatory Location validation across `AddFuelModal`, `InitialFuelSetup`, `DynamicExpenseForm`, and `FuelMileagePage` (mobile modal + desktop inline).
- `77284ff` — Added adaptive light/dark semantic tokens (`--mt-success`, `--mt-warning`, `--mt-error`, `--mt-error-container`) and unified `.mt-kpi-card`, `.mt-icon-chip`, `.mt-accent-top-*`, and `.mt-report-card` across all 12 pages.
- `bd43114` — Modernized `TimelinePage` with blueprint dotted canvas, KPI strip, count-badged filters, gradient icon nodes, `START`/`LATEST` endcaps, `#step` numbers, and click-to-inspect detail modal.
- `083e8f7` — Improved mobile `FuelMileagePage` usability with `Fuel Logs` / `Stats & Chart` toggle, larger tap targets, and portaled mobile edit modal.
- `710348b` — Redesigned `SettingsPage` (`Vehicle` & `Profile` tabs) side-by-side to eliminate desktop page scrolling and fixed light-mode contrast on `Remove` / `Sign Out`.
- `e965398` — Raised `SelectContent` to `z-[150]` and `Dialog` to `z-[120]` so dropdowns render above portaled `z-[100]` modals.
- `cb26213` — Added editable `Start Days` / `End Days` and `Track by KM only` toggle on Service #1–#3 cards, bulk editor, and `maintenanceEngine.ts`.
- `1f12ff3` — Synced `tl_init_*` purchase milestone dynamically with `VehicleProfile` and removed bogus `vehicle.odometer` (`450 km`) from accessory timeline events.
- `b1468ee` / `6d4a9f4` — Redesigned `TimelinePage` as a single-page compact 5-column theme-matched serpentine roadmap with readable dates (`09 Nov 2026`).
- `1403847` — Converted `AccessoriesPage` to list-only view (removed card grid and view toggle).
- `21bfa5d` — Created reusable `usePagination` / `<Pagination />` across 8 list/grid/table pages, created `src/assets/common.css`, deleted dead `src/App.css`, and removed all inline JSX `style={{}}` / `contentStyle={{}}` props.
- `61ac4b0` — Fixed bidirectional fuel station sync between `FuelRecord` and `ExpenseRecord` and replaced flat health bars with SVG speedometer dials.
- `7f6e71d` — Portaled `ModalWrapper`, `AddVehicleModal`, `AuditHistoryModal`, and `ManualReviewModal` to `document.body`, deleted `SyncStatusBadge.tsx`, hid routine sync UI, and implemented independent grid/table scrolling.

## Earlier Milestones

- `1563080` — Live vehicle photo preview & full-size modal in Settings.
- `9ce7dc3` — Offline-first `MotoTrackSyncController`, privacy-first `BackupSyncPanel`, `VehicleHealthCard`, dedicated `DocumentsPage`.
- `304ab43` / `8df7917` / `46446d1` — CallMeBot + Meta WhatsApp Cloud API endpoint (`api/whatsapp-notify.ts`) and one-tap `wa.me` notifications.
- `8158145` — Redesigned geometric MotoTrack logo + PWA icons + `sw.js` `mototrack-pwa-v4`.
- `7c30d4c` — Bidirectional deletes across Fuel, Maintenance, Accessories, and Expenses.
- `4f2afb7` — Manrope + Inter typography system (`src/assets/typography.css`).
- `18759c7` / `32931e9` — English & large-font Tamil PDF ownership reports.
- `ff76931` — Per-record bidirectional cloud merge (`src/utils/dbMerge.ts`) with `deletedIds` tombstones.
