# MotoTrack Knowledge Base

Last reviewed: `2026-12-28` · Production: `https://mototrack360.vercel.app` · Latest commit prior to KB: `ee48b11`.

Central, token-efficient reference built directly from repository source code. Read **only** the files relevant to your task.

## Task → Docs Lookup Table

| Task Type | Read |
|---|---|
| Product scope / roles / workflows | [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) |
| Architecture / data flow / context | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Dependencies / build tooling / hosting | [TECH_STACK.md](TECH_STACK.md) |
| Data models / IDs / `localStorage` & Firestore | [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) |
| Cloud sync / offline queue / merge rules | [FIREBASE_SYNC.md](FIREBASE_SYNC.md) |
| Styling / themes / CSS / scroll shell / mobile | [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md) |
| Shared UI primitives / modals / hooks / utils | [COMPONENT_GUIDE.md](COMPONENT_GUIDE.md) |
| Per-page features & source paths | [MODULES.md](MODULES.md) |
| Calculations / free labour / schedules / expiry | [BUSINESS_RULES.md](BUSINESS_RULES.md) |
| Naming, file layout, error handling, CSS rules | [CODING_STANDARDS.md](CODING_STANDARDS.md) |
| Hash routing / onboarding state machine | [ROUTING.md](ROUTING.md) |
| Serverless endpoints & env var names | [API_REFERENCE.md](API_REFERENCE.md) |
| Test suite, build, lint & regression checks | [TESTING.md](TESTING.md) |
| Bugs, tech debt, unused legacy files, limits | [KNOWN_ISSUES.md](KNOWN_ISSUES.md) |
| Key architectural decisions (do not break) | [DECISIONS.md](DECISIONS.md) |
| Recent shipped changes | [CHANGELOG.md](CHANGELOG.md) |

## Task Continuity

- Active task & pending work: [`../development/CURRENT_TASK.md`](../development/CURRENT_TASK.md)
- Completed milestones & next steps: [`../development/PROGRESS.md`](../development/PROGRESS.md)
- Agent rules: [`../../AGENTS.md`](../../AGENTS.md)

## Maintenance Rules

Update only the affected doc(s) when behavior, schema, sync, routes, UI rules, or APIs change. Do not copy full conversations or secrets into docs. Verify facts in code before documenting; mark unknowns as `UNKNOWN` or `NOT IMPLEMENTED`.
