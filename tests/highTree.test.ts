import assert from 'node:assert/strict';
import { fixNodes, formPoints, freePoints, HIGH_TREE, keptCracks, nodeLock, spentOn } from '../src/data/highTree';
assert.equal(formPoints(19), 0); assert.equal(formPoints(20), 2); assert.equal(formPoints(21), 2); assert.equal(formPoints(22), 3); assert.equal(formPoints(40), 12);
for (const path of ['witch', 'sage'] as const) assert.equal(HIGH_TREE[path].length * 3, formPoints(40));
assert.equal(nodeLock('witch', 'hw_breath', 20, {}), '');
assert.match(nodeLock('witch', 'hw_brittle', 20, {}), /first/);
assert.match(nodeLock('witch', 'hw_brittle', 20, { hw_breath: 2 }), /LV\.22/);
assert.match(nodeLock('witch', 'hw_breath', 40, { hw_breath: 3 }), /Mastered/);
// each path has its own pile
assert.equal(freePoints('sage', 20, { hw_breath: 2 }), 2);
assert.equal(spentOn('witch', { hw_breath: 2, hs_sky: 1 }), 2);
// a broken or cheating save is cut back
assert.deepEqual(fixNodes({ hw_breath: 9, hw_nail: 3, hs_sky: 'x', junk: 1 }, 20), { hw_breath: 2 });
assert.deepEqual(fixNodes(null, 99), {});
assert.equal(keptCracks(10, 0), 0); assert.equal(keptCracks(10, 3), 4);
console.log('highTree ok');
