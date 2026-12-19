import { createNewSave, reduce } from '../js/state.js';
import { QUESTS } from '../data/quests.js';
import { RANKS } from '../data/ranks.js';
import { SHOP } from '../data/shop.js';

export const NOW = new Date(2026, 11, 20, 12, 0, 0); // 20 Dec 2026, local

export function at(y, m, d, hh = 12, mm = 0) {
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export function deps(now = NOW, quests = QUESTS, extra = {}) {
  return { quests, ranks: RANKS, shop: SHOP, now, ...extra };
}

export function registered(now = NOW) {
  const r = reduce(createNewSave(now), { type: 'register', name: 'Test', party: 'Duo' }, deps(now));
  return r.save;
}

// Runs actions in order, each at its own time. Throws if one fails unexpectedly.
export function run(save, steps, quests = QUESTS, extra = {}) {
  let current = save;
  const events = [];
  for (const [action, when = NOW] of steps) {
    const r = reduce(current, action, deps(when, quests, extra));
    if (!r.ok) throw new Error(`${JSON.stringify(action)} failed: ${r.error}`);
    current = r.save;
    events.push(...r.events);
  }
  return { save: current, events };
}

// Accept then turn in a quest.
export function complete(save, id, when = NOW, quests = QUESTS) {
  return run(save, [[{ type: 'accept', id }, when], [{ type: 'turnIn', id }, when]], quests).save;
}
