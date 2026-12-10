# 2026-12-09 — Table bugs (Hide, natural weapons, Soldiering, experience): what is left

Decided in `docs/DECISIONS.md` 2026-12-09; do not re-litigate.

1. **Experience — confirm the cause.** Ask: was the sheet opened from a token on the map? If experience still goes
   after linking (sheet shows no "token copy" line), it is a different fault: reproduce in V14 with the console open.
   Michael also said he would write more on natural weapons.
2. **`Hide(Scales/Shell)`** — ask him; then add its row to `module/hide-rules.mjs` and a derive-test check.
3. **Creature Hide** is still the typed figure; nothing to do unless asked.
4. **V14 run:** a Taurian takes a hit (card says "Hide takes N"), an Avian(Dark) attacks with claws (no "Not
   Proficient" line), Soldiering lists Long Sword under both headings, a new character's token says nothing about
   being a copy.
