// Rune glyphs are 9x9 pixel masks. Tower milestones also credit existing heroes.
export const RUNES = [
  { id:'fang', name:'Wolf Fang', floor:1, text:'ATK +12', color:'#d45754', rows:[16,56,84,146,16,16,16,16,16] },
  { id:'star', name:'North Star', floor:1, text:'MAG +12', color:'#8261c4', rows:[16,16,40,68,387,68,40,16,16] },
  { id:'ward', name:'Ice Ward', floor:4, text:'DEF +8', color:'#3c8cbc', rows:[254,130,146,146,146,146,68,40,16] },
  { id:'gale', name:'Winter Gale', floor:8, text:'SPD +2', color:'#288a83', rows:[8,24,48,96,252,12,24,48,32] },
  { id:'eye', name:'Raven Eye', floor:12, text:'CRIT +5 pts (cap 88%)', color:'#ce8236', rows:[16,16,124,130,273,130,124,16,16] },
  { id:'crown', name:'Frost Crown', floor:16, text:'ATK +8 / MAG +8', color:'#bd557d', rows:[16,273,313,341,403,257,254,0,254] }
] as const;
export type Rune = typeof RUNES[number];
export const slotFloors = [1, 8, 20];
export const runeSlots = (best: number) => slotFloors.filter(n => best >= n).length;

export function equippedRunes(ids: unknown, best = 0): Rune[] {
  if (!Array.isArray(ids)) return [];
  return RUNES.filter(r => best >= r.floor && ids.includes(r.id)).slice(0, runeSlots(best));
}
