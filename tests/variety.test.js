import test from 'node:test';
import assert from 'node:assert/strict';
import { VARIANTS, QUEST_FINALE, RANK_FINALE } from '../data/dialogue.js';
import { CHARACTERS } from '../data/characters.js';
import { QUESTS } from '../data/quests.js';
import { RANKS } from '../data/ranks.js';
import { pickScene, completionScene, rankUpScene } from '../js/variety.js';

const sources = { variants: VARIANTS, finales: QUEST_FINALE };

test('pickScene: never repeats the same scene twice in a row, and uses every scene', () => {
  const pool = [['a'], ['b'], ['c']];
  const seen = new Set();
  let previous = null;
  for (let i = 0; i < 300; i++) {
    const scene = pickScene('test-pool', pool);
    assert.notEqual(scene, previous);
    seen.add(scene);
    previous = scene;
  }
  assert.equal(seen.size, 3);
});

test('pickScene: handles a single scene and an empty pool', () => {
  const only = [{ text: 'x' }];
  assert.equal(pickScene('single', [only]), only);
  assert.equal(pickScene('single', [only]), only);
  assert.deepEqual(pickScene('empty', []), []);
});

test('completionScene: chain finales are dedicated, other quests and repeats use the pools', () => {
  const finale = QUESTS.find((q) => QUEST_FINALE[q.id]);
  assert.equal(completionScene(finale, false, sources), QUEST_FINALE[finale.id]);
  assert.ok(VARIANTS.repeatComplete.includes(completionScene(finale, true, sources)));
  const plain = QUESTS.find((q) => !QUEST_FINALE[q.id]);
  assert.ok(VARIANTS.questComplete.includes(completionScene(plain, false, sources)));
});

test('rankUpScene: ranks with their own lines use them, others use the pool', () => {
  const special = RANKS.find((r) => RANK_FINALE[r.id]);
  assert.equal(rankUpScene(special, { variants: VARIANTS, finales: RANK_FINALE }), RANK_FINALE[special.id]);
  const plain = RANKS.find((r) => !RANK_FINALE[r.id]);
  assert.ok(VARIANTS.rankUp.includes(rankUpScene(plain, { variants: VARIANTS, finales: RANK_FINALE })));
});

test('dialogue variants: pools are valid, finales point at real quests and ranks', () => {
  const tokens = new Set(['name', 'party', 'quest', 'points', 'rank', 'list', 'guild']);
  const lines = [];
  for (const [key, pool] of Object.entries(VARIANTS)) {
    assert.ok(pool.length >= 2, `${key} should have at least two scenes`);
    for (const scene of pool) assert.ok(scene.length > 0, `${key} has an empty scene`);
    lines.push(...pool.flat());
  }
  for (const scene of VARIANTS.turnInAsk) assert.equal(scene[scene.length - 1].choices?.length, 2, 'turnInAsk scenes end with the yes/no choices');
  for (const id of Object.keys(QUEST_FINALE)) assert.ok(QUESTS.some((q) => q.id === id), `finale for unknown quest ${id}`);
  for (const id of Object.keys(RANK_FINALE)) assert.ok(RANKS.some((r) => r.id === id), `finale for unknown rank ${id}`);
  lines.push(...Object.values(QUEST_FINALE).flat(), ...Object.values(RANK_FINALE).flat());
  for (const line of lines) {
    assert.ok(CHARACTERS[line.who], `unknown speaker ${line.who}`);
    assert.ok(CHARACTERS[line.who].emoji[line.mood], `${line.who} has no ${line.mood} mood`);
    for (const [, token] of line.text.matchAll(/\{(\w+)\}/g)) assert.ok(tokens.has(token), `unknown token {${token}} in "${line.text}"`);
  }
});
