import assert from 'node:assert/strict';
import { BOSS_EVENTS, choicesFor, dealEvents, describeChoice, rollOutcome, WILD_EVENTS, type Gain } from '../src/data/wildEvents';
import { SHOP_CONSUMABLES } from '../src/data/campFacilities';
import { CLASSES } from '../src/data/racesAndClasses';

const classes = Object.keys(CLASSES) as (keyof typeof CLASSES)[];
const items = new Set(SHOP_CONSUMABLES.map(i => i.id));
assert.equal(WILD_EVENTS.length, 25);
assert.equal(new Set(WILD_EVENTS.map(e => e.id)).size, 25);
const own: Record<string, number> = {};
const worth = (g: Gain) => (g.coins || 0) + (g.xp || 0) + (g.gems || 0) * 60 + (g.stone || 0) * 12 + (g.star || 0) * 60 + (g.rare || 0) * 45 + (g.loot || 0) * 10
  + (g.gear ? 60 : 0) + (g.heal || 0) * 100 + (g.bag || g.buff ? 25 : 0) + (g.map ? 25 : 0) + (g.kind || 0) * 25 + (g.edge?.hp || 0) * 400 + (g.edge?.stun || 0) * 9 - (g.hurt || 0) * 120;
for (const e of [...WILD_EVENTS, ...BOSS_EVENTS]) {
  assert.ok(e.choices.filter(c => !c.cls).length >= 2, `${e.id}: at least two choices for everybody`);
  assert.equal(e.choices.filter(c => c.cls).length, 1, `${e.id}: one class choice`);
  for (const cls of classes) assert.ok(choicesFor(e, cls).length <= 4, e.id);
  for (const c of e.choices) {
    if (c.cls) own[c.cls] = (own[c.cls] || 0) + 1;
    assert.ok(c.label.length <= 28, `${e.id} ${c.label}`);
    if (c.out.length > 1) assert.equal(c.out.reduce((n, o) => n + (o.p || 0), 0), 100, `${e.id} ${c.label}: odds add up to 100`);
    assert.ok(!/undefined|NaN/.test(describeChoice(c, 3, id => id)));
    let value = 0;
    for (const o of c.out) {
      for (const g of [o, o.win || {}]) for (const id of [g.bag, g.buff]) if (id) assert.ok(items.has(id), id);
      if (o.fight) assert.ok(o.win, `${e.id} ${c.label}: a fight pays`);
      value += (worth(o) + (o.win ? worth(o.win) * 0.6 : 0)) * (o.p || 100) / 100;
    }
    value -= (c.cost || 0) + (c.pay || 0) * 10;
    assert.ok(value > -15 && value < 135, `${e.id} ${c.label} is worth ${value.toFixed(0)}`);
    assert.equal(rollOutcome(c, 0), c.out[0]);
    assert.equal(rollOutcome(c, 0.9999), c.out[c.out.length - 1]);
  }
}
for (const cls of classes) assert.ok(own[cls] >= 3, `${cls} has ${own[cls]} choices of its own`);
assert.deepEqual(BOSS_EVENTS.map(e => e.id), Array.from({ length: 10 }, (_, i) => `boss${i + 1}`));
for (const e of BOSS_EVENTS) {
  const edges = e.choices.flatMap(c => c.out).map(o => o.edge).filter(Boolean);
  assert.ok(edges.length >= 2, `${e.id}: the room helps in the fight`);
  for (const g of edges) assert.ok((g!.hp || 0) <= 0.16 && (g!.stun || 0) <= 6);
}
const seen = new Set<string>();
for (let s = 1; s < 400; s++) {
  const d = dealEvents(s * 7919, 8);
  assert.equal(new Set(d).size, 8);
  assert.deepEqual(d, dealEvents(s * 7919, 8));
  d.forEach(k => seen.add(k));
}
assert.equal(seen.size, 25);
console.log('wild events ok');
