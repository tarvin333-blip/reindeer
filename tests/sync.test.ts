/** A device with an old copy never writes over newer progress (PATCH 342). */
import assert from 'node:assert/strict';
import { heroSig, takeCloud } from '../src/data/syncMerge';

const h = (coins: number, savedAt: number) => ({ data: JSON.stringify({ coins, savedAt }), savedAt });
const old = h(100, 1000), fresh = h(900, 5000), now = 9_000_000;
assert.equal(heroSig('{"a":1,"b":{"c":2,"d":3},"savedAt":1}'), heroSig('{"b":{"d":3,"c":2},"savedAt":7,"a":1}'));
// the old phone is opened again: its copy was stamped "now" by the game, but it did not change
assert.equal(takeCloud(h(100, now), fresh, heroSig(old.data), true, 1000), true);
// ... also before any base exists (the first start after this fix)
assert.equal(takeCloud(h(100, now), fresh, undefined, true, 1000), true);
// played offline on this device, account unmoved: keep it
assert.equal(takeCloud(fresh, old, heroSig(old.data), true, 5000), false);
// no base, this device really is newer: keep it
assert.equal(takeCloud(fresh, old, undefined, true, 5000), false);
// both moved while running: the account wins (the local one goes to BACKUPS)
assert.equal(takeCloud(h(101, now), fresh, heroSig(old.data), false), true);
console.log('sync ok');
