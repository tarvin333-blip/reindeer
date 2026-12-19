import { getStage, type StageDef } from './itemsAndStages';

export const SUMMIT = 20;
export const floorName = (floor: number) => floor > SUMMIT ? 'INFINITY ' + (floor - SUMMIT) : 'FLOOR ' + floor;

/** A fresh stage for each climb. Bosses close each four-floor region.
 * Keep ATB and board pressure bounded as endless HP and attack grow. */
export function towerStage(floor: number): StageDef {
  const n = floor - 1;
  const zone = Math.floor(n / 4) % 5;
  const step = n % 4;
  const base = getStage(zone * 3 + [1, 2, 1, 3][step]);
  const rank = Math.min(floor, SUMMIT);
  const atk = 174 + 7 * n;
  return {
    ...base, towerFloor: floor,
    hp: 13600 + 850 * n + 20 * Math.max(0, floor - SUMMIT) ** 2,
    atk, atbSpeed: Math.min(32, 21 + n * 0.4),
    iceDrops: Math.min(4, 2 + Math.floor(n / 8)) + (step === 2 ? 1 : 0),
    coins: 500 + 50 * rank, xp: 300 + 25 * rank, gems: 0,
    intents: base.intents.map(intent => ({
      ...intent, value: intent.type === 'attack' || intent.type === 'heavy'
        ? Math.round(intent.value * atk / base.atk) : intent.value
    }))
  };
}

export function towerLoot(floor: number) {
  const stones = 4 + Math.floor(Math.min(floor, SUMMIT) / 4);
  const cores = floor === SUMMIT ? 5 : floor % 4 === 0 ? 2 : 0;
  const stars = floor > SUMMIT ? (cores ? 4 : 1) : 0;
  return { stones, cores, stars, label: stones + ' Stones' + (cores ? ' + ' + cores + ' Boss Cores' : '') + (stars ? ' + ' + stars + ' Star Frag' : '') };
}
