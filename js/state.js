// Save data, actions (pure reducer) and the persistence Store.
// The reducer never touches the DOM or storage, so it can be tested in Node.

import { addLedger, totals } from './ledger.js';
import { getRank } from './ranks.js';
import { findQuest, isVisibleOnBoard, getContext, newlyUnlocked, repeatInfo, turnInBlock } from './quests.js';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'sqs.save';
export const NAME_MAX = 24;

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
  }
  return { ok: true, error: null };
}

// Fills in fields added by newer app versions so old saves keep working.
export function migrate(save) {
  const next = structuredClone(save);
  next.flags = { introCompleted: false, seenQuestIds: [], seasonalSeen: {}, installTipSeen: false, ...(next.flags ?? {}) };
  next.settings = { ...DEFAULT_SETTINGS, ...(next.settings ?? {}) };
  next.purchases = Array.isArray(next.purchases) ? next.purchases : [];
  next.version = SAVE_VERSION;
  return next;
}

function fail(error, message, extra = {}) {
  return { ok: false, error, message, ...extra };
}

function cleanName(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Applies one action to a save. Returns { ok, save, events } or { ok: false, error, message }.
 * deps: { quests, ranks, now: Date }
 */
export function reduce(save, action, deps) {
  const { quests, ranks, now } = deps;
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
      const rankAfter = getRank(totals(next).earned, ranks);
      const unlocked = newlyUnlocked(quests, save, next, now).map((q) => q.id);
      events.push({ type: 'questCompleted', id: quest.id, points: quest.reward.points, repeat: false, unlocked, rankBefore, rankAfter });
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
 * deps: { storage, quests, ranks, now: () => Date, key }
 */
export class Store {
  constructor({ storage = null, quests, ranks, now = () => new Date(), key = SAVE_KEY }) {
    this.storage = storage;
    this.quests = quests;
    this.ranks = ranks;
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
    const result = reduce(this.save, action, { quests: this.quests, ranks: this.ranks, now: this.clock() });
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
