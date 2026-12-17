# Security

## Reporting a vulnerability

Please open a private security advisory on GitHub (Security → Report a vulnerability) instead of a public issue.
Include steps to reproduce. This is a hobby project, but reports are read and fixed.

## Security review (Phase 6)

What was checked, what protects it, and what is known to be missing.

### Authentication

| Area | Protection |
|---|---|
| Passwords | Hashed with scrypt and a per-user salt (`apps/web/src/server/auth/password.ts`); compared in constant time. |
| Password guessing | Failed sign-ins are recorded in Postgres (`login_attempts`). After **5 failures for one account** or **20 from one IP address** within 15 minutes, further attempts are refused *before* the password is hashed. The check runs inside the Auth.js `authorize` callback, so it also covers direct posts to `/api/auth/callback/credentials`. A successful sign-in clears the account's counter. |
| Sessions | Auth.js JWT sessions in an HTTP-only cookie, signed with `AUTH_SECRET`, valid for 7 days. Every protected page re-loads the user from the database, so deleted accounts lose access immediately. |
| Realtime | The browser never sends the session cookie to the Socket.IO server. The page hands it a 1-hour ticket signed with HMAC-SHA256 under a key derived from `AUTH_SECRET` (`packages/campaigns/src/token.ts`); the server checks the signature, the expiry and that the user still exists. |

### Authorization

Every write goes through a service function that receives the signed-in user's id from the server session, never from the request body, and checks the user's rights against the database:

- **Characters and solo combat:** only the owner can see or change a character or act in its fights.
- **Campaigns:** only members can see a campaign, its chat history or its encounter. Only the Game Master can invite, remove players, narrate, manage NPCs, quests and encounters, or give rewards; only the owner can delete the campaign. Covered by permission tests in `packages/campaigns` and `apps/web/src/server/gm`.
- **Group fights:** a player can act only when the fighter whose turn it is belongs to one of their characters. State changes use optimistic concurrency, so two simultaneous actions cannot both apply.
- **Rewards and invites:** quest rewards, encounter rewards and invite acceptance are claimed with a conditional update, so double clicks and retries cannot pay or join twice.
- **Realtime rooms:** joining a room requires membership; chat and dice require having joined. The web app's notify endpoint requires a separate service ticket.

### Web protections

- **CSRF:** Next.js server actions reject requests whose `Origin` does not match the host; Auth.js uses its own CSRF token for sign-in.
- **XSS:** all user text (names, chat, narration, quest text) is rendered by React as text, never as HTML.
- **Headers** (`apps/web/next.config.ts`): `Content-Security-Policy` (`frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` disabling camera, microphone, geolocation and payment, and HSTS. `X-Powered-By` is removed.
- **Input validation:** every service validates lengths, enums and numbers on the server (Zod for accounts and characters, explicit checks elsewhere). Dice are rolled on the server with Web Crypto.
- **Realtime abuse:** Socket.IO only accepts the configured web origin, caps messages at 16 KB and allows 8 chat messages or dice rolls per connection per 10 seconds.
- **SQL injection:** all queries go through Prisma with bound parameters; the only raw SQL is the test-database reset.

### Known limitations

- The login limit is keyed on the address the reverse proxy reports in `X-Forwarded-For`. Deploy behind a proxy that sets it (and strips client-supplied values), or the per-IP limit can be bypassed. The per-account limit still applies.
- A strict `script-src` CSP is not set yet; it needs nonces for Next.js inline scripts.
- A character can be in a solo fight and a campaign fight at the same time; the later fight to end overwrites HP and energy.
- There is no email verification or password reset flow.
- Realtime tickets cannot be revoked before they expire (1 hour); signing out does not close open sockets.
