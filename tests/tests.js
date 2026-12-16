import { dateKey, pickUpgrade, puzzleNumber } from "../docs/js/daily.js";
import { COLUMNS, columnsFor, compare, search, shareText } from "../docs/js/game.js";
import { currentStreak, emptyStats, load, loadHard, loadUnlimited, recordUnlimitedWin, recordWin, save, saveHard, saveUnlimited } from "../docs/js/storage.js";
import { loadTowers } from "../docs/js/towers.js";
import { newRound } from "../docs/js/unlimited.js";
import { bloonIcon, towerIcon } from "../docs/js/icons.js";
import { pageTests } from "./page.js";

const getJson = async (path) => (await fetch(path)).json();
const data = await loadTowers((path) => getJson(`../docs/${path}`));
const fixture = await getJson("picks.json");
const ids = data.upgrades.map((u) => u.id);
const towerIds = data.towers.map((t) => t.id);

const tests = [];
const test = (name, run) => tests.push([name, run]);
function equal(actual, expected) {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== e) throw new Error(`expected ${e}, got ${a}`);
}
const clue = (guess, answer, column) => {
  const { result, arrow } = compare(guess, answer).find((c) => c.id === column);
  return arrow ? `${result} ${arrow}` : result;
};
const base = {
  tower: "Dart Monkey", category: "Primary", placement: ["Land"], year: 2018,
  path: "Bottom", tier: 3, total: 690, range: 60, pops: ["Black", "White"],
};
function fakeStorage(initial = {}) {
  const items = { ...initial };
  return { items, getItem: (k) => items[k] ?? null, setItem: (k, v) => { items[k] = v; } };
}

// Tower files
test("each tower takes its type from its folder and its id from its file", () => {
  const { name, category, year } = data.towers.find((t) => t.id === "banana-farm");
  equal([name, category, year], ["Banana Farm", "Support", 2018]);
  equal(new Set(towerIds).size, data.towers.length);
});
test("every upgrade is its own entry, with the facts of its tower", () => {
  const count = 15 * towerIds.length + 14; // and 14 paragons
  equal([ids.length, new Set(ids).size], [count, count]);
  equal(data.upgrades.find((u) => u.id === "spike-factory-005"), {
    id: "spike-factory-005", towerId: "spike-factory", tower: "Spike Factory", category: "Support",
    placement: ["Land"], year: 2018, path: "Bottom", tier: 5, code: "0-0-5",
    total: 43740, name: "Perma-Spike", cost: 36000, range: 42, pops: ["Black", "White", "Camo"],
  });
});

test("a paragon is the sixth upgrade of its tower, on a path of its own", () => {
  equal(data.upgrades.find((u) => u.id === "dart-monkey-paragon"), {
    id: "dart-monkey-paragon", towerId: "dart-monkey", tower: "Dart Monkey", category: "Primary",
    placement: ["Land"], year: 2018, path: "Paragon", tier: 6, code: "Paragon",
    total: 294505, name: "Apex Plasma Master", cost: 180000, range: 85, pops: ["Black", "White", "Lead", "Frozen", "Camo"],
  });
  equal(data.upgrades.filter((u) => u.towerId === "desperado").length, 15); // has none
});

test("the total is the tower and its path up to there, so it grows with every upgrade", () => {
  const total = (id) => data.upgrades.find((u) => u.id === id).total;
  equal(["spike-factory-001", "spike-factory-002", "spike-factory-003", "spike-factory-004", "spike-factory-005"].map(total),
    [1200 + 180, 1200 + 180 + 480, 1200 + 180 + 480 + 1560, 1200 + 180 + 480 + 1560 + 4320, 43740]);
});
test("a paragon's total counts the three full towers it is made from", () => {
  const { cost, upgrades, paragon } = data.towers.find((t) => t.id === "dart-monkey");
  const paths = upgrades.flat().reduce((sum, u) => sum + u.cost, 0);
  equal(data.upgrades.find((u) => u.id === "dart-monkey-paragon").total, 3 * cost + paths + paragon.cost);
});

// Daily upgrade
test("picks match the Python tool on every fixture day", () => {
  equal(Object.fromEntries(Object.keys(fixture.picks).map((k) => [k, pickUpgrade(fixture, {}, k)])), fixture.picks);
});
test("an override wins on its own day only", () => {
  const key = data.epoch;
  const other = ids.find((id) => id !== pickUpgrade(data, {}, key));
  equal(pickUpgrade(data, { [key]: other }, key), other);
  equal(pickUpgrade(data, { "2030-01-01": other }, key), pickUpgrade(data, {}, key));
});
test("an override for a missing upgrade is ignored", () => {
  equal(pickUpgrade(data, { [data.epoch]: "gone" }, data.epoch), pickUpgrade(data, {}, data.epoch));
});
test("dateKey uses the local calendar day", () => {
  equal(dateKey(new Date(2027, 0, 5, 0, 1)), "2027-01-05");
  equal(dateKey(new Date(2027, 0, 5, 23, 59)), "2027-01-05");
});
test("dateKey can step back over a month end", () => {
  equal(dateKey(new Date(2027, 2, 1, 12), -1), "2027-02-28");
});
test("the first puzzle is number 1", () => {
  equal(puzzleNumber(data, data.epoch), 1);
  equal(puzzleNumber(data, "2027-01-16"), 32);
});

// Clues
test("the columns go from the tower to the upgrade to what it does", () => {
  equal(COLUMNS.map((c) => c.label), ["Tower", "Type", "Placement", "Release year", "Path", "Upgrades", "Total cost", "Range", "Can pop"]);
});
test("the right guess is right in every column", () => {
  for (const u of data.upgrades) equal(compare(u, u).every((c) => c.result === "hit" && !c.arrow), true);
});
test("a wrong guess is never right in every column", () => {
  const clues = data.upgrades.map((u) => JSON.stringify(COLUMNS.map(({ value }) => value(u))));
  equal(new Set(clues).size, ids.length);
});
test("the tower and the path are right or wrong, without an arrow", () => {
  equal(clue(base, { ...base, total: 5 }, "tower"), "hit");
  equal(clue(base, { ...base, tower: "Druid" }, "tower"), "miss");
  equal(clue(base, { ...base, path: "Top" }, "path"), "miss");
});
test("a wrong category is a miss without an arrow", () => {
  equal(clue(base, { ...base, category: "Magic" }, "category"), "miss");
});
test("numbers point towards the answer", () => {
  equal(clue(base, { ...base, total: 2460 }, "cost"), "miss up");
  equal(clue(base, { ...base, total: 200 }, "cost"), "miss down");
  equal(clue(base, { ...base, year: 2020 }, "year"), "miss up");
});
test("upgrades count from one to five, and a paragon is six", () => {
  equal(clue({ ...base, tier: 5 }, { ...base, path: "Paragon", tier: 6 }, "upgrades"), "miss up");
  equal(clue(base, { ...base, tier: 5 }, "upgrades"), "miss up");
  equal(clue(base, { ...base, tier: 1 }, "upgrades"), "miss down");
  equal(clue(base, { ...base, path: "Top" }, "upgrades"), "hit");
});
test("whole-map range counts as higher than any number", () => {
  equal(clue(base, { ...base, range: null }, "range"), "miss up");
  equal(clue({ ...base, range: null }, base, "range"), "miss down");
  equal(clue({ ...base, range: null }, { ...base, range: null }, "range"), "hit");
});
test("lists can be fully right, partly right or wrong", () => {
  equal(clue(base, { ...base, pops: ["White", "Black"] }, "pops"), "hit");
  equal(clue(base, { ...base, pops: ["White", "Lead"] }, "pops"), "partial");
  equal(clue(base, { ...base, pops: ["Lead"] }, "pops"), "miss");
  equal(clue(base, { ...base, placement: ["Land", "Water"] }, "placement"), "partial");
});
test("two upgrades that pop nothing match", () => {
  equal(clue({ ...base, pops: [] }, { ...base, pops: [] }, "pops"), "hit");
  equal(clue({ ...base, pops: [] }, base, "pops"), "miss");
});

test("hard mode leaves out the path and the upgrades", () => {
  equal(columnsFor(false), COLUMNS);
  equal(columnsFor(true).map((c) => c.id), ["tower", "category", "placement", "year", "cost", "range", "pops"]);
  equal(compare(base, base, columnsFor(true)).map((c) => c.id), columnsFor(true).map((c) => c.id));
});

// Search
const found = (text, used = []) => search(data.upgrades, text, used).map((u) => u.name);
test("an upgrade is found the way people type it", () => {
  for (const text of ["Perma-Spike", "perma spikes", "permaspike", "  PERMA SPIKE ", "spike perma", "perma spike factory"]) equal(found(text), ["Perma-Spike"]);
  equal(found("spike o pult"), ["Spike-o-pult"]);
  equal(found("moar glaives"), ["M.O.A.R Glaives"]);
  equal(found("dragons breath"), ["Dragon's Breath"]);
  equal(found("pouakai"), ["Pouākai"]);
});
test("a tower name shows all its upgrades, path by path, and its paragon", () => {
  equal(found("spike factory"), [
    "Bigger Stacks", "White Hot Spikes", "Spiked Balls", "Spiked Mines", "Super Mines",
    "Faster Production", "Even Faster Production", "MOAB SHREDR", "Spike Storm", "Carpet of Spikes",
    "Long Reach", "Smart Spikes", "Long Life Spikes", "Deadly Spikes", "Perma-Spike",
    "Mega Massive Munitions Factory",
  ]);
});
test("names that start with the text come first, then other words, then towers", () => {
  equal(found("jugg"), ["Juggernaut", "Ultra-Juggernaut"]);
  const spike = search(data.upgrades, "spike", []);
  const rank = (u) => (u.name.startsWith("Spike") ? 0 : /Spike/.test(u.name) ? 1 : 2);
  equal(spike.map(rank), spike.map(rank).sort());
  equal(new Set(spike.map(rank)).size, 3);
});
test("a code such as 0-0-5 picks the upgrade of a tower", () => {
  for (const text of ["spike factory 0-0-5", "spike 005", "0 0 5 spike factory"]) equal(found(text), ["Perma-Spike"]);
});
test("a paragon is found by its name or its tower", () => {
  for (const text of ["apex plasma", "dart paragon", "paragon dart monkey"]) equal(found(text), ["Apex Plasma Master"]);
  equal(found("spider monkey"), ["S.P.I.D.E.R. Monkey"]);
  equal(found("paragon").length, 14);
});
test("in hard mode the list gives no path away: sorted by name, and codes find nothing", () => {
  const hard = (text) => search(data.upgrades, text, [], true).map((u) => u.name);
  equal(hard("spike factory"), [...found("spike factory")].sort((a, b) => a.localeCompare(b)));
  equal(hard("spike factory 0-0-5"), []);
  equal(hard("perma spikes"), ["Perma-Spike"]);
  equal(hard("dart paragon"), ["Apex Plasma Master"]);
});
test("a shared name shows both towers", () => {
  equal(search(data.upgrades, "faster reload", []).map((u) => u.tower), ["Bomb Shooter", "Mortar Monkey"]);
  equal(search(data.upgrades, "faster reload mortar", []).map((u) => u.tower), ["Mortar Monkey"]);
});
test("search leaves out upgrades already guessed", () => equal(found("perma spike", ["spike-factory-005"]), []));
test("search shows nothing for empty or odd text", () => {
  for (const text of ["", "   ", "(.*", "---", "'", "qqq"]) equal(found(text), []);
});

// Sharing
test("share text shows the result without naming anything", () => {
  const answer = { ...base, path: "Top", total: 450, pops: ["White", "Lead"], range: 40 };
  const rows = [compare(base, answer), compare(answer, answer)];
  equal(
    shareText({ number: 4, rows, url: "https://example.com/" }),
    "Bloondle #4\nI found today's tower in 2 guesses!\n\n🟩🟩🟩🟩🟥🟩🟥🟥🟧\n🟩🟩🟩🟩🟩🟩🟩🟩🟩\n\nhttps://example.com/",
  );
});
test("share text mentions hard mode", () => {
  const rows = [compare(base, base, columnsFor(true))];
  equal(shareText({ number: 1, rows, url: "", hard: true }), "Bloondle #1\nI found today's tower in 1 guess in hard mode!\n\n🟩🟩🟩🟩🟩🟩🟩");
});
test("hard mode is remembered, and off when nothing usable is saved", () => {
  const storage = fakeStorage();
  equal(loadHard(storage), false);
  saveHard(storage, true);
  equal(loadHard(storage), true);
  saveHard(storage, false);
  equal(loadHard(storage), false);
  equal(loadHard(fakeStorage({ "bloondle:hard:v1": "{oops" })), false);
  equal(loadHard(null), false);
});
test("share text leaves out a missing link and counts one guess", () => {
  const rows = [compare(base, base)];
  equal(shareText({ number: 1, rows, url: "" }), "Bloondle #1\nI found today's tower in 1 guess!\n\n🟩🟩🟩🟩🟩🟩🟩🟩🟩");
});

// Saved progress
const today = { key: "2027-01-05", answerId: "druid-100", validIds: ids };
test("a saved game comes back", () => {
  const storage = fakeStorage();
  const state = load(storage, today);
  state.game.guesses.push("ninja-monkey-030");
  save(storage, state);
  equal(load(storage, today).game.guesses, ["ninja-monkey-030"]);
});
test("a new day or a changed answer starts a new board", () => {
  const storage = fakeStorage();
  const state = load(storage, today);
  state.game.guesses.push("ninja-monkey-030");
  state.stats.wins = 3;
  save(storage, state);
  equal(load(storage, { ...today, key: "2027-01-06" }).game.guesses, []);
  equal(load(storage, { ...today, answerId: "alchemist-200" }).game.guesses, []);
  equal(load(storage, { ...today, answerId: "alchemist-200" }).stats.wins, 3);
});
test("a guess that no longer exists is dropped", () => {
  const storage = fakeStorage();
  const state = load(storage, today);
  state.game.guesses.push("ninja-monkey-030", "gone");
  save(storage, state);
  equal(load(storage, today).game.guesses, ["ninja-monkey-030"]);
});
test("a board from when the game was about towers makes way, its wins stay", () => {
  const old = { game: { key: today.key, answerId: "druid", guesses: ["ninja-monkey", "druid"] }, stats: recordWin(emptyStats(), today.key, 2) };
  const state = load(fakeStorage({ "bloondle:v1": JSON.stringify(old) }), today);
  equal([state.game.guesses, state.stats.wins], [[], 1]);
});
test("broken saved data starts fresh", () => {
  for (const bad of ["{oops", "null", "[]", '"hi"', '{"game":5,"stats":"x"}', '{"stats":{"wins":"many","guessCounts":null}}']) {
    const state = load(fakeStorage({ "bloondle:v1": bad }), today);
    equal(state.game.guesses, []);
    equal(state.stats, emptyStats());
  }
});
test("blocked storage does not stop the game", () => {
  const blocked = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  const state = load(blocked, today);
  save(blocked, state);
  equal(state.game.guesses, []);
});
test("a streak grows day by day and restarts after a gap", () => {
  let stats = recordWin(emptyStats(), "2026-12-31", 4);
  stats = recordWin(stats, "2027-01-01", 2);
  equal([stats.wins, stats.streak, stats.best], [2, 2, 2]);
  stats = recordWin(stats, "2027-01-03", 2);
  equal([stats.wins, stats.streak, stats.best], [3, 1, 2]);
  equal(stats.guessCounts, { 2: 2, 4: 1 });
});
test("a second win on the same day is not counted", () => {
  const once = recordWin(emptyStats(), "2027-01-05", 4);
  equal(recordWin(once, "2027-01-05", 1), once);
});
test("the shown streak lasts through the next day, then drops to zero", () => {
  const stats = recordWin(emptyStats(), "2027-01-05", 4);
  equal(["2027-01-05", "2027-01-06", "2027-01-07"].map((k) => currentStreak(stats, k)), [1, 1, 0]);
});

test("travelling west over midnight keeps the streak", () => {
  let stats = recordWin(emptyStats(), "2027-01-16", 4);
  stats = recordWin(stats, "2027-01-17", 4);
  equal(currentStreak(stats, "2027-01-16"), 2);
  equal(recordWin(stats, "2027-01-16", 3), stats);
});

// Unlimited mode
test("a round is a random upgrade with no guesses yet", () => {
  const { answerId, guesses } = newRound(ids, undefined);
  equal([ids.includes(answerId), guesses], [true, []]);
});
test("every upgrade can come up, but never twice in a row", () => {
  const few = ids.slice(0, 20);
  const seen = new Set();
  let last;
  for (let i = 0; i < 3000; i++) {
    const { answerId } = newRound(few, last);
    if (answerId === last) throw new Error(`${last} came up twice in a row`);
    seen.add((last = answerId));
  }
  equal(seen.size, few.length);
});
test("an unlimited round and its wins come back", () => {
  const storage = fakeStorage();
  const saved = loadUnlimited(storage, ids);
  equal(saved, { round: null, guessCounts: {} });
  saved.round = { answerId: "druid-100", guesses: ["ninja-monkey-030"] };
  saved.guessCounts = recordUnlimitedWin(recordUnlimitedWin(saved.guessCounts, 3), 3);
  saveUnlimited(storage, saved);
  equal(loadUnlimited(storage, ids), { round: { answerId: "druid-100", guesses: ["ninja-monkey-030"] }, guessCounts: { 3: 2 } });
});
test("unlimited never touches the daily game", () => {
  const storage = fakeStorage();
  const daily = load(storage, today);
  daily.game.guesses.push("ninja-monkey-030");
  daily.stats = recordWin(daily.stats, today.key, 4);
  save(storage, daily);
  saveUnlimited(storage, { round: { answerId: "druid-100", guesses: [] }, guessCounts: { 2: 9 } });
  equal(load(storage, today), daily);
});
test("broken unlimited data starts fresh", () => {
  for (const bad of ["{oops", "null", "[]", '{"round":7,"guessCounts":[]}', '{"round":{"answerId":"gone","guesses":[]},"guessCounts":{"2":"x"}}', '{"round":{"answerId":"druid-100"}}', '{"round":{"seed":"5","answerId":"druid","guesses":["ninja-monkey"]}}']) {
    equal(loadUnlimited(fakeStorage({ "bloondle:unlimited:v1": bad }), ids), { round: null, guessCounts: {} });
  }
});

// Icons
test("every tower has its own icon", () => {
  const icons = towerIds.map(towerIcon);
  equal(icons.every((svg) => svg.startsWith("<svg") && svg.endsWith("</svg>")), true);
  equal(new Set(icons).size, towerIds.length);
});
test("every bloon type has its own icon", () => {
  const icons = ["Black", "White", "Lead", "Frozen", "Camo"].map(bloonIcon);
  equal(new Set(icons).size, 5);
});

pageTests(test, equal, data);

const results = [];
for (const [name, run] of tests) {
  try {
    await run();
    results.push(["ok  ", name]);
  } catch (error) {
    results.push(["FAIL", `${name}\n       ${error.message}`]);
  }
}
const failed = results.filter(([state]) => state === "FAIL").length;
document.getElementById("results").textContent = [
  ...results.map((r) => r.join(" ")),
  failed ? `${failed} OF ${results.length} FAILED` : `ALL ${results.length} PASSED`,
].join("\n");
