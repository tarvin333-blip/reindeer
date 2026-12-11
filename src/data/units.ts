export type UnitStyleKey = 'boys' | 'girls' | 'mascots';

export interface TierSpec {
  tier: number;
  r: number;
  dmg: number;
  trait: string;
}

export interface UnitStyleDef {
  name: string;
  bg: string;
  rim: string;
  accent: string;
}

export const TIER_SPECS: TierSpec[] = [
  { tier: 1, r: 17, dmg: 12, trait: '+6 เหรียญทอง' },
  { tier: 2, r: 22, dmg: 22, trait: 'ฮีล HP +6%' },
  { tier: 3, r: 27, dmg: 38, trait: 'ตีแรง + CRIT +12%' },
  { tier: 4, r: 32, dmg: 58, trait: 'แช่แข็งบอส 1 เทิร์น' },
  { tier: 5, r: 38, dmg: 85, trait: 'สร้างโล่ +18 DEF' },
  { tier: 6, r: 44, dmg: 135, trait: 'ระเบิดยักษ์ x2.1!' }
];

export const UNIT_STYLES: Record<UnitStyleKey, UnitStyleDef[]> = {
  boys: [
    { name: 'หนุ่มขนมปังขิง', bg: '#d9b89c', rim: '#a67b5b', accent: '#cf7278' },
    { name: 'เอลฟ์ฝึกหัด',    bg: '#b5d6c3', rim: '#537a64', accent: '#dfb96e' },
    { name: 'กวางหนุ่มนักรบ',  bg: '#e6c2a8', rim: '#8f5d42', accent: '#cf7278' },
    { name: 'อัศวินน้ำแข็ง',   bg: '#b5cfe3', rim: '#50799c', accent: '#f1e9db' },
    { name: 'เจ้าชายหิมะ',    bg: '#d2c2e3', rim: '#77628f', accent: '#dfb96e' },
    { name: 'ซานต้าสายกล้าม',  bg: '#e8a9ae', rim: '#9c4d54', accent: '#f1e9db' }
  ],
  girls: [
    { name: 'สาวน้อยคุกกี้',   bg: '#e8c4b0', rim: '#a67b5b', accent: '#cf7278' },
    { name: 'เอลฟ์บาริสต้า',  bg: '#b9dbcb', rim: '#537a64', accent: '#f1e9db' },
    { name: 'สาวน้อยเรนเดียร์', bg: '#ebd0b9', rim: '#966347', accent: '#cf7278' },
    { name: 'เจ้าหญิงเกล็ดหิมะ', bg: '#bad6eb', rim: '#50799c', accent: '#dfb96e' },
    { name: 'นางฟ้าต้นสน',    bg: '#d7c6e8', rim: '#77628f', accent: '#eed59e' },
    { name: 'ซานต้าสาว',      bg: '#ebaeb4', rim: '#9c4d54', accent: '#f1e9db' }
  ],
  mascots: [
    { name: 'คุกกี้จิ๋ว',      bg: '#dec0a4', rim: '#9e724d', accent: '#7ea890' },
    { name: 'เอลฟ์จิ๋ว',       bg: '#b8d9c5', rim: '#537a64', accent: '#cf7278' },
    { name: 'กวางเรนเดียร์',   bg: '#d4b499', rim: '#7d5338', accent: '#e8dfd0' },
    { name: 'เพนกวินหิมะ',    bg: '#b5d0e3', rim: '#4f7696', accent: '#dfb96e' },
    { name: 'ตุ๊กตาหิมะ',     bg: '#d6dce3', rim: '#6f7e91', accent: '#cf7278' },
    { name: 'ราชากวางทอง',    bg: '#ebd4a4', rim: '#a37b36', accent: '#cf7278' }
  ]
};
