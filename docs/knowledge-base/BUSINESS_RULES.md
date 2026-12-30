# Business Rules

Last reviewed: `2026-12-28` · Sources: `src/utils/calculations.ts`, `src/utils/maintenanceEngine.ts`, `src/utils/vehicleHealth.ts`, `src/utils/indianRegistration.ts`, `src/config/fuelStations.ts`.

## Vehicle & Odometer Rules

- **Registration validation**: Indian format normalized & validated (`indianRegistration.ts`) — supports standard state plates, DL `8C`, `BH` series, and 5-digit plates; rejects invalid state codes and duplicate normalized plates.
- **Distance travelled**: `max(vehicle.odometer, maxLogOdo) - initialOdometer` (returns `null` if `<= 0`).
- **Lower odometer readings**: Allowed only when explicitly marked as a correction (`source: 'correction'`).
- **Purchase milestone (`tl_init_*`)**: Always reflects live `VehicleProfile` (`purchaseDate`, `initialOdometer`, `onRoadPrice || purchasePrice`, year/brand/model, registration) on both `updateVehicle` and `buildTimelineEvents`.

## Expense & Cost Calculation Rules

- **No double-counting**: `Purchase` / `Down Payment` and `EMI / Loan` are excluded from `operatingCost`. `totalOwnershipCost = purchasePrice + operatingCost`.
- **Rounding reconciliation**: `operatingCost` sums rounded category buckets so Dashboard and sub-screens match exactly in ₹.
- **Bidirectional CRUD sync**:
  - Deleting a linked fuel/maintenance/accessory record deletes its paired `exp_*` and `odo_*` records (with legacy fallback match) and records `deletedIds` tombstones.
  - Editing a fuel log (`updateFuelLog`) updates linked expense `title`, `amount`, `date`, `odometer`, `metadata` (`station`, `quantity`, `fullTank`) and odometer `notes`.
  - Editing a fuel/EV expense in `DynamicExpenseForm` always rebuilds `title` from `composeStationName(brand, location)` + quantity and updates the paired `FuelRecord`.
- **Expense default date filter**: Defaults to 3 months prior to `purchaseDate` up to `max(purchaseDate, today)`.
- **Warranty input**: Stored as formatted text (`1 year`, `X years`, `No warranty`) from numeric years input.

## Fuel & Mileage Rules

- **Station format**: Dropdown brand (`src/config/fuelStations.ts`) + **mandatory** non-empty `location`, saved as `${brand} ${location}` (or `location` only when brand is `Other`).
- **Exact 2-decimal quantity reconciliation**: All fuel/EV quantities display to `2` decimal places via `formatFuelQuantity()` (integer hundredths). `computeFuelStats().totalQuantity` sums rounded integer hundredths so manually adding displayed row quantities always equals summary cards to `0.01 L` / `kWh` (eliminating `1.85 → 1.9` per-row drift like `16.3 L` vs `16.1 L`). Row `totalCost` rounds identically to `ExpenseRecord.amount` (`Math.round`).
- **Full-tank-to-full-tank mileage**: Partial refills are pooled into the next `fullTank: true` cycle; cycle efficiency = `distance / pooledQty`. Overall `avgEfficiency` is **distance-weighted** (`totalCycleDist / totalCycleQty`, not an unweighted mean of per-cycle efficiencies).
- **Cost per distance**: `fuelCostPerKm = avgPricePerUnit / avgEfficiency` consistently across `DashboardPage` and `FuelMileagePage`; returns `null` (rendered as `—`) when no efficiency cycle exists.
- **Partial-only fallback**: If 2+ increasing-odometer logs exist with no full-tank cycle yet, estimates segment efficiency marked `~X km/l (Est.)` (weighted average); returns `null` when insufficient data exists.

## Service Schedule & Free Labour Rules

- **Default scheduled services** (all editable per vehicle, never permanently hardcoded):

| Service | Starting KM | Ending KM | Default Days | Labour |
|---|---:|---:|---:|---|
| 1st Service | `500` | `750` | `30–45` | `₹0` (FREE) |
| 2nd Service | `4,500` | `5,000` | `120–150` | `₹0` (FREE) |
| 3rd Service | `9,500` | `10,000` | `240–270` | `₹0` (FREE) |

- **Free labour for all brands**: First 3 services always enforce `Labour Charges = ₹0` across Bajaj, TVS, Hero, Honda, Yamaha, Royal Enfield, KTM, Suzuki, and all other manufacturers. Actual oil/spare parts/material costs still count:
  - `Total Cost = Service 1 Cost + Service 2 Cost + Service 3 Cost + Additional Material/Parts Cost` (disabled services contribute `₹0`).
- **Validation**: `title` required; `Starting KM >= 0`; `Ending KM > Starting KM`; when `!kmOnly`, `Starting Days >= 0` and `Ending Days >= Starting Days`; `cost >= 0`.
- **Evaluation**: Worst severity of KM vs time triggers (`Overdue > Due > Approaching > Upcoming > Completed`), **unless** `kmOnly: true` (ignores day limits completely). Service #2+ anchors on previous completed service's date & odometer when available.

## Vehicle Health Indicators (`src/utils/vehicleHealth.ts`)

- Tracks Engine Oil, Chain Lubrication (motorcycles only), Air Filter, Brake Pads, Tyres, Battery, Spark Plug, and Periodic Service (skips ICE-only parts for EVs).
- `worstRatio = max(usedKm / intervalKm, elapsedDays / defaultDays)`: `>= 1` → `Overdue` (`0%`), `>= 0.85` → `Due soon`, `>= 0.65` → `Attention required` (shown as `Watch`), else `Healthy`.
- `VehicleHealthCard` displays remaining `%`, remaining km, and overdue/soon days (e.g., `19d over · 50 km left`).

## Timeline & Document Rules

- **Timeline odometer accuracy**: Accessories (`Gear`) do **not** record odometer readings (`odometer: 0` in `buildTimelineEvents` and hidden in UI). Only `fuel`, `service`, `odometer`, and `milestone` show `km`.
- **Document Vault**: Supports RC, separate Own-Damage & Third-Party Insurance, PUC, Driving License, Service/Purchase Invoices, Other; tracks `Active`, `Expiring soon`, `Expired`; max upload check `4 MB` in `DocumentsPage.tsx`.
- **Audit Logs**: Append-only, read-only through the UI (no edit/delete buttons).
