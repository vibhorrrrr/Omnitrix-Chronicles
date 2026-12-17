# Demo guide: play *Rust Bucket Summer*

A self-guided tour of Omnitrix Chronicles. Part 1 takes about 10 minutes on your own; Part 2 is a short multiplayer
session for one Game Master and two players (you can play all three roles yourself in three browser windows).

---

## 0. Set up (once)

You need Docker Desktop (running) and Node.js 20.19 or newer.

```bash
cp .env.example .env              # then set AUTH_SECRET to a long random string
```

In `.env`, also set a demo password. It needs 8+ characters with a letter and a number:

```bash
SEED_DEMO_PASSWORD=hero-time-10
```

Then:

```bash
npm install
npm run db:up                     # PostgreSQL in Docker
npm run db:generate
npm run db:deploy                 # create the tables
npm run db:seed                   # demo accounts + the demo campaign
npm run dev                       # terminal 1: the website, http://localhost:3000
npm run dev:realtime              # terminal 2: live chat and dice, port 4000
```

**Demo accounts** (all use your `SEED_DEMO_PASSWORD`):

| Account | Role in the demo | Character |
|---|---|---|
| `demo_gm@example.com` | Game Master of *Rust Bucket Summer* | none (the GM runs the story) |
| `demo_ben@example.com` | Player | **Ben**, with Heatblast and Four Arms |
| `demo_gwen@example.com` | Player | **Gwen**, with XLR8 and Heatblast |

**Starting over:** `npm run db:reset-demo` deletes the three demo accounts and everything they own, then builds the
campaign again from scratch. Other accounts are not touched.

---

## Part 1: solo tour (10 minutes)

Sign in at http://localhost:3000/login as **demo_ben@example.com**.

### 1. Meet your hero

1. Open **Characters** in the top bar and click **Ben**.
2. The character sheet shows **Vitals** (health, Omnitrix energy, experience), **Attributes** and **Inventory**.
3. The **Omnitrix** panel lists Ben's aliens. Each card shows the alien's role, the energy it costs to transform, how
   many rounds it lasts and its abilities (dice, energy cost, cooldown). Abilities shown struck through unlock at a
   higher alien level.
4. Aliens with **Unlock DNA** can be added to the Omnitrix once Ben reaches the level they need.
5. Browse every alien, with stats, weaknesses and backstory, in **Aliens** in the top bar.

> Try it: click **Transform** on Heatblast and watch the energy bar drop. Click **Human form** to change back.

### 2. Win a fight

1. On Ben's sheet, click **Fight**.
2. Pick **Alley Ambush** (easy) and click **Start fight**.
3. Turn order comes from an initiative roll. On your turn:
   - tap an enemy card to target it, then **Attack**;
   - **Defend** raises your armour until your next turn;
   - **Transform: Heatblast** changes form mid-fight; then use **Fireball** or **Flame Shield**;
   - **Use Plumber Med-Kit** heals; **Escape** tries to run.
4. Every roll is made on the server and shown in the **Combat log**: the dice, the bonus and the number it had to beat.
   A natural 20 is a critical hit.
5. Win, and Ben keeps the XP and any loot. His health, energy and used items carry over to his sheet.

> Street thugs are cowardly: hurt them badly and they run. Drones and hounds never do. *The Bounty* unlocks at level 2.

### 3. Explore the campaign

Open **Campaigns** → **Rust Bucket Summer**. This is the table you will play at in Part 2: the chat already holds the
opening narration, the **Quests** panel shows *The Crash Site*, and **People you have met** lists Grandpa Rook.

---

## Part 2: run a session (20–40 minutes)

Use three windows so each account has its own sign-in: one normal window, one private window, and a second browser
(or a second browser profile).

| Window | Sign in as | Go to |
|---|---|---|
| A | `demo_gm@example.com` | Campaigns → Rust Bucket Summer → **GM dashboard** |
| B | `demo_ben@example.com` | Campaigns → Rust Bucket Summer |
| C | `demo_gwen@example.com` | Campaigns → Rust Bucket Summer |

In B and C, the chat header should say **Live · 2 online**. If it says *offline*, check that `npm run dev:realtime`
is running.

### Scene 1: the crash site

**GM (window A):**

1. In **Narrate**, choose **Ranger Ortiz speaks** and post:
   *"You kids shouldn't be out here. Those lights have been circling the ridge all week."*
   Ortiz was hidden. Speaking reveals him, so he now appears under **People you have met** for the players.
2. Post a plain narration (speaker **Narrator**): *"The burn marks lead uphill to a smoking crater."*

**Players (B and C):**

3. React in the chat. Ask for a roll: *"Can I spot anything in the crater?"*
4. Roll with the dice box (type `1d20+2` and press **Roll**, or tap a quick button like **1d20**).
   Everyone sees the same server-rolled result.

**GM:**

5. Decide what the roll found and narrate it. Then, under **Quests**, tick the objectives of *The Crash Site* (the
   **○** buttons). Each tick is announced in the chat.
6. Click **Complete**. Ben and Gwen each get 40 XP and a Plumber Med-Kit, and the chat says so.
7. Find *Uninvited Guests* and click **Reveal**. It could not be revealed before: it requires *The Crash Site*.

### Scene 2: the first fight

**GM:**

1. Under **Encounters**, click **Start** on **Thugs at the gas station**.
2. Click **Watch** to follow the fight. As GM you can **Pause**, **Resume**, **Skip turn** (for a player who stepped
   away) and **End** the fight early (no rewards).

**Players:**

3. Click **Join the fight: Thugs at the gas station** at the top of the lobby.
4. The party fights together. Only the hero whose turn it is gets action buttons; the other player sees
   *Waiting for …* until it is their turn. Every action appears live for everyone.
5. On victory each hero gains the encounter's XP, and loot is shared out between them.

### Scene 3: escalate

The rest of the campaign is yours to run. Some ideas:

- Start **Drone sweep** (two drones and a mutant hound) while *Uninvited Guests* is active, then complete the quest.
- Reveal **Sixsix-Seven** under **NPCs** and let him threaten the party in narration, then reveal *A Price on Your Head*.
- Finish with **Showdown with the hunter**. The bounty hunter defends when hurt; plan your transformations.
- Use **Rewards** to hand out bonus XP or items (Tech Gauntlet, Proto-Armour Vest…) for clever play.
- Create your own NPCs, quests and encounters from the forms on the right of the dashboard. New quests start as
  drafts that players cannot see until you click **Reveal**.

---

## What to look for

| Feature | Where you see it |
|---|---|
| Server-side dice | Every roll lists its dice and bonus in the chat or the combat log. |
| Live multiplayer | Chat, rolls, narration and fight turns appear in every window at once; who is online shows above the chat. |
| Reconnect recovery | Turn a player's network off for a moment (or close and reopen the tab) while others chat: missed messages reappear, with no gaps or duplicates. |
| Permissions | Players have no GM dashboard. A player who opens `/campaigns/<id>/gm` gets a "not found" page. |
| Mobile | Open the lobby on a phone or in your browser's device mode: panels stack and the menu scrolls. |
| Security | Enter a wrong password 5 times for one account: sign-in is paused for 15 minutes, even with the right password. Reset it with `npm run db:reset-demo`. |

## Troubleshooting

| Problem | Fix |
|---|---|
| `Seed: SEED_DEMO_PASSWORD not set` | Add it to `.env` (letter + number, 8+ characters) and run `npm run db:seed` again. |
| Chat says *offline* or *Realtime server unavailable* | Start `npm run dev:realtime` in a second terminal. |
| *Your session expired. Reload the page.* | The live-chat ticket lasts one hour; reload. |
| *Too many failed sign-in attempts* | Wait 15 minutes, or run `npm run db:reset-demo`. |
| A player cannot join the fight | They must pick their character under **Your character** in the lobby before the GM starts the encounter. |
| The demo is in a strange state | `npm run db:reset-demo`. |
