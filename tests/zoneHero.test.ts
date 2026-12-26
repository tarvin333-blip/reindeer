import assert from 'node:assert/strict';
import { wildEnemyLevel } from '../src/data/exploreData';
import { ITEMS, STAGES } from '../src/data/itemsAndStages';
import type { ClassId } from '../src/data/racesAndClasses';
import { spentPoints } from '../src/data/classArts';
import { SKILLS } from '../src/data/skills';
import { spendPoints, typicalHero } from '../src/data/typicalHero';
import { getPlayerStats, save } from '../src/state/saveStore';

const IDS: ClassId[] = ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe'];
for (const c of IDS) {
  // every point is spent and every skill is allowed by the tree
  for (let n = 0; n <= 40; n++) {
    const s = spendPoints(c, n);
    const spent = spentPoints(s); // levels 4 and 5 cost two points, so one may be left over
    assert.ok(spent <= n && spent >= n - 1, `${c} ${n}: ${spent}`);
    for (const k of SKILLS[c]) if (s[k.id] && k.req) assert.ok((s[k.req] || 0) >= (k.reqLv || 1), k.id);
  }
  let last = 0;
  for (let z = 1; z <= 10; z++) {
    const h = typicalHero(z, c);
    Object.assign(save, h, { classId: c });
    for (const id of Object.values(h.equipped!)) { assert.ok(ITEMS[id], id); assert.ok(!ITEMS[id].classes || ITEMS[id].classes!.includes(c), id); }
    assert.ok(Math.abs(h.level! - wildEnemyLevel(z, 'candyslime', false, false, false)) <= 2);
    // the guardian of every zone is a fight, not a wall and not a walk: blows to fall, own strikes' worth of HP to win
    const me = getPlayerStats(), b = STAGES.find(s => s.isBoss && s.artId === z)!;
    const blows = me.maxHp / Math.max(5, b.atk - me.def * 0.5), work = b.hp / Math.max(me.atk, me.mag);
    assert.ok(blows > 3.5 && blows < 14, `${c} zone ${z}: falls after ${blows.toFixed(1)} blows`);
    assert.ok(work > 30 && work < 125, `${c} zone ${z}: ${work.toFixed(0)} strikes of work`);
    assert.ok(me.maxHp > last * 0.9);
    last = me.maxHp;
  }
}
console.log('typical heroes ok');
