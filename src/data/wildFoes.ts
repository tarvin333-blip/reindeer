import type { MonsterHazard } from './monsterHazards';

interface WildFoe {
  zone: number;
  name: string;
  sprite: string;
  tint: string;
  reach: number;
  pace: number;
  strike: string;
  cast: string;
  signature: MonsterHazard;
}

// A second life for five recruit sprites. Their orbiting sparks mark hostile
// versions. Combat numbers come from the two ordinary enemies in their biome.
export const wildFoes = {
  thornpine: {
    zone: 1, name: 'Thorn Pine', sprite: 'pine_spirit', tint: '#87ffb5',
    reach: 54, pace: 27, strike: 'Needle Spray', cast: 'Root Bind',
    signature: { regular: 'ice', moves: [
      {op:'drop', kind:'ice', n:2, aim:'center'}, {op:'curse', n:1}
    ]}
  },
  driftyeti: {
    zone: 2, name: 'Drift Yeti', sprite: 'yeti_cub', tint: '#82eaff',
    reach: 52, pace: 44, strike: 'Snow Tackle', cast: 'Whiteout',
    signature: { regular: 'ice', moves: [
      {op:'squeeze', where:'edge', turns:1}, {op:'drop', kind:'ice', n:2, aim:'tall'}
    ]}
  },
  cavehex: {
    zone: 3, name: 'Hex Penguin', sprite: 'penguin_mage', tint: '#ffa4ed',
    reach: 75, pace: 30, strike: 'Rune Bolt', cast: 'Glass Cage',
    signature: { regular: 'armor', moves: [
      {op:'curse', n:2}, {op:'drop', kind:'armor', n:2, aim:'short'}
    ]}
  },
  riftowl: {
    zone: 4, name: 'Rift Owl', sprite: 'winter_owl', tint: '#e8b6ff',
    reach: 92, pace: 34, strike: 'Feather Cut', cast: 'Blind Spot',
    signature: { regular: 'ice', moves: [
      {op:'squeeze', where:'random', turns:1}, {op:'drop', kind:'ice', n:2, aim:'short'}
    ]}
  },
  forkimp: {
    zone: 5, name: 'Fork Imp', sprite: 'krampus_imp', tint: '#ff8c52',
    reach: 68, pace: 41, strike: 'Trident Jab', cast: 'Split Fuse',
    signature: { regular: 'bomb', moves: [
      {op:'drop', kind:'bomb', n:2, aim:'center'}, {op:'drop', kind:'armor', n:2, aim:'tall'}
    ]}
  }
} satisfies Record<string,WildFoe>;
export type WildKind = keyof typeof wildFoes;
export const wildKinds = Object.keys(wildFoes) as WildKind[];
export function wildFoe(type:string): WildFoe | undefined {
  return Object.prototype.hasOwnProperty.call(wildFoes,type) ? wildFoes[type as WildKind] : undefined;
}
