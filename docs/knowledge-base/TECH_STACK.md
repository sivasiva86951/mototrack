# Tech Stack

Last reviewed: `2026-12-28` · Source: [`package.json`](../../package.json), [`vercel.json`](../../vercel.json).

## Runtime Dependencies

| Package | Version | Purpose |
|---|---|---|
| `react` / `react-dom` | `^19.3.1` | UI runtime & `createPortal` |
| `firebase` | `^13.5.1` | Google Auth, Cloud Firestore, Firebase Storage |
| `framer-motion` | `^15.0.2` | Page transitions & modal animations (`MotionConfig reducedMotion="user"`) |
| `lucide-react` | `^1.91.0` | Sole icon library across app |
| `recharts` | `^3.11.3` | Bar, Pie, and Area charts (Dashboard, Fuel, Reports) |
| `sonner` | `^2.0.8` | Toast notifications (`<Toaster position="top-right" richColors closeButton />`) |
| `@radix-ui/react-dialog` | `^1.3.4` | Accessible dialogs & `ConfirmDialog` |
| `@radix-ui/react-select` | `^2.4.4` | Accessible dropdown menus (`ShadcnSelect`, portaled at `z-[150]`) |
| `@radix-ui/react-tabs` | `^1.2.4` | Tab navigation (`SettingsPage`, `MyBikePage`) |
| `@radix-ui/react-switch` | `^1.4.4` | Toggle switches (Auto Backup, Auto WhatsApp) |
| `@radix-ui/react-label` | `^2.1.20` | Form labels |
| `@radix-ui/react-separator` | `^1.2.3` | Dividers |
| `class-variance-authority` | `^0.7.1` | Variant helpers (`button`, `badge`) |
| `jspdf` | `^4.2.1` | English PDF ownership report generation |
| `jspdf-autotable` | `^5.0.9` | Structured PDF tables |
| `pdfjs-dist` | `^5.6.205` | Client-side owner's manual PDF parsing |

Note: `html2canvas` is used inside `src/utils/tamilPdfReport.ts` — verify exact resolution (`UNKNOWN` if transitive via `jspdf` optional deps or dynamically imported). Check `package.json` before assuming it is a direct dependency.

## Dev & Build Tooling

| Package | Version | Purpose |
|---|---|---|
| `vite` | `^8.4.3` | Dev server & bundler (`dist/`) |
| `@vitejs/plugin-react` | `^6.3.1` | React Vite plugin |
| `typescript` | `~7.0.2` | Type checking (`tsc -b`) |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.5` | CSS utility framework (v4 `@theme` tokens) |
| `oxlint` | `^1.97.0` | Linter (`npm run lint`) |

## Fonts & Hosting

- **Fonts**: Google Fonts `Manrope` (headings/stats/brand) & `Inter` (body/UI/labels/inputs) loaded in `index.html`; `Noto Sans Tamil` used for Tamil PDF generation.
- **Hosting**: Vercel (`vercel.json` SPA rewrite `/(.*) → /index.html`, build `npm run build`, output `dist`).
- **Testing Runner**: `node:test` + `node:assert/strict` (used in `tests/mototrack.test.ts`; no npm script configured yet — see [TESTING.md](TESTING.md)).
- **Database**: Browser `localStorage` (primary) + Firebase Cloud Firestore (sync primary) + Firebase Storage (fallback). No SQL database.
- **External Integrations**: Firebase Auth/Firestore/Storage, optional Google Identity Services (`VITE_GOOGLE_CLIENT_ID`), optional CallMeBot / Meta WhatsApp Cloud API via `api/whatsapp-notify.ts`.
