/** Names and frame tables the game already knows, printed as JSON for build.py. */
import { HOOKS, RODS } from '../../src/data/deepFish';
import { DECOR } from '../../src/data/farm';
import './browser';
import { UNITS, getUnitColorGroup } from '../../src/data/units';
import { ITEMS, STAGES } from '../../src/data/itemsAndStages';
import { LOOT } from '../../src/data/exploreData';
import { BAG_ITEMS } from '../../src/data/craft';
import { realmFoes } from '../../src/data/realmFoes';
import { REALMS } from '../../src/data/realms';
import { CLASSES } from '../../src/data/racesAndClasses';
import { equipmentTile } from '../../src/graphics/winterArt';
import { boards } from '../../src/graphics/boardSkins';
import { BOSS_FX } from '../../src/graphics/bossAtlas';
import { BUFF } from '../../src/graphics/buffAtlas';
import { EARTH } from '../../src/graphics/earthAtlas';
import { HITS } from '../../src/graphics/hitAtlas';
import { STORM } from '../../src/graphics/stormAtlas';
import { ULT } from '../../src/graphics/ultAtlas';

const foes: Record<string, string> = {};
for (const s of STAGES) if (!s.isBoss) foes[s.type] ??= s.boss;
for (const [k, f] of Object.entries(realmFoes)) foes[k] = (f as { name: string }).name;
console.log(JSON.stringify({
  units: UNITS.map(u => [u.id, u.name, getUnitColorGroup(u)]),
  items: Object.fromEntries(Object.entries(ITEMS).map(([id, i]) => [id, { name: i.name, slot: i.slot, rarity: i.rarity || 'common', classes: i.classes, tile: equipmentTile(id) }])),
  decor: DECOR.map(d => d.name),
  goods: Object.fromEntries([...LOOT, ...BAG_ITEMS, ...RODS, ...HOOKS].map(l => [l.id, l.name])),
  foes, bosses: STAGES.filter(s => s.isBoss && s.zone <= 70).map(s => [s.zone, s.artId, s.boss]),
  realms: REALMS.map(r => r.name), boards: boards.map(b => [b.id, b.name]),
  classes: Object.fromEntries(Object.values(CLASSES).map(c => [c.id, c.en])),
  atlas: { hits: HITS, boss_fx: BOSS_FX, buff_fx: BUFF, vanguard_earth: EARTH, frost_storm: STORM, vanguard_ult: ULT }
}));
