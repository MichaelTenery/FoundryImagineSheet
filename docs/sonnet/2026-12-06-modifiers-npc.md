# 2026-12-06 — Modifiers ledger and Quick NPC: mechanical follow-through

Decided already (do not re-litigate): the ledger is our own `system.modifiers`, not Active Effects; totals add
on top of his boxes and never write into them; consumable bonuses are OFFERED in a dialog, never applied unseen;
NPCs are characters made by the character generator's own state. See DECISIONS.md 2026-12-06.

1. **Creature ledger reach.** `module/data/actor-creature.mjs` applies only `res.*`. Add `attr.*`,
   `char.*`, `combat.*` and `skill.*` the way `actor-character.mjs` @MARKER APPLY LEDGER does (find where each
   creature figure is worked out; add `ledgerMod`). Include equipped items, as the character does. Done when
   `tools/creature-test.html` has a check per target family and still passes.
2. **Show `ledgerMod` on the sheets.** Attributes, characteristics and resistances now carry `ledgerMod`; the
   Attributes tab tooltips list race/perm/temp. Add "Modifiers +N" where non-zero (templates/actor/tab-attributes.hbs,
   creature stats). Done when a Clearcap'd character's Magic Resistance tooltip shows "+10 Modifiers".
3. **A derive-test check for the ledger.** `tools/derive-test.html`: a character with a `res.magic` +10 perm row,
   an equipped item with `attr.str` +1, a carried one with +5 -> expect the +10 and +1 only. Mirror for skills
   (`skill:Climb`, `skill.all`).
4. **Consumable parser words.** `module/modifier-rules.mjs` CONSUMABLE_WORDS misses "Meditate", "Perception" in
   "to Perception rolls", "Concentration", "Initiative" phrasing variants. Run the parser over
   `src/packs/documents/consumables.json`, list descriptions with a signed figure and no target, add words
   for the common ones (one-skill targets become `skill:<Name>`). Done when the miss list is under 20 and each is
   genuinely not a modifier.
5. **Not verified in V14:** Modifiers window, item Modifiers section, updateWorldTime expiry, Create NPC window,
   `advanceToTitle`. Run each once in a live world and record what was seen on the board rows.
