// Save data, actions (pure reducer) and the persistence Store.
// The reducer never touches the DOM or storage, so it can be tested in Node.

import { addLedger, totals } from './ledger.js';
import { getRank } from './ranks.js';
import { findQuest, isVisibleOnBoard, getContext, newlyUnlocked, repeatInfo, turnInBlock } from './quests.js';
import { rollPrize, isPityRarity, itemInfo, drawInfo, creditFor, trackerBalances, useError } from './shop.js';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'sqs.save';
export const NAME_MAX = 24;
export const AWARD_MAX = 500;
export const AWARD_NOTE_MAX = 80;

export const DEFAULT_SETTINGS = { textSpeed: 'normal', reducedMotion: false };

export function createNewSave(now = new Date()) {
  return {
    version: SAVE_VERSION,
    createdAt: now.toISOString(),
    adventurer: null,
    flags: { introCompleted: false, seenQuestIds: [], seasonalSeen: {}, installTipSeen: false },
    quests: {},
    ledger: [],
    purchases: [],
    uses: [],
    shop: { drySpell: 0, totalDraws: 0 },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function isRegistered(save) {
  return !!(save && save.adventurer && save.adventurer.name);
}

// Structural check used for loading and importing saves. Returns { ok, error }.
export function validateSave(obj) {
  const bad = (error) => ({ ok: false, error });
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return bad('Save is not an object');
  if (!Number.isInteger(obj.version) || obj.version < 1) return bad('Save has no valid version');
  if (obj.version > SAVE_VERSION) return bad('Save is from a newer version of the app');
  if (obj.adventurer != null) {
    const a = obj.adventurer;
    if (typeof a !== 'object' || typeof a.name !== 'string' || typeof a.party !== 'string') return bad('Adventurer data is invalid');
  }
  if (!obj.quests || typeof obj.quests !== 'object' || Array.isArray(obj.quests)) return bad('Quest data is invalid');
  for (const [id, entry] of Object.entries(obj.quests)) {
    if (!entry || !['active', 'completed'].includes(entry.status)) return bad(`Quest "${id}" has an invalid status`);
    if (!Array.isArray(entry.completions)) return bad(`Quest "${id}" has invalid completions`);
    if (typeof entry.acceptedAt !== 'string') return bad(`Quest "${id}" has no accept time`);
  }
  if (!Array.isArray(obj.ledger)) return bad('Ledger is invalid');
  for (const entry of obj.ledger) {
    if (!entry || !['earn', 'spend'].includes(entry.type)) return bad('Ledger entry has an invalid type');
    if (!Number.isFinite(entry.amount) || entry.amount < 0) return bad('Ledger entry has an invalid amount');
    if (entry.note != null && typeof entry.note !== 'string') return bad('Ledger entry has an invalid note');
  }
  if (obj.purchases != null) {
    if (!Array.isArray(obj.purchases)) return bad('Purchases are invalid');
    for (const p of obj.purchases) {
      if (!p || typeof p.itemId !== 'string' || !['purchased', 'redeemed', 'banked'].includes(p.status)) return bad('A purchase is invalid');
      if (p.credit != null && (typeof p.credit.tracker !== 'string' || !(p.credit.amount > 0))) return bad('A purchase credit is invalid');
    }
  }
  if (obj.uses != null) {
    if (!Array.isArray(obj.uses)) return bad('Tracker uses are invalid');
    for (const u of obj.uses) {
      if (!u || typeof u.tracker !== 'string' || !(u.amount > 0)) return bad('A tracker use is invalid');
    }
  }
  return { ok: true, error: null };
}

// Fills in fields added by newer app versions so old saves keep working.
export function migrate(save) {
  const next = structuredClone(save);
  next.flags = { introCompleted: false, seenQuestIds: [], seasonalSeen: {}, installTipSeen: false, ...(next.flags ?? {}) };
  next.settings = { ...DEFAULT_SETTINGS, ...(next.settings ?? {}) };
  next.purchases = Array.isArray(next.purchases) ? next.purchases : [];
  next.uses = Array.isArray(next.uses) ? next.uses : [];
  next.shop = { drySpell: 0, totalDraws: 0, ...(next.shop ?? {}) };
  next.version = SAVE_VERSION;
  return next;
}

function fail(error, message, extra = {}) {
  return { ok: false, error, message, ...extra };
}

// A Vault entry (or, when it has a credit, an amount banked on a tracker). Title and description are
// copied so old purchases survive later edits to shop data.
function makePurchase(save, fields, credit = null) {
  return {
    id: `P${save.purchases.length + 1}`,
    status: credit ? 'banked' : 'purchased',
    redeemedAt: null,
    ...(credit ? { credit } : {}),
    ...fields,
  };
}

// Turning in a quest can add its reward to the Rewards tab: an amount on a tracker (`reward.credit`) or
// a one-off Vault item (`reward.vault`). Returns the new purchase, or null when the reward has neither.
function grantQuestReward(save, quest, shop, at) {
  const reward = quest.reward;
  const credit = reward.credit ? creditFor(shop ?? {}, reward) : null;
  if (!credit && !reward.vault) return null;
  const purchase = makePurchase(save, {
    itemId: `quest:${quest.id}`, source: 'quest', title: reward.description, description: reward.details ?? `Reward for "${quest.title}".`, cost: 0, at,
  }, credit);
  save.purchases.push(purchase);
  return purchase;
}

function cleanName(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Applies one action to a save. Returns { ok, save, events } or { ok: false, error, message }.
 * deps: { quests, ranks, now: Date, shop?: { items, prizes, rarities, pityRarity, rules }, rng?: () => number }
 */
export function reduce(save, action, deps) {
  const { quests, ranks, now, shop, rng = Math.random } = deps;
  const next = structuredClone(save);
  const events = [];
  const at = now.toISOString();

  switch (action.type) {
    case 'register': {
      const name = cleanName(action.name);
      const party = cleanName(action.party);
      if (!name) return fail('invalid-name', 'An adventurer needs a name.');
      if (!party) return fail('invalid-party', 'A party needs a name.');
      if (name.length > NAME_MAX || party.length > NAME_MAX) return fail('too-long', `Names can be at most ${NAME_MAX} characters.`);
      next.adventurer = {
        name,
        party,
        cls: cleanName(action.cls).slice(0, NAME_MAX),
        avatar: cleanName(action.avatar).slice(0, 8),
        motto: cleanName(action.motto).slice(0, 80),
        registeredAt: at,
      };
      events.push({ type: 'registered' });
      break;
    }

    case 'accept': {
      const quest = findQuest(quests, action.id);
      if (!quest) return fail('unknown-quest', 'That quest does not exist.');
      if (!isVisibleOnBoard(quest, save, now)) return fail('not-available', 'That quest is not on the board.');
      next.quests[quest.id] = { status: 'active', acceptedAt: at, completions: [] };
      events.push({ type: 'questAccepted', id: quest.id });
      break;
    }

    case 'abandon': {
      const entry = next.quests[action.id];
      if (!entry || entry.status !== 'active') return fail('not-active', 'That quest is not active.');
      delete next.quests[action.id];
      events.push({ type: 'questAbandoned', id: action.id });
      break;
    }

    case 'turnIn': {
      const quest = findQuest(quests, action.id);
      const entry = next.quests[action.id];
      if (!quest || !entry || entry.status !== 'active') return fail('not-active', 'That quest is not active.');
      const block = turnInBlock(quest, entry, now);
      if (block) return fail('too-early', 'It is too early to turn this quest in.', { readyAt: block.readyAt, remainingMs: block.remainingMs });
      const rankBefore = getRank(totals(save).earned, ranks);
      entry.status = 'completed';
      entry.completions.push(at);
      addLedger(next, { type: 'earn', amount: quest.reward.points, source: `quest:${quest.id}`, at });
      const granted = grantQuestReward(next, quest, shop, at);
      const rankAfter = getRank(totals(next).earned, ranks);
      const unlocked = newlyUnlocked(quests, save, next, now).map((q) => q.id);
      events.push({ type: 'questCompleted', id: quest.id, points: quest.reward.points, repeat: false, unlocked, rankBefore, rankAfter, granted });
      if (rankBefore.id !== rankAfter.id) events.push({ type: 'rankUp', from: rankBefore, to: rankAfter });
      break;
    }

    case 'repeat': {
      const quest = findQuest(quests, action.id);
      const entry = next.quests[action.id];
      if (!quest || !entry) return fail('not-completed', 'That quest has not been completed yet.');
      const info = repeatInfo(quest, entry, now);
      if (!info.available) return fail('cannot-repeat', 'That quest cannot be repeated right now.', { reason: info.reason, nextAt: info.nextAt });
      const rankBefore = getRank(totals(save).earned, ranks);
      entry.completions.push(at);
      addLedger(next, { type: 'earn', amount: quest.repeat.points, source: `repeat:${quest.id}`, at });
      const rankAfter = getRank(totals(next).earned, ranks);
      const unlocked = newlyUnlocked(quests, save, next, now).map((q) => q.id);
      events.push({ type: 'questCompleted', id: quest.id, points: quest.repeat.points, repeat: true, unlocked, rankBefore, rankAfter });
      if (rankBefore.id !== rankAfter.id) events.push({ type: 'rankUp', from: rankBefore, to: rankAfter });
      break;
    }

    // The Guild Master grants points for something outside the quest board.
    case 'award': {
      const amount = action.amount;
      const note = cleanName(action.note);
      if (!Number.isInteger(amount) || amount < 1 || amount > AWARD_MAX) return fail('invalid-amount', `An award must be a whole number from 1 to ${AWARD_MAX}.`);
      if (!note) return fail('invalid-note', 'Say what the award is for.');
      if (note.length > AWARD_NOTE_MAX) return fail('too-long', `The note can be at most ${AWARD_NOTE_MAX} characters.`);
      const rankBefore = getRank(totals(save).earned, ranks);
      addLedger(next, { type: 'earn', amount, source: 'award', at, note });
      const rankAfter = getRank(totals(next).earned, ranks);
      events.push({ type: 'pointsAwarded', amount, note, rankBefore, rankAfter });
      if (rankBefore.id !== rankAfter.id) events.push({ type: 'rankUp', from: rankBefore, to: rankAfter });
      break;
    }

    case 'buy': {
      const item = shop?.items.find((i) => i.id === action.id);
      if (!item) return fail('unknown-item', 'That item is not for sale.');
      const info = itemInfo(item, save, totals(save).available);
      if (info.soldOut) return fail('sold-out', 'Dolgrim is all out of that one.');
      if (!info.affordable) return fail('insufficient', 'Not enough Available points.');
      const purchase = makePurchase(next, { itemId: item.id, source: 'shop', title: item.title, description: item.description, cost: item.cost, at }, creditFor(shop, item));
      next.purchases.push(purchase);
      addLedger(next, { type: 'spend', amount: item.cost, source: `shop:${item.id}`, at });
      events.push({ type: 'purchase', purchase });
      break;
    }

    case 'draw': {
      if (!shop) return fail('unknown-item', 'The bag is not available.');
      const info = drawInfo(save, shop.rules, now, totals(save).available);
      if (info.reason === 'limit') return fail('draw-limit', 'Dolgrim says that is enough pulls for one day.');
      if (info.reason === 'insufficient') return fail('insufficient', 'Not enough Available points.');
      const state = next.shop ?? { drySpell: 0, totalDraws: 0 };
      const guaranteed = state.drySpell >= shop.rules.pityAfter;
      const prize = rollPrize(shop, rng, { guaranteed });
      const rarity = shop.rarities.find((r) => r.id === prize.rarity);
      const purchase = makePurchase(next, {
        itemId: prize.id, source: 'draw', rarity: prize.rarity, title: prize.title, description: prize.description, cost: shop.rules.drawCost, at,
      }, creditFor(shop, prize));
      next.purchases.push(purchase);
      state.drySpell = isPityRarity(shop, prize.rarity) ? 0 : state.drySpell + 1;
      state.totalDraws += 1;
      next.shop = state;
      addLedger(next, { type: 'spend', amount: shop.rules.drawCost, source: `draw:${prize.id}`, at });
      events.push({ type: 'draw', purchase, rarity, pity: guaranteed });
      break;
    }

    case 'redeem': {
      const purchase = next.purchases.find((p) => p.id === action.id);
      if (!purchase) return fail('unknown-purchase', 'That item is not in the Vault.');
      if (purchase.status === 'redeemed') return fail('already-redeemed', 'That item has already been redeemed.');
      if (purchase.status === 'banked') return fail('not-redeemable', 'That reward is on the Tracker. Use it from there.');
      purchase.status = 'redeemed';
      purchase.redeemedAt = at;
      events.push({ type: 'redeemed', purchase });
      break;
    }

    // Honor system: takes an amount off a tracker balance with no Guild Master seal.
    case 'useCredit': {
      const tracker = shop?.trackers?.find((t) => t.id === action.tracker);
      if (!tracker) return fail('unknown-tracker', 'That tracker does not exist.');
      const balance = trackerBalances(save, shop.trackers)[tracker.id].balance;
      const problem = useError(tracker, action.amount, balance);
      if (problem) return fail('invalid-amount', problem);
      next.uses = next.uses ?? [];
      const use = { id: `U${now.getTime()}-${next.uses.length}`, tracker: tracker.id, amount: action.amount, at };
      next.uses.push(use);
      events.push({ type: 'creditUsed', use });
      break;
    }

    case 'undoUse': {
      next.uses = next.uses ?? [];
      const index = next.uses.findIndex((u) => u.id === action.id);
      if (index === -1) return fail('unknown-use', 'That entry was not found.');
      const [use] = next.uses.splice(index, 1);
      events.push({ type: 'useUndone', use });
      break;
    }

    case 'markSeen': {
      const seen = new Set(next.flags.seenQuestIds);
      for (const id of action.ids) seen.add(id);
      next.flags.seenQuestIds = [...seen];
      break;
    }

    case 'setFlag':
      next.flags[action.key] = action.value;
      break;

    case 'markSeasonalSeen':
      next.flags.seasonalSeen = { ...next.flags.seasonalSeen, [action.key]: true };
      break;

    case 'setSetting':
      next.settings[action.key] = action.value;
      break;

    // Dev panel only: grants a ledger entry without a quest.
    case 'devGrant': {
      addLedger(next, { type: 'earn', amount: action.amount, source: 'dev', at });
      break;
    }

    default:
      return fail('unknown-action', `Unknown action "${action.type}".`);
  }

  return { ok: true, save: next, events };
}

/**
 * Holds the current save and persists it. Storage is injected so tests can use a fake.
 * deps: { storage, quests, ranks, shop, rng, now: () => Date, key }
 */
export class Store {
  constructor({ storage = null, quests, ranks, shop = null, rng = Math.random, now = () => new Date(), key = SAVE_KEY }) {
    this.storage = storage;
    this.quests = quests;
    this.ranks = ranks;
    this.shop = shop;
    this.rng = rng;
    this.clock = now;
    this.key = key;
    this.save = createNewSave(now());
    this.listeners = new Set();
    this.storageOk = !!storage;
    this.corruptRaw = null;
  }

  // Returns 'new', 'loaded', 'corrupt' or 'unavailable'.
  load() {
    if (!this.storage) {
      this.storageOk = false;
      this.save = createNewSave(this.clock());
      return 'unavailable';
    }
    let raw;
    try {
      raw = this.storage.getItem(this.key);
    } catch {
      this.storageOk = false;
      this.save = createNewSave(this.clock());
      return 'unavailable';
    }
    if (raw == null) {
      this.save = createNewSave(this.clock());
      return 'new';
    }
    try {
      const parsed = JSON.parse(raw);
      const check = validateSave(parsed);
      if (!check.ok) throw new Error(check.error);
      this.save = migrate(parsed);
      return 'loaded';
    } catch {
      // Keep the raw text so the user can recover it; never overwrite silently.
      this.corruptRaw = raw;
      this.save = createNewSave(this.clock());
      return 'corrupt';
    }
  }

  persist() {
    if (!this.storage || this.corruptRaw != null) return false;
    try {
      this.storage.setItem(this.key, JSON.stringify(this.save));
      this.storageOk = true;
      return true;
    } catch {
      this.storageOk = false;
      return false;
    }
  }

  dispatch(action) {
    const result = reduce(this.save, action, { quests: this.quests, ranks: this.ranks, shop: this.shop, rng: this.rng, now: this.clock() });
    if (result.ok) {
      this.save = result.save;
      this.persist();
      for (const listener of this.listeners) listener(result.events, this.save);
    }
    return result;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // Used by Save Scroll import and "start fresh" after a corrupt load.
  replace(save) {
    this.corruptRaw = null;
    this.save = migrate(save);
    this.persist();
    for (const listener of this.listeners) listener([{ type: 'replaced' }], this.save);
  }

  reset() {
    this.corruptRaw = null;
    this.save = createNewSave(this.clock());
    if (this.storage) {
      try {
        this.storage.removeItem(this.key);
      } catch {
        this.storageOk = false;
      }
    }
    for (const listener of this.listeners) listener([{ type: 'replaced' }], this.save);
  }

  get totals() {
    return totals(this.save);
  }

  get context() {
    return getContext(this.save);
  }
}
