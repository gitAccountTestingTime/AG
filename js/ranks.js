// Rank lookup. The ladder itself lives in data/ranks.js.

export function getRank(totalEarned, ranks) {
  let current = ranks[0];
  for (const rank of ranks) {
    if (totalEarned >= rank.min) current = rank;
  }
  return current;
}

export function getNextRank(totalEarned, ranks) {
  return ranks.find((rank) => rank.min > totalEarned) ?? null;
}

// { current, next, fraction } where fraction is 0..1 progress toward the next rank (1 at max rank).
export function rankProgress(totalEarned, ranks) {
  const current = getRank(totalEarned, ranks);
  const next = getNextRank(totalEarned, ranks);
  if (!next) return { current, next: null, fraction: 1 };
  const span = next.min - current.min;
  const fraction = span > 0 ? (totalEarned - current.min) / span : 1;
  return { current, next, fraction: Math.max(0, Math.min(1, fraction)) };
}
