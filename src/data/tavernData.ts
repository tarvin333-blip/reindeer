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
    name: 'ช็อกโกแลตร้อนอุ่นใจ',
    costCoins: 25,
    bondXp: 25,
    desc: 'นั่งจิบโกโก้ข้างเตาผิง เพิ่มสายสัมพันธ์ +25 XP'
  },
  {
    id: 'gift_wine',
    name: 'ไวน์ผลไม้ฤดูหนาว',
    costCoins: 55,
    bondXp: 60,
    desc: 'ชนแก้วใต้แสงเทียนในบาร์ เพิ่มสายสัมพันธ์ +60 XP'
  },
  {
    id: 'gift_ribbon',
    name: 'ริบบิ้นดาวคริสต์มาส',
    costCoins: 110,
    bondXp: 130,
    desc: 'ของขวัญสุดพิเศษ เพิ่มสายสัมพันธ์ +130 XP'
  }
];

export const TAVERN_QUESTS: TavernQuestDef[] = [
  {
    id: 'q_clear_s1',
    title: 'ปราบขุนพลขนมปังขิง',
    desc: 'เอาชนะบอสเขต 1 ด่าน 3 (หมู่บ้านขนมปังขิง) ให้สำเร็จ',
    target: 1,
    rewardCoins: 110,
    rewardGems: 1,
    getProgress: s => ((s.stars[3] || 0) > 0 ? 1 : 0)
  },
  {
    id: 'q_combos_8',
    title: 'ปรมาจารย์โดมิโน',
    desc: 'ระเบิดคอมโบในฉากต่อสู้สะสมครบ 8 ครั้ง',
    target: 8,
    rewardCoins: 110,
    rewardGems: 1,
    getProgress: s => s.questStats?.combos || 0
  },
  {
    id: 'q_wins_3',
    title: 'นักล่าแห่งเหมันต์',
    desc: 'ชนะการต่อสู้สะสมครบ 3 ครั้ง (ด่านไหนก็ได้)',
    target: 3,
    rewardCoins: 140,
    rewardGems: 2,
    getProgress: s => s.questStats?.wins || 0
  },
  {
    id: 'q_build_3',
    title: 'ผู้พัฒนาแคมป์หิมะ',
    desc: 'ปลดล็อกอาคารในแคมป์ครบ 4 แห่ง',
    target: 4,
    rewardCoins: 160,
    rewardGems: 2,
    getProgress: s => Object.values(s.facilities || {}).filter(v => v > 0).length
  },
  {
    id: 'q_bond_lv2',
    title: 'ค่ำคืนแรกในบาร์เรนเดียร์',
    desc: 'สานสัมพันธ์กับยูนิตใดก็ได้จนถึงระดับหัวใจ LV.2',
    target: 1,
    rewardCoins: 120,
    rewardGems: 2,
    getProgress: s => (Object.values(s.unitBonds || {}).some(xp => getBondLevel(xp) >= 2) ? 1 : 0)
  },
  {
    id: 'q_clear_z3',
    title: 'ผู้พิชิตหอคอยนัทแคร็กเกอร์',
    desc: 'เอาชนะบอสเขต 3 ด่าน 9 (จอมพลนัทแคร็กเกอร์)',
    target: 1,
    rewardCoins: 240,
    rewardGems: 3,
    getProgress: s => ((s.stars[9] || 0) > 0 ? 1 : 0)
  },
  {
    id: 'q_stars_15',
    title: 'ตำนานแดนหิมะ',
    desc: 'สะสมดาวจากแผนที่โลกครบ 15 ดวง',
    target: 15,
    rewardCoins: 280,
    rewardGems: 4,
    getProgress: s => Object.values(s.stars || {}).reduce((acc, v) => acc + v, 0)
  },
  {
    id: 'q_clear_krampus',
    title: 'ผู้กอบกู้คืนคริสต์มาส',
    desc: 'โค่นจอมมารแครมปัสในด่าน 15 สำเร็จ!',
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
      text: `"คืนนี้หิมะตกหนักนะ... ขอบคุณที่อยู่ข้างๆ กันมาตลอด พลังทั้งหมดของฉันเป็นของนายคนเดียวแล้วล่ะ!" (+24% พลังต่อสู้ถาวร!)`
    };
  }
  if (bondLv === 4) {
    return {
      title: `♥ สายสัมพันธ์ลึกซึ้ง (LV.4) — ${unitName}`,
      text: `"หน้าแดงเพราะไวน์อุ่นๆ หรอกนะ ไม่ใช่เพราะนายมองใกล้เกินไปสักหน่อย... เอ้า ดื่มอีกแก้วสิ!" (+18% พลังต่อสู้ถาวร)`
    };
  }
  if (bondLv === 3) {
    return {
      title: `♥ คู่หูรู้ใจ (LV.3) — ${unitName}`,
      text: `"เวลาออกรบกับนายทีไร ฉันรู้สึกอุ่นใจทุกทีเลยนะ ไว้จบศึกนี้เรามานั่งดื่มกันสองต่อสองอีกนะ!" (+12% พลังต่อสู้ถาวร)`
    };
  }
  return {
    title: `♥ เริ่มสนิทกันแล้ว (LV.2) — ${unitName}`,
    text: `"ของขวัญนี่ให้ฉันเหรอ? ขอบใจนะ! งั้นศึกหน้าฉันจะทุ่มพลังช่วยนายเต็มที่เลย!" (+6% พลังต่อสู้ถาวร)`
  };
}
