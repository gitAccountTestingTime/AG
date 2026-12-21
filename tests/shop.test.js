import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOP, SHOP_ITEMS, PRIZES, SHOP_RULES, PITY_RARITY, TRACKERS } from '../data/shop.js';
import { QUESTS } from '../data/quests.js';
import { reduce, validateSave, migrate, createNewSave } from '../js/state.js';
import { totals } from '../js/ledger.js';
import { rollPrize, validateShop, drawInfo, itemInfo, weightedPick, trackerBalances, formatAmount, isPityRarity } from '../js/shop.js';
import { registered, deps, run, complete, NOW, at } from './helpers.js';
import { validateQuests } from '../js/quests.js';

// Gives a save some spendable points through the ledger.
function funded(points, base = registered()) {
  const save = structuredClone(base);
  save.ledger.push({ id: `L${save.ledger.length + 1}`, at: NOW.toISOString(), type: 'earn', amount: points, source: 'dev' });
  return save;
}

// Deterministic rng that replays a list of values, then repeats the last one.
function seq(...values) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

test('shop data has no validation errors', () => {
  assert.deepEqual(validateShop(SHOP), []);
});

test('pricing: a ware is always affordable within the guild economy', () => {
  const total = QUESTS.reduce((sum, q) => sum + q.reward.points, 0);
  const cheapestLarge = Math.min(...SHOP_ITEMS.filter((i) => i.tier === 'large').map((i) => i.cost));
  assert.ok(cheapestLarge <= total / 4, 'the cheapest large ware should cost at most a quarter of all quest points');
  assert.ok(SHOP_RULES.drawCost <= Math.min(...SHOP_ITEMS.filter((i) => i.tier === 'small').map((i) => i.cost)) + 2);
});

test('weightedPick and rollPrize respect weights and rarity pools', () => {
  assert.equal(weightedPick([{ weight: 1, id: 'a' }, { weight: 1, id: 'b' }], () => 0.0).id, 'a');
  assert.equal(weightedPick([{ weight: 1, id: 'a' }, { weight: 1, id: 'b' }], () => 0.99).id, 'b');
  const first = rollPrize(SHOP, seq(0, 0));
  assert.equal(first.rarity, 'common');
  const last = rollPrize(SHOP, seq(0.999, 0.999));
  assert.equal(last.rarity, 'legendary');
  for (let i = 0; i < 200; i++) {
    const prize = rollPrize(SHOP, Math.random, { guaranteed: true });
    assert.ok(isPityRarity(SHOP, prize.rarity), `guaranteed roll gave ${prize.rarity}`);
  }
});

test('buying: spends points, banks the credit on a tracker, keeps Total Earned', () => {
  const save = funded(20);
  const { save: after, events } = run(save, [[{ type: 'buy', id: 'art-s' }]]);
  const t = totals(after);
  assert.equal(t.available, 20 - SHOP_ITEMS.find((i) => i.id === 'art-s').cost);
  assert.equal(t.earned, 20);
  assert.equal(after.purchases.length, 1);
  assert.equal(after.purchases[0].status, 'banked');
  assert.deepEqual(after.purchases[0].credit, { tracker: 'art', amount: 5 });
  assert.equal(after.purchases[0].title, '$5 in Art Supply Purchases');
  assert.equal(events[0].type, 'purchase');
});

test('buying: an item without a credit is a Vault entry', () => {
  const { save } = run(funded(100), [[{ type: 'buy', id: 'treat-l' }]]);
  assert.equal(save.purchases[0].status, 'purchased');
  assert.equal(save.purchases[0].credit, undefined);
});

test('buying: a credit to an unknown tracker falls back to the Vault', () => {
  const noTrackers = { ...SHOP, trackers: [] };
  const r = reduce(funded(20), { type: 'buy', id: 'art-s' }, deps(NOW, undefined, { shop: noTrackers }));
  assert.equal(r.save.purchases[0].status, 'purchased');
});

test('buying: rejects when poor, unknown, or sold out', () => {
  assert.equal(reduce(funded(4), { type: 'buy', id: 'art-s' }, deps()).error, 'insufficient');
  assert.equal(reduce(funded(100), { type: 'buy', id: 'nope' }, deps()).error, 'unknown-item');
  let save = funded(200);
  save = run(save, [[{ type: 'buy', id: 'art-l' }], [{ type: 'buy', id: 'art-l' }]]).save;
  assert.equal(itemInfo(SHOP_ITEMS.find((i) => i.id === 'art-l'), save, totals(save).available).soldOut, true);
  assert.equal(reduce(save, { type: 'buy', id: 'art-l' }, deps()).error, 'sold-out');
});

test('drawing: costs the draw price and stores the prize', () => {
  const { save, events } = run(funded(30), [[{ type: 'draw' }]], undefined, { rng: seq(0, 0) });
  assert.equal(totals(save).available, 30 - SHOP_RULES.drawCost);
  assert.equal(save.purchases[0].source, 'draw');
  assert.equal(save.purchases[0].rarity, 'common');
  assert.equal(events[0].type, 'draw');
  assert.equal(save.shop.totalDraws, 1);
});

test('drawing: rejects when poor', () => {
  assert.equal(reduce(funded(SHOP_RULES.drawCost - 1), { type: 'draw' }, deps()).error, 'insufficient');
});

test('drawing: enforces a daily limit when one is set, and it resets the next day', () => {
  const limited = { ...SHOP, rules: { ...SHOP_RULES, dailyDrawLimit: 3 } };
  const opts = { shop: limited, rng: seq(0, 0) };
  const steps = [[{ type: 'draw' }], [{ type: 'draw' }], [{ type: 'draw' }]];
  const { save } = run(funded(200), steps, undefined, opts);
  assert.equal(reduce(save, { type: 'draw' }, deps(NOW, undefined, opts)).error, 'draw-limit');
  assert.equal(drawInfo(save, limited.rules, NOW, 100).reason, 'limit');
  const tomorrow = at(2026, 12, 21);
  assert.equal(reduce(save, { type: 'draw' }, deps(tomorrow, undefined, opts)).ok, true);
});

test('drawing: a daily limit of 0 means no limit', () => {
  const unlimited = { ...SHOP, rules: { ...SHOP_RULES, dailyDrawLimit: 0 } };
  const opts = { shop: unlimited, rng: seq(0, 0) };
  const steps = Array.from({ length: 8 }, () => [{ type: 'draw' }]);
  const { save } = run(funded(500), steps, undefined, opts);
  assert.equal(save.shop.totalDraws, 8);
  assert.ok(!drawInfo(save, unlimited.rules, NOW, 500).reason);
});

test('drawing: pity guarantees a Rare or better after enough dry pulls', () => {
  const noLimit = { ...SHOP, rules: { ...SHOP_RULES, dailyDrawLimit: 0 } };
  let save = funded(500);
  const dry = SHOP_RULES.pityAfter;
  for (let i = 0; i < dry; i++) {
    const r = reduce(save, { type: 'draw' }, deps(NOW, undefined, { shop: noLimit, rng: seq(0, 0) }));
    assert.equal(r.ok, true);
    assert.equal(r.events[0].pity, false);
    save = r.save;
  }
  assert.equal(save.shop.drySpell, dry);
  const guaranteed = reduce(save, { type: 'draw' }, deps(NOW, undefined, { shop: noLimit, rng: seq(0, 0) }));
  assert.equal(guaranteed.events[0].pity, true);
  assert.equal(guaranteed.events[0].rarity.id, PITY_RARITY);
  assert.equal(guaranteed.save.shop.drySpell, 0);
});

test('redeeming: marks the Vault entry once, and never changes points', () => {
  const bought = run(funded(100), [[{ type: 'buy', id: 'treat-l' }]]).save;
  const before = totals(bought);
  const { save, events } = run(bought, [[{ type: 'redeem', id: 'P1' }]]);
  assert.equal(save.purchases[0].status, 'redeemed');
  assert.ok(save.purchases[0].redeemedAt);
  assert.equal(events[0].type, 'redeemed');
  assert.deepEqual(totals(save), before);
  assert.equal(reduce(save, { type: 'redeem', id: 'P1' }, deps()).error, 'already-redeemed');
  assert.equal(reduce(save, { type: 'redeem', id: 'P9' }, deps()).error, 'unknown-purchase');
});

test('tracker: balances add credits and subtract uses', () => {
  let save = funded(200);
  save = run(save, [[{ type: 'buy', id: 'art-s' }], [{ type: 'buy', id: 'art-m' }], [{ type: 'buy', id: 'treat-s' }]]).save;
  let b = trackerBalances(save, TRACKERS);
  assert.deepEqual(b.art, { added: 15, used: 0, balance: 15 });
  assert.equal(b.treat.balance, 1);
  assert.equal(b.massage.balance, 0);
  save = run(save, [[{ type: 'useCredit', tracker: 'art', amount: 7.5 }], [{ type: 'useCredit', tracker: 'treat', amount: 1 }]]).save;
  b = trackerBalances(save, TRACKERS);
  assert.equal(b.art.balance, 7.5);
  assert.equal(b.art.used, 7.5);
  assert.equal(b.treat.balance, 0);
  assert.equal(validateSave(save).ok, true);
});

test('tracker: rejects bad amounts, overspending and unknown trackers', () => {
  const save = run(funded(100), [[{ type: 'buy', id: 'art-s' }], [{ type: 'buy', id: 'massage-s' }]]).save;
  const use = (tracker, amount) => reduce(save, { type: 'useCredit', tracker, amount }, deps()).error;
  assert.equal(use('art', 5.01), 'invalid-amount');
  assert.equal(use('art', 0), 'invalid-amount');
  assert.equal(use('art', -1), 'invalid-amount');
  assert.equal(use('art', NaN), 'invalid-amount');
  assert.equal(use('art', 1.234), 'invalid-amount');
  assert.equal(use('massage', 2.5), 'invalid-amount');
  assert.equal(use('nope', 1), 'unknown-tracker');
  assert.equal(reduce(save, { type: 'useCredit', tracker: 'art', amount: 5 }, deps()).ok, true);
});

test('tracker: undoing a use puts the amount back, and banked items cannot be sealed', () => {
  let save = run(funded(100), [[{ type: 'buy', id: 'art-s' }]]).save;
  save = run(save, [[{ type: 'useCredit', tracker: 'art', amount: 3 }]]).save;
  assert.equal(save.uses.length, 1);
  save = run(save, [[{ type: 'undoUse', id: save.uses[0].id }]]).save;
  assert.equal(trackerBalances(save, TRACKERS).art.balance, 5);
  assert.equal(reduce(save, { type: 'undoUse', id: 'nope' }, deps()).error, 'unknown-use');
  assert.equal(reduce(save, { type: 'redeem', id: 'P1' }, deps()).error, 'not-redeemable');
});

test('tracker: drawn prizes credit the tracker when they have one', () => {
  // First common prize is c-content ($5 content).
  const { save } = run(funded(30), [[{ type: 'draw' }]], undefined, { rng: seq(0, 0) });
  assert.equal(save.purchases[0].status, 'banked');
  assert.equal(trackerBalances(save, TRACKERS).content.balance, 5);
});

test('tracker data: credits are valid, and amounts format nicely', () => {
  assert.ok(SHOP_ITEMS.some((i) => i.credit) && PRIZES.some((p) => p.credit));
  assert.ok(validateShop({ ...SHOP, items: [{ ...SHOP_ITEMS[0], credit: { tracker: 'nope', amount: 5 } }] }).length > 0);
  const dollars = TRACKERS.find((t) => t.unit === 'dollars');
  assert.equal(formatAmount(dollars, 10), '$10');
  assert.equal(formatAmount(dollars, 7.5), '$7.50');
  assert.equal(formatAmount(TRACKERS.find((t) => t.unit === 'minutes'), 15), '15 min');
  assert.equal(formatAmount(TRACKERS.find((t) => t.unit === 'count'), 3), '3');
});

test('shop state survives validation and migration of older saves', () => {
  const save = funded(20);
  const bought = run(save, [[{ type: 'buy', id: 'art-s' }]]).save;
  assert.equal(validateSave(bought).ok, true);
  const old = createNewSave(NOW);
  delete old.shop;
  assert.deepEqual(migrate(old).shop, { drySpell: 0, totalDraws: 0 });
  assert.deepEqual(migrate(old).uses, []);
  assert.equal(validateSave({ ...bought, purchases: [{ itemId: 1, status: 'purchased' }] }).ok, false);
  assert.equal(validateSave({ ...bought, purchases: [{ itemId: 'x', status: 'weird' }] }).ok, false);
});

test('quest rewards: a credited reward lands on its tracker when the quest is turned in', () => {
  const base = QUESTS.find((q) => q.id === 'intro-01');
  const credited = [{ ...base, reward: { points: 3, description: 'A treat.', credit: { tracker: 'treat', amount: 1 } } }];
  const save = complete(registered(), 'intro-01', NOW, credited);
  assert.equal(save.purchases.length, 1);
  assert.equal(save.purchases[0].status, 'banked');
  assert.equal(save.purchases[0].source, 'quest');
  assert.equal(save.purchases[0].cost, 0);
  assert.deepEqual(save.purchases[0].credit, { tracker: 'treat', amount: 1 });
  assert.equal(trackerBalances(save, TRACKERS).treat.balance, 1);
  assert.equal(totals(save).available, totals(save).earned);
  assert.equal(validateSave(save).ok, true);
});

test('quest rewards: a vault reward waits in the Vault, and a plain reward adds nothing', () => {
  const base = QUESTS.find((q) => q.id === 'intro-01');
  const vaulted = [{ ...base, reward: { points: 3, description: 'A big surprise.', vault: true, details: 'Pick one of two.' } }];
  const save = complete(registered(), 'intro-01', NOW, vaulted);
  assert.equal(save.purchases[0].status, 'purchased');
  assert.equal(save.purchases[0].title, 'A big surprise.');
  assert.equal(save.purchases[0].description, 'Pick one of two.');
  const food = QUESTS.find((q) => q.id === 'food-05');
  assert.equal(food.reward.vault, true);
  assert.ok(food.reward.details);
  const plain = [{ ...base, reward: { points: 3, description: 'Just a thank you.' } }];
  assert.equal(complete(registered(), 'intro-01', NOW, plain).purchases.length, 0);
});

test('quest rewards: a credit for an unknown tracker adds nothing', () => {
  const base = QUESTS.find((q) => q.id === 'intro-01');
  const odd = [{ ...base, reward: { points: 3, description: 'Odd.', credit: { tracker: 'nope', amount: 1 } } }];
  assert.equal(complete(registered(), 'intro-01', NOW, odd).purchases.length, 0);
});

test('quest rewards: quest data credits valid trackers', () => {
  assert.ok(QUESTS.some((q) => q.reward.credit) && QUESTS.some((q) => q.reward.vault));
  assert.deepEqual(validateQuests(QUESTS, TRACKERS).errors, []);
  const bad = [{ ...QUESTS[0], reward: { points: 3, description: 'x', credit: { tracker: 'nope', amount: 1 } } }];
  assert.ok(validateQuests(bad, TRACKERS).errors.length > 0);
});
