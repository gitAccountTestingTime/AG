import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS } from '../data/quests.js';
import { RANKS } from '../data/ranks.js';
import { reduce, Store, createNewSave, validateSave, migrate, SAVE_KEY } from '../js/state.js';
import { totals } from '../js/ledger.js';
import { encodeSave, decodeSave, summarizeSave } from '../js/saveScroll.js';
import { at, deps, registered, run, complete, NOW } from './helpers.js';

const act = (save, action, when = NOW) => reduce(save, action, deps(when));

test('register: validates and trims names', () => {
  const s = createNewSave(NOW);
  assert.equal(act(s, { type: 'register', name: '  ', party: 'x' }).error, 'invalid-name');
  assert.equal(act(s, { type: 'register', name: 'x', party: '' }).error, 'invalid-party');
  assert.equal(act(s, { type: 'register', name: 'x'.repeat(40), party: 'p' }).error, 'too-long');
  const ok = act(s, { type: 'register', name: '  Ada   Lovelace ', party: 'Duo', cls: 'Bard' });
  assert.equal(ok.save.adventurer.name, 'Ada Lovelace');
  assert.equal(ok.save.adventurer.cls, 'Bard');
});

test('reducer does not mutate its input', () => {
  const s = registered();
  const copy = structuredClone(s);
  act(s, { type: 'accept', id: 'intro-01' });
  assert.deepEqual(s, copy);
});

test('accept: unknown, hidden, and double accept are rejected', () => {
  const s = registered();
  assert.equal(act(s, { type: 'accept', id: 'nope' }).error, 'unknown-quest');
  assert.equal(act(s, { type: 'accept', id: 'food-05' }).error, 'not-available');
  const accepted = act(s, { type: 'accept', id: 'intro-01' }).save;
  assert.equal(act(accepted, { type: 'accept', id: 'intro-01' }).error, 'not-available');
});

test('abandon returns a quest to the board', () => {
  const s = act(registered(), { type: 'accept', id: 'intro-01' }).save;
  const r = act(s, { type: 'abandon', id: 'intro-01' });
  assert.equal(r.save.quests['intro-01'], undefined);
  assert.equal(act(r.save, { type: 'abandon', id: 'intro-01' }).error, 'not-active');
});

test('turn in: awards points via ledger, emits events, and cannot be double-claimed', () => {
  const s = act(registered(), { type: 'accept', id: 'intro-01' }).save;
  const r = act(s, { type: 'turnIn', id: 'intro-01' });
  assert.equal(r.ok, true);
  assert.equal(totals(r.save).earned, 3);
  const ev = r.events.find((e) => e.type === 'questCompleted');
  assert.equal(ev.points, 3);
  assert.ok(ev.unlocked.includes('food-01'));
  assert.equal(act(r.save, { type: 'turnIn', id: 'intro-01' }).error, 'not-active');
  assert.equal(totals(r.save).earned, 3);
});

test('turn in without accepting is rejected', () => {
  assert.equal(act(registered(), { type: 'turnIn', id: 'intro-01' }).error, 'not-active');
});

test('rank up event fires exactly when a threshold is crossed', () => {
  let s = complete(registered(), 'intro-01'); // 3
  s = complete(s, 'food-01'); // 7
  s = complete(s, 'art-01'); // 12
  const r = run(s, [[{ type: 'accept', id: 'trek-01' }], [{ type: 'turnIn', id: 'trek-01' }]]); // 16
  const up = r.events.find((e) => e.type === 'rankUp');
  assert.equal(up.from.id, 'copper');
  assert.equal(up.to.id, 'iron');
  const none = run(r.save, [[{ type: 'accept', id: 'food-02' }], [{ type: 'turnIn', id: 'food-02' }]]);
  assert.equal(none.events.some((e) => e.type === 'rankUp'), false);
});

test('point-gated quests unlock when the threshold is crossed', () => {
  let s = complete(registered(), 'intro-01');
  s = complete(s, 'food-01');
  s = complete(s, 'art-01');
  const r = run(s, [[{ type: 'accept', id: 'trek-01' }], [{ type: 'turnIn', id: 'trek-01' }]]);
  const ev = r.events.find((e) => e.type === 'questCompleted');
  assert.ok(ev.unlocked.includes('side-04'), 'Iron-gated quest unlocks at 15+ points');
  assert.ok(!ev.unlocked.includes('side-05'), 'Bronze-gated quest stays locked at 16 points');
});

test('enforced duration blocks early turn in', () => {
  const quests = [{
    id: 'long', path: 'side', title: 't', description: 'd', reward: { points: 2, description: 'r' },
    duration: { days: 3, enforce: true },
  }];
  const s = registered();
  const accepted = reduce(s, { type: 'accept', id: 'long' }, { quests, ranks: RANKS, now: at(2026, 12, 20) }).save;
  const early = reduce(accepted, { type: 'turnIn', id: 'long' }, { quests, ranks: RANKS, now: at(2026, 12, 21) });
  assert.equal(early.error, 'too-early');
  assert.ok(early.remainingMs > 0);
  const ok = reduce(accepted, { type: 'turnIn', id: 'long' }, { quests, ranks: RANKS, now: at(2026, 12, 23) });
  assert.equal(ok.ok, true);
});

test('repeat quests: cooldown, points, history', () => {
  const day1 = at(2026, 12, 20);
  let s = complete(registered(), 'intro-01', day1);
  s = complete(s, 'side-01', day1); // 3 points
  s = act(s, { type: 'devGrant', amount: 4 }, day1).save; // reach the 7-point gate for side-02
  assert.equal(totals(s).earned, 10);
  assert.equal(reduce(s, { type: 'repeat', id: 'side-01' }, deps(day1)).error, 'cannot-repeat');
  const day2 = at(2026, 12, 21, 13);
  const r = reduce(s, { type: 'repeat', id: 'side-01' }, deps(day2));
  assert.equal(r.ok, true);
  assert.equal(totals(r.save).earned, 11);
  assert.equal(r.save.quests['side-01'].completions.length, 2);
  assert.equal(r.events[0].repeat, true);
  // side-02 has no cooldown
  const s2 = complete(s, 'side-02', day1);
  const r2 = reduce(s2, { type: 'repeat', id: 'side-02' }, deps(day1));
  assert.equal(r2.ok, true);
  // non-repeatable quest
  assert.equal(reduce(s, { type: 'repeat', id: 'intro-01' }, deps(day2)).error, 'cannot-repeat');
  assert.equal(reduce(s, { type: 'repeat', id: 'food-01' }, deps(day2)).error, 'not-completed');
});

test('seasonal quests appear only inside their window', () => {
  const s = complete(registered(), 'intro-01', at(2026, 12, 20));
  assert.equal(act(s, { type: 'accept', id: 'xmas-01' }, at(2026, 12, 23)).error, 'not-available');
  assert.equal(act(s, { type: 'accept', id: 'xmas-01' }, at(2026, 12, 24)).ok, true);
  assert.equal(act(s, { type: 'accept', id: 'xmas-01' }, at(2027, 1, 12)).error, 'not-available');
  assert.equal(act(s, { type: 'accept', id: 'bday-01' }, at(2027, 1, 9)).error, 'not-available');
  assert.equal(act(s, { type: 'accept', id: 'bday-01' }, at(2027, 1, 10)).ok, true);
});

test('markSeen / flags / settings', () => {
  let s = registered();
  s = act(s, { type: 'markSeen', ids: ['a', 'b'] }).save;
  s = act(s, { type: 'markSeen', ids: ['b', 'c'] }).save;
  assert.deepEqual(s.flags.seenQuestIds.sort(), ['a', 'b', 'c']);
  s = act(s, { type: 'setFlag', key: 'introCompleted', value: true }).save;
  assert.equal(s.flags.introCompleted, true);
  s = act(s, { type: 'setSetting', key: 'textSpeed', value: 'fast' }).save;
  assert.equal(s.settings.textSpeed, 'fast');
  s = act(s, { type: 'markSeasonalSeen', key: 'xmas-2026' }).save;
  assert.equal(s.flags.seasonalSeen['xmas-2026'], true);
  assert.equal(act(s, { type: 'bogus' }).error, 'unknown-action');
});

// --- Store ---------------------------------------------------------------

class FakeStorage {
  constructor(initial = {}, { failWrites = false, failReads = false } = {}) {
    this.data = { ...initial };
    this.failWrites = failWrites;
    this.failReads = failReads;
  }
  getItem(k) { if (this.failReads) throw new Error('denied'); return k in this.data ? this.data[k] : null; }
  setItem(k, v) { if (this.failWrites) throw new Error('quota'); this.data[k] = String(v); }
  removeItem(k) { delete this.data[k]; }
}

const mkStore = (storage) => new Store({ storage, quests: QUESTS, ranks: RANKS, now: () => NOW });

test('Store: new save, persists, and loads again', () => {
  const storage = new FakeStorage();
  const store = mkStore(storage);
  assert.equal(store.load(), 'new');
  store.dispatch({ type: 'register', name: 'A', party: 'B' });
  store.dispatch({ type: 'accept', id: 'intro-01' });
  assert.ok(storage.data[SAVE_KEY]);
  const again = mkStore(storage);
  assert.equal(again.load(), 'loaded');
  assert.equal(again.save.adventurer.name, 'A');
  assert.equal(again.save.quests['intro-01'].status, 'active');
});

test('Store: notifies subscribers with events', () => {
  const store = mkStore(new FakeStorage());
  store.load();
  const seen = [];
  const off = store.subscribe((events) => seen.push(...events.map((e) => e.type)));
  store.dispatch({ type: 'register', name: 'A', party: 'B' });
  off();
  store.dispatch({ type: 'markSeen', ids: ['x'] });
  assert.deepEqual(seen, ['registered']);
});

test('Store: corrupt save is detected and never overwritten', () => {
  const storage = new FakeStorage({ [SAVE_KEY]: '{not json' });
  const store = mkStore(storage);
  assert.equal(store.load(), 'corrupt');
  assert.equal(store.corruptRaw, '{not json');
  store.dispatch({ type: 'register', name: 'A', party: 'B' });
  assert.equal(storage.data[SAVE_KEY], '{not json');
  store.reset();
  assert.equal(storage.data[SAVE_KEY], undefined);
});

test('Store: structurally invalid save counts as corrupt', () => {
  const storage = new FakeStorage({ [SAVE_KEY]: JSON.stringify({ version: 1, quests: { x: { status: 'bogus' } }, ledger: [] }) });
  assert.equal(mkStore(storage).load(), 'corrupt');
});

test('Store: unavailable storage still works in memory', () => {
  const none = mkStore(null);
  assert.equal(none.load(), 'unavailable');
  assert.equal(none.dispatch({ type: 'register', name: 'A', party: 'B' }).ok, true);
  const blocked = mkStore(new FakeStorage({}, { failReads: true }));
  assert.equal(blocked.load(), 'unavailable');
});

test('Store: write failure flips storageOk but keeps state', () => {
  const store = mkStore(new FakeStorage({}, { failWrites: true }));
  store.load();
  assert.equal(store.dispatch({ type: 'register', name: 'A', party: 'B' }).ok, true);
  assert.equal(store.storageOk, false);
  assert.equal(store.save.adventurer.name, 'A');
});

test('Store: failed actions leave state and storage untouched', () => {
  const storage = new FakeStorage();
  const store = mkStore(storage);
  store.load();
  const r = store.dispatch({ type: 'accept', id: 'nope' });
  assert.equal(r.ok, false);
  assert.equal(storage.data[SAVE_KEY], undefined);
});

test('migrate fills missing fields from older saves', () => {
  const old = { version: 1, adventurer: null, quests: {}, ledger: [] };
  const m = migrate(old);
  assert.deepEqual(m.flags.seenQuestIds, []);
  assert.equal(m.settings.textSpeed, 'normal');
  assert.deepEqual(m.purchases, []);
});

test('validateSave rejects bad shapes', () => {
  assert.equal(validateSave(null).ok, false);
  assert.equal(validateSave({ version: 99, quests: {}, ledger: [] }).ok, false);
  assert.equal(validateSave({ version: 1, quests: {}, ledger: [{ type: 'earn', amount: -1 }] }).ok, false);
  assert.equal(validateSave({ version: 1, quests: {}, ledger: [] }).ok, true);
});

// --- Save Scroll ---------------------------------------------------------

test('Save Scroll: round trip including Unicode', () => {
  let s = registered();
  s = act(s, { type: 'register', name: 'ZoÃ« âœ¨', party: 'Duo ðŸ‰' }).save;
  s = complete(s, 'intro-01');
  const scroll = encodeSave(s);
  assert.match(scroll, /^SQS1:[A-Za-z0-9+/=]+:[0-9a-f]{8}$/);
  const back = decodeSave(scroll);
  assert.equal(back.ok, true);
  assert.deepEqual(back.save, migrate(s));
  assert.equal(back.save.adventurer.name, 'ZoÃ« âœ¨');
});

test('Save Scroll: tolerates whitespace and line wrapping', () => {
  const scroll = encodeSave(registered());
  const wrapped = scroll.replace(/(.{20})/g, '$1\n  ');
  assert.equal(decodeSave(wrapped).ok, true);
});

test('Save Scroll: rejects tampering, truncation, and junk', () => {
  const scroll = encodeSave(complete(registered(), 'intro-01'));
  const [p, body, sum] = scroll.split(':');
  const flipped = body.slice(0, 10) + (body[10] === 'A' ? 'B' : 'A') + body.slice(11);
  assert.equal(decodeSave(`${p}:${flipped}:${sum}`).ok, false);
  assert.equal(decodeSave(scroll.slice(0, -3)).ok, false);
  assert.equal(decodeSave('hello').ok, false);
  assert.equal(decodeSave('').ok, false);
  assert.equal(decodeSave(null).ok, false);
  assert.equal(decodeSave(`${p}:!!!notbase64!!!:${sum}`).ok, false);
});

test('Save Scroll: valid checksum but invalid structure is rejected', () => {
  const evil = { version: 1, quests: { a: { status: 'hacked' } }, ledger: [] };
  const scroll = encodeSave(evil);
  const r = decodeSave(scroll);
  assert.equal(r.ok, false);
  assert.match(r.error, /not valid/);
});

test('summarizeSave describes a save for the import preview', () => {
  const s = complete(registered(), 'intro-01');
  const sum = summarizeSave(s, RANKS);
  assert.deepEqual(sum, { name: 'Test', party: 'Duo', rank: 'Copper', earned: 3, completed: 1 });
});

test('award: adds earned points with a note, validates input, and can trigger a rank up', () => {
  const s = registered();
  const rankUpAt = RANKS[1].min;
  const ok = act(s, { type: 'award', amount: 5, note: '  Cooked   dinner ' });
  assert.equal(ok.ok, true);
  assert.equal(totals(ok.save).earned, 5);
  assert.equal(totals(ok.save).available, 5);
  const entry = ok.save.ledger.at(-1);
  assert.deepEqual([entry.type, entry.source, entry.note], ['earn', 'award', 'Cooked dinner']);
  assert.equal(ok.events.find((e) => e.type === 'pointsAwarded').amount, 5);
  assert.equal(validateSave(ok.save).ok, true);

  assert.equal(act(s, { type: 'award', amount: 0, note: 'x' }).error, 'invalid-amount');
  assert.equal(act(s, { type: 'award', amount: -3, note: 'x' }).error, 'invalid-amount');
  assert.equal(act(s, { type: 'award', amount: 2.5, note: 'x' }).error, 'invalid-amount');
  assert.equal(act(s, { type: 'award', amount: 100000, note: 'x' }).error, 'invalid-amount');
  assert.equal(act(s, { type: 'award', amount: '5', note: 'x' }).error, 'invalid-amount');
  assert.equal(act(s, { type: 'award', amount: 5, note: '   ' }).error, 'invalid-note');
  assert.equal(act(s, { type: 'award', amount: 5, note: 'x'.repeat(200) }).error, 'too-long');
  assert.equal(totals(s).earned, 0);

  const ranked = act(s, { type: 'award', amount: rankUpAt, note: 'Big help' });
  assert.ok(ranked.events.some((e) => e.type === 'rankUp'));
});

