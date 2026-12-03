# Omnitrix Chronicles
## Project Specification & Development Blueprint

**Project Type:** Open-Source Online Multiplayer Tabletop RPG  
**Genre:** Sci-Fi / Turn-Based RPG / Collaborative Storytelling  
**Platform:** Web Browser  
**Development Approach:** AI-assisted development with Claude Code  
**License:** MIT (for original code and assets)

---

# 1. Project Vision

Omnitrix Chronicles is a lightweight, browser-based, online multiplayer tabletop RPG inspired by the collaborative storytelling mechanics of Dungeons & Dragons and the alien transformation concept of Ben 10.

The objective is to create an online role-playing experience where players create characters, join campaigns, discover alien transformations, develop abilities, fight enemies, complete quests and participate in collaborative stories.

Unlike conventional action RPGs, the game does not require real-time 3D combat, expensive graphical assets or physically simulated environments.

Instead, gameplay revolves around:

- Character development.
- Turn-based combat.
- Dice-based action resolution.
- Strategic alien transformations.
- Collaborative storytelling.
- Campaign progression.
- Multiplayer interaction.

The platform should be lightweight enough to run in a browser and modular enough for external developers to contribute new content and mechanics.

**Core philosophy: Build a tabletop RPG engine first, then build the alien universe around it.**

# 2. Game Design Philosophy

The game should combine three experiences:

### A. Dungeons & Dragons

- Game Master-controlled campaigns.
- Character sheets.
- Dice-based skill checks.
- Turn-based combat.
- Party-based adventures.
- NPC interactions.
- Branching storylines.

### B. Ben 10-inspired mechanics

- Alien transformation device.
- Collectible alien DNA.
- Multiple transformation forms.
- Alien-specific statistics.
- Unique abilities and weaknesses.
- Transformation energy.
- Alien progression and upgrades.

### C. Online multiplayer

- Persistent player profiles.
- Shared campaign rooms.
- Real-time chat.
- Party management.
- Campaign invitations.
- Shared encounters.
- Persistent campaign history.

The result should feel like playing a tabletop RPG with friends, rather than playing a conventional browser game.

# 3. User Roles

The platform should support three primary user roles.

## 3.1 Player

Players can:

- Register and create accounts.
- Create and customise characters.
- Join campaigns.
- Manage inventory.
- Unlock alien transformations.
- Participate in encounters.
- Roll dice.
- Interact with other players.
- Earn experience and level up.
- View campaign history.

## 3.2 Game Master

The Game Master controls the campaign.

GM capabilities:

- Create and manage campaigns.
- Invite players.
- Write and narrate story events.
- Create quests.
- Introduce NPCs.
- Spawn enemies.
- Configure encounters.
- Control turn order.
- Award XP and items.
- Modify campaign events.
- View player character sheets.
- Pause, resume and terminate encounters.

The GM should have access to a dedicated dashboard.

## 3.3 Administrator

Administrators manage the platform itself.

Capabilities:

- User moderation.
- Campaign moderation.
- Content management.
- Reporting and abuse management.
- Platform configuration.

# 4. Core Gameplay Systems

## 4.1 Character Creation

Each player should be able to create a persistent character.

Character attributes:

| Attribute | Description |
|---|---|
| Name | Character identity |
| Level | Character progression |
| XP | Experience points |
| HP | Health points |
| Energy | Transformation energy |
| Strength | Physical power |
| Agility | Speed and reflexes |
| Intelligence | Knowledge and problem-solving |
| Defence | Damage resistance |
| Luck | Chance-based interactions |

Characters should have:

- Unique IDs.
- Customisable avatars.
- Inventory.
- Equipment.
- Unlocked transformations.
- Skills.
- Campaign memberships.
- Persistent progression.

Character statistics must be configurable through the game rules engine.

## 4.2 Alien Transformation System

This is the central gameplay mechanic.

Players obtain alien DNA and unlock transformations.

Each alien should have:

- Name and description.
- Classification.
- Base statistics.
- Unique abilities.
- Energy consumption.
- Transformation restrictions.
- Weaknesses.
- Upgrade paths.
- Unlock requirements.

Initial alien roster:

| Alien | Specialisation | Gameplay role |
|---|---|---|
| Heatblast | Fire manipulation | Damage |
| Four Arms | Physical strength | Tank / Melee |
| XLR8 | Extreme speed | Mobility / Evasion |
| Diamondhead | Crystal manipulation | Defence |

Every alien must have a distinct playstyle.

For the initial release, implement four aliens with 2–3 abilities each.

### Transformation rules

- Transformations consume energy.
- Each transformation has configurable restrictions.
- Abilities consume energy or have cooldowns.
- Players can return to human form.
- Transformation statistics replace or modify human statistics.
- Alien upgrades should be persistent.

Do not hardcode alien mechanics into the frontend.

Alien definitions must be data-driven.

Example:

```json
{
  "id": "heatblast",
  "name": "Heatblast",
  "category": "fire",
  "stats": {
    "strength": 7,
    "agility": 6,
    "intelligence": 4,
    "defence": 5
  },
  "abilities": [
    {
      "id": "fireball",
      "name": "Fireball",
      "damage": "2d8",
      "energyCost": 20,
      "cooldown": 2
    }
  ]
}
```

The example is illustrative. Actual balance values should be configurable.

## 4.3 Dice Engine

Implement a reusable dice engine.

Supported dice:

- D4
- D6
- D8
- D10
- D12
- D20

Required mechanics:

- Dice rolling.
- Multiple dice combinations.
- Attribute modifiers.
- Skill checks.
- Difficulty classes.
- Critical successes.
- Critical failures.
- Advantage and disadvantage.
- Combat rolls.

Example:

`1d20 + Strength Modifier`

The game engine should calculate results on the server.

Dice results must be generated using a secure server-side random number generator.

The result should be visible to all campaign participants.

## 4.4 Combat Engine

Combat should be turn-based.

Required mechanics:

1. Encounter initiation.
2. Initiative calculation.
3. Turn order.
4. Player actions.
5. Enemy actions.
6. Ability usage.
7. Damage calculation.
8. Health updates.
9. Victory and defeat conditions.
10. Combat history.

Players should be able to:

- Attack.
- Defend.
- Use an ability.
- Transform.
- Use an inventory item.
- Attempt to escape.

Combat resolution should be deterministic once dice outcomes are generated.

All actions must be validated by the server.

## 4.5 Quest System

Campaigns should support configurable quests.

Each quest should contain:

- Quest ID.
- Title.
- Description.
- Objectives.
- Completion conditions.
- Rewards.
- NPC references.
- Prerequisites.
- Quest status.

Support branching objectives where possible.

For the MVP, quests can be manually configured by the GM.

# 5. Multiplayer Architecture

The platform should support persistent campaign rooms.

Initial campaign configuration:

- One GM.
- 2–5 players.
- One active campaign instance.
- Persistent campaign state.

Real-time features:

- Player presence.
- Campaign chat.
- Dice roll announcements.
- Combat updates.
- Transformation updates.
- Quest updates.
- GM narration.

Use Socket.IO for real-time communication.

Use PostgreSQL for persistent information.

### Important architectural requirement

The server must be authoritative.

Never trust the frontend to determine:

- Damage.
- Dice outcomes.
- XP.
- Inventory changes.
- Energy consumption.
- Cooldowns.
- Character progression.

The server validates and processes every meaningful game action.

Campaign events should be persisted so players can reconnect without losing progress.

# 6. User Interface and Experience

The interface should have a polished sci-fi tabletop RPG aesthetic.

### Visual direction

- Dark navy backgrounds.
- Charcoal panels.
- Cyan and green accents.
- Subtle holographic details.
- Futuristic typography.
- Clear information hierarchy.
- Responsive layouts.
- Minimal unnecessary animations.

Avoid excessive visual effects that make the application difficult to use.

### Required pages

1. Landing page.
2. Registration.
3. Login.
4. User dashboard.
5. Character creation.
6. Character sheet.
7. Campaign browser.
8. Campaign lobby.
9. Main gameplay interface.
10. GM dashboard.
11. Alien collection.
12. Inventory.
13. User settings.

### Main gameplay layout

The gameplay interface should have five primary sections:

**Story Panel**
- GM narration.
- Current scenario.
- NPC dialogue.
- Story events.

**Party Panel**
- Player names.
- Character levels.
- Health and energy.
- Current transformations.
- Online status.

**Action Panel**
- Available actions.
- Dice rolls.
- Ability selection.
- Transformation controls.

**Combat Panel**
- Initiative order.
- Enemy information.
- Combat log.
- Active encounter state.

**Chat Panel**
- Campaign discussion.
- Player communication.
- System announcements.

The interface must adapt to different screen sizes.

# 7. Recommended Technology Stack

Use the following technologies unless a strong technical reason requires a change.

| Layer | Technology |
|---|---|
| Frontend | Next.js |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI components | shadcn/ui |
| Backend | Node.js |
| API | Next.js API routes initially |
| Real-time communication | Socket.IO |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | Auth.js |
| Validation | Zod |
| Testing | Vitest |
| Deployment | Docker Compose |

Keep the backend modular.

Do not introduce microservices in the MVP.

# 8. Open-Source Architecture

The project must be designed for community contributions.

Recommended structure:

```text
omnitrix-chronicles/
│
├── apps/
│   ├── web/
│   └── server/
│
├── packages/
│   ├── game-engine/
│   ├── dice-engine/
│   ├── combat-engine/
│   ├── character-system/
│   └── shared-types/
│
├── content/
│   ├── aliens/
│   ├── abilities/
│   ├── enemies/
│   ├── quests/
│   └── campaigns/
│
├── database/
│   ├── schema/
│   └── migrations/
│
├── docs/
│   ├── architecture.md
│   ├── game-mechanics.md
│   ├── contributing.md
│   └── api-reference.md
│
├── tests/
│
├── docker-compose.yml
├── README.md
├── CONTRIBUTING.md
├── LICENSE
└── .env.example
```

### Extensibility requirements

External contributors should be able to:

- Add new aliens.
- Add abilities.
- Add enemies.
- Create campaigns.
- Create quests.
- Modify balancing parameters.
- Add new game mechanics.

Content should be separated from core engine logic.

Use TypeScript interfaces and schemas to validate community-created content.

Consider a plugin system in a later release, rather than implementing arbitrary executable community plugins in the MVP.

# 9. Database Design

The initial database should support:

- Users.
- Characters.
- Character statistics.
- Alien definitions.
- Unlocked transformations.
- Abilities.
- Inventory items.
- Campaigns.
- Campaign memberships.
- Quests.
- Enemies.
- Encounters.
- Combat turns.
- Dice roll history.
- Campaign events.
- Chat messages.

Use appropriate foreign keys and indexes.

Implement migrations and seed scripts.

Persist all important game state.

Avoid storing the entire campaign as one unstructured JSON document.

# 10. Development Roadmap

Development must happen incrementally.

## Phase 1 — Foundation

- Initialise repository.
- Configure Next.js and TypeScript.
- Configure Tailwind.
- Set up PostgreSQL and Prisma.
- Implement authentication.
- Create landing page.
- Create dashboard.
- Configure Docker Compose.

**Acceptance criteria:** Application starts locally, users can register and log in, and database operations work.

## Phase 2 — Character and Alien Systems

- Character creation.
- Character sheets.
- Character statistics.
- Alien definitions.
- Transformation system.
- Ability management.
- Inventory.

**Acceptance criteria:** Players can create characters, unlock aliens and switch transformations with server-side validation.

## Phase 3 — RPG Mechanics

- Dice engine.
- Attribute modifiers.
- Skill checks.
- Combat engine.
- Initiative.
- Enemy AI.
- Damage and healing.

**Acceptance criteria:** A complete combat encounter can be played and resolved correctly.

## Phase 4 — Multiplayer

- Campaign creation.
- Campaign invitations.
- Player joining.
- Socket.IO integration.
- Real-time chat.
- Presence.
- Synchronized game state.

**Acceptance criteria:** Multiple users can join one campaign and observe the same game events.

## Phase 5 — GM Tools

- GM dashboard.
- Encounter creation.
- Quest creation.
- NPC management.
- Enemy management.
- Campaign narration.
- Rewards.

**Acceptance criteria:** A GM can run a complete campaign without manually editing database records.

## Phase 6 — Polish and Release

- UI improvements.
- Responsive layouts.
- Error handling.
- Automated tests.
- Docker deployment.
- Documentation.
- Security review.
- Demo campaign.
- Open-source contribution guidelines.

**Acceptance criteria:** A new developer can clone the repository, follow the README and run the game locally.

# 11. Non-Functional Requirements

The application should be:

- Lightweight.
- Modular.
- Maintainable.
- Secure.
- Testable.
- Responsive.
- Easy to self-host.
- Suitable for community contributions.

Do not optimise for massive player counts in the initial release.

Prioritise a stable experience for small multiplayer campaigns.

# 12. Testing Requirements

Write automated tests for:

- Dice calculations.
- Critical success and failure.
- Attribute modifiers.
- Transformation restrictions.
- Energy consumption.
- Cooldowns.
- Damage calculations.
- Initiative.
- XP progression.
- Campaign permissions.
- Invalid player actions.

Test multiplayer reconnection and campaign state recovery.

# 13. Development Instructions for Claude Code

You are responsible for implementing this project, not merely describing how it could be implemented.

Follow these rules:

1. Inspect the existing repository before making changes.
2. Create a technical implementation plan.
3. Establish the folder structure.
4. Implement one development phase at a time.
5. Maintain working code after each phase.
6. Run tests after implementing core systems.
7. Fix TypeScript and runtime errors before proceeding.
8. Never replace functional backend logic with mock data.
9. Never claim a feature is complete without testing it.
10. Keep documentation updated.
11. Avoid unnecessary dependencies.
12. Do not generate oversized, monolithic components.
13. Use reusable components and typed interfaces.
14. Never expose secrets in frontend code.
15. Maintain a clear separation between game rules, application logic and UI.

If a feature is too large, implement a working minimal version rather than leaving it unfinished.

Do not attempt to implement all future features in one step.

# 14. Initial Deliverable

Begin with Phase 1.

Before coding, inspect the repository and present:

- Proposed architecture.
- Folder structure.
- Database schema.
- Initial implementation plan.

Then immediately begin implementation.

Do not stop after producing the plan.

Once Phase 1 is complete, verify that the application runs and provide:

- Files created.
- Features implemented.
- Commands to run the application.
- Tests executed.
- Known limitations.
- Next recommended development phase.

---

# 15. Long-Term Vision

The MVP is only the beginning.

Future possibilities include:

- AI-assisted Game Master.
- Community campaign marketplace.
- Custom alien creation.
- User-created content packs.
- Advanced tactical battle maps.
- Additional planets and worlds.
- Character trading and progression.
- Campaign sharing and publishing.
- Community-hosted game servers.
- Customisable game rules.
- Modding API.

The long-term objective is to create an extensible, community-driven online tabletop RPG platform.

**Build the engine so that the community can build the universe.**