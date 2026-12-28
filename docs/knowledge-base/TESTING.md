# Testing

Last reviewed: `2026-12-28` · Test file: [`tests/mototrack.test.ts`](../../tests/mototrack.test.ts).

## Existing Commands (`package.json`)

| Command | Tool | Purpose |
|---|---|---|
| `npm run build` | `tsc -b && vite build` | Type-check + production bundle |
| `npm run lint` | `oxlint` | Static lint (expect `0` errors; ~26 non-blocking warnings exist) |
| `npm run dev` | `vite` | Local dev server |
| `npm run preview` | `vite preview` | Preview built `dist/` |

**No `"test"` script is configured in `package.json`.** Automated unit tests exist in `tests/mototrack.test.ts` using `node:test` + `node:assert/strict` (requires a TypeScript runner such as `tsx` or `node --experimental-strip-types`, `UNKNOWN` which runner was used previously).

## Covered Unit Scenarios (`tests/mototrack.test.ts`)

1. Indian registration formatting & validation (standard, DL `8C`, BH, 5-digit, invalid, duplicate).
2. Dynamic expense category field rules (`helmet`, `insurance`, `fuel`, `maintenance`).
3. Zero-state calculation safety (no divide-by-zero; `null` mileage when insufficient data).
4. Full-tank-to-full-tank mileage pooling of partial refills.
5. Maintenance schedule calculations (distance & time due/overdue triggers, Service #2 anchoring on Service #1 completion).
6. Zero double-counting for Helmet / Purchase / EMI in `operatingCost` and `totalOwnershipCost`.
7. Manual schedule text parser & daily/weekly/monthly/yearly expense summaries.
8. Smart manual PDF extractor (`extractSpecsFromPages`, `reconstructLinesFromPdfItems`, regression test for `Pulsar_NS200_JL31.pdf`).
9. Category visual resolver (`resolveCategoryVisual`).

## Critical Manual Regression Checklist

- Edit a fuel refill from **both** `Fuel & Mileage` (desktop inline & mobile modal) and `Expenses` (`DynamicExpenseForm`) → confirm station name, location, date, amount, and odometer match on both pages and in Timeline.
- Delete a fuel/maintenance/accessory record → confirm linked `Expense` & `Odometer` entries are removed and tombstoned.
- Open **Add Service** modal → confirm `Maintenance Type` dropdown renders **above** modal (`z-[150]`).
- Verify `Accessories & Modifications` shows list-only view + pagination.
- Verify `Ownership Timeline` displays all events on one page, readable dates, no `km` on `Gear`, and working detail modal.
- Verify `Vehicle Health Cluster` shows overdue day count alongside remaining km (`Xd over · Y km left`).
- Verify **Light & Dark modes** across Dashboard, Documents, Settings, and Fuel mobile (`Logs` / `Stats & Chart`).
- Verify zero inline `style={{` / `contentStyle={{` in `src/**/*.tsx`.
- Verify `npx` / browser offline → online behavior preserves queued edits without visible sync badges.
