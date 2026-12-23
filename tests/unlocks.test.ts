import assert from 'node:assert/strict';
import { CHAPTERS, looked, pendingChapter } from '../src/data/unlocks';
import { QUEST_MAP } from '../src/data/quests';
type S = Parameters<typeof looked>[0];
const base = { stars: { 15: 3 }, inventory: [], facilities: { shop: 5 }, quests: {}, qc: {} } as unknown as S;
assert.equal(pendingChapter(base), undefined);
const hard = { ...base, endingSeen: true, hardUnlocked: true } as S;
assert.equal(pendingChapter(hard)?.id, 'hard');
assert.equal(looked(hard, CHAPTERS[0]), 0);
assert.equal(looked({ ...hard, tour: { hard: 2 } } as S, CHAPTERS[0]), 2);
assert.equal(looked({ ...hard, tour: { hard: 99 } } as S, CHAPTERS[0]), 4);
const h1 = { ...hard, hardCleared: { 1: true }, quests: { qt_hard: { s: 'done', b: 0 } } } as unknown as S;
assert.equal(pendingChapter(h1)?.id, 'hard1');
assert.equal(pendingChapter({ ...h1, quests: {} } as S)?.id, 'hard');
for (const c of CHAPTERS) {
  assert.equal(QUEST_MAP['qt_' + c.id].target, c.features.length);
  for (const q of c.quests) assert.ok(QUEST_MAP[q], q);
}
console.log('unlocks ok');
