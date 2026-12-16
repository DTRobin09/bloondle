// Unlimited mode: a random upgrade every round, for as long as the player likes.

/** A fresh round, with another answer than the last one. */
export function newRound(ids, lastId) {
  const others = ids.filter((id) => id !== lastId);
  return { answerId: others[Math.floor(Math.random() * others.length)], guesses: [] };
}
