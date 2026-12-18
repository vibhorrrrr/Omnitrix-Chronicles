# API reference

## HTTP

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | none | `200 {"status":"ok","database":"ok"}` or `503` when the database is unreachable |
| GET/POST | `/api/auth/*` | none | Auth.js endpoints (session, csrf, credentials callback, signout) |

## Server actions (`apps/web/src/server/auth/actions.ts`)

| Action | Input (FormData) | Result |
|---|---|---|
| `registerAction` | `email`, `username`, `password` | On success: creates user, sets session cookie, redirects to `/dashboard`. Otherwise returns `fieldErrors`. |
| `loginAction` | `email`, `password` | On success: sets session cookie, redirects to `/dashboard`. Otherwise `error: "Invalid email or password."` |

Validation rules are defined once in `packages/shared-types/src/auth/schemas.ts`.

Realtime (Socket.IO) events will be documented here in Phase 4.
