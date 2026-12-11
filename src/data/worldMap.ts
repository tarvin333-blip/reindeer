export interface WorldMapNode {
  stageId: number;
  regionTh: string;
  regionEn: string;
  x: number;
  y: number;
  landmark: 'outpost' | 'village' | 'lake' | 'keep' | 'palace' | 'peak';
  hazardHint: string;
}

export const WORLD_W = 215;
export const WORLD_H = 192;

/**
 * 15-stage campaign across 5 zones (2 regular enemy outposts + 1 boss landmark per zone).
 * The road winds upward from the camp (bottom) to Krampus Peak (top).
 */
export const WORLD_NODES: WorldMapNode[] = [
  // Zone 1 — Ginger Village
  { stageId: 1, regionTh: 'ทุ่งคุกกี้ชายป่า', regionEn: 'COOKIE MEADOW', x: 108, y: 170, landmark: 'outpost', hazardHint: 'น้ำแข็ง + ระเบิดนับถอยหลัง' },
  { stageId: 2, regionTh: 'บ่อเยลลี่หวาน', regionEn: 'JELLY POND', x: 76, y: 166, landmark: 'outpost', hazardHint: 'บอสฟื้นเลือดได้ — รีบตีให้แรง' },
  { stageId: 3, regionTh: 'หมู่บ้านขนมปังขิง', regionEn: 'GINGER VILLAGE', x: 42, y: 150, landmark: 'village', hazardHint: 'น้ำแข็ง + ระเบิดนับถอยหลัง' },
  // Zone 2 — Frost Field
  { stageId: 4, regionTh: 'เนินภูตหิมะ', regionEn: 'IMP HILL', x: 80, y: 140, landmark: 'outpost', hazardHint: 'ลมหนาวสโลว์' },
  { stageId: 5, regionTh: 'ป่าหมาป่าน้ำแข็ง', regionEn: 'WOLF WOODS', x: 116, y: 144, landmark: 'outpost', hazardHint: 'โจมตีถี่ + พายุหิมะ' },
  { stageId: 6, regionTh: 'ลานหิมะเยือกแข็ง', regionEn: 'FROST FIELD', x: 156, y: 132, landmark: 'lake', hazardHint: 'พายุหิมะสโลว์ + ผลึกน้ำแข็ง' },
  // Zone 3 — Nutcracker Keep
  { stageId: 7, regionTh: 'โรงงานของเล่น', regionEn: 'TOY FACTORY', x: 134, y: 112, landmark: 'outpost', hazardHint: 'คำสาปเริ่มปรากฏ + โล่ศัตรู' },
  { stageId: 8, regionTh: 'ห้องเก็บชีส', regionEn: 'CHEESE CELLAR', x: 98, y: 106, landmark: 'outpost', hazardHint: 'สไลม์เกราะ + ฟื้นเลือด' },
  { stageId: 9, regionTh: 'หอคอยนัทแคร็กเกอร์', regionEn: 'NUTCRACKER KEEP', x: 60, y: 94, landmark: 'keep', hazardHint: 'สไลม์เกราะ 2 ชั้น + โล่บอส' },
  // Zone 4 — Ice Palace
  { stageId: 10, regionTh: 'ระเบียงแสงจันทร์', regionEn: 'MOONLIT HALL', x: 94, y: 80, landmark: 'outpost', hazardHint: 'หมอกคำสาป + ฟื้นเลือด' },
  { stageId: 11, regionTh: 'ประตูผลึก', regionEn: 'CRYSTAL GATE', x: 128, y: 76, landmark: 'outpost', hazardHint: 'โล่หนามาก — ต้องคอมโบใหญ่' },
  { stageId: 12, regionTh: 'ปราสาทเจ้าหญิงหิมะ', regionEn: 'ICE PALACE', x: 162, y: 64, landmark: 'palace', hazardHint: 'โซ่คำสาป + ระเบิดต่อเนื่อง' },
  // Zone 5 — Krampus Peak
  { stageId: 13, regionTh: 'เหมืองถ่านหินเพลิง', regionEn: 'COAL MINE', x: 148, y: 44, landmark: 'outpost', hazardHint: 'สิ่งกีดขวาง 3 ชิ้น/รอบ' },
  { stageId: 14, regionTh: 'ช่องเขาเงามืด', regionEn: 'SHADOW PASS', x: 126, y: 36, landmark: 'outpost', hazardHint: 'ลอบสังหาร + ซ่อนตัว' },
  { stageId: 15, regionTh: 'ยอดเขาแครมปัส', regionEn: 'KRAMPUS PEAK', x: 100, y: 26, landmark: 'peak', hazardHint: 'บอสใหญ่คลั่ง + สิ่งกีดขวางครบชุด' }
];
