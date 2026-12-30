# Modules

Last reviewed: `2026-12-30`

| Module | `PageId` | File | Scroll Mode | Pagination |
|---|---|---|---|---|
| Dashboard | `dashboard` | `src/pages/DashboardPage.tsx` | Page scroll | N/A (recent top 6) |
| My Vehicles | `my-bike` | `src/pages/MyBikePage.tsx` | Page scroll | N/A (tabbed details) |
| Expenses | `expenses` | `src/pages/ExpensesPage.tsx` | Independent table/cards | `10 / 20 / 50` |
| Fuel & Mileage | `fuel` | `src/pages/FuelMileagePage.tsx` | Independent table/cards | `10 / 20 / 50` |
| Odometer Log | `odometer` | `src/pages/OdometerPage.tsx` | Independent table/cards | `10 / 20 / 50` |
| Maintenance | `maintenance` | `src/pages/MaintenancePage.tsx` | Page scroll | Logs: `10 / 20 / 50` |
| Accessories & Mods | `accessories` | `src/pages/AccessoriesPage.tsx` | Independent list-only | `10 / 20 / 50` |
| Vehicle Documents | `documents` | `src/pages/DocumentsPage.tsx` | Independent vault scroll | `6 / 12 / 24` |
| Ownership Timeline | `timeline` | `src/pages/TimelinePage.tsx` | Single-page serpentine | None (all events) |
| Analytics & Reports | `analytics` | `src/pages/AnalyticsReportsPage.tsx` | Page scroll | N/A |
| Reminders | `reminders` | `src/pages/RemindersPage.tsx` | Independent card grid | `6 / 8 / 12 / 24` |
| Settings | `settings` | `src/pages/SettingsPage.tsx` | Side-by-side tabbed | N/A |

## Module Highlights

- **Dashboard**: Hero vehicle overview, 6 KPI cards in ₹ (reconciled without double-counting; shows `—` / `Needs 2nd refill` when mileage is null), speedometer `VehicleHealthCard`, Recharts monthly stacked bar (calendar-date timeframe filter) + category pie charts, recent activity, upcoming/overdue reminders.
- **My Vehicles**: Garage switcher/archive/delete plus Archived Vehicles restore/delete panel, hero photo upload, `Financing & EMI` and `Documents & Insurance` (RC, independent OD & TP without cross-fallback, PUC) tabs.
- **Expenses**: 3 summary KPIs, compact mobile filter layout + single-line desktop filter bar (category, default last-3-months synced per vehicle with `All`/`3M` toggle, sort, search), dedicated **Filtered Total Amount** card, CSV/English PDF/Tamil PDF export, read-only `resolvedExpenses` sync for linked fuel titles, bidirectional edit sync for fuel/maintenance/accessories, audit history & `ConfirmDialog`.
- **Fuel & Mileage**: Desktop shows 6 KPIs + spend/mileage toggle `AreaChart` (adaptive Light/Dark tokens) + sticky inline-editable table (aligned `px-3` columns, validation error toasts). Mobile (`< sm`) shows 2 compact KPIs + `Fuel Logs` / `Stats & Chart` switcher + portaled edit modal. Both use `fuelStations.ts` brand dropdown + mandatory location.
- **Odometer Log**: Current/initial/travelled distance cards, inline edit (date, value, **editable `source`**, notes) with validation error toast and automatic `vehicle.initialOdometer` / `tl_init_*` milestone sync when editing `initial` readings, optional meter photo with `Remove`, audit history, correction flag for lower readings.
- **Maintenance & Service History**: Editable Service #1–#3 cards (`Start/End KM`, `Start/End Days`, `Track by KM only`, `Cost`, enable/disable, `Labour: FREE`), bulk schedule panel, clear service-wise cost breakdown, speedometer `VehicleHealthCard`, editable material/parts history table, PDF owner manual extractor (`ManualReviewModal`) with `ConfirmDialog` on manual delete.
- **Accessories & Modifications**: **List-only view** (card grid intentionally removed), spend summary KPIs, category/search/sort filters, optional compressed photo upload with preview & auto-artwork (`SmartCategoryThumbnail`), full create/update/delete audit logging.
- **Documents**: Expiry KPI cards (Active / Expiring Soon / Expired), Core Compliance Status (RC, OD, independent TP without OD fallback, PUC), uploaded vault docs with image/PDF preview, `expiryDate >= issueDate` check, `Remove` attachment button (4 MB PDF limit check).
- **Ownership Timeline**: Blueprint dotted single-page 5-column serpentine S-curve on `md+` (vertical node rail on `< sm`), KPI strip (`Days Owned`, `Fuel`, `Gear & Service`, `Journey Spend`), count-badged filter pills, `START`/`LATEST` endcaps, gradient icon nodes, click-to-open detail modal, accurate meter readings only (`Gear` omits km).
- **Analytics & Reports**: 8-card financial breakdown, adaptive Light/Dark Recharts category horizontal bar chart, yearly summary, featured Tamil PDF banner + balanced 3×2 report card grid (real aggregated Monthly Expense CSV).
- **Reminders**: Interactive 4-KPI summary strip (`Active Alerts`, `Action Needed`, `Upcoming`, `Completed`), count-badged filter pills (`All`, `Action Needed`, `Service`, `Compliance`, `Custom`, `Completed`), modern balanced 2-column cards with calm semantic left status rails (red Overdue, amber Due Soon, blue Upcoming, emerald Completed), category icon chips, real elapsed progress percentages for PUC/OD/TP insurance (`buildVehicleReminders`), compact WhatsApp `Send` action, and read-only guard for automated IDs (`rem_sched_`, `rem_puc_`, `rem_ins_*`).
- **Settings**: 4 tabs (`Profile`, `Vehicle` with canonical `VEHICLE_CATEGORIES`, `Intervals` with min constraints, `Backup` with quiet `BackupSyncPanel`). Backup JSON import shows success/error toasts.
