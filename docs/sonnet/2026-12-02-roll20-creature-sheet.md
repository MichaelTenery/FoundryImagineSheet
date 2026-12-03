# 2026-12-02 — Roll20-faithful creature sheet: mechanical follow-through

Decided (do not re-litigate): the creature sheet copies his Roll20 creature sheet. The Creature tab
(`templates/actor/tab-creature-main.hbs`) is the model. See DECISIONS.md 2026-12-02.

1. **Per-list notes fields.** Add `skillNotes`, `abilityNotes`, `powerNotes`, `disabilityNotes`,
   `immunityNotes` (StringField, initial "") to `system.identity` or a new `system.listNotes` in
   `module/data/actor-creature.mjs`; edit them on the Configurator (`tab-creature-stats.hbs`); feed
   them into `buildCreatureMainBlock` in `module/creature-sheet-rules.mjs` instead of "None".
   Done = typed note shows on the Creature tab; creature-test still all PASS.
2. **DONE 2026-12-02 (bands + titles, Roll20 style only). Remaining: closer markup match.** Restyle Skills, Combat, Magic/Lore and Journal** with the same primary/secondary/tertiary
   bands and `.r20-creature` frame, following his markup at HTML 57909 (skills), 58405 (combat),
   70414 (magic/lore), 80720 (journal). Keep every existing input and data-action; change layout only.
3. **Treasure tab.** His creature sheet has one (HTML 67889); ours lists gear at the foot of Combat.
   Move the gear table into a `treasure` part between Combat and Magic/Lore, label "Treasure".
4. **Preview.** `tools/creature-preview.html` already renders all six tabs; add a screenshot check
   for each restyled tab.

**Style setting (added later the same day).** Item 2's restyling applies under the Roll20 style only:
gate the new bands on `roll20Style` (in context) so the Foundry style keeps its look.
