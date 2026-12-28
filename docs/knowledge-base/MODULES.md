# Modules

Last reviewed: `2026-12-28`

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
| Reminders | `reminders` | `src/pages/RemindersPage.tsx` | Independent card grid | `6 / 9 / 18` |
| Settings | `settings` | `src/pages/SettingsPage.tsx` | Side-by-side tabbed | N/A |

## Module Highlights

- **Dashboard**: Hero vehicle overview, 6 KPI cards in ₹ (reconciled without double-counting), speedometer `VehicleHealthCard`, Recharts monthly stacked bar + category pie charts, recent activity, upcoming reminders.
- **My Vehicles**: Garage switcher/archive/delete, hero photo upload, `Financing & EMI` and `Documents & Insurance` (RC, standalone Own-Damage, Third-Party, PUC) tabs.
- **Expenses**: 3 summary KPIs, single-line desktop filter bar (category, default last-3-months from purchase date, sort, search), dedicated **Filtered Total Amount** card, CSV/English PDF/Tamil PDF export, read-only `resolvedExpenses` sync for linked fuel titles, audit history & `ConfirmDialog`.
- **Fuel & Mileage**: Desktop shows 6 KPIs + spend/mileage toggle `AreaChart` + sticky inline-editable table. Mobile (`< sm`) shows 2 compact KPIs + `Fuel Logs` / `Stats & Chart` switcher + portaled edit modal. Both use `fuelStations.ts` brand dropdown + mandatory location.
- **Odometer Log**: Current/initial/travelled distance cards, inline edit, audit history, correction flag for lower readings.
- **Maintenance & Service History**: Editable Service #1–#3 cards (`Start/End KM`, `Start/End Days`, `Track by KM only`, `Cost`, enable/disable, `Labour: FREE`), bulk schedule panel, clear service-wise cost breakdown, speedometer `VehicleHealthCard`, editable material/parts history table, PDF owner manual extractor (`ManualReviewModal`).
- **Accessories & Modifications**: **List-only view** (card grid intentionally removed), spend summary KPIs, category/search/sort filters, optional photo upload with preview & auto-artwork (`SmartCategoryThumbnail`).
- **Documents**: Expiry KPI cards (Active / Expiring Soon / Expired), Core Compliance Status (RC, OD, TP, PUC), uploaded vault docs with image/PDF preview (4 MB upload limit check in `DocumentsPage.tsx`).
- **Ownership Timeline**: Blueprint dotted single-page 5-column serpentine S-curve on `md+` (vertical node rail on `< sm`), KPI strip (`Days Owned`, `Fuel`, `Gear & Service`, `Journey Spend`), count-badged filter pills, `START`/`LATEST` endcaps, gradient icon nodes, click-to-open detail modal, accurate meter readings only (`Gear` omits km).
- **Analytics & Reports**: 8-card financial breakdown, Recharts category horizontal bar chart, yearly summary, 6 CSV/PDF/Tamil PDF report cards.
- **Reminders**: Automated (service, oil, insurance, PUC) + custom reminders, WhatsApp one-tap message builders, status top accent stripes.
- **Settings**: 4 tabs (`Profile`, `Vehicle`, `Intervals`, `Backup`). `Profile` pairs Rider Profile + WhatsApp Alerts side-by-side; `Vehicle` pairs Vehicle Profile/Photo + all 6 Cockpit Themes side-by-side; `Backup` embeds `BackupSyncPanel`.
