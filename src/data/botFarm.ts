/**
 * What the DEV bot finds to do on the farm, most pressing first. Pure: it only reads the farm. The bot does one step at a
 * time with its finger (a button of the farm panel, or a tap on the land), and gives a step up when it keeps failing.
 * It teaches only the units in its deck.
 */
import { asleep, baitMax, beds, bedMax, BUILDS, buildCost, canPlace, careOf, COLS, cropFor, CROPS, decorCount, decorOf, isFree, learned, lessonCost, lvOf, ripe, roomFor, SEASONS, STAT_MAX, wildNow, type CropId, type FarmSave, type Stat } from './farm';

export interface FarmStep {
  sig: string; say: string;
  tab: 'field' | 'build' | 'decor' | 'units' | 'fish';
  /** what must be chosen on that page first */
  pick?: { what: 'tool' | 'site' | 'unit' | 'trim'; v: string };
  /** then either a farmAct button, a tap on a cell of the land, or a tap on a unit in the yard */
  press?: [string, string?]; cell?: number; unit?: string;
}
export interface FarmState {
  farm: FarmSave; coins: number; loot: Record<string, number>; deck: string[];
  bond: (unit: string) => number; evoReady: (unit: string) => boolean;
  /** cells the hero is already on the way to */
  busy: ReadonlySet<number>;
  placing: boolean; casts: number; cleared: number;
}

const around = (i: number): number[] => [i % COLS ? i - 1 : -1, i % COLS < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS].filter(j => j >= 0);

export function farmSteps(s: FarmState): FarmStep[] {
  const f = s.farm, out: FarmStep[] = [], have = (id: string): number => s.loot[id] || 0;
  const cells = f.plots.map((_, i) => i).filter(i => !s.busy.has(i));
  if (cells.some(i => { const p = f.plots[i]; return !!p && ripe(p) && !p.snow; })) out.push({ sig: 'harvest', say: 'harvest', tab: 'field', press: ['all'] });
  const snowed = cells.find(i => { const p = f.plots[i]; return !!p && !!p.snow; });
  if (snowed !== undefined) out.push({ sig: `snow${snowed}`, say: 'sweep the snow', tab: 'field', cell: snowed });

  // sowing: a crop unlike its neighbours grows faster, the one it has least of comes first
  const bed = cells.find(i => f.plots[i] === 0);
  if (bed !== undefined) {
    const next = new Set(around(bed).map(j => { const p = f.plots[j]; return p ? p.c : ''; }));
    const strange = wildNow(f).find(c => have(SEASONS.find(x => x.id === c.season)!.seed) > 0);
    const crop = strange || CROPS.filter(c => s.coins >= c.seed).sort((a, b) => (Number(next.has(a.id)) - Number(next.has(b.id))) || have(a.id) - have(b.id))[0];
    if (crop) out.push({ sig: `sow${bed}`, say: `sow ${crop.name}`, tab: 'field', pick: { what: 'tool', v: crop.id }, cell: bed });
  }
  const hungry = cells.find(i => { const p = f.plots[i]; return !!p && !p.fert && !ripe(p) && !asleep(f, p); });
  if (hungry !== undefined && have('compost') > 0) out.push({ sig: `compost${hungry}`, say: 'feed the soil', tab: 'field', pick: { what: 'tool', v: 'compost' }, cell: hungry });

  if (beds(f) < bedMax(f)) {
    const free = cells.filter(i => isFree(f, i));
    const spot = free.find(i => around(i).some(j => !!f.plots[j] || f.plots[j] === 0)) ?? free[0];
    if (spot !== undefined) out.push({ sig: `till${spot}`, say: 'till a new bed', tab: 'field', pick: { what: 'tool', v: 'hoe' }, cell: spot });
  }

  // buildings: raise or set up whatever it can pay for
  for (const b of BUILDS) {
    const c = buildCost(b.id, lvOf(f, b.id) + 1);
    if (!c || s.coins < c.coins || Object.entries(c.mats).some(([k, n]) => have(k) < n)) continue;
    if (f.build[b.id]) out.push({ sig: `raise${b.id}`, say: `raise the ${b.name}`, tab: 'build', pick: { what: 'site', v: b.id }, press: ['raise'] });
    else {
      const at = f.plots.findIndex((_, i) => canPlace(f, b.id, i));
      if (at >= 0) out.push({ sig: `place${b.id}`, say: `build the ${b.name}`, tab: 'build', pick: { what: 'site', v: b.id }, ...(s.placing ? { cell: at } : { press: ['place'] as [string] }) });
    }
  }

  // the units: pats first, then evolving and lessons
  for (const id of s.deck) if (f.pet.includes(id)) out.push({ sig: `pat${id}`, say: 'pat a unit', tab: 'units', unit: id });
  for (const id of s.deck) {
    if (s.evoReady(id)) out.push({ sig: `evolve${id}`, say: 'EVOLVE a unit', tab: 'units', pick: { what: 'unit', v: id }, press: ['evolve'] });
    if (learned(f, id) >= roomFor(s.bond(id), f)) continue;
    const stat = (['power', 'talent', 'spirit'] as Stat[]).find(x => careOf(f, id, x) < STAT_MAX && have(cropFor(x).id as CropId) >= lessonCost(careOf(f, id, x)));
    if (stat) out.push({ sig: `teach${id}${stat}`, say: 'teach a unit', tab: 'units', pick: { what: 'unit', v: id }, press: ['teach', stat] });
  }

  if (f.bait > 0 && baitMax(f) > 0 && s.casts < 2) out.push({ sig: `fish${s.casts}`, say: 'go fishing', tab: 'fish', press: ['rod'] });

  // one or two ornaments when the purse is full
  const lamp = decorOf('lamp');
  if (lamp && s.coins > 600 && decorCount(f) < 3) {
    const at = cells.filter(i => isFree(f, i)).pop();
    if (at !== undefined) out.push({ sig: `decor${decorCount(f)}`, say: 'put up a lamp', tab: 'decor', pick: { what: 'trim', v: 'lamp' }, ...(s.placing ? { cell: at } : { press: ['place'] as [string] }) });
  }

  // no room to till: cut a tree next to what is already open (a few per visit)
  if (beds(f) < bedMax(f) && s.cleared < 4 && !cells.some(i => isFree(f, i))) {
    const tree = f.wild.find(i => !s.busy.has(i) && around(i).some(j => !f.wild.includes(j)));
    if (tree !== undefined) out.push({ sig: `clear${tree}`, say: 'clear a tree', tab: 'field', pick: { what: 'tool', v: 'hoe' }, cell: tree });
  }
  return out;
}
