export interface WorldMapNode {
  stageId: number;
  regionTh: string;
  regionEn: string;
  x: number;
  y: number;
  landmark: 'outpost' | 'village' | 'lake' | 'keep' | 'palace' | 'peak';
  hazardHint: string;
}

export const WORLD_W = 320;
export const WORLD_H = 240;

/**
 * 15-stage campaign across 5 zones aligned cleanly to the 4:3 pixel-art continent map (world_map_bg.png).
 */
export const WORLD_NODES: WorldMapNode[] = [
  // Zone 1 — Ginger Village (bottom-left cottages)
  { stageId: 1, regionTh: 'ทุ่งคุกกี้ชายป่า', regionEn: 'COOKIE MEADOW', x: 56, y: 212, landmark: 'outpost', hazardHint: 'น้ำแข็ง + ระเบิดนับถอยหลัง' },
  { stageId: 2, regionTh: 'บ่อเยลลี่หวาน', regionEn: 'JELLY POND', x: 118, y: 214, landmark: 'outpost', hazardHint: 'ศัตรูฟื้นเลือดได้ — รีบตีให้แรง' },
  { stageId: 3, regionTh: 'หมู่บ้านขนมปังขิง', regionEn: 'GINGER VILLAGE', x: 96, y: 184, landmark: 'village', hazardHint: 'น้ำแข็ง + ระเบิดนับถอยหลัง' },

  // Zone 2 — Frost Field & Frozen Lake (lower-right)
  { stageId: 4, regionTh: 'เนินภูตหิมะ', regionEn: 'IMP HILL', x: 158, y: 184, landmark: 'outpost', hazardHint: 'ลมหนาวสโลว์' },
  { stageId: 5, regionTh: 'ป่าหมาป่าน้ำแข็ง', regionEn: 'WOLF WOODS', x: 198, y: 204, landmark: 'outpost', hazardHint: 'โจมตีถี่ + พายุหิมะ' },
  { stageId: 6, regionTh: 'ลานหิมะเยือกแข็ง', regionEn: 'FROST FIELD', x: 242, y: 176, landmark: 'lake', hazardHint: 'พายุหิมะสโลว์ + ผลึกน้ำแข็ง' },

  // Zone 3 — Nutcracker Keep (middle-left fortress)
  { stageId: 7, regionTh: 'โรงงานของเล่น', regionEn: 'TOY FACTORY', x: 174, y: 150, landmark: 'outpost', hazardHint: 'คำสาปเริ่มปรากฏ + โล่ศัตรู' },
  { stageId: 8, regionTh: 'ห้องเก็บชีส', regionEn: 'CHEESE CELLAR', x: 118, y: 142, landmark: 'outpost', hazardHint: 'สไลม์เกราะ + ฟื้นเลือด' },
  { stageId: 9, regionTh: 'หอคอยนัทแคร็กเกอร์', regionEn: 'NUTCRACKER KEEP', x: 64, y: 118, landmark: 'keep', hazardHint: 'สไลม์เกราะ 2 ชั้น + โล่บอส' },

  // Zone 4 — Ice Palace (upper-right crystal spires)
  { stageId: 10, regionTh: 'ระเบียงแสงจันทร์', regionEn: 'MOONLIT HALL', x: 134, y: 112, landmark: 'outpost', hazardHint: 'หมอกคำสาป + ฟื้นเลือด' },
  { stageId: 11, regionTh: 'ประตูผลึก', regionEn: 'CRYSTAL GATE', x: 204, y: 108, landmark: 'outpost', hazardHint: 'โล่หนามาก — ต้องคอมโบใหญ่' },
  { stageId: 12, regionTh: 'ปราสาทเจ้าหญิงหิมะ', regionEn: 'ICE PALACE', x: 262, y: 82, landmark: 'palace', hazardHint: 'โซ่คำสาป + ระเบิดต่อเนื่อง' },

  // Zone 5 — Krampus Peak (top-center twilight citadel)
  { stageId: 13, regionTh: 'เหมืองถ่านหินเพลิง', regionEn: 'COAL MINE', x: 214, y: 72, landmark: 'outpost', hazardHint: 'สิ่งกีดขวาง 3 ชิ้น/รอบ' },
  { stageId: 14, regionTh: 'ช่องเขาเงามืด', regionEn: 'SHADOW PASS', x: 184, y: 58, landmark: 'outpost', hazardHint: 'ลอบสังหาร + ซ่อนตัว' },
  { stageId: 15, regionTh: 'ยอดเขาแครมปัส', regionEn: 'KRAMPUS PEAK', x: 160, y: 38, landmark: 'peak', hazardHint: 'บอสใหญ่คลั่ง + สิ่งกีดขวางครบชุด' }
];
