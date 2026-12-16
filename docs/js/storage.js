// Progress and stats, kept in the player's browser. Classic and Unlimited are saved apart,
// so that playing one can never overwrite the other.

import { dateKey } from "./daily.js";

const CLASSIC = "bloondle:v1";
const UNLIMITED = "bloondle:unlimited:v1";
const HARD = "bloondle:hard:v1";

export const emptyStats = () => ({ wins: 0, streak: 0, best: 0, lastWin: null, guessCounts: {} });

const isCount = (n) => Number.isInteger(n) && n >= 0;
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const areCounts = (value) => isObject(value) && Object.values(value).every(isCount);

function validStats(stats) {
  return isObject(stats) && isCount(stats.wins) && isCount(stats.streak) && isCount(stats.best) &&
    (stats.lastWin === null || /^\d{4}-\d\d-\d\d$/.test(stats.lastWin)) && areCounts(stats.guessCounts);
}

/** What was saved under a name, or null if it is missing, damaged or blocked. */
function read(storage, name) {
  try {
    return JSON.parse(storage.getItem(name));
  } catch {
    return null;
  }
}

function write(storage, name, value) {
  try {
    storage.setItem(name, JSON.stringify(value));
  } catch {
    // Storage is blocked or full. The game still works until the page is closed.
  }
}

const addWin = (guessCounts, guesses) => ({ ...guessCounts, [guesses]: (guessCounts[guesses] ?? 0) + 1 });

// ---------- Hard mode ----------

/** Whether the player has hard mode on. It counts for both games. */
export const loadHard = (storage) => read(storage, HARD) === true;

export const saveHard = (storage, hard) => write(storage, HARD, hard);

// ---------- Classic ----------

/**
 * Saved progress for this day's upgrade. Anything missing or damaged starts fresh.
 * game.hard says whether the whole game has been played in hard mode.
 */
export function load(storage, { key, answerId, validIds }) {
  const saved = read(storage, CLASSIC);
  const game = saved?.game;
  const sameGame = isObject(game) && game.key === key && game.answerId === answerId && Array.isArray(game.guesses);
  return {
    game: {
      key,
      answerId,
      guesses: sameGame ? game.guesses.filter((id) => validIds.includes(id)) : [],
      hard: sameGame && game.hard === true,
    },
    stats: validStats(saved?.stats) ? saved.stats : emptyStats(),
  };
}

export const save = (storage, state) => write(storage, CLASSIC, state);

function dayBefore(key) {
  const [year, month, day] = key.split("-").map(Number);
  return dateKey(new Date(year, month - 1, day), -1);
}

/**
 * Stats after a win. Only the first win of a day counts. The last win can be a day ahead
 * when the player has travelled west over midnight.
 */
export function recordWin(stats, key, guessCount) {
  if (stats.lastWin >= key) return stats;
  const streak = stats.lastWin === dayBefore(key) ? stats.streak + 1 : 1;
  return {
    wins: stats.wins + 1,
    streak,
    best: Math.max(stats.best, streak),
    lastWin: key,
    guessCounts: addWin(stats.guessCounts, guessCount),
  };
}

/** The streak to show: it lasts until a full day has been missed. */
export const currentStreak = (stats, key) =>
  stats.lastWin >= dayBefore(key) ? stats.streak : 0;

// ---------- Unlimited ----------

/** The round in progress, or null if there is none, and how many wins took how many guesses. */
export function loadUnlimited(storage, validIds) {
  const saved = read(storage, UNLIMITED);
  const round = saved?.round;
  const usable = isObject(round) && validIds.includes(round.answerId) && Array.isArray(round.guesses);
  return {
    round: usable ? { answerId: round.answerId, guesses: round.guesses.filter((id) => validIds.includes(id)) } : null,
    guessCounts: areCounts(saved?.guessCounts) ? saved.guessCounts : {},
  };
}

export const saveUnlimited = (storage, state) => write(storage, UNLIMITED, state);

export const recordUnlimitedWin = addWin;
