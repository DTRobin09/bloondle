// Connects the game rules to the page.
// The address picks the view: no hash is the menu, #classic and #unlimited are the games.

import { dateKey, pickUpgrade, puzzleNumber } from "./daily.js";
import { columnsFor, compare, search, shareText } from "./game.js";
import { bloonIcon, towerIcon } from "./icons.js";
import { drawMap, releaseBloon } from "./map.js";
import {
  currentStreak, load, loadHard, loadUnlimited, recordUnlimitedWin, recordWin, save, saveHard, saveUnlimited,
} from "./storage.js";
import { loadTowers } from "./towers.js";
import { newRound } from "./unlimited.js";

const $ = (id) => document.getElementById(id);
const POP_TYPES = ["Black", "White", "Lead", "Frozen", "Camo"];
const FLIP_MS = 260; // matches the delay in style.css
const SECONDS_TO_NEXT_ROUND = 8; // how long Unlimited shows a win
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let data, storage;
let key, dailyId; // the day and answer of the Classic game on this page
let classic, unlimited; // saved progress of both modes
let mode = "menu";
let play = null; // the open game: { game, answer, guesses, save(), countWin(n) }
let hard = false; // hard mode: no path, no upgrades and no codes

let matches = []; // upgrades in the suggestion list
let active = 0; // the highlighted one
let dismissed = false; // the player closed the list with Escape

// ---------- Loading ----------

async function getJson(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}
const upgradeById = (id) => data.upgrades.find((u) => u.id === id);

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked; storage.js copes with this
  }
}

function readSaved() {
  const validIds = data.upgrades.map((u) => u.id);
  classic = load(storage, { key, answerId: dailyId, validIds });
  unlimited = loadUnlimited(storage, validIds);
  hard = loadHard(storage);
}

/** Starts the new board if midnight has passed or dev.py has changed the answer. */
async function checkForNewAnswer() {
  if (mode === "unlimited") return;
  const today = dateKey(new Date());
  try {
    const overrides = await getJson("towers/overrides.json");
    if (today !== key || pickUpgrade(data, overrides, today) !== dailyId) location.reload();
  } catch {
    // Offline, or the local server was stopped. Keep the board that is open.
  }
}

// ---------- Modes ----------

function openGame(game, actions) {
  play = { game, guesses: game.guesses, answer: upgradeById(game.answerId), ...actions };
}

const OPEN = {
  classic() {
    openGame(classic.game, {
      save: () => save(storage, classic),
      countWin: (count) => { classic.stats = recordWin(classic.stats, key, count); },
    });
  },
  unlimited() {
    if (!unlimited.round) startRound();
    openGame(unlimited.round, {
      save: () => saveUnlimited(storage, unlimited),
      countWin: (count) => { unlimited.guessCounts = recordUnlimitedWin(unlimited.guessCounts, count); },
    });
  },
};

function startRound() {
  unlimited.round = newRound(data.upgrades.map((u) => u.id), unlimited.round?.answerId);
  saveUnlimited(storage, unlimited);
}

/** Shows the view that the address asks for. */
function showView() {
  const wanted = location.hash.slice(1);
  mode = Object.hasOwn(OPEN, wanted) ? wanted : "menu";
  document.body.dataset.mode = mode;
  document.title = { menu: "Bloondle", classic: "Bloondle Classic", unlimited: "Bloondle Unlimited" }[mode];
  $("menu").hidden = mode !== "menu";
  $("game").hidden = mode === "menu";
  for (const part of document.querySelectorAll("[data-for]")) part.hidden = !part.dataset.for.split(" ").includes(mode);
  for (const tab of document.querySelectorAll(".tabs a")) {
    if (tab.hash === `#${mode}`) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  drawStreak();
  if (mode === "menu") {
    play = null;
    $("classic-done").hidden = !classic.game.guesses.includes(dailyId);
    return;
  }
  OPEN[mode]();
  drawGame();
}

function drawGame() {
  say("");
  $("guess").value = "";
  matches = [];
  closeOptions();
  drawBoard();
  $("win").hidden = true;
  $("prompt").hidden = false;
  $("guess-form").hidden = false;
  if (hasWon()) showWin(false);
}

// ---------- Hard mode ----------

function switchHardMode() {
  hard = !hard;
  saveHard(storage, hard);
  matches = []; // the list has to be made again, with or without codes
  closeOptions();
  drawBoard();
}

/** A game counts as hard if the player never saw it with all columns before finding the tower. */
function checkStillHard() {
  if (hard || !play.game.hard || hasWon()) return;
  play.game.hard = false;
  play.save();
}

// ---------- Board ----------

const WORDS = { hit: "right", partial: "partly right", miss: "wrong" };
const MARKS = { hit: "✓", partial: "~", miss: "✕" };

const money = (amount) => `$${amount.toLocaleString("en-US")}`;

/** What a tile says. */
const TEXT = {
  tower: (u) => u.tower,
  category: (u) => u.category,
  placement: (u) => u.placement.join(" & "),
  year: (u) => String(u.year),
  path: (u) => u.path,
  upgrades: (u) => String(u.tier),
  cost: (u) => money(u.total),
  range: (u) => (u.range === null ? "Whole map" : String(u.range)),
  pops: (u) => u.pops.join(", ") || "None of these",
};

function element(tag, className, content = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}

const looksLikeParagon = (upgrade) => !hard && upgrade.path === "Paragon"; // it is a path, so hard mode hides it

/** A tower on the card colour of its type, like the game's own tower list. Paragons have their own colour. */
function portrait(upgrade) {
  const card = element("span", `portrait ${looksLikeParagon(upgrade) ? "paragon" : upgrade.category.toLowerCase()}`);
  card.innerHTML = towerIcon(upgrade.towerId);
  return card;
}

function clueTile(upgrade, clue, column) {
  const text = TEXT[clue.id](upgrade);
  const tile = element("div", `tile ${clue.result} ${column.id}`);
  const hint = clue.arrow ? `, the answer is ${clue.arrow === "up" ? "higher" : "lower"}` : "";
  tile.setAttribute("role", "cell");
  tile.setAttribute("aria-label", `${column.label}: ${text}, ${WORDS[clue.result]}${hint}`);
  tile.title = `${text} (${WORDS[clue.result]}${hint})`;
  if (clue.arrow) {
    tile.innerHTML = `<svg class="arrow ${clue.arrow}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0l50 48H74v52H26V48H0z"/></svg>`;
  }
  if (clue.id === "tower") {
    const picture = element("span", "picture");
    picture.innerHTML = towerIcon(upgrade.towerId);
    tile.append(picture, element("span", looksLikeParagon(upgrade) ? "caption paragon" : "caption", upgrade.name));
    tile.setAttribute("role", "rowheader"); // the caption names the whole row
    tile.setAttribute("aria-label", `${upgrade.name}. ${tile.getAttribute("aria-label")}`);
  } else if (clue.id === "pops" && upgrade.pops.length) {
    const pops = element("span", "pops");
    pops.innerHTML = upgrade.pops.map(bloonIcon).join("");
    tile.append(pops);
  } else {
    tile.append(element("span", /\d/.test(text) ? `figure${text.length > 8 ? " long" : ""}` : "", text));
  }
  const mark = clue.arrow ? (clue.arrow === "up" ? "▲" : "▼") : MARKS[clue.result];
  tile.append(element("span", "mark", mark));
  return tile;
}

function guessRow(upgrade, reveal) {
  const row = element("div", reveal ? "row reveal" : "row");
  row.setAttribute("role", "row");
  const columns = columnsFor(hard);
  row.append(...compare(upgrade, play.answer, columns).map((clue, i) => clueTile(upgrade, clue, columns[i])));
  [...row.children].forEach((tile, i) => tile.style.setProperty("--i", i));
  return row;
}

function drawBoard() {
  checkStillHard();
  $("hard-mode").setAttribute("aria-checked", String(hard));
  $("board").classList.toggle("hard", hard);
  const heads = element("div", "row heads");
  heads.setAttribute("role", "row");
  for (const { label } of columnsFor(hard)) {
    const head = element("div", "head", label);
    head.setAttribute("role", "columnheader");
    heads.append(head);
  }
  const rows = play.guesses.map((id) => guessRow(upgradeById(id), false)).reverse();
  $("board").replaceChildren(heads, ...rows);
  showBoard();
}

function showBoard() {
  const started = play.guesses.length > 0;
  $("board-scroll").hidden = !started;
  $("legend").hidden = !started;
}

// ---------- Guessing ----------

const hasWon = () => play.guesses.includes(play.answer.id);

function say(message) {
  $("status").textContent = message;
}

function showOptions() {
  matches = search(data.upgrades, $("guess").value, play.guesses, hard);
  active = 0;
  $("options").replaceChildren(...matches.map((upgrade, i) => {
    const option = element("li", "");
    option.id = `option-${i}`;
    option.setAttribute("role", "option");
    const label = element("span", "");
    label.append(element("b", "option-name", upgrade.name), element("span", "option-tower", hard ? upgrade.tower : `${upgrade.tower} ${upgrade.code}`));
    option.append(portrait(upgrade), label);
    option.addEventListener("pointerdown", (event) => event.preventDefault()); // keeps the keyboard open
    option.addEventListener("click", () => makeGuess(upgrade));
    return option;
  }));
  if (matches.length) openOptions();
  else closeOptions();
}

function openOptions() {
  dismissed = false;
  $("options").hidden = false;
  $("guess").setAttribute("aria-expanded", "true");
  $("guess").setAttribute("aria-activedescendant", `option-${active}`);
  [...$("options").children].forEach((option, i) => {
    option.setAttribute("aria-selected", String(i === active));
    if (i === active) option.scrollIntoView({ block: "nearest" });
  });
}

/** Hides the list. The highlighted upgrade is remembered, so the Guess button can still use it. */
function closeOptions() {
  $("options").hidden = true;
  $("guess").setAttribute("aria-expanded", "false");
  $("guess").removeAttribute("aria-activedescendant");
}

function rejectGuess() {
  const typed = $("guess").value.trim();
  const alreadyUsed = search(data.upgrades, typed, [], hard).length > 0;
  if (!typed) say("Type a tower name first.");
  else if (alreadyUsed) say("You already guessed that one.");
  else say(`No tower matches "${typed}".`);
  $("guess-form").classList.remove("shake");
  void $("guess-form").offsetWidth; // restarts the animation
  $("guess-form").classList.add("shake");
}

function submitGuess(event) {
  event.preventDefault();
  if (!matches.length) showOptions(); // text that was filled in without typing
  if (!matches.length) rejectGuess();
  else if (dismissed) openOptions(); // the list was closed, so let the player choose first
  else makeGuess(matches[active]);
  $("guess").focus();
}

function makeGuess(upgrade) {
  if (hasWon() || play.guesses.includes(upgrade.id)) return;
  if (!play.guesses.length) play.game.hard = hard;
  play.guesses.push(upgrade.id);
  const won = hasWon();
  if (won) play.countWin(play.guesses.length);
  play.save();

  $("guess").value = "";
  matches = [];
  closeOptions();
  document.querySelector(".row.reveal")?.classList.remove("reveal");
  document.querySelector(".row.heads").after(guessRow(upgrade, true));
  showBoard();
  $("board-scroll").scrollLeft = 0;

  const columns = columnsFor(hard);
  if (won) {
    const game = play;
    say("");
    $("guess-form").hidden = true;
    setTimeout(() => game === play && showWin(true), calm.matches ? 0 : FLIP_MS * columns.length + 300);
  } else {
    const right = compare(upgrade, play.answer, columns).filter((c) => c.result === "hit").length;
    // In hard mode a few towers share every clue, such as Twin Guns and Barbed Darts.
    say(right === columns.length
      ? `${upgrade.name}: all ${right} clues right, but it's another tower!`
      : `${upgrade.name}: ${right} of ${columns.length} clues right.`);
  }
}

// ---------- Winning ----------

function showWin(celebrate) {
  const { answer, guesses } = play;
  $("guess-form").hidden = true;
  $("prompt").hidden = true;
  $("win-icon").replaceChildren(portrait(answer));
  $("win-name").textContent = answer.name;
  $("win-tower").textContent = `${answer.tower} ${answer.code}, ${money(answer.total)} in total`;
  $("win-count").textContent = guesses.length === 1 ? "First try!" : `Found in ${guesses.length} guesses`;
  $("win").hidden = false;
  drawStreak();
  if (mode === "unlimited") countToNextRound();
  if (!celebrate) return;
  $("win").focus({ preventScroll: true });
  $("win").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth", block: "center" });
  for (let i = 0; i < 26; i++) setTimeout(releaseBloon, i * 70);
}

/** Starts the next round after a few seconds. It waits while the player looks at something else. */
function countToNextRound() {
  const game = play;
  let seconds = SECONDS_TO_NEXT_ROUND;
  const step = () => {
    if (game !== play) return; // the player has already moved on
    if (seconds === 0) {
      nextRound();
      return;
    }
    $("next-round").textContent = `Next tower (${seconds})`;
    if (!document.hidden && !document.querySelector("dialog[open]")) seconds--;
    setTimeout(step, 1000);
  };
  step();
}

function nextRound() {
  startRound();
  showView();
  $("guess").focus();
}

/** Gives up on the round and starts another one. */
function skipRound() {
  const { answer } = play;
  nextRound();
  say(`It was ${answer.name} (${answer.tower}). Here's a new one!`);
}

async function share() {
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  const text = shareText({
    number: puzzleNumber(data, key),
    rows: play.guesses.map((id) => compare(upgradeById(id), play.answer, columnsFor(play.game.hard))),
    hard: play.game.hard,
    url: local ? "" : location.origin + location.pathname,
  });
  let copied = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = document.createElement("textarea");
    box.value = text;
    document.body.append(box);
    box.select();
    copied = document.execCommand("copy");
    box.remove();
  }
  $("share").textContent = copied ? "Copied!" : "Couldn't copy";
  setTimeout(() => ($("share").textContent = "Share result"), 2000);
}

/** Counts down to the end of the Classic day. Afterwards it offers the new tower. */
function tick() {
  const [year, month, day] = key.split("-").map(Number);
  const seconds = Math.ceil((new Date(year, month - 1, day + 1) - new Date()) / 1000);
  const over = seconds <= 0;
  const parts = [seconds / 3600, (seconds / 60) % 60, seconds % 60];
  $("clock").textContent = parts.map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
  $("countdown").hidden = over;
  $("play-new").hidden = !over;
}

// ---------- Stats ----------

const drawStreak = () => ($("streak").textContent = currentStreak(classic.stats, key));

function openStats() {
  const { guessCounts } = mode === "unlimited" ? unlimited : classic.stats;
  const counts = Object.entries(guessCounts).map(([guesses, times]) => [Number(guesses), times]);
  const wins = counts.reduce((sum, [, times]) => sum + times, 0);
  const total = counts.reduce((sum, [guesses, times]) => sum + guesses * times, 0);
  const average = [wins ? (total / wins).toFixed(1) : "-", "Average guesses"];
  const numbers = mode === "unlimited"
    ? [[wins, "Towers found"], average, [wins ? Math.min(...counts.map(([guesses]) => guesses)) : "-", "Fewest guesses"]]
    : [[wins, "Towers found"], [currentStreak(classic.stats, key), "Day streak"], [classic.stats.best, "Best streak"], average];
  $("stats-title").textContent = mode === "unlimited" ? "Unlimited stats" : "Classic stats";
  $("numbers").replaceChildren(...numbers.map(([number, label]) => {
    const box = element("div", "");
    box.append(element("b", "", String(number)), label);
    return box;
  }));

  const groups = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => counts
    .filter(([guesses]) => (n === 8 ? guesses >= 8 : guesses === n))
    .reduce((sum, [, times]) => sum + times, 0));
  const most = Math.max(1, ...groups);
  $("bars").replaceChildren(...groups.map((times, i) => {
    const item = element("li", "", i === 7 ? "8+" : String(i + 1));
    const track = element("span", "track");
    const bar = element("i", "", String(times));
    bar.style.width = `${(times / most) * 100}%`;
    track.append(bar);
    item.append(track);
    return item;
  }));
  $("stats").showModal();
}

// ---------- Start ----------

function connectGame() {
  $("guess").addEventListener("input", () => {
    say("");
    showOptions();
  });
  $("guess").addEventListener("focus", () => (matches.length ? openOptions() : showOptions()));
  $("guess").addEventListener("blur", closeOptions);
  $("guess").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeOptions();
      dismissed = true;
    }
    if (!matches.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    if (!$("options").hidden) active = (active + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
    openOptions();
  });
  $("guess-form").addEventListener("submit", submitGuess);
  $("share").addEventListener("click", share);
  $("next-round").addEventListener("click", nextRound);
  $("new-round").addEventListener("click", skipRound);
  $("hard-mode").addEventListener("click", switchHardMode);
  $("play-new").addEventListener("click", () => location.reload());
  $("open-stats").addEventListener("click", openStats);

  addEventListener("hashchange", () => {
    showView();
    scrollTo(0, 0);
    checkForNewAnswer();
  });
  document.addEventListener("visibilitychange", () => document.hidden || checkForNewAnswer());
  addEventListener("focus", checkForNewAnswer);
  // Another tab made a guess, or the browser brought back an old copy of this page.
  const catchUp = () => {
    readSaved();
    showView();
  };
  addEventListener("storage", (event) => (event.key === null || event.key.startsWith("bloondle:")) && catchUp());
  addEventListener("pageshow", (event) => event.persisted && storage && catchUp());
}

function connectDialogs() {
  $("open-help").addEventListener("click", () => $("help").showModal());
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.addEventListener("click", (event) => {
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      const inside = event.clientX >= left && event.clientX <= right && event.clientY >= top && event.clientY <= bottom;
      if (event.target === dialog && !inside) dialog.close();
    });
  }
}

async function start() {
  for (const spot of document.querySelectorAll("[data-bloon]")) spot.innerHTML = bloonIcon(spot.dataset.bloon);
  connectDialogs();
  drawMap();

  let overrides;
  try {
    [data, overrides] = await Promise.all([
      loadTowers(getJson),
      getJson("towers/overrides.json").catch(() => ({})),
    ]);
  } catch (error) {
    console.error(error);
    $("menu").hidden = true;
    $("load-failed").hidden = false;
    return;
  }

  const now = new Date();
  key = dateKey(now);
  dailyId = pickUpgrade(data, overrides, key);
  storage = browserStorage();
  readSaved();

  const number = puzzleNumber(data, key);
  const day = now.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  $("version").textContent = data.gameVersion;
  $("puzzle").textContent = `Puzzle #${number}, ${day}`;
  $("legend-list").innerHTML = POP_TYPES.map((type) => `<li>${bloonIcon(type)}${type}</li>`).join("");
  if (number > 1) {
    const yesterday = upgradeById(pickUpgrade(data, overrides, dateKey(now, -1)));
    $("yesterday-name").textContent = `${yesterday.name} (${yesterday.tower})`;
    $("yesterday").hidden = false;
  }

  connectGame();
  tick();
  setInterval(tick, 1000);
  showView();
}

start();
