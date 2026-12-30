# Current Task

Last updated: `2026-12-30`

## Active Task

Reconcile fuel quantity rounding (`16.3 L` vs `16.1 L` drift) and related fuel/mileage/cost-per-km calculations across MotoTrack.

## Relevant Files

- `src/utils/calculations.ts` (`formatFuelQuantity`, `computeFuelStats`, `computeVehicleMetrics`, `buildTimelineEvents`)
- `src/pages/{FuelMileage,Dashboard,Expenses}Page.tsx`
- `src/components/DynamicExpenseForm.tsx`, `src/store/MotoTrackContext.tsx`, `src/utils/whatsapp.ts`
- `tests/mototrack.test.ts`
- `docs/knowledge-base/{BUSINESS_RULES,COMPONENT_GUIDE,CHANGELOG}.md`, `docs/development/{CURRENT_TASK,PROGRESS}.md`

## Expected Behavior

- Displayed fuel/EV quantities (`2` decimals) sum identically to summary card `totalQuantity`; `totalCost` rounds identically to `ExpenseRecord.amount`; `avgEfficiency` is distance-weighted; `fuelCostPerKm` displays `—` consistently when no cycle exists.

## Implementation Status

- Completed: `formatFuelQuantity()` & hundredths summation, integer-rounded `totalCost`, distance-weighted `avgEfficiency`, unified `fuelCostPerKm` (`null` → `—`), unit test added, KB updated.
- Pending: commit/push/deploy if requested by user.

## Next Likely User Tasks (Backlog)

- Configure `CALLMEBOT_API_KEY` in Vercel Environment Variables if automated WhatsApp sending is desired (manual user step).
- Fix stale test string in `tests/mototrack.test.ts` (`'Default Motorcycle Schedule (Editable)'` vs `'Default Schedule (Editable)'`) and add `"test"` script in `package.json`.
- Code-split heavy PDF/chart modules to bring main Vite bundle below `500 kB`.
- Remove unused legacy files (`FirebaseStoragePanel.tsx`, `FirebaseGuideModal.tsx`, starter SVGs/PNG) only if user confirms.
