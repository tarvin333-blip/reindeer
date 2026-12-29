/** The live hero never lands on top of a different hero (PATCH 315). */
import assert from 'node:assert/strict';
import { placeLive, type Roster, type SlotHero } from '../src/state/roster';

const h = (id: string | undefined, level = 1): SlotHero => ({ name: id || 'New', level, classId: 'frost', pvpId: id, data: '{}' });
const r = (active: number, ...slots: (SlotHero | null)[]): Roster => ({ active, slots: [...slots, null, null, null, null].slice(0, 4), deleted: [] });

let x = placeLive(r(0, h('A'), h('B')), h('A', 7));
assert.equal(x.active, 0); assert.equal(x.slots[0]!.level, 7);

x = placeLive(r(0, h('A', 9), h('B', 5)), h('B', 6)); // the live hero is B while the list says slot 1
assert.equal(x.active, 1); assert.equal(x.slots[0]!.pvpId, 'A'); assert.equal(x.slots[0]!.level, 9); assert.equal(x.slots[1]!.level, 6);

x = placeLive(r(2, h('A'), h('B')), h('C')); // a new hero in its empty slot
assert.equal(x.active, 2); assert.deepEqual(x.slots.map(s => s?.pvpId ?? ''), ['A', 'B', 'C', '']);
console.log('roster ok');
