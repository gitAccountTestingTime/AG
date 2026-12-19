import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTS } from '../data/quests.js';
import { RANKS } from '../data/ranks.js';
import { getRank, getNextRank, rankProgress } from '../js/ranks.js';
import {
  validateQuests, getBoardQuests, prereqsMet, isDateOpen, isExpired, parseLocalDate,
  turnInBlock, repeatInfo, formatRemaining, dayProgress,
} from '../js/quests.js';
import { formatText } from '../js/text.js';
import { getSeasonalEvent } from '../js/seasonal.js';
import { totals, addLedger } from '../js/ledger.js';
import { createNewSave } from '../js/state.js';
import { at, registered, complete, NOW } from './helpers.js';

test('real quest data has no validation errors', () => {
  const { errors } = validateQuests(QUESTS);
  assert.deepEqual(errors, []);
});

test('quest data: top rank is reachable but needs near-completion of one-time quests', () => {
  const total = QUESTS.reduce((sum, q) => sum + q.reward.points, 0);
  const top = RANKS.at(-1).min;
  assert.ok(total >= top, `total ${total} should reach top rank ${top}`);
  assert.ok(total - top <= 15, `total ${total} is too far above top rank ${top}; raise thresholds`);
});

test('validateQuests catches duplicates, cycles, unknown prereqs and bad paths', () => {
  const base = { title: 't', description: 'd', reward: { points: 1, description: 'r' }, path: 'side' };
  const bad = validateQuests([
    { ...base, id: 'a', prereqs: { quests: ['b'] } },
    { ...base, id: 'b', prereqs: { quests: ['a'] } },
    { ...base, id: 'c', prereqs: { quests: ['nope'] } },
    { ...base, id: 'c', path: 'zzz' },
  ]);
  const text = bad.errors.join('\n');
  assert.match(text, /Circular/);
  assert.match(text, /unknown prerequisite/);
  assert.match(text, /duplicate id/);
  assert.match(text, /path must be/);
});

test('validateQuests flags impossible point prerequisites', () => {
  const base = { title: 't', description: 'd', reward: { points: 1, description: 'r' }, path: 'side' };
  const { errors } = validateQuests([{ ...base, id: 'a', prereqs: { points: 99 } }]);
  assert.match(errors.join(), /only 1 exist/);
});

test('ranks: boundaries', () => {
  assert.equal(getRank(0, RANKS).id, 'copper');
  assert.equal(getRank(14, RANKS).id, 'copper');
  assert.equal(getRank(15, RANKS).id, 'iron');
  assert.equal(getRank(284, RANKS).id, 'mithril');
  assert.equal(getRank(285, RANKS).id, 'adamantite');
  assert.equal(getRank(9999, RANKS).id, 'adamantite');
  assert.equal(getNextRank(9999, RANKS), null);
  assert.equal(getNextRank(0, RANKS).id, 'iron');
});

test('ranks: progress fraction', () => {
  const p = rankProgress(27.5, RANKS); // halfway Iron(15) -> Bronze(40)
  assert.equal(p.current.id, 'iron');
  assert.equal(p.next.id, 'bronze');
  assert.equal(p.fraction, 0.5);
  assert.equal(rankProgress(500, RANKS).fraction, 1);
});

test('ledger totals', () => {
  const save = createNewSave(NOW);
  addLedger(save, { type: 'earn', amount: 10, source: 'x', at: 'a' });
  addLedger(save, { type: 'spend', amount: 4, source: 'shop', at: 'b' });
  assert.deepEqual(totals(save), { earned: 10, spent: 4, available: 6 });
  assert.equal(save.ledger[1].id, 'L2');
});

test('formatText fills known tokens and leaves unknown ones', () => {
  assert.equal(formatText('Hi {name}, {oops}', { name: 'Sam' }), 'Hi Sam, {oops}');
  assert.equal(formatText('{n}', { n: 0 }), '0');
});

test('seasonal: xmas and birthday fire once per year', () => {
  assert.equal(getSeasonalEvent(at(2026, 12, 24), {}).key, 'xmas-2026');
  assert.equal(getSeasonalEvent(at(2026, 12, 25), {}).event, 'xmas');
  assert.equal(getSeasonalEvent(at(2027, 1, 10), {}).event, 'birthday');
  assert.equal(getSeasonalEvent(at(2026, 12, 23), {}), null);
  assert.equal(getSeasonalEvent(at(2026, 12, 24), { seasonalSeen: { 'xmas-2026': true } }), null);
});

test('parseLocalDate: valid, invalid, end of day', () => {
  assert.equal(parseLocalDate('2026-02-30'), null);
  assert.equal(parseLocalDate('nope'), null);
  assert.equal(parseLocalDate('2026-12-24').getHours(), 0);
  assert.equal(parseLocalDate('2026-12-24', { endOfDay: true }).getHours(), 23);
  assert.equal(parseLocalDate('2026-12-24T18:30').getMinutes(), 30);
});

test('date gating and expiry', () => {
  const xmas = QUESTS.find((q) => q.id === 'xmas-01');
  assert.equal(isDateOpen(xmas, at(2026, 12, 23, 23, 59)), false);
  assert.equal(isDateOpen(xmas, at(2026, 12, 24, 0, 0)), true);
  assert.equal(isExpired(xmas, at(2027, 1, 10, 23, 0)), false);
  assert.equal(isExpired(xmas, at(2027, 1, 11, 0, 1)), true);
});

test('prereqs: quests and points', () => {
  const ctx = { completed: new Set(['a']), totalEarned: 10 };
  assert.equal(prereqsMet({ prereqs: { quests: ['a'] } }, ctx), true);
  assert.equal(prereqsMet({ prereqs: { quests: ['a', 'b'] } }, ctx), false);
  assert.equal(prereqsMet({ prereqs: { points: 11 } }, ctx), false);
  assert.equal(prereqsMet({}, ctx), true);
});

test('a fresh board shows only the starter quest; finishing it unlocks the starter set', () => {
  const save = registered();
  assert.deepEqual(getBoardQuests(QUESTS, save, NOW).map((q) => q.id), ['intro-01']);
  const after = complete(save, 'intro-01');
  const ids = getBoardQuests(QUESTS, after, NOW).map((q) => q.id);
  assert.ok(ids.includes('food-01') && ids.includes('side-01'));
  assert.ok(!ids.includes('side-06') && !ids.includes('side-08'), 'later side quests are staggered');
  assert.ok(ids.length <= 6, `expected at most 6 visible, got ${ids.length}`);
  assert.ok(!ids.includes('xmas-01'), 'xmas quest hidden before Dec 24');
  assert.ok(!ids.includes('bday-01'));
  assert.ok(!ids.includes('food-03'), 'gated by prerequisites');
  console.log(`      visible after intro-01: ${ids.length}`);
});

test('turnInBlock only applies when duration is enforced', () => {
  const q = { duration: { days: 3, enforce: true } };
  const entry = { acceptedAt: at(2026, 12, 20).toISOString() };
  const early = turnInBlock(q, entry, at(2026, 12, 22));
  assert.equal(early.reason, 'duration');
  assert.ok(early.remainingMs > 0);
  assert.equal(turnInBlock(q, entry, at(2026, 12, 23)), null);
  assert.equal(turnInBlock({ duration: { days: 3, enforce: false } }, entry, at(2026, 12, 20)), null);
  assert.equal(turnInBlock({}, entry, NOW), null);
});

test('dayProgress counts days from acceptance', () => {
  const q = { duration: { days: 3 } };
  const entry = { acceptedAt: at(2026, 12, 20).toISOString() };
  assert.deepEqual(dayProgress(q, entry, at(2026, 12, 20)), { day: 1, days: 3 });
  assert.deepEqual(dayProgress(q, entry, at(2026, 12, 22)), { day: 3, days: 3 });
  assert.deepEqual(dayProgress(q, entry, at(2026, 12, 30)), { day: 3, days: 3 });
  assert.equal(dayProgress({}, entry, NOW), null);
});

test('repeatInfo: cooldown and max', () => {
  const q = { repeat: { points: 1, cooldownDays: 1, maxTimes: 2 } };
  const done = (n, when) => ({ status: 'completed', completions: Array(n).fill(when.toISOString()) });
  assert.equal(repeatInfo({}, done(1, NOW), NOW).available, false);
  assert.equal(repeatInfo(q, done(1, NOW), NOW).reason, 'cooldown');
  assert.equal(repeatInfo(q, done(1, at(2026, 12, 18)), NOW).available, true);
  assert.equal(repeatInfo(q, done(3, at(2026, 12, 1)), NOW).reason, 'max');
  assert.equal(repeatInfo(q, { status: 'active', completions: [] }, NOW).available, false);
});

test('formatRemaining', () => {
  assert.equal(formatRemaining(30 * 1000), '1m');
  assert.equal(formatRemaining(90 * 60 * 1000), '1h 30m');
  assert.equal(formatRemaining(26 * 3600 * 1000), '1d 2h');
  assert.equal(formatRemaining(2 * 86400000), '2d');
});
