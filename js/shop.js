// Shop logic: pure functions, no DOM or storage. Used by the reducer in state.js and by the shop screen.

// Picks one entry by weight. `rng` returns a number in [0, 1).
export function weightedPick(entries, rng) {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  let roll = rng() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll < 0) return entry;
  }
  return entries[entries.length - 1];
}

/**
 * Rolls one prize from the bag. With `guaranteed`, only the pity rarity and better can come up.
 * shop: { prizes, rarities, pityRarity }. Returns the prize object.
 */
export function rollPrize(shop, rng, { guaranteed = false } = {}) {
  const { prizes, rarities, pityRarity } = shop;
  const start = guaranteed ? Math.max(0, rarities.findIndex((r) => r.id === pityRarity)) : 0;
  const pool = rarities.slice(start).filter((r) => prizes.some((p) => p.rarity === r.id));
  const rarity = weightedPick(pool, rng);
  const options = prizes.filter((p) => p.rarity === rarity.id);
  return options[Math.min(options.length - 1, Math.floor(rng() * options.length))];
}

export function isPityRarity(shop, rarityId) {
  const order = shop.rarities.map((r) => r.id);
  return order.indexOf(rarityId) >= order.indexOf(shop.pityRarity);
}

const round2 = (n) => Math.round(n * 100) / 100;

// The credit an item gives, or null when it is a plain Vault item (or its tracker does not exist).
export function creditFor(shop, item) {
  const credit = item?.credit;
  if (!credit || !shop.trackers?.some((t) => t.id === credit.tracker)) return null;
  return { tracker: credit.tracker, amount: credit.amount };
}

// Balances per tracker: { [id]: { added, used, balance } }, from credited purchases minus recorded uses.
export function trackerBalances(save, trackers) {
  const out = {};
  for (const t of trackers) out[t.id] = { added: 0, used: 0, balance: 0 };
  for (const p of save.purchases ?? []) {
    if (p.credit && out[p.credit.tracker]) out[p.credit.tracker].added += p.credit.amount;
  }
  for (const u of save.uses ?? []) {
    if (out[u.tracker]) out[u.tracker].used += u.amount;
  }
  for (const b of Object.values(out)) {
    b.added = round2(b.added);
    b.used = round2(b.used);
    b.balance = round2(b.added - b.used);
  }
  return out;
}

// Checks an amount to take from a tracker. Returns an error string, or null when it is fine.
export function useError(tracker, amount, balance) {
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter an amount greater than zero.';
  if (tracker.unit !== 'dollars' && !Number.isInteger(amount)) return 'Enter a whole number.';
  if (round2(amount) !== amount) return 'Use at most two decimal places.';
  if (amount > balance) return 'That is more than the balance.';
  return null;
}

// "$12.50", "15 min" or "3".
export function formatAmount(tracker, amount) {
  if (tracker.unit === 'dollars') return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
  if (tracker.unit === 'minutes') return `${amount} min`;
  return String(amount);
}

export function boughtCount(save, itemId) {
  return save.purchases.filter((p) => p.source === 'shop' && p.itemId === itemId).length;
}

// { remaining: number|null, soldOut, affordable, canBuy }
export function itemInfo(item, save, available) {
  const remaining = item.limit == null ? null : Math.max(0, item.limit - boughtCount(save, item.id));
  const soldOut = remaining === 0;
  const affordable = available >= item.cost;
  return { remaining, soldOut, affordable, canBuy: !soldOut && affordable };
}

function sameLocalDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function drawsToday(save, now) {
  return save.purchases.filter((p) => p.source === 'draw' && sameLocalDay(new Date(p.at), now)).length;
}

// { canDraw, reason: null|'insufficient'|'limit', todayCount, pityLeft }
export function drawInfo(save, rules, now, available) {
  const todayCount = drawsToday(save, now);
  const dry = save.shop?.drySpell ?? 0;
  const pityLeft = Math.max(0, rules.pityAfter - dry);
  let reason = null;
  if (rules.dailyDrawLimit > 0 && todayCount >= rules.dailyDrawLimit) reason = 'limit';
  else if (available < rules.drawCost) reason = 'insufficient';
  return { canDraw: reason === null, reason, todayCount, pityLeft };
}

// Checks shop data. Returns an array of error strings.
export function validateShop({ items, prizes, rarities, rules, pityRarity, trackers = [] }) {
  const errors = [];
  const ids = new Set();
  const rarityIds = new Set(rarities.map((r) => r.id));
  const trackerById = new Map(trackers.map((t) => [t.id, t]));
  const tiers = new Set(['small', 'medium', 'large']);
  const units = new Set(['dollars', 'minutes', 'count']);
  const checkCredit = (entry) => {
    if (entry.credit == null) return;
    const tracker = trackerById.get(entry.credit.tracker);
    if (!tracker) errors.push(`${entry.id}: credit uses unknown tracker "${entry.credit.tracker}"`);
    const amount = entry.credit.amount;
    if (!(amount > 0)) errors.push(`${entry.id}: credit amount must be positive`);
    else if (tracker && tracker.unit !== 'dollars' && !Number.isInteger(amount)) errors.push(`${entry.id}: ${tracker.unit} credits must be whole numbers`);
  };
  const trackerIds = new Set();
  for (const t of trackers) {
    if (!t.id || trackerIds.has(t.id)) errors.push(`${t.id ?? '(missing id)'}: missing or duplicate tracker id`);
    trackerIds.add(t.id);
    if (!t.label) errors.push(`tracker ${t.id}: missing label`);
    if (!units.has(t.unit)) errors.push(`tracker ${t.id}: unit must be dollars, minutes or count`);
  }
  for (const item of items) {
    if (!item.id || ids.has(item.id)) errors.push(`${item.id ?? '(missing id)'}: missing or duplicate id`);
    ids.add(item.id);
    if (!item.title) errors.push(`${item.id}: missing title`);
    if (!tiers.has(item.tier)) errors.push(`${item.id}: tier must be small, medium or large`);
    if (!Number.isInteger(item.cost) || item.cost <= 0) errors.push(`${item.id}: cost must be a positive whole number`);
    if (item.limit != null && !(item.limit > 0)) errors.push(`${item.id}: limit must be positive`);
    checkCredit(item);
  }
  for (const prize of prizes) {
    if (!prize.id || ids.has(prize.id)) errors.push(`${prize.id ?? '(missing id)'}: missing or duplicate id`);
    ids.add(prize.id);
    if (!prize.title) errors.push(`${prize.id}: missing title`);
    if (!rarityIds.has(prize.rarity)) errors.push(`${prize.id}: unknown rarity "${prize.rarity}"`);
    checkCredit(prize);
  }
  for (const r of rarities) {
    if (!(r.weight > 0)) errors.push(`rarity ${r.id}: weight must be positive`);
    if (!prizes.some((p) => p.rarity === r.id)) errors.push(`rarity ${r.id}: has no prizes`);
  }
  if (!rarityIds.has(pityRarity)) errors.push(`pity rarity "${pityRarity}" is not a rarity`);
  if (!Number.isInteger(rules.drawCost) || rules.drawCost <= 0) errors.push('drawCost must be a positive whole number');
  if (!Number.isInteger(rules.pityAfter) || rules.pityAfter < 1) errors.push('pityAfter must be at least 1');
  return errors;
}
