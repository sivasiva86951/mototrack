# AGENTS.md — MotoTrack AI Agent Instructions

Entry point for AI coding agents working on MotoTrack (`https://mototrack360.vercel.app`). Keep reads minimal and targeted.

## Mandatory Workflow

1. **Read [`docs/knowledge-base/README.md`](docs/knowledge-base/README.md) first** to pick only the docs matching your task.
2. **Read [`docs/development/CURRENT_TASK.md`](docs/development/CURRENT_TASK.md)** when resuming work.
3. **Do NOT scan the entire repository** — read only the specific docs and source files relevant to the task.
4. **Follow existing architecture & conventions**: client-first React 19 + `MotoTrackContext`, silent background Firebase sync via `MotoTrackSyncController`, shared CSS in `src/assets/common.css` & `src/assets/typography.css`, zero inline `style={{}}` JSX, shadcn/Radix UI primitives in `src/components/ui/`.
5. **Reuse existing components, configs & utilities** (`Pagination`, `ShadcnSelect`, `ModalWrapper`, `ConfirmDialog`, `fuelStations.ts`, `calculations.ts`, `maintenanceEngine.ts`).
6. **Never invent** database fields, collections, or API endpoints — check `DATABASE_SCHEMA.md` / `src/types.ts` and `API_REFERENCE.md`.
7. **Preserve existing functionality, user data, and silent background sync.** Do not expose Firebase technical jargon or routine sync badges in user-facing UI.
8. **Never commit or document secrets** (`.env.local`, API keys, passwords, tokens, private keys).
9. **Update relevant docs** when changing architecture, schema, sync, business rules, API endpoints, UI rules, or resolving/introducing bugs (`CHANGELOG.md`, `KNOWN_ISSUES.md`, `CURRENT_TASK.md`, `PROGRESS.md`).
10. **Verify before finishing**: run `npm run build` and `npm run lint` (`0` errors required). Never claim docs or tests ran unless actually executed.
11. **Commit, push, and publish after every change**: stage modified files (never secrets), commit, push to `origin main`, and deploy app changes to Vercel production (`npx --yes vercel --prod --yes` — GitHub auto-deploy is not connected).

## Quick Routing Map

| Task | Read Only |
|---|---|
| UI / layout / theme / mobile | `UI_UX_GUIDELINES.md`, `COMPONENT_GUIDE.md` |
| Firebase / offline sync | `FIREBASE_SYNC.md`, `ARCHITECTURE.md` |
| Types / storage schema | `DATABASE_SCHEMA.md` |
| Page behavior / new module | `MODULES.md`, `BUSINESS_RULES.md` |
| Bug fix | Relevant section of `MODULES.md`, `KNOWN_ISSUES.md` |
| API / WhatsApp notifications | `API_REFERENCE.md` |
| Navigation / onboarding gates | `ROUTING.md` |
| Tests / verification | `TESTING.md` |
