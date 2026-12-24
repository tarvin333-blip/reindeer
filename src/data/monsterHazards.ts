import { wildFoes, wildKinds } from './wildFoes';
import { REALMS } from './realms';
import { realmFoes, realmKinds } from './realmFoes';
/**
 * Signature board hazards per enemy type (PATCH 121, user: "every monster should mess with the board
 * in its own, readable way; bosses go big"). Pure data: the runtime lives in src/battle/bossHazards.ts.
 *
 * - `regular`: the obstacle kind this enemy drops on its ordinary turns (70%; the rest follows the zone mix).
 * - `moves`: what its HAZARD intent does, cycling through the list each time the intent comes up.
 */
export type HazObstacle = import('../battle/obstacleRules').Obstacle;

export type HazOp =
  | { op: 'drop'; kind: HazObstacle; n: number; aim: 'tall' | 'short' | 'random' | 'center' }
  | { op: 'curse'; n: number }
  | { op: 'rowTop'; kind: HazObstacle; gaps: number }
  | { op: 'rowBottom'; kind: HazObstacle }
  | { op: 'squeeze'; where: 'edge' | 'edges' | 'random'; turns: number };

export interface MonsterHazard {
  regular: 'ice'|'bomb'|'armor';
  moves: HazOp[];
}

export const MONSTER_HAZARDS: Record<string, MonsterHazard> = {
  // Zone 1
  cookie: { regular: 'ice', moves: [{ op: 'drop', kind: 'ice', n: 2, aim: 'tall' }] },
  candyslime: { regular: 'ice', moves: [{ op: 'drop', kind: 'mould', n: 2, aim: 'center' }, { op: 'curse', n: 2 }] },
  ginger: { regular: 'ice', moves: [{ op: 'rowBottom', kind: 'ice' }, { op: 'drop', kind: 'mould', n: 3, aim: 'center' }] },
  // Zone 2
  snowimp: { regular: 'bomb', moves: [{ op: 'drop', kind: 'snowball', n: 1, aim: 'center' }, { op: 'drop', kind: 'bomb', n: 2, aim: 'random' }] },
  frostwolf: { regular: 'ice', moves: [{ op: 'drop', kind: 'vineroot', n: 1, aim: 'short' }, { op: 'drop', kind: 'ice', n: 3, aim: 'short' }] },
  snowman: { regular: 'ice', moves: [{ op: 'drop', kind: 'snowball', n: 3, aim: 'short' }, { op: 'rowTop', kind: 'ice', gaps: 1 }] },
  // Zone 3
  toysoldier: { regular: 'armor', moves: [{ op: 'drop', kind: 'gear', n: 2, aim: 'center' }, { op: 'drop', kind: 'armor', n: 2, aim: 'center' }] },
  ratknight: { regular: 'bomb', moves: [{ op: 'drop', kind: 'bomb', n: 3, aim: 'random' }] },
  nutcracker: { regular: 'armor', moves: [{ op: 'drop', kind: 'gear', n: 2, aim: 'random' }, { op: 'squeeze', where: 'edges', turns: 2 }, { op: 'rowBottom', kind: 'ice' }] },
  // Zone 4
  icewisp: { regular: 'ice', moves: [{ op: 'drop', kind: 'lantern', n: 1, aim: 'short' }, { op: 'curse', n: 3 }] },
  crystalgolem: { regular: 'armor', moves: [{ op: 'rowBottom', kind: 'ice' }] },
  icequeen: { regular: 'ice', moves: [{ op: 'drop', kind: 'lantern', n: 2, aim: 'random' }, { op: 'rowTop', kind: 'ice', gaps: 1 }, { op: 'squeeze', where: 'random', turns: 2 }] },
  // Zone 5
  coalimp: { regular: 'bomb', moves: [{ op: 'drop', kind: 'ingot', n: 1, aim: 'tall' }, { op: 'drop', kind: 'bomb', n: 3, aim: 'tall' }] },
  shadowelf: { regular: 'ice', moves: [{ op: 'squeeze', where: 'random', turns: 2 }, { op: 'curse', n: 2 }] },
  krampus: { regular: 'bomb', moves: [{ op: 'rowTop', kind: 'bomb', gaps: 2 }, { op: 'drop', kind: 'ingot', n: 2, aim: 'tall' }, { op: 'rowBottom', kind: 'armor' }, { op: 'squeeze', where: 'edges', turns: 2 }] }
};

const SHORT: Partial<Record<HazObstacle, string>> = { vineroot: 'VINE', snowball: 'SNOWBALL', lantern: 'LAMP' };
/** Short English line for the side panel / manual. */
export function hazOpText(m: HazOp): string {
  // short: it sits in the narrow NEXT card beside the board
  switch (m.op) {
    case 'drop': return `${m.n} ${SHORT[m.kind] ?? m.kind.toUpperCase()} ${m.aim === 'tall' ? 'TALL' : m.aim === 'short' ? 'LOW' : m.aim === 'center' ? 'MID' : 'RAND'}`;
    case 'curse': return `CURSE ${m.n}`;
    case 'rowTop': return `${m.kind.toUpperCase()} ROW TOP`;
    case 'rowBottom': return `${m.kind.toUpperCase()} ROW UP`;
    case 'squeeze': return `SEAL ${m.where === 'edges' ? 2 : 1} COL`;
  }
}

for (const kind of wildKinds) MONSTER_HAZARDS[kind] = wildFoes[kind].signature;
for (const kind of realmKinds) MONSTER_HAZARDS[kind] = realmFoes[kind].hazard;

for (const {zone,type,theme,encore} of REALMS) {
  const regular = (['bomb','ice','bomb','armor','ice'] as const)[theme];
  const n = Math.floor((zone-6)/5);
  const lead: HazOp[] = [
    {op:'rowTop',kind:regular,gaps:2}, {op:'rowBottom',kind:regular},
    {op:'squeeze',where:'edges',turns:2}, {op:'curse',n:2}, {op:'drop',kind:regular,n:3,aim:'tall'}
  ];
  const follow: HazOp[] = [
    {op:'squeeze',where:'random',turns:2}, {op:'drop',kind:'ice',n:3,aim:'short'},
    {op:'rowBottom',kind:'armor'}, {op:'rowTop',kind:'bomb',gaps:3}
  ];
  const moves = [lead[(theme+n)%5], follow[Math.floor(n/5)], lead[(theme+n+2)%5]];
  // PATCH 189: every guardian of the ten playable zones opens with its own special block
  if(zone===6) moves[0]={op:'drop',kind:'ingot',n:3,aim:'random'};
  if(zone===7) moves[0]={op:'rowTop',kind:'mould',gaps:3};
  if(zone===8) moves[0]={op:'drop',kind:'meteor',n:2,aim:'tall'};
  if(zone===9) moves[0]={op:'drop',kind:'gear',n:3,aim:'random'};
  if(zone===10) { moves[0]={op:'drop',kind:'lantern',n:2,aim:'random'}; moves[2]={op:'drop',kind:'vineroot',n:1,aim:'center'}; }
  MONSTER_HAZARDS[type] = {regular,moves:encore ? moves.reverse() : moves};
}
