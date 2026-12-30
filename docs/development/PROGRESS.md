# Project Progress

Last updated: `2026-12-30` · Live URL: `https://mototrack360.vercel.app` · Last app commit: `cacda72`.

## Completed Features

- [x] Multi-vehicle garage with photo upload & compression, adaptive 6-theme cockpit, Light/Dark mode (`src/themes.ts`).
- [x] Manrope + Inter typography (`src/assets/typography.css`) + centralized CSS (`src/assets/common.css`, zero inline JSX styles).
- [x] Fixed `100dvh` independent-scrolling shell with sticky table headers, portaled modals (`z-[100]`), `Dialog` (`z-[120]`), `Select` (`z-[150]`).
- [x] Silent offline-first Firebase sync (`MotoTrackSyncController` + `dbMerge.ts` tombstones + hidden technical UI).
- [x] Unified Expense Ledger with dynamic 13-category form, default 3-month filter, Filtered Total card, CSV / English PDF / large-font Tamil PDF exports.
- [x] Fuel & Mileage with petroleum/EV station brand dropdown, mandatory location, bidirectional expense sync, desktop inline edit, mobile `Logs`/`Stats & Chart` switcher & edit modal.
- [x] Maintenance & Service #1–#3 with editable KM ranges, editable Day windows, `KM only` toggle, free labour (`₹0`), PDF manual extractor, and read-only audit log.
- [x] Speedometer-style **Vehicle Health Cluster** with explicit KM + overdue/due-soon day readouts.
- [x] List-only **Accessories & Modifications** with optional photo & auto-artwork.
- [x] Private **Vehicle Document Vault** (RC, standalone OD, TP, PUC, invoices, expiry badges, preview).
- [x] Modern single-page serpentine **Ownership Timeline** (KPI strip, count pills, gradient icon nodes, `START`/`LATEST` endcaps, detail modal, accurate meter readings).
- [x] Reusable `usePagination` / `<Pagination />` (`Showing 1 of 1`) across 8 grid/list/table pages.
- [x] Side-by-side **Settings** tabs & WhatsApp alert integration (one-tap `wa.me` + `api/whatsapp-notify.ts`).
- [x] Centralized AI Knowledge Base (`AGENTS.md`, `docs/knowledge-base/*`, `docs/development/*`).
- [x] Full end-to-end desktop/mobile & Light/Dark QA audit with fixes for `AddVehicleModal` backdrop, `RemindersPage` `rem_sched_` guard & `Overdue` display, OD/TP insurance leak, `MyBikePage` archived vehicle restore, `ExpensesPage` vehicle date sync & `All`/`3M` toggle, `FuelMileagePage`/`OdometerPage` alignment & inline edit validation toasts, `MotoTrackContext` accessory audit logs & `DynamicExpenseForm` bidirectional sync, mobile bottom-nav center `+` quick-add, theme-aware `bottom-right` Sonner `<Toaster />`, `ShadcnSelect` consistency, image compression, `AnalyticsReportsPage` light-mode chart contrast + balanced 3×2 report grid + real monthly CSV, and `ProductTour`/`AuthScreen` branding polish.
- [x] Exact 2-decimal fuel quantity reconciliation (`formatFuelQuantity()` integer-hundredths summation fixing `16.3 L` vs `16.1 L` drift), integer-rounded `totalCost`, true distance-weighted `avgEfficiency`, and consistent `fuelCostPerKm` (`null` → `—`).
- [x] AES-256-GCM encrypted URL path routing (`/r/<base64url>` via `src/utils/urlCrypto.ts`, `public/sw.js` `mototrack-pwa-v5`).
- [x] Cross-device sync convergence across all entities (`updatedAt` timestamps on all mutations, `deleteVehicle`/`deleteVehicleDocument` tombstones, `dbMerge.ts` audit-log healing + canonical non-media tie-breaker, pull-before-write `syncEngine.ts`, local `todayIso` in `vehicleHealth.ts`).

## Outstanding Issues

See [`../knowledge-base/KNOWN_ISSUES.md`](../knowledge-base/KNOWN_ISSUES.md):
- Missing `"test"` script in `package.json` & one stale assertion in `tests/mototrack.test.ts`.
- Main bundle size warning (~2.7 MB unsplit).
- Firestore 1 MB limit strips base64 media on cloud doc write.
- Automated WhatsApp requires user to set `CALLMEBOT_API_KEY` in Vercel env vars.
- Unused legacy files retained (`FirebaseStoragePanel.tsx`, `FirebaseGuideModal.tsx`).
- No automated E2E browser tests or committed `.rules` files.

## Next Implementation Steps

1. User verification on live mobile/desktop (`https://mototrack360.vercel.app`) across Fuel dropdown, Chain Lubrication readout, Timeline, Settings, and Add Service modal dropdown.
2. Add `"test"` script & align stale assertion in `tests/mototrack.test.ts`.
3. Optionally lazy-load PDF/report generators and remove unused legacy files when approved.
