# Routing & Onboarding Gates

Last reviewed: `2026-12-28` · Source: [`src/App.tsx`](../../src/App.tsx).

MotoTrack uses **lightweight hash routing** (`window.location.hash`), not React Router. Vercel serves `index.html` for all paths via `vercel.json`.

## Pre-App Gates (Evaluated in Order)

1. `!visitorTourDone` → `<ProductTour />`
2. `!currentUser` → `<AuthScreen />`
3. `currentUser.onboardingState === 'VEHICLE_SETUP_PENDING' || !activeVehicle` → `<VehicleWizard />`
4. `currentUser.onboardingState === 'EXPENSE_SETUP_PENDING'` → `<InitialExpenseSetup />`
5. `currentUser.onboardingState === 'FUEL_SETUP_PENDING'` → `<InitialFuelSetup />`
6. Otherwise → `<AppShell>` + active page + quick-add modals (`expense`, `fuel`, `maintenance`, `vehicle`, `install`).

## Hash Routes (`PageId`)

| Hash | `PageId` | Screen |
|---|---|---|
| `#dashboard` (default) | `dashboard` | `DashboardPage` |
| `#my-bike` | `my-bike` | `MyBikePage` |
| `#expenses` | `expenses` | `ExpensesPage` (supports `?action=add`) |
| `#fuel` | `fuel` | `FuelMileagePage` (supports `?action=add`) |
| `#odometer` | `odometer` | `OdometerPage` |
| `#maintenance` | `maintenance` | `MaintenancePage` (supports `?action=add`) |
| `#accessories` | `accessories` | `AccessoriesPage` |
| `#documents` | `documents` | `DocumentsPage` |
| `#timeline` | `timeline` | `TimelinePage` |
| `#analytics` | `analytics` | `AnalyticsReportsPage` |
| `#reminders` | `reminders` | `RemindersPage` |
| `#settings` | `settings` | `SettingsPage` |

Invalid hashes fall back to `dashboard`. `hashchange` updates `activePage`.

## Mobile Bottom Navigation

Primary quick tabs rendered in `AppShell.tsx` (with center quick-add `+` button); remaining routes open via the responsive drawer (`Sheet`/slide-out menu).
