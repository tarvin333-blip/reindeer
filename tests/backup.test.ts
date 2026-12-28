/** Hero backups (PATCH 317): nothing is lost, a restored hero stays. */
import assert from 'node:assert/strict';
import { addBackup, mergeBackups, newestOfEach, PER_HERO, readBackups, restoreInto, trim, type Backup } from '../src/data/backupRules';
import type { Roster, SlotHero } from '../src/state/roster';
const DAY = 86_400_000, T = new Date(2026, 11, 1, 12).getTime();
const h = (id: string, level: number, t = level, pad = 10): SlotHero => ({ name: id, level, classId: 'frost', pvpId: id, savedAt: t, data: JSON.stringify({ level, t, pvpId: id, pad: 'x'.repeat(pad) }) });
const add = (l: Backup[], x: SlotHero, w: 'day' | 'delete' | 'bot' | 'replace', t: number): Backup[] => addBackup(l, x, w, t) ?? l;

let l: Backup[] = add([], h('A', 1), 'day', T);
assert.equal(l.length, 0, 'an empty LV.1 hero needs no daily copy');
l = add(l, h('A', 5), 'day', T); l = add(l, h('A', 6), 'day', T + 1000);
assert.equal(l.length, 1, 'one a day'); assert.equal(l[0].hero.level, 5);
l = add(l, h('A', 7), 'delete', T + 2000);
assert.deepEqual(l.map(b => b.hero.level), [7, 5]);
assert.equal(addBackup(l, h('A', 7), 'replace', T + 3000), null, 'the same state is not kept twice');
for (let d = 1; d < 12; d++) l = add(l, h('A', 10 + d), 'day', T + d * DAY);
assert.equal(l.length, PER_HERO); assert.equal(l[0].hero.level, 21);

// a tight device drops old copies of a busy hero before the only copy of another
const tight = trim([...l, { at: 1, day: '', why: 'delete', hero: h('Z', 30) }], 700);
assert.ok(tight.some(b => b.hero.name === 'Z') && tight[0].hero.level === 21, 'the only copy of a hero goes last');
assert.equal(newestOfEach([...l, { at: 1, day: '', why: 'delete', hero: h('Z', 30) }]).length, 2);
assert.equal(mergeBackups(l, l).length, l.length);
assert.equal(readBackups([null, {}, { at: 1, hero: {} }, 'x']).length, 0);

const r = (slots: (SlotHero | null)[], deleted: string[] = []): Roster => ({ active: 0, slots, deleted });
const b: Backup = { at: T, day: '', why: 'day', hero: h('A', 9) };
let x = restoreInto(r([h('B', 3), h('A', 2), null, null]), b, 'NEW', T)!; // still there: same slot, same id, newer than the cloud
assert.equal(x.slot, 1); assert.equal(x.roster.slots[1]!.pvpId, 'A'); assert.equal(x.roster.slots[1]!.savedAt, T); assert.equal(JSON.parse(x.roster.slots[1]!.data).savedAt, T);
x = restoreInto(r([h('B', 3), null, null, null], ['A']), b, 'NEW', T)!; // deleted: an empty slot and a new id
assert.equal(x.slot, 1); assert.equal(x.roster.slots[1]!.pvpId, 'NEW'); assert.equal(JSON.parse(x.roster.slots[1]!.data).pvpId, 'NEW');
assert.equal(restoreInto(r([h('B', 1), h('C', 1), h('D', 1), h('E', 1)]), b, 'NEW', T), null, 'never over another hero');
console.log('backup ok');
