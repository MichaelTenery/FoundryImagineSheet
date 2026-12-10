# 2026-12-09 — Pop-up window scrolling: what is left

Done: eight fixed-height windows scroll (`styles/imagine-rpg.css`, "@MARKER SCROLLING -- THE REST OF THE POP-UP
WINDOWS"), checked in `tools/window-test.html` (41). Decided: a new fixed-height window goes into those CSS lists and
that test's `WINDOWS`.

1. **Windows with `height: "auto"` or none** (modifiers, NPC generator, armour knowledge, brawling, grappling, martial
   know, skill training, soldiering, updater, weapon choices) are not checked. One taller than the screen (a long
   Modifiers list, say) may run off the bottom. In V14, open each with a full list on a small screen; any that runs off
   gets a `max-height` and the same scrolling shape. Done = each opened, and any failing one added to the test.
2. **V14 run.** Open Randoms/Extras from a creature's Combat tab, roll a panel near the bottom, and check the window
   stays where it was scrolled (its `scrollable` part should now keep the position).
