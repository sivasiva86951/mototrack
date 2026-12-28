# Coding Standards

Last reviewed: `2026-12-28`

## File & Naming Conventions

- Components/Pages: PascalCase `.tsx` (`ExpensesPage.tsx`, `VehicleHealthCard.tsx`).
- UI primitives: lowercase kebab-case `.tsx` (`confirm-dialog.tsx`, `pagination.tsx`).
- Utils/Configs/Services: camelCase `.ts` (`maintenanceEngine.ts`, `fuelStations.ts`, `syncEngine.ts`).
- Types: centralized in `src/types.ts` (avoid redefining duplicate entity interfaces).
- Shared CSS class prefix: `.mt-*` in `src/assets/common.css` & `src/assets/typography.css`.
- Theme variable prefixes: `--rl-*` (active vehicle theme), `--mt-*` (typography & adaptive semantic status colors).

## UI & CSS Rules

- Reuse shadcn/Radix components from `src/components/ui/` and `lucide-react` icons only.
- **No inline JSX styles** (`style={{` / `contentStyle={{` prohibited in `src/**/*.tsx`; add classes to `src/assets/common.css`).
- Use SVG `useId()` for any `<defs>` gradient/filter IDs to prevent collisions when multiple instances mount.
- Keep `ConfirmDialog` for every delete action; keep `ModalWrapper` / `AuditHistoryModal` / `ManualReviewModal` portaled to `document.body` (`z-[100]`), `Dialog` at `z-[120]`, `SelectContent` at `z-[150]`.
- Always give flex/grid scroll children `min-h-0` / `min-w-0` and pin headers/KPIs/filters/pagination with `shrink-0`.
- Keep Firebase internals & routine sync messages out of user-facing components.

## State, Error Handling & Type Safety

- Update `MotoTrackContext` mutations immutably and record `auditLogs` entries (`makeAuditEntry`).
- Never swallow validation failures silently — return `{ ok: false, error }` or display inline error/Sonner toast.
- Sanitize cloud errors via `sanitizeCloudError()` in `src/services/syncEngine.ts` before showing to users.
- Keep TypeScript strict compilation passing (`tsc -b` via `npm run build`) and `npm run lint` (`oxlint`) at **0 errors**.

## Editing Discipline

- Prefer minimal, focused edits over rewriting working files.
- Never hardcode personal/demo vehicle data, dates, phone numbers, or API secrets into source code.
