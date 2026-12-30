# Database Schema

Last reviewed: `2026-12-30` · Source of truth: [`src/types.ts`](../../src/types.ts).

## Storage Containers

| Layer | Key / Path Pattern | Notes |
|---|---|---|
| `localStorage` | `mototrack_db_<userId>` | Primary working JSON of `UserDatabase` |
| `localStorage` | `mototrack_users_v*`, `mototrack_session_v*`, `mototrack_salt_*`, `mototrack_visitor_tour_v*` | Local auth/session/tour state |
| `localStorage` | `mototrack_firebase_settings_<userId>` | Sync mode (`local`/`default`/`byo`), `autoSync`, `linkedUid`, `linkedEmail`, `lastSyncedAt` |
| `localStorage` | `mototrack_sync_queue_<userId>`, `mototrack_local_updated_<userId>` | Pending queue count & retry metadata |
| Cloud Firestore | `users/{uid}/mototrack/database` | Primary cloud doc (`database: UserDatabase`; media may be stripped if >1MB doc limit) |
| Cloud Firestore | `users/{uid}/mototrack/healthcheck` | Connectivity test doc |
| Firebase Storage | Fallback JSON path inside `firebaseStorageService.ts` | Secondary backup when Firestore unavailable |

## `UserDatabase` Top-Level Collections

| Field | Element Type | Purpose |
|---|---|---|
| `vehicles` | `VehicleProfile[]` | User garage (soft-archive via `archived?: boolean`) |
| `vehicleDocuments` | `VehicleDocument[]` | Uploaded owner manuals / booklets for spec extraction |
| `vaultDocuments` | `VaultDocument[]` | Private compliance docs & invoices (RC, OD, TP, PUC, License) |
| `documentJobs` | `DocumentProcessingJob[]` | Manual extraction progress/status |
| `extractedSpecs` | `ExtractedVehicleSpecs[]` | Pending/approved extracted manual fields & drafts |
| `scheduleHistory` | `MaintenanceScheduleHistoryEntry[]` | Schedule update history entries |
| `expenses` | `ExpenseRecord[]` | Unified expense ledger (linked via ID prefixes!) |
| `fuelLogs` | `FuelRecord[]` | Fuel refills / EV charging sessions |
| `odometerLogs` | `OdometerRecord[]` | Verified odometer readings (`initial`, `manual`, `fuel`, `maintenance`, `correction`) |
| `maintenanceLogs` | `MaintenanceRecord[]` | Completed service & parts records (`labourCost` = `0` for first 3 services) |
| `accessories` | `AccessoryRecord[]` | Gear, protection & modification records |
| `customEvents` | `TimelineEvent[]` | Purchase milestone (`tl_init_*`) & custom timeline events |
| `customReminders` | `ReminderItem[]` | User-created reminders |
| `auditLogs` | `AuditLogEntry[]` | Append-only, read-only edit/delete history (never deleted during merge) |
| `deletedIds` | `Record<string, string>` | Tombstone map (`recordId → ISO deletedAt`) for cross-device deletion sync |

## Key Entities & Foreign Keys

All child entities (plus `VehicleProfile`, `TimelineEvent`, `ReminderItem`) carry `id` (PK), `userId`, `vehicleId` (FK → `VehicleProfile.id`), `createdAt` (except `VehicleDocument` / `ExtractedVehicleSpecs`), and `updatedAt?` (stamped on every mutation in `MotoTrackContext` and used by `dbMerge.ts` for LWW cross-device convergence).

| Entity | Notable Fields |
|---|---|
| `AuthUser` | `id`, `email`, `passwordHash`, `provider` (`email`/`google`), `currencySymbol`, `currencyCode`, `distanceUnit`, `colorMode`, `onboardingState`, `activeVehicleId`, `whatsappNumber?`, `autoWhatsappNotify?` |
| `VehicleProfile` | `vehicleType`, `themeId`, `registration`, `fuelType`, `condition`, `purchaseDate`, `purchasePrice`, `onRoadPrice`, `odometer`, `initialOdometer`, `imageUrl?`, `downPayment`, `loanPrincipal`, `emiMonthly`, `emiTotalMonths`, `emiPaidMonths`, `rcValidUntil`, `tpInsurance*`, `odInsurance*`, `pucExpiry`, `periodicServiceKm`, `engineOilKm`, `chainLubeKm`, `serviceSchedule?: ServiceScheduleItem[]` |
| `ServiceScheduleItem` | `serviceNumber`, `title`, `minOdometer?`, `maxOdometer?`, `minDays?`, `maxDays?`, `kmOnly?: boolean`, `anchorType` (`purchase`/`previous_service`), `enabled?`, `cost?`, `isFreeService?`, `completed?`, `completedDate?`, `completedOdometer?` |
| `FuelRecord` | `date`, `station` (composed brand + location), `odometer`, `quantity`, `pricePerUnit`, `totalAmount?`, `fullTank`, `chargingType?` |
| `ExpenseRecord` | `title`, `category`, `categoryId?`, `amount`, `date`, `odometer?`, `paymentMethod`, `receiptUrl?`, `metadata?` |
| `MaintenanceRecord` | `serviceType`, `date`, `odometer`, `serviceCenter`, `oilCost?`, `partsCost`, `otherMaterialCost?`, `labourCost`, `nextDueOdometer` |
| `AccessoryRecord` | `name`, `category?`, `brand`, `cost`, `date`, `shop`, `warranty`, `imageUrl?` |
| `VaultDocument` | `title`, `category` (`VaultDocumentCategory`), `documentNumber?`, `provider?`, `issueDate?`, `expiryDate?`, `fileDataUrl?`, `fileName?`, `fileType?` |
| `AuditLogEntry` | `recordType` (`AuditRecordType`), `recordId`, `action` (`Created`/`Updated`/`Deleted`), `previousValue`, `updatedValue`, `timestamp`, `vehicleLabel`, `userName`, `userEmail` |

## Cross-Collection ID Linking Convention

Records created via specialized flows share timestamp `<ts>` so updates and deletes propagate across collections in `src/store/MotoTrackContext.tsx`:

- Fuel: `fuel_<ts>` ↔ `exp_fuel_<ts>` ↔ `odo_f_<ts>`
- Maintenance: `maint_<ts>` ↔ `exp_maint_<ts>` ↔ `odo_m_<ts>`
- Accessory: `acc_<ts>` ↔ `exp_acc_<ts>`
- Purchase milestone: `tl_init_<ts>` (synced live with `VehicleProfile`)

Legacy rows without matching ID prefixes use fallback matching by `(vehicleId, category/type, date, odometer, rounded amount)`.

## Indexes

Not applicable (`localStorage` JSON + single Firestore document per user).
