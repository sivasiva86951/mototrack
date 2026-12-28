# Project Overview

Last reviewed: `2026-12-28`

## Purpose

**MotoTrack** is a local-first, privacy-focused personal vehicle ownership & expense management web app (PWA) for motorcycles, scooters, cars, SUVs, EVs, commercial vehicles, and trucks — built with zero demo data and Indian vehicle conventions (₹ INR, Indian registration plates, petrol/EV station brands, RC/OD/TP/PUC compliance, Tamil & English PDF reports).

## Supported Platforms

| Platform | Support | Details |
|---|---|---|
| Desktop web | Verified | Fixed `100dvh` sidebar shell (`lg+` collapsible `w-56` / `w-16`) |
| Tablet web | Verified | Adaptive grids, collapsible drawer / responsive tables |
| Mobile web / PWA | Verified | `public/manifest.webmanifest` + `public/sw.js` (`mototrack-pwa-v4`), fixed bottom nav |
| Native iOS / Android | NOT IMPLEMENTED | PWA install guide only (`InstallPwaModal`) |

## Main Features

- Multi-vehicle garage with adaptive cockpit themes & light/dark mode (`src/themes.ts`).
- Full expense ledger (13+ dynamic categories in `src/config/expenseCategories.ts`), CSV/PDF/Tamil PDF exports.
- Fuel & EV charging tracker with station brand dropdown, mandatory location, full-tank-to-full-tank mileage, and partial-refill fallback estimates.
- Editable Service #1–#3 schedule (KM ranges, Day windows, or `KM only` toggle; Labour = ₹0 for first 3 services across all brands), PDF owner manual spec extraction, and speedometer-style Vehicle Health Cluster.
- Accessories & Modifications list-only tracker with optional photos and auto-artwork.
- Private Vehicle Document Vault (RC, Own-Damage Insurance, Third-Party Insurance, PUC, License, Invoices) with expiry tracking.
- Single-page serpentine Ownership Timeline, Reminders, verified Odometer History, immutable read-only Audit Log, and Analytics & Reports.
- Optional automated/one-tap WhatsApp alerts (`src/utils/whatsapp.ts`, `api/whatsapp-notify.ts`).
- Silent offline-first Google/Firebase cloud backup (`src/services/syncEngine.ts`).

## User Roles

Single end-user role (`AuthUser` in `src/types.ts`). No separate admin/RBAC backend role is implemented (`NOT IMPLEMENTED`); service schedule edits are available directly to the signed-in vehicle owner.

## Core Onboarding Flow

`ProductTour` → `AuthScreen` → `VehicleWizard` → `InitialExpenseSetup` → `InitialFuelSetup` → Main App (`dashboard`). See [ROUTING.md](ROUTING.md).

## Related Docs

[ARCHITECTURE.md](ARCHITECTURE.md) · [MODULES.md](MODULES.md) · [BUSINESS_RULES.md](BUSINESS_RULES.md)
