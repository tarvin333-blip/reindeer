import { STAGES, type StageDef } from './itemsAndStages';

export type Difficulty = 'normal' | 'hard' | 'hell';
export const normalizeDifficulty = (mode: unknown): Difficulty => mode === 'hell' ? 'hell' : mode === 'hard' ? 'hard' : 'normal';

/** Hard is post-story progression: give earlier zones an endgame floor, without touching Normal. */
export function hardMultipliers(zone: number): { hp: number; damage: number; atb: number } {
  const z = Math.max(1, Math.min(5, zone));
  const boss = STAGES.find(s => s.isBoss && s.zone === z)!;
  const finalBoss = STAGES.find(s => s.isBoss && s.zone === 5)!;
  const hpFloor = [0.7, 0.8, 0.9, 1, 1][z - 1];
  const damageFloor = [0.6, 0.7, 0.8, 0.9, 1][z - 1];
  return {
    hp: Math.max(1.6, (finalBoss.hp * hpFloor) / boss.hp),
    damage: Math.max(1.25, (finalBoss.atk * damageFloor) / boss.atk),
    atb: 1.1
  };
}

/** Copy stage + intent data; only used by Wilds battle entry and preview. Never mutate STAGES. */
export function stageForDifficulty(stage: StageDef, difficulty: Difficulty): StageDef {
  if (difficulty === 'normal') return stage;
  const m = hardMultipliers(stage.zone);
  const hell = difficulty === 'hell';
  if (hell) { m.hp *= 1.5; m.damage *= 1.3; m.atb *= 1.15; }
  return {
    ...stage,
    hp: Math.round(stage.hp * m.hp),
    atk: Math.round(stage.atk * m.damage),
    atbSpeed: stage.atbSpeed * m.atb,
    iceDrops: stage.iceDrops + (hell ? 1 : 0),
    coins: Math.round(stage.coins * (hell ? 2 : 1.5)),
    xp: Math.round(stage.xp * (hell ? 2 : 1.5)),
    intents: stage.intents.map(intent => ({
      ...intent,
      value: intent.type === 'attack' || intent.type === 'heavy'
        ? Math.round(intent.value * m.damage) : intent.value
    }))
  };
}
