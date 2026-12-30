# UI/UX Guidelines

Last reviewed: `2026-12-28` · Styles: [`src/index.css`](../../src/index.css), [`src/assets/typography.css`](../../src/assets/typography.css), [`src/assets/common.css`](../../src/assets/common.css), [`src/themes.ts`](../../src/themes.ts).

## Design System

- **Primary UI system**: shadcn/Radix UI primitives (`src/components/ui/`) + Tailwind CSS v4 + `lucide-react` icons only.
- **Zero inline JSX styles**: Put all reusable styles in `src/assets/common.css` or `src/assets/typography.css` (zero `style={{` / `contentStyle={{` in `src/**/*.tsx`). Exception: `src/utils/tamilPdfReport.ts` builds offscreen HTML for `html2canvas`.
- **Typography**: `Manrope` for headings, brand, page titles, and stats (`700`/`600`); `Inter` for body, labels, inputs, buttons, tables (`400`/`500`). Always use `tabular-nums` on currency, mileage, odometer, and stats.

## Themes & Adaptive Contrast

6 vehicle themes in `src/themes.ts`: `naked-sport` (Sport Carbon `#FF5A1F`), `superbike` (Track Crimson `#E11D48`), `cruiser` (Touring Amber `#F59E0B`), `electric` (Volt Emerald `#10B981`), `car-suv` (Grand Tourer `#3B82F6`), `scooter` (Urban Teal `#14B8A6`).

`applyVehicleTheme(themeId, colorMode)` sets semantic tokens dynamically so both **Light Mode** and **Dark Mode** maintain crisp contrast:

| Token | Light Mode | Dark Mode |
|---|---|---|
| `--rl-on-primary` | `#FFFFFF` | `#FFFFFF` |
| `--mt-success` | `#059669` | `#4ADE80` |
| `--mt-warning` | `#B45309` | `#FBBF24` |
| `--mt-error` | `#DC2626` | `#FFB4AB` |
| `--mt-error-container` | `#FEE2E2` | `#93000A` |

## Shared CSS Utilities (`src/assets/common.css`)

- Cards & chips: `.mt-kpi-card`, `.mt-kpi-featured`, `.mt-icon-chip` (`-success`, `-warning`, `-secondary`, `-danger`), `.mt-accent-top-*`, `.mt-report-card`
- Layout & scroll: `.mt-ambient-glow`, `.mt-scroll-pane`, `.mt-table-shell`, `.mt-table-scroll`, `.mt-sticky-thead`
- Progress bars: native `<progress className="mt-progress" />` (`.mt-progress-md`, `-success`, `-warning`, `-error`)
- Charts & swatches: `.mt-chart-tooltip`, `.mt-legend-dot[data-series]`, `.mt-swatch[data-theme-swatch]`, `.mt-cat-visual[data-accent]`
- Speedometer gauges: `.mt-gauge-arc`, `.mt-gauge-label-ef`, `.mt-gauge-center-label`
- Serpentine timeline: `.mt-snake-*` (blueprint dot grid, ring icon nodes, endcaps, flush U-turns)
- Pagination: `.mt-pagination-bar`, `.mt-pagination-btn`, `.mt-page-select`

## Independent Scrolling Shell

- `AppShell` locks outer shell to `h-[100dvh] overflow-hidden` (`lg:w-56` / `w-16` fixed sidebar, fixed top header, fixed 6-slot mobile bottom nav with elevated center `+` quick-add action and `env(safe-area-inset-bottom)` — avoids overlapping pagination/cards).
- Header notification popover and sidebar vehicle switcher close on outside click & `Escape`; notifications use `w-[min(20rem,calc(100vw-1.5rem))]` to stay inside narrow phones.
- Sonner `<Toaster />` follows `currentUser.colorMode` (`light`/`dark`), positioned at `bottom-right` with `mobileOffset={{ bottom: 72, left: 12, right: 12 }}` so it never blocks header controls or primary CTAs.
- Form controls normalize to `h-[34px] rounded-lg text-xs` matching `ShadcnSelect` and `Input`; use `ShadcnSelect` everywhere instead of visible native `<select>`.
- **Dashboard / My Vehicles / Maintenance / Analytics / Settings**: scrollable page pane (`flex-1 min-h-0 overflow-y-auto overscroll-contain`).
- **Expenses / Fuel / Odometer / Accessories / Documents / Reminders / Timeline**: outer pane `overflow-hidden`; top headers/KPIs/filters/pagination use `shrink-0`, while only the table/list/grid scrolls (`flex-1 min-h-0 overflow-y-auto overscroll-contain`, sticky `<thead>` on desktop tables).

## Dialogs, Dropdowns & Z-Index Layering

All modals must portal to `document.body` so `<motion.div>` transforms never clip them:

| Layer | Z-Index | Components |
|---|---|---|
| Portaled Modals | `z-[100]` | `ModalWrapper`, `AddVehicleModal`, `AuditHistoryModal`, `ManualReviewModal` |
| Dialogs / Alerts | `z-[120]` | `Dialog` (`ConfirmDialog`) |
| Select Dropdowns | `z-[150]` | `SelectContent` (`ShadcnSelect`) |

- Edit/create modals do **not** close on outside backdrop clicks (intentional anti-data-loss decision).
- Destructive deletes always use `ConfirmDialog` (never `window.confirm` / `alert`).

## Mobile & Responsive Rules

- Breakpoints: `360px` / `390px` mobile, `sm` (`640px`), `md` (`768px`), `lg` (`1024px`), `xl` (`1280px`).
- Compact single-row mobile headers (`title + CTA`) on Fuel, Odometer, Accessories.
- Desktop tables switch to compact mobile card lists (`< sm`) with touch-friendly `32×32px` action buttons.
- `FuelMileagePage` defaults to a `Fuel Logs` / `Stats & Chart` segmented toggle on `< sm` so logs keep full screen height; mobile editing opens a portaled modal.
- `SettingsPage` uses side-by-side `lg:grid-cols-12` tabs (`Profile`, `Vehicle`, `Intervals`, `Backup`) to avoid desktop scrolling.
- No routine sync status UI/badges anywhere.
