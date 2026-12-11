export interface WorldMapNode {
  stageId: number;
  regionTh: string;
  regionEn: string;
  x: number;
  y: number;
  landmark: 'village' | 'lake' | 'keep' | 'palace' | 'peak';
  hazardHint: string;
}

export const WORLD_W = 215;
export const WORLD_H = 192;

export const WORLD_NODES: WorldMapNode[] = [
  {
    stageId: 1,
    regionTh: 'หมู่บ้านขนมปังขิง',
    regionEn: 'GINGER VILLAGE',
    x: 44,
    y: 152,
    landmark: 'village',
    hazardHint: 'น้ำแข็ง + ระเบิดนับถอยหลัง'
  },
  {
    stageId: 2,
    regionTh: 'ลานหิมะเยือกแข็ง',
    regionEn: 'FROST FIELD',
    x: 154,
    y: 134,
    landmark: 'lake',
    hazardHint: 'พายุหิมะสโลว์ + ผลึกน้ำแข็ง'
  },
  {
    stageId: 3,
    regionTh: 'หอคอยนัทแคร็กเกอร์',
    regionEn: 'NUTCRACKER KEEP',
    x: 62,
    y: 96,
    landmark: 'keep',
    hazardHint: 'สไลม์เกราะ 2 ชั้น + โล่บอส'
  },
  {
    stageId: 4,
    regionTh: 'ปราสาทเจ้าหญิงหิมะ',
    regionEn: 'ICE PALACE',
    x: 158,
    y: 66,
    landmark: 'palace',
    hazardHint: 'โซ่คำสาป + ระเบิดต่อเนื่อง'
  },
  {
    stageId: 5,
    regionTh: 'ยอดเขาแครมปัส',
    regionEn: 'KRAMPUS PEAK',
    x: 106,
    y: 30,
    landmark: 'peak',
    hazardHint: 'บอสใหญ่คลั่ง + สิ่งกีดขวางครบชุด'
  }
];
