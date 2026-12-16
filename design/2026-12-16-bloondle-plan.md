# Bloondle Implementation Plan

> Kept as a record of the first version. The design file describes what was built in the end.

**Goal:** A daily BTD6 tower guessing game that runs as a static site.

**Architecture:** `docs/` is the whole website. Pure game rules live in `game.js` and `daily.js` with no
page access, so they can be tested alone. `dev.py` serves the site and edits the daily override.

**Tech stack:** HTML, CSS, JavaScript modules, Python 3.10 standard library. No packages.

**Spec:** `design/2026-12-16-bloondle-design.md`

## Files

| File | Job |
|---|---|
| `docs/tower/towers.json` | All towers, plus `epoch` (first puzzle day) |
| `docs/tower/overrides.json` | `{ "YYYY-MM-DD": "tower-id" }`, written by `dev.py` |
| `docs/tower/SOURCES.md` | Where the values came from and which are unconfirmed |
| `docs/js/daily.js` | `dateKey(date)`, `pickTower(data, overrides, key)`, `puzzleNumber(data, key)` |
| `docs/js/game.js` | `COLUMNS`, `compare(guess, answer)`, `search(towers, text, usedIds)`, `shareText(...)` |
| `docs/js/storage.js` | `load()`, `save(state)`, `recordWin(stats, key, guessCount)`, `currentStreak(stats, key)` |
| `docs/js/icons.js` | `towerIcon(id)`, `bloonIcon(type)` |
| `docs/js/app.js` | Page behaviour |
| `dev.py`, `start.cmd` | `serve`, `today`, `reroll`, `set NAME`, `reset` |
| `tests/` | Python tests, plus JavaScript tests run in headless Edge |

## Review focus

1. Page left open past midnight: it moves to the new puzzle when you come back to it.
2. Broken or old saved data in the browser: the game starts fresh instead of failing.
3. `reroll` after today's puzzle was solved: new board, but the streak is not counted twice.
4. A tower removed from the JSON while a saved game still lists it: that guess is dropped.
5. The page opened by double-click: a clear message says how to start it.

## Tasks

- [ ] **1. Data.** Write `towers.json`. Test: 27 unique ids, 7/7/7/6 per category, allowed values only,
      14 towers with 16 upgrades, no two towers with identical clues.
- [ ] **2. Daily pick.** Same algorithm in `daily.js` and `dev.py`, checked against one shared fixture
      (`tests/picks.json`). Test: all 27 in each cycle, no back-to-back repeats, override wins.
- [ ] **3. Game rules.** Test: hit, partial, miss, both arrows, whole-map range, empty "Can pop", search, share.
- [ ] **4. Saved progress.** Test: streak continues, breaks, is not counted twice, survives bad data.
- [ ] **5. Dev command.** Test: `reroll` always changes the tower, `set` accepts loose names and rejects
      unknown ones, `reset` restores the normal pick, other days are kept.
- [ ] **6. Page.** Layout, icons, animation, dialogs, phone width, keyboard use.
- [ ] **7. Play-through** in the browser, then a fresh review of everything.
