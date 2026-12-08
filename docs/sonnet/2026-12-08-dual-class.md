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
3. **V14 run.** Make a dual-class character and a dual NPC in a live world. Check the Class step, the Skills table's
   Class column, and that the finished sheet's Skills tab shows no class slots over.
4. **The syntax-check list has drifted.** `python tools/build_system.py` lists 46 modules as "never parse-checked",
   including this pass's and the 2026-12-06 ones (`npc-gen-rules.mjs`, `modifier-rules.mjs`, `apps/modifiers.mjs`,
   `apps/npc-generator.mjs`). Add each to the hardcoded list in `tools/syntax-check.html` and open it in a browser.
   Done = the build prints no "never parse-checked" lines, and syntax-check passes.
5. **theme-test fails 2 checks** ("a scheme paints the page pale...", "applyPanelScheme writes the six
   variables inline"). This was already the case before 2026-12-08 and has nothing to do with dual class. Diagnose it.
