# Changelog

Last reviewed: `2026-12-30` (derived from `git log`).

## 2026-12-30

- `reminders-modern-ui` — Redesigned `RemindersPage` into a modern compact cockpit with interactive 4-KPI summary strip, count-badged category/status filter tabs, balanced 2-column cards with calm semantic left rails (`.mt-rem-card*` / `.mt-progress-secondary`), category icon chips, `%` badges, empty state, and compact modal controls; replaced hardcoded `45%`/`65%` PUC/OD/TP insurance progress in `buildVehicleReminders()` with actual elapsed-window percentages (`src/pages/RemindersPage.tsx`, `src/assets/common.css`, `src/utils/calculations.ts`).
- `870694f` — Enabled editing `source` (`Initial`, `Fuel`, `Manual`, `Maintenance`, `Correction`) via `ShadcnSelect` in both desktop and mobile `OdometerPage` edit controls, included `source` in odometer audit diffs, and automatically synced `vehicle.initialOdometer` and `tl_init_*` milestone odometer (with `updatedAt`) when an `initial` reading is added/reassigned/updated (`src/pages/OdometerPage.tsx`, `src/store/MotoTrackContext.tsx`).
- `e83179a` — Added mandatory commit, push, and Vercel production deploy rule (step 11) to `AGENTS.md`.
- `2f97509` — Updated `VehicleHealthCard` speedometer dials from `E / F` to numeric `0 / 100` scale labels below arc endpoints (both `mini` pods and `master` cluster gauge) with tightened geometry (`src/components/VehicleHealthCard.tsx`, `src/assets/common.css`).
- `bfbff53` — Fixed cross-device Web vs Mobile divergence across all entities: added `updatedAt?: string` (and `createdAt?` on `TimelineEvent`/`ReminderItem`) to all mutable types in `src/types.ts`; stamped `updatedAt` on every create/update and enriched `updateVehicle` audit diffs + added missing `deletedIds` tombstones in `deleteVehicle`/`deleteVehicleDocument` (`src/store/MotoTrackContext.tsx`); upgraded `src/utils/dbMerge.ts` with `auditLogs` max-timestamp healing, canonical non-media equality checks (zero echo loop on stripped media/key order), audit `updatedValue` tie-breaking, and deterministic cloud tie convergence; updated `src/services/syncEngine.ts` to pull-and-merge before `flushNow()` uploads, reconcile on `focus`/`visibilitychange` with `initInFlight` + 2s throttle, and preserve mid-upload edits; switched `computeVehicleHealth()` default `todayIso` to local date (`src/utils/vehicleHealth.ts`); added merge unit tests to `tests/mototrack.test.ts`.
- `cacda72` — Added AES-256-GCM encrypted URL path routing (`src/utils/urlCrypto.ts`) using Web Crypto API (`crypto.subtle`), per-browser key (`mototrack_route_key_v1`), fresh 12-byte IV per navigation (`/r/<base64url>`), legacy `#hash` auto-upgrade, `popstate` Back/Forward support, safe tampered-token fallback to `dashboard`, and `public/sw.js` `mototrack-pwa-v5` (skips caching unique `/r/*` paths).
- `74acd46` — Committed & pushed full QA audit fixes, mobile nav center `+` quick-add, exact 2-decimal fuel quantity reconciliation (`formatFuelQuantity()`), distance-weighted `avgEfficiency`, unified `cost/km`, and KB doc updates (deployed to `https://mototrack360.vercel.app`).

## 2026-12-28

- `qa-audit` (working tree) — Full end-to-end QA audit across all 12 screens, onboarding flows, Light/Dark modes, and desktop (`1440×900`) + mobile (`390×844`):
  - **Functional fixes**: removed outside-click close on `AddVehicleModal`; fixed `RemindersPage` `isCustom` guard to exclude `rem_sched_*` and show `Overdue` red status; stopped `DocumentsPage` & `MyBikePage` from leaking OD `insuranceProvider` into TP Insurance; cleared stale `insuranceExpiry` on save and added Archived Vehicles restore/delete panel in `MyBikePage`; synced `ExpensesPage` date range on vehicle switch + added `All`/`3M` toggle; added validation error toasts on `FuelMileagePage` & `OdometerPage` inline edits; wrapped manual PDF delete in `ConfirmDialog`; fixed invalid `superbike`/`cruiser` `VehicleType` values in `SettingsPage` + added backup import error toast & `min` constraints; added `addAccessory`/`updateAccessory` audit logs in `MotoTrackContext`; wired `DynamicExpenseForm` edits back to `maintenanceLogs` & `accessories`; compressed uploaded photos in `DynamicExpenseForm`, `VehicleWizard`, and `AccessoriesPage`; added `expiryDate >= issueDate` check + `Remove` attachment buttons in `DocumentsPage` & `OdometerPage`.
  - **UI & responsiveness polish**: moved mobile quick-add `+` button into the bottom nav bar (eliminating overlap with `<Pagination />` Next buttons); made Sonner `<Toaster />` theme-aware at `bottom-right` with mobile bottom offset; added outside-click + Escape close & mobile-safe width to `AppShell` popovers and theme-adaptive `text-primary` wordmark; replaced remaining native `<select>` elements (`AppShell` mobile drawer, `VehicleWizard`, `InitialFuelSetup`, `ServiceScheduleManager`) with `ShadcnSelect`; aligned `FuelMileagePage` & `OdometerPage` table header/cell padding (`px-3`); fixed `AnalyticsReportsPage` light-mode Y-axis contrast, featured Tamil PDF banner + balanced 3×2 grid, and real monthly CSV aggregation; fixed `RemindersPage` light-mode WhatsApp contrast; showed `—` (`Needs 2nd refill`) on `DashboardPage` when mileage is unmeasured and calendar-based `monthlyData` filtering; normalized modal inputs to `h-[34px] rounded-lg` and balanced `Full Tank Refill` checkbox layout; unified `ProductTour` logo, removed duplicate `Skip Introduction`, and standardized white CTA text across `AuthScreen` & `ProductTour`.
- `c0038af` — Created root `AGENTS.md`, full `docs/knowledge-base/` (17 files), and `docs/development/` continuity files (`CURRENT_TASK.md`, `PROGRESS.md`).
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
