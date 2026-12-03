# Game mechanics

Not implemented yet. This document will specify, as they are built:

- Dice notation and resolution (Phase 3): `NdX + modifier`, D4–D20, advantage/disadvantage,
  natural 20 / natural 1 criticals, difficulty classes. Server-side `crypto` RNG only.
- Attribute modifiers and skill checks (Phase 3).
- Character statistics and progression, configured by the rules engine (Phase 2).
- Transformations: energy costs, restrictions, cooldowns, stat replacement/modification (Phase 2).
- Combat: initiative, turn order, actions, damage, victory/defeat (Phase 3).

Balance values live in `content/` and rule configuration, never in UI code.
