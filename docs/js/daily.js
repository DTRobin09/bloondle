// The upgrade of the day. dev.py picks it with the same algorithm; tests/picks.json keeps
// the two in step.

const DAY_MS = 86_400_000;

/** YYYY-MM-DD on the player's own calendar, optionally moved by some days. */
export function dateKey(date, offset = 0) {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
  const two = (n) => String(n).padStart(2, "0");
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
}

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** The mulberry32 generator: whole numbers from 0 to 2^32 - 1. */
function randomNumbers(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}

function shuffled(ids, cycle) {
  const next = randomNumbers(Math.imul(cycle, 2654435761) + 12345);
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** The id of the upgrade for a day. Every upgrade is used once before any comes back. */
export function pickUpgrade(data, overrides, key) {
  const ids = data.upgrades.map((u) => u.id).sort();
  if (ids.includes(overrides[key])) return overrides[key];
  const day = daysBetween(data.epoch, key);
  const cycle = Math.floor(day / ids.length);
  const order = shuffled(ids, cycle);
  if (order[0] === shuffled(ids, cycle - 1).at(-1)) {
    [order[0], order[1]] = [order[1], order[0]]; // would repeat yesterday's upgrade
  }
  return order[day - cycle * ids.length];
}

export const puzzleNumber = (data, key) => daysBetween(data.epoch, key) + 1;
