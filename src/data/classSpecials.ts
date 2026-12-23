import type { ClassId } from './racesAndClasses';
import type { CombatVfxType } from '../graphics/combatVfx';

export const SPECIAL_FLOOR = 10;
export const SPECIAL_NEED = 12;

interface Special {
  name: string;
  effect: string;
  target: 'hero' | 'boss';
  fx: CombatVfxType;
  palette: string;
}

export const SPECIALS: Record<ClassId, Special> = {
  striker: { name: 'Solar Edge', effect: 'Slash for 180% ATK and gain 12% ULT.', target: 'boss', fx: 'slash', palette: 'fire' },
  vanguard: { name: 'Iron Rampart', effect: 'Gain a shield worth 12% max HP. Bash for 200% DEF.', target: 'hero', fx: 'skill_bulwark', palette: 'steel' },
  frost: { name: 'Polar Night', effect: 'Hit for 150% MAG and freeze for 1.5s. Hit for 225% MAG instead if already frozen.', target: 'boss', fx: 'skill_polar', palette: 'ice' },
  cleric: { name: 'Dawn Halo', effect: 'Restore 12% max HP. Excess healing becomes a shield. Remove Slow.', target: 'hero', fx: 'skill_holy', palette: 'holy' },
  archer: { name: 'Pinning Shot', effect: 'Pierce for 160% ATK and push enemy ATB back 20 points.', target: 'boss', fx: 'skill_pierce', palette: 'green' },
  scythe: { name: 'Soul Tithe', effect: 'Reap for ATK + MAG. Restore 6% max HP, doubled below half HP.', target: 'boss', fx: 'skill_reap', palette: 'violet' }
};

export function hasSpecial(best: number | undefined, pvp: boolean): boolean {
  return !pvp && (best ?? 0) >= SPECIAL_FLOOR;
}
