import assert from 'node:assert/strict';
import { canEquipItem } from '../src/battle/gearSetFx';
import { rollGearDrop, WEAPON_WAIT } from '../src/data/gear';
import { ITEMS } from '../src/data/itemsAndStages';
import { CLASSES, type ClassId } from '../src/data/racesAndClasses';
import { save } from '../src/state/saveStore';

const IDS = Object.keys(CLASSES) as ClassId[];
for (const c of IDS) {
  // every hero can hold their first weapon, and every weapon of the set drops for somebody
  assert.ok(canEquipItem(ITEMS[CLASSES[c].starter.weapon], c), c);
  for (const o of IDS) if (o !== c) assert.ok(!canEquipItem(ITEMS[CLASSES[o].starter.weapon], c), `${c} with ${o}`);
  for (const id of ['wpn_krampaxe', 'wpn_krampusmaw', 'wpn_hellbrand', 'wpn_hammer']) assert.ok(canEquipItem(ITEMS[id], c), id);
  // whatever anybody can craft is put into the hand at once: it must fit
  for (const it of Object.values(ITEMS)) if (it.cost) assert.ok(canEquipItem(it, c), it.id);
  // a new hero meets a weapon of their own class soon, in every zone
  for (const zone of [1, 3, 6, 10]) {
    let worst = 0, sum = 0;
    for (let n = 0; n < 300; n++) {
      Object.assign(save, { classId: c, inventory: [], loot: {}, wpnWait: 0 });
      let k = 0;
      for (;;) { k++; const d = rollGearDrop(zone, true, true, 5, 'normal', 'rare')!; if (ITEMS[d.id].classes?.includes(c)) break; }
      worst = Math.max(worst, k); sum += k;
    }
    // (a tier without a weapon for this class keeps its own piece, the promise waits one drop more)
    assert.ok(worst <= WEAPON_WAIT + 9 && sum / 300 < 4.5, `${c} zone ${zone}: ${worst}`);
    console.log(c, zone, 'worst', worst, 'average', (sum / 300).toFixed(1));
  }
}
