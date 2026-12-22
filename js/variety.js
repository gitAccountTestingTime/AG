// Picks which version of a repeated piece of dialogue to play.
// Pure logic: no DOM or storage, so it can be tested in Node.

const lastPicked = new Map();

/**
 * Picks one scene (a list of lines) from a pool at random, never the same one twice in a row for a
 * given `key`. `rng` returns a number in [0, 1).
 */
export function pickScene(key, pool, rng = Math.random) {
  if (!Array.isArray(pool) || pool.length === 0) return [];
  if (pool.length === 1) return pool[0];
  let index = Math.floor(rng() * pool.length);
  if (index === lastPicked.get(key)) index = (index + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;
  lastPicked.set(key, index);
  return pool[index];
}

// The lines to play when a quest is turned in: the quest's own finale on a first completion (if it has
// one), otherwise a random scene from the regular or repeat pool.
export function completionScene(quest, repeat, { variants, finales }, rng = Math.random) {
  if (!repeat && finales[quest.id]) return finales[quest.id];
  return pickScene(repeat ? 'repeatComplete' : 'questComplete', repeat ? variants.repeatComplete : variants.questComplete, rng);
}

// The lines to play on a rank up: the rank's own scene if it has one, otherwise a random scene.
export function rankUpScene(rank, { variants, finales }, rng = Math.random) {
  return finales[rank.id] ?? pickScene('rankUp', variants.rankUp, rng);
}
