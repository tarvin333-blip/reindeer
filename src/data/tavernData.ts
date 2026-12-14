import type { SaveState } from '../state/saveStore';

export interface TavernQuestDef {
  id: string;
  title: string;
  desc: string;
  target: number;
  rewardCoins: number;
  rewardGems: number;
  getProgress: (s: SaveState) => number;
}

export interface BondGiftDef {
  id: string;
  name: string;
  costCoins: number;
  bondXp: number;
  desc: string;
}

export const BOND_THRESHOLDS = [0, 30, 80, 150, 250]; // Lv.1..Lv.5

export function getBondLevel(xp: number): number {
  let lv = 1;
  for (let i = 1; i < BOND_THRESHOLDS.length; i++) {
    if (xp >= BOND_THRESHOLDS[i]) lv = i + 1;
  }
  return lv;
}

export function getBondPowerMult(xp: number): number {
  const lv = getBondLevel(xp);
  // +6% permanent unit power per bond level above Lv.1 (up to +24% at Lv.5!)
  return 1 + (lv - 1) * 0.06;
}

export const BOND_GIFTS: BondGiftDef[] = [
  {
    id: 'gift_cocoa',
    name: 'Cozy Hot Chocolate',
    costCoins: 25,
    bondXp: 25,
    desc: 'Sip cocoa by the fireplace. Bond +25 XP'
  },
  {
    id: 'gift_wine',
    name: 'Winter Fruit Wine',
    costCoins: 55,
    bondXp: 60,
    desc: 'Clink glasses by candlelight in the tavern. Bond +60 XP'
  },
  {
    id: 'gift_ribbon',
    name: 'Christmas Star Ribbon',
    costCoins: 110,
    bondXp: 130,
    desc: 'A very special gift. Bond +130 XP'
  }
];

export const TAVERN_QUESTS: TavernQuestDef[] = [
  {
    id: 'q_clear_s1',
    title: 'Defeat the Gingerbread General',
    desc: 'Beat the Zone 1 boss on Stage 3 (Gingerbread Village)',
    target: 1,
    rewardCoins: 110,
    rewardGems: 1,
    getProgress: s => ((s.stars[3] || 0) > 0 ? 1 : 0)
  },
  {
    id: 'q_combos_8',
    title: 'Domino Grandmaster',
    desc: 'Trigger 8 combo blasts in battle',
    target: 8,
    rewardCoins: 110,
    rewardGems: 1,
    getProgress: s => s.questStats?.combos || 0
  },
  {
    id: 'q_wins_3',
    title: 'Winter Hunter',
    desc: 'Win 3 battles (any stage)',
    target: 3,
    rewardCoins: 140,
    rewardGems: 2,
    getProgress: s => s.questStats?.wins || 0
  },
  {
    id: 'q_build_3',
    title: 'Snow Camp Builder',
    desc: 'Unlock 4 buildings in camp',
    target: 4,
    rewardCoins: 160,
    rewardGems: 2,
    getProgress: s => Object.values(s.facilities || {}).filter(v => v > 0).length
  },
  {
    id: 'q_bond_lv2',
    title: 'First Night at the Reindeer Tavern',
    desc: 'Raise any unit\'s bond to Heart LV.2',
    target: 1,
    rewardCoins: 120,
    rewardGems: 2,
    getProgress: s => (Object.values(s.unitBonds || {}).some(xp => getBondLevel(xp) >= 2) ? 1 : 0)
  },
  {
    id: 'q_clear_z3',
    title: 'Conqueror of Nutcracker Tower',
    desc: 'Beat the Zone 3 boss on Stage 9 (Marshal Nutcracker)',
    target: 1,
    rewardCoins: 240,
    rewardGems: 3,
    getProgress: s => ((s.stars[9] || 0) > 0 ? 1 : 0)
  },
  {
    id: 'q_stars_15',
    title: 'Legend of the Snowlands',
    desc: 'Collect 15 stars from boss challenges',
    target: 15,
    rewardCoins: 280,
    rewardGems: 4,
    getProgress: s => Object.values(s.stars || {}).reduce((acc, v) => acc + v, 0)
  },
  {
    id: 'q_clear_krampus',
    title: 'Savior of Christmas',
    desc: 'Defeat Demon Lord Krampus on Stage 15!',
    target: 1,
    rewardCoins: 500,
    rewardGems: 6,
    getProgress: s => ((s.stars[15] || 0) > 0 ? 1 : 0)
  }
];

export function getBondEventLine(unitName: string, bondLv: number): { title: string; text: string } {
  if (bondLv >= 5) {
    return {
      title: `♥ MAX BOND (LV.5) — ${unitName}`,
      text: `"The snow is falling hard tonight... thank you for always being by my side. All my power belongs to you now!" (+24% permanent battle power!)`
    };
  }
  if (bondLv === 4) {
    return {
      title: `♥ Deep Bond (LV.4) — ${unitName}`,
      text: `"I'm only flushed from the warm wine, not because you're looking so close... Here, have another cup!" (+18% permanent battle power)`
    };
  }
  if (bondLv === 3) {
    return {
      title: `♥ Trusted Partner (LV.3) — ${unitName}`,
      text: `"Every time I fight beside you, I feel safe. Once this war ends, let's drink together again, just the two of us!" (+12% permanent battle power)`
    };
  }
  return {
    title: `♥ Getting Close (LV.2) — ${unitName}`,
    text: `"This gift is for me? Thanks! Then I'll give my all to help you in the next fight!" (+6% permanent battle power)`
  };
}
