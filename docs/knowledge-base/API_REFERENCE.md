# API Reference

Last reviewed: `2026-12-28`

MotoTrack has **one** serverless backend endpoint. All CRUD for vehicles, expenses, fuel, maintenance, documents, and reminders runs client-side against `localStorage` + Firebase SDK (`src/services/firebaseStorageService.ts`).

## `POST /api/whatsapp-notify`

Source: [`api/whatsapp-notify.ts`](../../api/whatsapp-notify.ts) (Vercel Serverless Function).

- **Authentication**: None enforced on endpoint (`UNKNOWN` / consider origin/rate-limit check before broad public rollout).
- **Method**: `POST` only (returns `405` otherwise).
- **Request Body (`application/json`)**:
  ```json
  { "to": "9876543210", "message": "Service reminder text" }
  ```
  - 10-digit Indian phone numbers are automatically prefixed with `91` (`normalizePhone`).
- **Provider Resolution Order**:
  1. **CallMeBot** (if `CALLMEBOT_API_KEY` is set): GET `https://api.callmebot.com/whatsapp.php`
  2. **Meta WhatsApp Cloud API** (fallback if `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` are set): POST `https://graph.facebook.com/v21.0/{phoneNumberId}/messages`
- **Responses**:

| Status | Payload | Condition |
|---|---|---|
| `200` | `{ "ok": true, "configured": true, "provider": "callmebot" \| "meta" }` | Sent |
| `200` | `{ "ok": false, "configured": false, "error": "WhatsApp API key missing..." }` | No env vars configured |
| `400` | `{ "ok": false, "error": "..." }` | Invalid JSON or missing `to`/`message` |
| `405` | `{ "ok": false, "error": "Method not allowed" }` | Non-POST |
| `502` / `500` / upstream status | `{ "ok": false, "configured": true, "provider": "...", "error": "..." }` | Upstream failure |

## Environment Variable Names (Values Never Committed)

| Scope | Variables |
|---|---|
| Client (`VITE_*`) | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_GOOGLE_CLIENT_ID` (optional GIS fallback) |
| Server (Vercel) | `CALLMEBOT_API_KEY` (primary), `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (Meta fallback) |
