# Architecture

Omnitrix Chronicles is a TypeScript monorepo (npm workspaces). The server is authoritative:
every game-relevant decision (dice, damage, XP, energy, cooldowns, inventory) is computed and
validated server-side. The browser only renders state and submits intents.

## Layers

```text
┌──────────────────────────── apps/web (Next.js 16, App Router) ────────────────────────────┐
│  UI          src/app/**, src/components/**      React server + client components          │
│  App logic   src/server/**                      auth, sessions, use-cases, server actions  │
│  Auth        src/auth.ts                        Auth.js v5, credentials provider, JWT      │
└───────────────┬───────────────────────────────────────────────┬───────────────────────────┘
                │ imports                                         │ imports
┌───────────────▼──────────────┐   ┌──────────────────────────────▼─────────────────────────┐
│ packages/shared-types        │   │ database/  (@omnitrix/database)                         │
│ Zod schemas + TS types       │   │ Prisma 7 schema, migrations, client (pg driver adapter) │
│ shared by client and server  │   └──────────────────────────────┬─────────────────────────┘
└──────────────────────────────┘                                  │
   Phase 2–3 adds pure, framework-free engines:                   ▼
   packages/dice-engine, combat-engine, character-system,     PostgreSQL 17
   game-engine  (no DB, no React — unit-testable rules)
   Phase 4 adds apps/server (Socket.IO) sharing the same packages and database.
```

Rules:

- **Game rules** live in `packages/*-engine` / `character-system`: pure functions, injected RNG, no I/O.
- **Application logic** lives in `apps/*/src/server`: loads state, calls engines, persists results.
- **UI** never computes game outcomes; it calls server actions / API routes / socket events.
- **Content** (aliens, abilities, enemies, quests) is data in `content/`, validated by Zod schemas.

## Folder structure

```text
apps/web/            Next.js app (UI, server actions, API routes, Auth.js)
apps/server/         Socket.IO realtime server (Phase 4)
packages/shared-types/  Zod schemas + shared TS types
packages/            dice-engine, combat-engine, character-system, game-engine (Phases 2–3)
content/             data-driven aliens, abilities, enemies, quests, campaigns
database/            Prisma schema (schema/), migrations (migrations/), client (src/)
docs/                architecture, mechanics, API reference
tests/e2e/           black-box smoke tests against a running server
```

## Authentication (Phase 1)

- Auth.js v5 credentials provider, JWT session cookie (7 days, HttpOnly, signed with `AUTH_SECRET`).
- Passwords hashed with Node's built-in `scrypt` (N=16384, r=8, p=1, 16-byte salt), compared with
  `timingSafeEqual`. Unknown emails still run a hash comparison to reduce timing-based enumeration.
- Registration and login are React server actions; inputs are validated server-side with the
  same Zod schemas the client uses. Forms work without JavaScript (progressive enhancement).
- Protected routes live in the `(app)` route group; its layout calls `requireUser()`, which
  checks the session **and** that the user still exists in the database.
- Platform roles: `USER`, `ADMIN`. Campaign roles (GM, player) belong to campaign memberships
  (Phase 4). Admins are created with `npm run db:seed`, never via public registration.

## Database

Implemented now (Phase 1): `users`.

Planned schema (normalised tables, not one JSON blob per campaign). Added per phase via migrations:

| Table | Key columns | Phase |
|---|---|---|
| `users` | id, email (unique), username_lower (unique), password_hash, role | 1 ✅ |
| `characters` | id, owner_id → users, name, level, xp, hp, max_hp, energy, max_energy, avatar, active_alien_id | 2 |
| `character_stats` | character_id → characters (PK), strength, agility, intelligence, defence, luck | 2 |
| `alien_definitions` | id (slug), name, category, base_stats (jsonb), energy_cost, restrictions (jsonb), version | 2 (synced from `content/aliens`) |
| `ability_definitions` | id (slug), alien_id → alien_definitions, damage_dice, energy_cost, cooldown | 2 |
| `character_aliens` | character_id, alien_id (PK pair), level, upgrades (jsonb), unlocked_at | 2 |
| `ability_cooldowns` | character_id, ability_id, ready_at_turn | 2–3 |
| `item_definitions` / `inventory_items` | item def; character_id, item_id, quantity, equipped | 2 |
| `campaigns` | id, gm_id → users, name, status, created_at | 4 |
| `campaign_members` | campaign_id, user_id, character_id, role (GM/PLAYER) — unique (campaign_id, user_id) | 4 |
| `campaign_invitations` | id, campaign_id, invitee_id, status, expires_at | 4 |
| `quests` / `quest_objectives` | campaign_id, title, status, prerequisites, rewards; objective conditions | 5 |
| `enemy_definitions` / `npcs` | stats, abilities, ai profile; campaign-scoped NPCs | 3 / 5 |
| `encounters` | id, campaign_id, status (PENDING/ACTIVE/PAUSED/ENDED), round, turn_index | 3 |
| `encounter_participants` | encounter_id, character_id or enemy instance, initiative, hp, energy | 3 |
| `combat_turns` | encounter_id, round, actor, action, payload, result | 3 |
| `dice_rolls` | id, campaign_id, user_id, expression, results (int[]), modifier, total, context | 3 |
| `campaign_events` | id, campaign_id, seq (unique per campaign), type, payload, created_at | 4 (event log for reconnect) |
| `chat_messages` | id, campaign_id, user_id, body, created_at — index (campaign_id, created_at) | 4 |

All foreign keys are indexed; campaign-scoped tables index `campaign_id`.

## Implementation plan

| Phase | Scope | Status |
|---|---|---|
| 1 Foundation | monorepo, Next.js + TS + Tailwind, Prisma + Postgres, Auth.js, landing, dashboard, Docker Compose | **done** |
| 2 Characters & aliens | character CRUD + sheet, stats via rules config, content schemas + loader, transformation rules, inventory | next |
| 3 RPG mechanics | dice engine (crypto RNG), modifiers, skill checks, initiative, combat engine, enemy AI | |
| 4 Multiplayer | campaigns, invitations, Socket.IO server, chat, presence, event log + reconnect | |
| 5 GM tools | GM dashboard, encounters, quests, NPCs, rewards | |
| 6 Polish | responsive pass, error handling, security review, demo campaign, docs | |

## Open questions

- **Licensing of franchise names.** The spec's starter roster (Heatblast, Four Arms, XLR8, Diamondhead)
  and the name "Omnitrix" are trademarks of Cartoon Network / Warner Bros. Discovery. They cannot be
  relicensed under MIT. Recommendation: ship original aliens with equivalent roles (fire / brute /
  speed / crystal) and an original project name before public release.
