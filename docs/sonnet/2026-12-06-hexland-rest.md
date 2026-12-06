# 2026-12-06 — Hexland 0.3.0 follow-through (private repo `C:\Users\samwy\imagine-hexland`)

Never copy Hexland content into this repo; never push the Hexland repo (it has no remote).

1. **Image re-check of text-layer-only pages.** Settlements pp.144, 148, 150; Humanoids pp.175-176, 178-181; Dungeons pp.133-135; Magic items pp.203-210 except 206. Render each (`docs/TRANSCRIPTION.md`), compare row by row, fix in `src/tables/...`, rebuild with `python tools/build_module.py`. Done = every page listed as checked in ODDITIES.
2. **Remaining text-only cross-links** in `docs/ODDITIES.md` (0.3.0 section): Encounter by Location, Random Encounters social tables, dungeon trap tables, Boss Treasure. Link with a `"table"` key only where the target exists; otherwise leave as text. Decided: the 31 links already made stand.
3. **Duplicate Lesser lists (pp.203-210 vs 211-220).** Decided: both kept as printed. Do not merge.
