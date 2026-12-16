// The rules of the game. Nothing here touches the page.
// Players guess a tower such as Perma-Spike. In the code that is an upgrade, as listed by towers.js.

export const COLUMNS = [
  // Which tower it belongs to
  { id: "tower", label: "Tower", kind: "word", value: (u) => u.tower },
  { id: "category", label: "Type", kind: "word", value: (u) => u.category },
  { id: "placement", label: "Placement", kind: "list", value: (u) => u.placement },
  { id: "year", label: "Release year", kind: "number", value: (u) => u.year },
  // Which upgrade it is. Tower, path and upgrades together fit only one, so a wrong guess
  // can never be right in every column. Hard mode leaves these two out, and there it can.
  { id: "path", label: "Path", kind: "word", value: (u) => u.path, notInHard: true },
  { id: "upgrades", label: "Upgrades", kind: "number", value: (u) => u.tier, notInHard: true },
  { id: "cost", label: "Total cost", kind: "number", value: (u) => u.total },
  // What it does. A range of null means the whole map, which is higher than any number.
  { id: "range", label: "Range", kind: "number", value: (u) => u.range ?? Infinity },
  { id: "pops", label: "Can pop", kind: "list", value: (u) => u.pops },
];

export const columnsFor = (hard) => COLUMNS.filter((column) => !(hard && column.notInHard));

function compareLists(guess, answer) {
  const shared = guess.filter((item) => answer.includes(item)).length;
  if (shared === guess.length && shared === answer.length) return "hit";
  return shared ? "partial" : "miss";
}

/** One entry per column: { id, result: "hit" | "partial" | "miss", arrow: "up" | "down" | null }. */
export function compare(guess, answer, columns = COLUMNS) {
  return columns.map(({ id, kind, value }) => {
    const [from, to] = [value(guess), value(answer)];
    if (kind === "list") return { id, result: compareLists(from, to), arrow: null };
    if (from === to) return { id, result: "hit", arrow: null };
    if (kind === "word") return { id, result: "miss", arrow: null };
    return { id, result: "miss", arrow: to > from ? "up" : "down" };
  });
}

// ---------- Search ----------

/** Lower case words without accents or punctuation: "M.O.A.R Glaives 4-0-0" is "moar glaives 400". */
const plain = (text) => text.normalize("NFD").replace(/[̀-ͯ.'’]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, " ").replace(/\b(\d) (\d) (\d)\b/g, "$1$2$3").trim();
const joined = (text) => text.replaceAll(" ", "");
const singular = (word) => (word.length > 3 ? word.replace(/s$/, "") : word);

/**
 * Upgrades that fit the text, typed loosely: "perma spikes" finds Perma-Spike. A tower name
 * finds all its upgrades, and with a code such as 0-0-5 just that one. Names starting with the
 * text come first, then names with the words elsewhere, then upgrades that fit because of their
 * tower. Those are in the order of their paths, except in hard mode: there the order and the
 * codes must not give the path away.
 */
export function search(upgrades, text, usedIds, hard = false) {
  const wanted = plain(text);
  if (!wanted) return [];
  const words = wanted.split(" ").map(singular);
  const allIn = (names) => words.every((word) => names.split(" ").some((name) => name.startsWith(word)));
  const extra = (u) => plain(hard && /\d/.test(u.code) ? u.tower : `${u.tower} ${u.code}`);
  const rank = (u) => {
    const name = plain(u.name);
    if (joined(name).startsWith(singular(joined(wanted)))) return 0;
    if (allIn(name)) return 1;
    return allIn(`${name} ${extra(u)}`) ? 2 : 3;
  };
  return upgrades
    .filter((u) => !usedIds.includes(u.id))
    .map((u) => ({ u, rank: rank(u) }))
    .filter((found) => found.rank < 3)
    .sort((a, b) => a.rank - b.rank ||
      (a.rank < 2 && a.u.name.localeCompare(b.u.name)) || a.u.tower.localeCompare(b.u.tower) ||
      (hard && a.u.name.localeCompare(b.u.name)))
    .map((found) => found.u);
}

// ---------- Sharing ----------

const SQUARES = { hit: "🟩", partial: "🟧", miss: "🟥" };

/** A result to paste in a chat. It never names a tower. */
export function shareText({ number, rows, url, hard = false }) {
  const guesses = rows.length === 1 ? "1 guess" : `${rows.length} guesses`;
  const grid = rows.map((row) => row.map((c) => SQUARES[c.result]).join("")).join("\n");
  return [`Bloondle #${number}\nI found today's tower in ${guesses}${hard ? " in hard mode" : ""}!`, grid, url].filter(Boolean).join("\n\n");
}
