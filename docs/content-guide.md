# Content guide: adding aliens, enemies, items, encounters and campaigns

All game content is plain JSON under [`content/`](../content). Nothing in it is code, so you can add an alien or a
whole campaign without touching TypeScript, apart from one import line for new files.

Every file is checked against a Zod schema when the app starts and when tests run
(schemas: [`packages/shared-types/src/game/schemas.ts`](../packages/shared-types/src/game/schemas.ts); campaigns:
[`content/index.ts`](../content/index.ts)). A mistake fails fast with a message naming the file and the field, for example:

```text
Invalid content in aliens/upgrade.json: abilities.0.dice: Use dice notation like 2d8 or 1d6+2
```

**Workflow for any change**

1. Edit or add the JSON file.
2. Run `npm test -w @omnitrix/content`. It validates every file, checks ids are unique and checks cross-references
   (items, enemies, quest prerequisites).
3. Run `npm run dev` and try it in the game.
4. Open a pull request. Franchise content is welcome as unofficial fan content (see the README disclaimer).

**Shared rules**

| Rule | Detail |
|---|---|
| Ids | Lower-case slugs: `four-arms`, `street-thug`. Must be unique within their type. Never rename an id that has shipped: saved characters and fights refer to it. |
| Stats | `strength`, `agility`, `intelligence`, `defence`, `luck`; whole numbers 0–30. A modifier is `floor((stat − 4) / 2)`, so 4 is average, 10 is excellent. |
| Dice | `NdS` or `NdS±B` with sides 4, 6, 8, 10, 12, 20 or 100: `1d8`, `2d6+1`. |
| Colours | `#rrggbb`. |

---

## Aliens

One file per alien in `content/aliens/`, registered in the `ALIENS` list in `content/index.ts`:

```ts
import upgrade from "./aliens/upgrade.json";
// ...
export const ALIENS: Alien[] = [
  // existing aliens…
  parse(alienSchema, upgrade, "aliens/upgrade.json"),
];
```

| Field | Meaning |
|---|---|
| `id`, `name`, `species`, `homeworld` | Identity. `name` 2–40 characters. |
| `category` | `fire`, `strength`, `speed`, `crystal`, `tech`, `psychic`, `water` or `plant`. |
| `role` | `damage`, `tank`, `mobility`, `defence`, `support` or `control`. Each existing alien has a different role; keep the roster varied. |
| `description` | 20–400 characters, shown in the alien database. |
| `colour` | Used for the alien's name and transformation highlights. |
| `stats` | Replace the human's stats while transformed. Budget: the four aliens shipped total 26–29 points. |
| `energy.transform` / `energy.perRound` | Energy to transform, and drained every round while transformed. |
| `abilities` | 2–4 abilities (below). Two or three should have `unlockLevel: 1`. |
| `weaknesses` | 1–4 short sentences. Flavour for players and GMs. |
| `restrictions.minCharacterLevel` | Character level needed to transform. |
| `restrictions.maxRounds` | Rounds before the Omnitrix times out and reverts the hero. |
| `unlock.characterLevel` / `unlock.starter` | When a character can unlock it; `starter: true` makes it choosable at character creation. |
| `upgrades` | Up to 9 levels (2–10), each with an alien-XP cost (rising) and a flat stat `bonus`. |

**Abilities**

| Field | Meaning |
|---|---|
| `id`, `name`, `description` | `description` 10–240 characters, shown on the button tooltip and sheet. |
| `kind` | `attack` (needs a target; damage = `dice` + modifier of `scaling`), `defence` (adds a shield of `dice` + modifier), `mobility` (attacks against the user roll with disadvantage until their next turn), `utility` (no automatic effect yet: narrative only). |
| `dice`, `scaling` | Damage or effect roll, and the stat whose modifier is added. Omit for pure utility. |
| `energyCost`, `cooldown` | Energy spent; rounds before it can be used again. |
| `unlockLevel` | Alien level needed (from upgrades). |

Balance tip: compare against `content/aliens/heatblast.json`. Its level-1 attack, Fireball, costs 10 energy and rolls
2d8 with no cooldown; its finisher, Supernova, costs 30 energy, rolls 4d6 and has a 5-round cooldown.

## Enemies

All enemies live in `content/enemies/enemies.json` (an array). No import needed.

```json
{
  "id": "drone",
  "name": "Techadon Drone",
  "description": "A mass-produced robot soldier. Predictable, armoured, relentless.",
  "colour": "#94a3b8",
  "hp": 18,
  "stats": { "strength": 5, "agility": 3, "intelligence": 2, "defence": 6, "luck": 2 },
  "attacks": [{ "id": "laser", "name": "Arm Laser", "dice": "1d8", "scaling": "agility", "weight": 1, "area": false }],
  "behaviour": "aggressive",
  "targeting": "random",
  "xp": 25,
  "loot": [{ "itemId": "energy-cell", "chance": 0.4, "quantity": 1 }]
}
```

| Field | Meaning |
|---|---|
| `hp` | 1–500. Armour class is `acBase` (10, in `rules/combat.json`) + the defence modifier, +3 more (`defendBonus`) when defending. |
| `attacks` | 1–4. The AI picks by `weight`; `area: true` hits every player. |
| `behaviour` | `aggressive` always attacks; `defensive` defends when hurt; `cowardly` flees when badly hurt. |
| `targeting` | `weakest`, `strongest` or `random` player. |
| `xp` | Shared reward on victory. |
| `loot` | Each entry rolls independently with `chance` 0–1. `itemId` must exist in `items.json`. |

## Items

`content/items/items.json`. `kind` is `consumable` (uses `restore.hp` / `restore.energy`, usable in combat),
`equipment` (needs a `slot`: `head`, `body`, `hands` or `gadget`, and a stat `bonus` while equipped) or `key`
(story items). Set `stackable` and `maxStack` (1–99) and a `rarity`.

## Solo encounters

`content/encounters/encounters.json` lists the fights players can start from a character's **Fight** page:
`difficulty` (`easy`, `medium`, `hard`), `minLevel`, and up to 4 enemy groups of up to 4 each.

## Campaigns

A campaign file is a ready-made adventure a GM can start from: NPCs, a quest chain, encounters and opening narration.
The demo, [`content/campaigns/rust-bucket-summer.json`](../content/campaigns/rust-bucket-summer.json), is seeded by
`npm run db:seed` when `SEED_DEMO_PASSWORD` is set. Register new files in the `CAMPAIGNS` list in `content/index.ts`.

```json
{
  "id": "rust-bucket-summer",
  "name": "Rust Bucket Summer",
  "description": "Shown in the campaign list.",
  "intro": ["Narration posted to the table when the campaign is created."],
  "npcs": [
    { "key": "grandpa", "name": "Grandpa Rook", "description": "…", "disposition": "ALLY", "hidden": false }
  ],
  "quests": [
    { "key": "crash-site", "title": "The Crash Site", "description": "…", "objectives": ["Search the crater"],
      "rewardXp": 40, "rewardItems": [{ "itemId": "med-kit", "quantity": 1 }], "active": true },
    { "key": "drones", "title": "Uninvited Guests", "description": "…", "objectives": ["Protect the campsite"],
      "prerequisites": ["crash-site"], "rewardXp": 60 }
  ],
  "encounters": [
    { "name": "Drone sweep", "enemies": [{ "enemyId": "drone", "count": 2 }] }
  ]
}
```

| Part | Rules |
|---|---|
| `npcs` | `disposition` is `ALLY`, `NEUTRAL` or `HOSTILE`. Hidden NPCs appear to players when the GM reveals them or narrates as them. |
| `quests` | 1–10 objectives each. `prerequisites` name earlier quests by `key` and must be **defined above** the quest. `active: true` reveals a quest at the start (only allowed without prerequisites); others start as GM-only drafts. Rewards go to every character at the table when the GM completes the quest. |
| `encounters` | Saved as drafts on the GM dashboard; the GM starts them when the story gets there. 1–8 enemies in total. |

The content test rejects unknown items or enemies and prerequisites that point to a missing or later quest.

## Checklist before you open a pull request

- [ ] `npm test -w @omnitrix/content` passes.
- [ ] New ids are unique slugs, and no shipped id was renamed.
- [ ] Tried in the game: the alien transforms and its abilities work, or the enemy fights sensibly, or the campaign seeds and plays.
- [ ] Descriptions are original writing (no copied episode scripts or official artwork).
