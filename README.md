<div align="center">

# 🟢 Omnitrix Chronicles

### An open-source, browser-based multiplayer tabletop RPG. Roll the dice, become the alien.

Think **Dungeons & Dragons** meets **Ben 10**: an unofficial, fan-made RPG played with friends in your browser.

![Status](https://img.shields.io/badge/status-all%206%20phases%20complete-22d3ee)
[![CI](https://github.com/vibhorrrrr/Omnitrix-Chronicles/actions/workflows/ci.yml/badge.svg)](https://github.com/vibhorrrrr/Omnitrix-Chronicles/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-119%20passing%20%2B%209--step%20E2E-4ade80)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169e1?logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

### [▶ Play it live](https://omnitrix-chronicles.vercel.app) · [Demo guide](DEMO.md)

Create an account, build a hero, and invite your friends to a campaign by username.

<img src="docs/screenshots/landing.png" alt="Landing page" width="900" />

</div>

---

## 📖 Table of contents

- [What is this? (plain English)](#-what-is-this-plain-english)
- [Screenshots](#-screenshots)
- [What works today](#-what-works-today)
- [How it works](#-how-it-works)
- [Tech stack](#-tech-stack)
- [Engineering highlights](#-engineering-highlights)
- [Run it yourself](#-run-it-yourself)
- [Testing](#-testing)
- [Project structure](#-project-structure)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [License & disclaimer](#-license--disclaimer)

---

## 🎲 What is this? (plain English)

Tabletop role-playing games like *Dungeons & Dragons* are played around a table: one person, the
**Game Master**, tells a story, and the other players decide what their characters do. Dice decide
whether those actions succeed.

**Omnitrix Chronicles brings that experience to the browser**, with a *Ben 10* twist: every player wears an
Omnitrix. In the middle of a fight you can slam it and become **Heatblast**, **Four Arms**, **XLR8** or
**Diamondhead**, each with its own strengths, weaknesses, abilities and energy cost.

- 🧑‍🤝‍🧑 **Play with friends**: one Game Master and 2–5 players share a live campaign.
- 🎲 **Fair dice**: every roll happens on the server, so nobody can cheat, and everyone sees the result.
- 👽 **Transform**: unlock alien forms and choose the right one for each situation.
- 📜 **Tell a story together**: quests, enemies and narration controlled by the Game Master.
- 🛰️ **Field-device interface**: 3D dice that tumble live for the whole table, a combat arena with floating hits and crits, a DNA dial for choosing aliens and a transformation sequence.
- 🧩 **Built for the community**: new aliens, enemies and quests are plain data files anyone can add.

> **Current stage:** all six phases are complete and the game is [live](https://omnitrix-chronicles.vercel.app): characters
> and aliens, combat, multiplayer campaigns, Game Master tools and a demo campaign (see [Roadmap](#-roadmap)).

---

## 📸 Screenshots

All taken from the bundled demo campaign, played by three demo accounts. Try it yourself with the [demo guide](DEMO.md).

### Play together

| Campaign lobby: live table chat, NPC narration, 3D dice, quests | Group encounter: turn order, party vs. enemies, dice log |
|---|---|
| <img src="docs/screenshots/campaign-lobby.png" width="440" alt="Campaign lobby with live chat, NPC narration, dice roll and quest updates" /> | <img src="docs/screenshots/group-encounter.png" width="440" alt="Group encounter with two heroes fighting street thugs" /> |

### Run the game

| Game Master dashboard: party sheets, narration, rewards, encounters, quests | On a phone |
|---|---|
| <img src="docs/screenshots/gm-dashboard.png" width="440" alt="Game Master dashboard" /> | <img src="docs/screenshots/campaign-mobile.png" width="200" alt="Campaign table chat on a phone" /> |

### Your hero

| Character sheet and Omnitrix | Solo combat as Heatblast |
|---|---|
| <img src="docs/screenshots/character-sheet.png" width="440" alt="Character sheet with vitals, attributes and aliens" /> | <img src="docs/screenshots/solo-combat.png" width="440" alt="Solo fight transformed into Heatblast, with function keys and the combat log" /> |

| Alien database | Dashboard |
|---|---|
| <img src="docs/screenshots/alien-database.png" width="440" alt="Alien database" /> | <img src="docs/screenshots/dashboard.png" width="440" alt="Player dashboard" /> |

### Getting started

| Landing page | Create account |
|---|---|
| <img src="docs/screenshots/landing.png" width="440" alt="Landing page" /> | <img src="docs/screenshots/register.png" width="440" alt="Registration form" /> |

| Log in | Landing on a phone |
|---|---|
| <img src="docs/screenshots/login.png" width="440" alt="Login form" /> | <img src="docs/screenshots/landing-mobile.png" width="200" alt="Landing page on a phone" /> |

Design language: dark navy and charcoal panels, cyan and green "holographic" accents, futuristic
Orbitron headings. Readable first, flashy second.

---

## ✅ What works today

| Feature | Details |
|---|---|
| **Sign up** | Email + username + password, validated on the server. Clear error messages per field. |
| **Log in / log out** | Secure session cookie, 7-day sessions, redirects to the dashboard. |
| **Protected dashboard** | Only for signed-in users; re-checks the account still exists on every visit. |
| **Works without JavaScript** | Forms submit even with JS disabled (progressive enhancement). |
| **Admin accounts** | Created via a seed command, never through public sign-up. |
| **Characters** | Up to 5 heroes per account, point-buy attributes with a live preview, derived HP and energy, all re-validated on the server. |
| **Alien transformations** | Heatblast, Four Arms, XLR8 and Diamondhead with 2–3 abilities each. Transforming spends Omnitrix energy in a transaction, so it can't be double-spent; alien stats replace human stats until you revert. |
| **Character sheet & inventory** | Vitals, XP progress, DNA unlocks by level, consumables that restore HP or energy, and one equipped item per slot. |
| **Data-driven content** | Aliens, items and character rules live as JSON in `content/`, validated with Zod at build time. |
| **Dice engine** | `@omnitrix/dice`: d4–d100 notation, unbiased Web Crypto rolls, advantage/disadvantage, natural 20/1 criticals, skill checks against difficulty classes. |
| **Turn-based combat** | `@omnitrix/combat`: initiative, attack, defend, alien abilities with energy and cooldowns, transform/revert mid-fight, items, escape, shields and evasion. Pure and deterministic given the dice, validated on the server and saved after every turn. |
| **Enemy AI** | Data-driven behaviour (aggressive, defensive, cowardly) and targeting (weakest, strongest, random); four enemies and four encounters in `content/`. |
| **Rewards** | Victory grants XP (with level-ups) and rolled loot; HP, energy, form and used items are written back to the character exactly once. |
| **Campaigns** | Create a campaign as Game Master, invite players by username (invites expire after 7 days), accept or decline, bring one of your characters, leave or remove players. Only members can see a campaign. |
| **Live table** | Socket.IO chat with presence ("who is here now") and server-rolled dice announced to the whole table. |
| **Reconnect recovery** | Every chat line, roll and system message is stored with a per-campaign sequence number before it is broadcast; a client that drops asks for everything after the last number it saw, so nothing is lost or duplicated. |
| **GM dashboard** | Party sheets (HP, energy, stats, aliens, items) and one place to run the session: narration, NPCs, quests, encounters and rewards. Only the campaign's Game Master can open it. |
| **Narration & NPCs** | The GM posts story text to the table, or speaks as an NPC. NPCs stay hidden until revealed or until they first speak. |
| **Quests** | Objectives, prerequisite quests and rewards (XP and items for every character at the table, paid once). Drafts are invisible to players. |
| **Group encounters** | The GM picks enemies and starts a fight for the whole party; initiative sets turn order, each player acts only on their own turn, and the GM can pause, resume, skip a turn or end the fight. Victory pays XP and deals loot round-robin. |
| **Demo campaign** | `SEED_DEMO_PASSWORD=... npm run db:seed` creates three demo accounts (`demo_gm`, `demo_ben`, `demo_gwen` @example.com) and *Rust Bucket Summer*, a starter adventure with NPCs, a three-quest chain and three encounters, built from `content/campaigns`. |
| **Security hardening** | Login throttling (5 failures per account / 20 per IP in 15 minutes), security headers, realtime flood control. Full review in [SECURITY.md](SECURITY.md). |
| **Mobile layout** | Every page fits a phone screen; panels stack and the navigation scrolls. |
| **Health check** | `GET /api/health` reports whether the app can reach the database. |
| **One-command deploy** | `docker compose --profile app up` starts database → migrations → web app. |

---

## ⚙️ How it works

```mermaid
flowchart LR
    B["🌐 Browser<br/>(React UI)"] -- "forms / server actions" --> W
    subgraph W["Next.js app (apps/web)"]
      UI["Pages & components"] --> SA["Server actions<br/>+ API routes"]
      SA --> AUTH["Auth.js<br/>(JWT session)"]
      SA --> SVC["Server logic<br/>src/server/*"]
    end
    SVC -- "validate" --> ZOD["Shared Zod schemas<br/>packages/shared-types"]
    SVC -- "Prisma ORM" --> DB[("PostgreSQL")]
    UI -. "same schemas for<br/>instant feedback" .-> ZOD
```

**The golden rule: the server is the referee.** The browser only *asks* to do things ("register me",
"attack that enemy"). The server checks the request, rolls the dice, does the maths and saves the
result. That makes cheating impossible and keeps every player's view consistent.

The code is split into three layers so each part stays small and testable:

1. **Game rules**: pure TypeScript packages with no database or UI (`packages/dice`, `packages/combat`, `content`).
2. **Application logic**: `apps/web/src/server`: loads data, applies rules, saves results.
3. **User interface**: React components that only display state and send requests.

More detail: [docs/architecture.md](docs/architecture.md).

---

## 🧰 Tech stack

| Layer | Technology | Why |
|---|---|---|
| Frontend & API | **Next.js 16** (App Router, React 19, Server Actions) | One codebase for UI and backend endpoints |
| Language | **TypeScript** (strict mode) | Catch bugs before running the code |
| Styling | **Tailwind CSS 4** + shadcn-style components | Consistent design tokens, small reusable components |
| Auth | **Auth.js v5** (credentials, JWT) | Battle-tested session handling |
| Database | **PostgreSQL 17** | Reliable relational storage for game state |
| ORM | **Prisma 7** (pg driver adapter) | Type-safe queries and versioned migrations |
| Validation | **Zod 4** | One set of rules shared by browser and server |
| Testing | **Vitest** + custom E2E smoke test | Fast unit & real-database integration tests |
| DevOps | **Docker Compose**, multi-stage Dockerfile | Run the whole stack with one command |
| Realtime *(Phase 4)* | **Socket.IO** | Live chat, dice announcements, combat updates |

---

## 🛡️ Engineering highlights

For developers and reviewers, the decisions behind the code:

- **Server-authoritative design.** Game-relevant values (dice, damage, XP, energy, inventory) will
  never be trusted from the client. Phase 1 applies the same rule to auth: every form is re-validated
  server-side with the same Zod schema the UI uses.
- **Password security without extra dependencies.** Node's built-in `scrypt` (N=16384, r=8, p=1,
  random 16-byte salt) with `timingSafeEqual` comparison. Unknown emails still run a dummy hash so
  response time does not reveal which emails are registered.
- **Race-safe uniqueness.** Emails and usernames are unique *case-insensitively*, enforced by database
  constraints, tested with two simultaneous registrations for the same account.
- **No privilege escalation.** Public sign-up can never create an admin, even if a `role` field is
  injected into the request (covered by a test).
- **Real-database integration tests.** Tests run against an isolated `omnitrix_test` PostgreSQL
  database with migrations applied, with no mocked persistence.
- **Black-box E2E test.** `tests/e2e/smoke.mjs` drives the real HTML forms over HTTP exactly as a
  no-JS browser would, verified against both a local build and the Docker stack.
- **Monorepo with clear boundaries.** npm workspaces: `apps/web`, `database`, `packages/shared-types`,
  with engine packages added per phase. Content (aliens, quests…) is data, separate from engine code.
- **Production Docker image.** Multi-stage build, Next.js standalone output, runs as non-root `node`
  user; a one-shot `migrate` service applies migrations before the app starts.
- **Secrets stay server-side.** `.env` is git-ignored; server-only modules import `server-only` so
  they can never be bundled into browser code.

---

## 🚀 Run it yourself

### Option A: Docker only (easiest)

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/vibhorrrrr/Omnitrix-Chronicles.git
cd Omnitrix-Chronicles
cp .env.example .env
# open .env and set AUTH_SECRET to any long random string, e.g. the output of:
#   openssl rand -base64 32
docker compose --profile app up --build
```

Open **http://localhost:3000**, create an account, and you're in.

### Option B: local development (hot reload)

You need **Node.js 20.19+** and **Docker** (for the database).

```bash
cp .env.example .env        # set AUTH_SECRET
npm install
npm run db:up               # start PostgreSQL in Docker
npm run db:generate         # generate the Prisma client
npm run db:deploy           # create the tables
npm run dev                 # http://localhost:3000
npm run dev:realtime        # second terminal: realtime server on :4000
```

Optional admin account: fill in `SEED_ADMIN_EMAIL`, `SEED_ADMIN_USERNAME`, `SEED_ADMIN_PASSWORD` in
`.env`, then run `npm run db:seed`. Set `SEED_DEMO_PASSWORD` (8+ characters with a letter and a number) to also create
the demo campaign and its three accounts.

**New here? Follow the [demo guide](DEMO.md)**: a 10-minute solo tour, then a multiplayer session as Game Master and players.

Want to add an alien, an enemy or a whole campaign? See the [content guide](docs/content-guide.md).

### Option C: deploy to Vercel + Neon (what the live site uses)

Vercel runs the website as serverless functions, which cannot hold Socket.IO connections. With
`REALTIME_MODE=polling` the browser instead fetches new campaign events from `/api/campaigns/<id>/events` every two
seconds (ten when the tab is hidden). Same services, same permission checks and the same sequence-numbered log, so
nothing is lost; only latency changes. Presence comes from recent polls.

1. Create a Vercel project with **Root Directory** `apps/web` (settings live in `apps/web/vercel.json`: install and
   build from the monorepo root, run migrations during the build, Frankfurt region).
2. Add a Postgres database, for example Neon from the Vercel Marketplace. It provides `DATABASE_URL` (pooled, used at
   runtime) and `DATABASE_URL_UNPOOLED` (used for migrations).
3. Set `AUTH_SECRET` (a long random string), `AUTH_TRUST_HOST=true` and `REALTIME_MODE=polling`.
4. Deploy. To add the demo campaign, run `npm run db:seed` locally with `DATABASE_URL` pointing at the production
   database and `SEED_DEMO_PASSWORD` set.

To keep instant Socket.IO updates instead, host `apps/server` on any always-on Node host, leave `REALTIME_MODE` unset
and point `NEXT_PUBLIC_REALTIME_URL` / `REALTIME_INTERNAL_URL` at it.

### Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run dev:realtime` | Start the Socket.IO realtime server (campaign chat, dice, presence) |
| `npm run db:seed` / `npm run db:reset-demo` | Create the demo campaign / delete and rebuild it from scratch (needs `SEED_DEMO_PASSWORD`) |
| `npm run build` / `npm start` | Production build / run it |
| `npm run typecheck` | Type-check every workspace |
| `npm test` | Unit + integration tests (database must be running) |
| `npm run test:e2e -- http://localhost:3000` | End-to-end smoke test against a running app |
| `npm run db:migrate -- --name <change>` | Create a new database migration |
| `npm run db:seed` | Create / promote the admin account |

---

## 🧪 Testing

| Suite | Count | What it covers |
|---|---|---|
| Validation schemas | 12 | Email normalisation, username/password rules, login shape |
| Password hashing | 8 | Correct/incorrect passwords, unique salts, malformed hashes |
| Registration & login *(real DB)* | 10 | Hashing, duplicates, case-insensitivity, concurrent sign-ups, unknown users |
| Admin seeding *(real DB)* | 5 | Idempotency, promotion, no admin via public sign-up |
| E2E smoke test | 9 steps | Health → landing → access control → register → dashboard → login flows |

```bash
npm run db:up && npm test
```

---

## 🗂️ Project structure

```text
.
├── apps/
│   ├── web/                  # Next.js app: UI, server actions, auth, API routes
│   │   ├── src/app/          #   pages: landing, (auth)/login|register, (app)/dashboard, api/*
│   │   ├── src/components/   #   small reusable UI components
│   │   ├── src/server/       #   application logic (auth services, session guard)
│   │   └── Dockerfile
│   └── server/               # Socket.IO realtime server: rooms, presence, chat, dice, resync
├── packages/
│   ├── shared-types/         # Zod schemas + types shared by browser and server
│   ├── dice/                 # dice engine
│   ├── combat/               # turn-based combat engine + enemy AI
│   └── campaigns/            # campaigns, invites, event log, realtime tickets
├── database/
│   ├── schema/               # Prisma schema
│   ├── migrations/           # versioned SQL migrations
│   └── src/                  # Prisma client factory
├── content/                  # data-driven aliens, abilities, enemies, quests, campaigns
├── docs/                     # architecture, API reference, game mechanics, full spec
├── tests/e2e/                # black-box smoke test
└── docker-compose.yml        # db + migrate + web + realtime
```

---

## 🗺️ Roadmap

| Phase | What it adds | Status |
|---|---|---|
| **1. Foundation** | Monorepo, auth, landing page, dashboard, database, Docker | ✅ Done |
| **2. Characters & aliens** | Character creation & sheets, stats, alien definitions, transformations, inventory | ✅ Done |
| **3. RPG mechanics** | Dice engine (D4–D20, advantage, criticals), skill checks, initiative, turn-based combat, enemy AI | ✅ Done |
| **4. Multiplayer** | Campaigns, invites, live chat, presence, synced game state, reconnect recovery | ✅ Done |
| **5. Game Master tools** | GM dashboard, encounters, quests, NPCs, rewards | ✅ Done |
| **6. Polish & release** | Responsive polish, security review, demo campaign, contributor docs | ✅ Done |

The full design blueprint lives in [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md).

---

## 🤝 Contributing

Contributions are welcome: new mechanics, content, tests and docs. Start with
[CONTRIBUTING.md](CONTRIBUTING.md): run `npm run typecheck` and `npm test`, keep game rules out of the
UI, validate every input on the server, and add tests with every change.

---

## 📄 License & fan-project disclaimer

Original code is released under the [MIT License](LICENSE).

This is an **unofficial, non-commercial fan project** inspired by tabletop RPGs and the *Ben 10* franchise. *Ben 10*,
*Omnitrix* and related names are trademarks of Cartoon Network / Warner Bros. Discovery; they are not
covered by the MIT license, and this project is not affiliated with or endorsed by them.
