# Routing & Onboarding Gates

Last reviewed: `2026-12-30` · Sources: [`src/App.tsx`](../../src/App.tsx), [`src/utils/urlCrypto.ts`](../../src/utils/urlCrypto.ts), [`public/sw.js`](../../public/sw.js).

MotoTrack uses **AES-256-GCM encrypted URL paths** (`/r/<base64url(iv + ciphertext+tag)>`) managed with the History API (`pushState` / `replaceState` / `popstate`), without React Router. Vercel serves `index.html` for all paths via `vercel.json`.

- **Per-browser key**: Generated via Web Crypto (`crypto.subtle`) and persisted in `localStorage` under `mototrack_route_key_v1` (no hardcoded secret in client bundles). Each navigation uses a fresh random 12-byte IV, so URLs reveal no plaintext page names or actions in the address bar, screenshots, or browser history.
- **Backward compatibility**: Legacy plaintext hashes (`#expenses`, `#fuel?action=add`) are still parsed on load and immediately replaced with encrypted `/r/<token>` paths via `history.replaceState`.
- **Cross-device / tampered tokens**: Undecryptable tokens safely fall back to `dashboard` with a fresh encrypted URL. (Encrypted links are device/browser-scoped; shareable deep links across devices are not supported by design.)
- **Service Worker caching**: `public/sw.js` (`mototrack-pwa-v5`) skips caching individual `/r/*` responses to prevent CacheStorage bloat and serves cached `/index.html` offline.

## Pre-App Gates (Evaluated in Order)

1. `!visitorTourDone` → `<ProductTour />`
2. `!currentUser` → `<AuthScreen />`
3. `currentUser.onboardingState === 'VEHICLE_SETUP_PENDING' || !activeVehicle` → `<VehicleWizard />`
4. `currentUser.onboardingState === 'EXPENSE_SETUP_PENDING'` → `<InitialExpenseSetup />`
5. `currentUser.onboardingState === 'FUEL_SETUP_PENDING'` → `<InitialFuelSetup />`
6. Otherwise → `<AppShell>` + active page + quick-add modals (`expense`, `fuel`, `maintenance`, `vehicle`, `install`).

## Logical Route IDs (`PageId`, Encrypted as `/r/<token>`)

| Legacy Hash | `PageId` | Screen |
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

Invalid hashes or undecryptable `/r/<token>` paths fall back safely to `dashboard` with a fresh encrypted URL.

## Mobile Bottom Navigation

6-slot fixed bottom bar in `AppShell.tsx`: `Home` | `Fuel` | `Spend` | `+` (elevated quick-add) | `Service` | `Docs`; remaining routes open via the responsive drawer.
