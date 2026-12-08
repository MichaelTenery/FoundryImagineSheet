# 2026-12-08 — Dual class in the generators: what is left

Decided, do not re-open: the second-class list and its refusals; skills shared by both lists granted once;
`countClassSlotsNeededAcross` as the one slot rule; social skills joined with the "up to" counts added; class
modifiers negated for a dual class; MM swaps only on the first class. See DECISIONS 2026-12-08.

1. **`identity.classSlotsNeeded`** (`module/data/actor-character.mjs`, "Summed rather than maxed") should use
   `countClassSlotsNeededAcross` over the class items' systems, keeping the `skillSlotsNeeded` fallback for a class
   with no list. Done = a derive-test check that a dual character's classSlotsNeeded equals its classUsed with
   nothing held.
2. **Sheet test for rule 1.** derive-test: a character with two classes whose classMods carry "+5% Perception" gets
   no class extra. Done = one check, passing.
3. **Class-2 Required social skills after a first-class change.** In `character-generator.mjs #captureForm`, a new
   first class resets `socialSkillNames` to the first class's Required alone. Re-add the second class's Required
   there when a second class is kept. Done = add it to `dual-class-test.html` if it can be driven without the
   window; otherwise say why in the test header.
4. **V14 run.** Make a dual-class character and a dual NPC in a live world. Check the Class step, the Skills table's
   Class column, and that the finished sheet's Skills tab shows no class slots over.
