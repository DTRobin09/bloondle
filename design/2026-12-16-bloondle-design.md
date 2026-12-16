# Bloondle: design

Approved in chat on 2026-12-16, then changed the same day as marked below.

**Intent.** A daily "guess the upgrade" game for Bloons TD 6, played like Loldle's classic mode, for
Robin and friends who know the game. (Changed: it started as a game about towers.)

**Goals**
- The answer is one exact upgrade, such as Perma-Spike. Players type upgrade names; a tower name
  lists its fifteen upgrades. The page itself calls the answer a tower. (Changed.)
- Classic: one upgrade per day, the same for everyone, chosen from JSON in `docs/towers`.
- Unlimited: a random upgrade every round, never the same one twice in a row. A win shows for a few
  seconds, then the next round starts by itself; a button starts one at any time. It has its own
  stats and does not touch the Classic streak. (Added.)
- A start menu like Loldle's, with Classic and Unlimited. (Added.)
- Clue columns, in this order: Tower, Type, Placement, Release year, Path, Upgrades, Total cost,
  Range, Can pop. (Changed: the tower, then the upgrade, then what it does.)
- Wrong numbers say whether the answer is higher or lower. Multi-value columns can be partly right.
- A page in the style of BTD6 itself: angular flat-shaded towers on cards in the colour of their
  type, a grass map with a stone track, brown panels, blue and green buttons. (Changed.)
- A terminal command that changes today's upgrade during development. (Added.)

**Non-goals.** Heroes, other Bloons games, other Loldle modes, accounts, a server, hiding the answer
from people who read the source.

**Approaches considered**
1. Static HTML, CSS and JavaScript in `docs/` (chosen): nothing to install, free on GitHub Pages.
2. React: needs Node, which is not installed here.
3. A server that picks the answer: hides the answer, but has to be kept running.

**Tower files.** One JSON file per tower, in `docs/towers/primary`, `military`, `magic` or `support`.
The folder is the type and the file name is the id, so neither is repeated inside the file. A website
cannot list a folder, so `index.json` names the files; `dev.py` keeps it up to date. (Changed from one
shared file.)

**Rules**
- Total cost is the Impoppable price of the tower and every upgrade on the path up to the guessed one.
  A paragon counts the three finished towers it is made from. (Changed twice: first the total, then the
  latest upgrade alone, now the total again.)
- Upgrades is how far along its path the upgrade is, from 1 to 5. (Changed.) A paragon is 6. (Added.)
- Path is Top, Middle or Bottom, or Paragon for the 14 paragons. Seven pairs of upgrades share every other clue, for example Barbed
  Darts and Twin Guns. With the path, a wrong guess is never right in every column. (Added.)
- Hard mode hides Path, Upgrades, the codes and the paragon colours, and sorts a tower's list by name. It
  can be switched at any time, but a result is shared as hard only if the whole game was. (Added.)
- Range and Can pop are for the tower with that upgrade and the ones before it on the same path.
  (Changed from the tower before upgrades.)
- "Can pop" covers Black, White, Lead, Frozen and Camo. Purple is left out on request, and Zebra
  because it only combines Black and White. (Changed.)
- Range "Whole map" counts as higher than any number.
- The date picks the upgrade. All 419 are used before any repeats, and never the same one two days
  running, unless the terminal command was used.
- The day changes at midnight on the player's own clock.
- Guesses are unlimited. Progress, streak and stats live in the browser.

**Left to the builder.** Icons are drawn for this project; no Ninja Kiwi artwork is copied.
