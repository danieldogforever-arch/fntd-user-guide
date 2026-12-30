# FNTD User Guide tools

Pages embedded on unofficialfntduserguide.com:

- `charts.html`: tier lists and ranked charts (Starter, Midgame, Endgame, Overall)
- `machine.html`: Unit Machine, Unit Directory and Team Builder
- `leaderboard.html`: DPS leaderboard
- `editor.html`: private drag-and-drop editor that exports `lists.json` / `units.json`

Data lives in `data/`:

- `units.json`: every unit (rarity, stage, placements, stats per level)
- `lists.json`: tier lists and chart rankings (made with the editor)
- `game.json`: rarities, enchants, tier colors and descriptions, Unit Machine page link

Unit images go in `images/units/` named like `withered-golden-freddy.png`.

When code changes, update `version.json` so browsers load the new files right away.
