# Where the tower data comes from

**The game's own data.** The towers, their types and placement, and the name, price, range and
pops of all 405 upgrades and 14 paragons come from [Btd6ModHelper/btd6-game-data](https://github.com/Btd6ModHelper/btd6-game-data),
using a copy from 4 December 2026 (game version 58).

**Impoppable prices.** The game data holds Medium prices. Impoppable is Medium times 1.2, rounded to
the nearest $5. That rule gives all 27 tower prices in the Impoppable column of the Bloons Wiki.
It also fits the paragons there, but some of those prices are from older game versions.

**Release years.** These are not in the game data.

| Year | Towers | Based on |
|---|---|---|
| 2018 | The 19 launch towers and the Mortar Monkey | Wiki list of towers added after launch; Mortar Monkey came in version 6.0 |
| 2019 | Engineer Monkey | Version 12.0, September 2019 |
| 2020 | Dartling Gunner | Version 22.0, December 2020 |
| 2023 | Beast Handler | Version 36.0, April 2023 |
| 2024 | Mermonkey | Version 44.0, August 2024 |
| 2025 | Desperado | Version 49.0, June 2025 |
| 2026 | Skywarden, Bloonscrapper | Versions 56.0 (August) and 58.0 (December) |

**Range and pops.** The data has a file for every upgrade, such as `SpikeFactory-005`. These values
are read from there, so they include the earlier upgrades on the same path and nothing from the other
two. Range is rounded to a whole number. The results were compared with the game's own upgrade
descriptions wherever those mention a bloon type.

**Paragons.** The data calls them the sixth step of a tower, so they have 6 in the Upgrades column. Their
values come from the paragon files, without any bonus for a higher degree. The Bomb Shooter and Tack Shooter paragons do not see Camo
by themselves. The Engineer's sentry called "Sentry Paragon" is left out, because it is not a tower you buy.

## Choices made for the game

- **Total cost:** the tower plus every upgrade on its path up to the guessed one. A paragon needs three towers,
  one with each path finished, so its total is three towers, all fifteen upgrades and the paragon itself.
  Discounts and sacrifices for a higher degree are not counted.
- **Whole-map range:** Sniper Monkey, Dartling Gunner and Mortar Monkey can hit anywhere. Monkey Ace
  and Heli Pilot count too, because they fly across the map, although the data gives them a number.
- **What counts as popping:** the tower's own attacks, its helpers (sentries, beasts, planes) and
  lasting effects such as burning or corrosive glue. Abilities do not count, and neither does damage
  that only works on MOABs.
- **Camo:** the tower has to see it. The Spike Factory is the exception: its spikes hit whatever rolls
  over them.
- **Frozen:** the Ice Monkey only counts from Re-Freeze, or once its shards or icicles pop bloons.
- **Cleansing Foam** counts for Lead, because the game says it pops Lead, though the data has no
  damage for it.
- **Pops none of these:** Banana Farm, Monkey Village below tier 5, and glue that does no damage.
- **Left out:** Purple, and Zebra, which only combines Black and White.
