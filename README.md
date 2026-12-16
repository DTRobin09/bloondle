# Bloondle

A guessing game for Bloons TD 6, played like Loldle: find the exact tower, such as Perma-Spike.

**Play it at <https://dtrobin09.github.io/bloondle/>**

- **Classic:** one tower a day, the same for everyone.
- **Unlimited:** random towers, as many as you like. The next round starts by itself after a win,
  or when you press **New tower**.

**Hard mode** hides the Path and Upgrades columns and codes such as 0-0-5. Six pairs of towers then share every
clue, so a guess can be all green and still be wrong; the game says so.

"perma spikes" and "spike factory 0-0-5" both find Perma-Spike. Type "spike factory" to see everything
it can become, or "dart paragon" for Apex Plasma Master.

## Play

Double-click `start.cmd`, or run:

```powershell
python dev.py serve
```

Opening `docs/index.html` directly doesn't work, because browsers won't let a page read the tower
files straight from a folder.

## Change today's tower

```powershell
python dev.py reroll
```

Then go back to the game: Classic switches to the new tower by itself.

| Command | What it does |
|---|---|
| `python dev.py reroll` | Picks a random different tower, without telling you which |
| `python dev.py reroll --show` | The same, but names it |
| `python dev.py set perma spike` | Makes today's tower the one you name |
| `python dev.py today` | Shows today's tower |
| `python dev.py reset` | Goes back to the normal tower for today |

A few names are used twice. Add the base tower then: `python dev.py set faster reload mortar`.

Changes are saved in `docs/towers/overrides.json` and only count for that one day. The website gets
them [when you push](#the-website).

## The website

GitHub Pages serves the `docs` folder at <https://dtrobin09.github.io/bloondle/>. Every push to `main`
updates it, usually within a few minutes. Your PC doesn't have to be on.

A tower you change with `dev.py` reaches players once you push it:

```powershell
git commit -am "Change the daily tower"
```

```powershell
git push
```

Players can look up today's tower in the website's files if they go looking for it.

To set this up for another repository: **Settings > Pages > Deploy from a branch > `main`, `/docs`**.

### A temporary address from this PC

`online.cmd`, or `python dev.py online`, shares the game from this PC at an address ending in
`trycloudflare.com`, for example to let someone try a change before you push it.

- It works while the window is open and the PC is awake. Only the `docs` folder is shared.
- Every start gives a new address, which can take 20 minutes or more to work.
- It needs Cloudflare's tunnel program: `winget install Cloudflare.cloudflared`.

## Change the towers

Every tower has its own file, in the folder of its type:

```
docs/towers/
  primary/    dart-monkey.json, ...
  military/   sniper-monkey.json, ...
  magic/      druid.json, ...
  support/    banana-farm.json, ...
  index.json      the list of tower files, kept up to date by dev.py
  overrides.json  days you changed with dev.py
```

| Field | Meaning |
|---|---|
| `name` | Name of the tower |
| `placement` | `Land`, `Water` or both |
| `year` | Year it was added to BTD6 |
| `cost` | Impoppable price of the tower without upgrades |
| `upgrades` | Top, middle and bottom path, with five upgrades each |
| `paragon` | The paragon, only for towers that have one |

Each upgrade has these fields, and so does a paragon:

| Field | Meaning |
|---|---|
| `name` | The name players type |
| `cost` | Impoppable price of this upgrade alone. The game adds up the total itself |
| `range` | Range of the tower with this upgrade, or `null` for the whole map |
| `pops` | Special bloons the tower pops with this upgrade: `Black`, `White`, `Lead`, `Frozen`, `Camo` |

To add a tower, put its file in the right folder and run any `dev.py` command: that adds it to
`index.json`. Draw its icon in `docs/js/icons.js`, or it gets a plain monkey. Adding or removing a
tower changes the order of the coming days, and possibly today's tower.

Where the values come from is in [docs/towers/SOURCES.md](docs/towers/SOURCES.md).

## Test

```powershell
python -m unittest discover -s tests
```

The JavaScript tests run in Edge or Chrome without opening a window.
