import { canPay, cook, craftSetPiece, lootUse, MEALS, mealCost, setPieceCost, setPieceKnown, setPieces, BAG_ITEMS } from '../src/data/craft';
import { GEAR_SETS } from '../src/data/gearSets';
import { ITEMS, STAGES } from '../src/data/itemsAndStages';
import { LOOT, LOOT_BY_ID } from '../src/data/exploreData';
import { hasGoodsArt } from '../src/graphics/winterArt';
const ok = (c: unknown, m: string) => { if (!c) throw new Error(m); };
const boss = (z: number) => STAGES.find(s => s.isBoss && s.zone === z)!.id;
const hero = (cls = 'frost') => ({ coins: 0, stars: {} as Record<number, number>, loot: {} as Record<string, number>, bag: {} as Record<string, number>, inventory: [] as string[], classId: cls });

ok(MEALS.length === 10 && new Set(MEALS.map(m => m.kind)).size === 10, 'ten zones, ten different meals');
ok(new Set(BAG_ITEMS.map(i => i.id)).size === BAG_ITEMS.length, 'ids are unique');
for (const m of MEALS) {
  ok(hasGoodsArt(m.id), m.id + ' has a picture');
  const c = mealCost(m); ok(Object.keys(c.mats).length === 2 && Object.keys(c.mats).every(id => LOOT_BY_ID[id].zone === m.zone), m.id + ' uses its own zone');
  const s = hero(); s.loot = { ...c.mats };
  ok(cook(s, m.id) === (m.zone === 1), 'later meals stay secret until the zone is open');
  if (m.zone > 1) { s.stars[boss(m.zone - 1)] = 1; ok(cook(s, m.id), 'cooks'); }
  ok(s.bag[m.id] === 1 && !Object.keys(s.loot).length, 'paid exactly, in the bag');
  ok(!cook(s, m.id), 'nothing left to cook with');
  s.loot = { ...c.mats }; s.bag[m.id] = 9; ok(!cook(s, m.id) && canPay(s, c), 'a full bag takes nothing');
}
for (const cls of ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe']) {
  const ids = setPieces(cls); ok(ids.length === Object.keys(GEAR_SETS).length * 3, 'three pieces a set');
  for (const id of ids) {
    const it = ITEMS[id]; ok(it?.set, id);
    const s = hero(cls), c = setPieceCost(id); s.coins = c.coins; s.loot = { ...c.mats };
    ok(!setPieceKnown(s, id) && !craftSetPiece(s, id), 'guardian first');
    s.stars[boss(it.dropZone!)] = 1;
    s.coins--; ok(!craftSetPiece(s, id), 'one coin short'); s.coins++;
    ok(craftSetPiece(s, id) && s.coins === 0 && !Object.keys(s.loot).length && s.inventory[0] === id, 'paid exactly');
    s.coins = c.coins; s.loot = { ...c.mats }; ok(!craftSetPiece(s, id), 'never twice');
  }
}
const f = hero('frost'); f.coins = 1e6; f.stars[boss(1)] = 1; f.loot = { crumb: 99, jelly: 99 };
ok(!craftSetPiece(f, 'set_ginger_wpn_striker') && !craftSetPiece(f, 'head_star'), 'only own set pieces');
for (const l of LOOT) if (l.zone <= 10) ok(lootUse(l.id), l.id + ' is good for something');
console.log('craft ok');
