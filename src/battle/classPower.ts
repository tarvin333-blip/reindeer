/** The fight's side of data/classPower.ts: how much power the hero's armour or healing holds right now. */
import { addLight, ironWeight, lightCap } from '../data/classPower';
import { artRank, ironShare, ironShieldCap, lightKeep, lightRoom } from '../data/classArts';
import { save } from '../state/saveStore';
import { battle, emitTutorialEvent } from './physics';

/** The hero's CLASS ART rank (1-5). */
export const art = (): number => artRank(save.skills, save.classId);
export const ironNow = (): number => (save.classId === 'vanguard' ? ironWeight(battle.playerDef, battle.playerShield, ironShare(art()), ironShieldCap(art())) : 0);
export const lightMax = (): number => Math.round(lightCap(battle.playerMag, !!battle.pvpOpponent || battle.liveDuel) * lightRoom(art()));
/** Every heal of the Cleric comes through here with its full amount, also the part that ran over. */
export function keepLight(healed: number): void {
  if (save.classId !== 'cleric' || healed <= 0) return;
  battle.light = addLight(battle.light, healed * lightKeep(art()), lightMax());
  window.setTimeout(() => { if (battle.active) emitTutorialEvent('class_saved'); }, 1500);
}
