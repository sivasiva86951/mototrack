# Architectural Decisions

Last reviewed: `2026-12-28`

Do **not** reverse these decisions without explicit user review.

| # | Decision | Rationale |
|---|---|---|
| D1 | **Local-first storage + silent background Firebase sync** (`localStorage` primary + `MotoTrackSyncController`) | Works offline, keeps CRUD instant, avoids exposing backend/Firebase internals or routine sync badges to users. |
| D2 | **Zero routine sync UI / Firebase jargon** | Users only care about managing vehicles; routine `Syncing...` / `All data up to date` badges were explicitly removed (`7f6e71d`). |
| D3 | **Tombstone-based bidirectional merge (`deletedIds`)** | Prevents deleted records from reappearing across mobile & web devices; `auditLogs` remain immutable (no tombstones). |
| D4 | **Free labour (`₹0`) for first 3 services across all brands** | Core business requirement for Indian two-wheelers & other vehicles; only oil/parts/consumables are billed. |
| D5 | **Editable KM & Day windows + `kmOnly` toggle per service** | Default `500–750` / `4500–5000` / `9500–10000` km and `30–45` / `120–150` / `240–270` days are initial defaults, not hardcoded restrictions. |
| D6 | **No outside-click close on edit/create modals** | Prevents accidental loss of form edits on desktop and mobile. |
| D7 | **Portal all modals to `document.body` (`z-[100]`) with `Select` at `z-[150]`** | Prevents CSS `transform` clipping inside `<motion.div>` and ensures Radix dropdowns float above every modal. |
| D8 | **Separate shared CSS (`src/assets/common.css`, `typography.css`), zero inline JSX `style={{}}`** | Centralizes styling, simplifies theming across Light/Dark mode, and reduces duplication. |
| D9 | **Adaptive semantic status tokens (`--mt-success/warning/error`)** | Dark-mode pastels are unreadable on white backgrounds; dynamic tokens fix all 12 pages simultaneously. |
| D10 | **Single-page serpentine Ownership Timeline & list-only Accessories** | Explicitly requested UX decisions (`1403847`, `b1468ee`, `bd43114`). |
| D11 | **Separate Own-Damage & Third-Party insurance fields** | Matches Indian motor insurance structure (standalone OD + TP policies held separately). |
| D12 | **CallMeBot primary / Meta Cloud fallback in `api/whatsapp-notify.ts`** | Meta Business WhatsApp access was unavailable for the user; CallMeBot needs only `CALLMEBOT_API_KEY`. |
| D13 | **Encrypted `/r/<token>` URL routing via Web Crypto AES-256-GCM** (`src/utils/urlCrypto.ts`) | Hides plaintext page/action names from address bars, screenshots, and browser history with a per-browser key (`mototrack_route_key_v1`) and fresh 12-byte IVs, while staying zero-dependency and supporting legacy `#hash` upgrades + offline reloads. |
