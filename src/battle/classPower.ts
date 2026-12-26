/** The fight's side of data/classPower.ts: how much power the hero's armour or healing holds right now. */
import { addLight, ironWeight, lightCap } from '../data/classPower';
import { save } from '../state/saveStore';
import { battle, emitTutorialEvent } from './physics';

export const ironNow = (): number => (save.classId === 'vanguard' ? ironWeight(battle.playerDef, battle.playerShield) : 0);
export const lightMax = (): number => lightCap(battle.playerMag, !!battle.pvpOpponent || battle.liveDuel);
/** Every heal of the Cleric comes through here with its full amount, also the part that ran over. */
export function keepLight(healed: number): void {
  if (save.classId !== 'cleric' || healed <= 0) return;
  battle.light = addLight(battle.light, healed, lightMax());
  window.setTimeout(() => { if (battle.active) emitTutorialEvent('class_saved'); }, 1500);
}
