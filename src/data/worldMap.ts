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
  { stageId: 1, regionTh: 'Cookie Meadow', regionEn: 'COOKIE MEADOW', x: 56, y: 212, landmark: 'outpost', hazardHint: 'Ice + Countdown Bombs' },
  { stageId: 2, regionTh: 'Jelly Pond', regionEn: 'JELLY POND', x: 118, y: 214, landmark: 'outpost', hazardHint: 'Enemies heal — hit hard and fast' },
  { stageId: 3, regionTh: 'Gingerbread Village', regionEn: 'GINGER VILLAGE', x: 96, y: 184, landmark: 'village', hazardHint: 'Ice + Countdown Bombs' },

  // Zone 2 — Frost Field & Frozen Lake (lower-right)
  { stageId: 4, regionTh: 'Imp Hill', regionEn: 'IMP HILL', x: 158, y: 184, landmark: 'outpost', hazardHint: 'Chill wind slows you' },
  { stageId: 5, regionTh: 'Wolf Woods', regionEn: 'WOLF WOODS', x: 198, y: 204, landmark: 'outpost', hazardHint: 'Rapid attacks + blizzard' },
  { stageId: 6, regionTh: 'Frost Field', regionEn: 'FROST FIELD', x: 242, y: 176, landmark: 'lake', hazardHint: 'Blizzard slow + ice crystals' },

  // Zone 3 — Nutcracker Keep (middle-left fortress)
  { stageId: 7, regionTh: 'Toy Factory', regionEn: 'TOY FACTORY', x: 174, y: 150, landmark: 'outpost', hazardHint: 'Curses appear + enemy shields' },
  { stageId: 8, regionTh: 'Cheese Cellar', regionEn: 'CHEESE CELLAR', x: 118, y: 142, landmark: 'outpost', hazardHint: 'Armor slimes + healing' },
  { stageId: 9, regionTh: 'Nutcracker Keep', regionEn: 'NUTCRACKER KEEP', x: 64, y: 118, landmark: 'keep', hazardHint: 'Double-layer armor slimes + boss shield' },

  // Zone 4 — Ice Palace (upper-right crystal spires)
  { stageId: 10, regionTh: 'Moonlit Hall', regionEn: 'MOONLIT HALL', x: 134, y: 112, landmark: 'outpost', hazardHint: 'Curse mist + healing' },
  { stageId: 11, regionTh: 'Crystal Gate', regionEn: 'CRYSTAL GATE', x: 204, y: 108, landmark: 'outpost', hazardHint: 'Very thick shield — big combos needed' },
  { stageId: 12, regionTh: 'Ice Palace', regionEn: 'ICE PALACE', x: 262, y: 82, landmark: 'palace', hazardHint: 'Curse chains + chained bombs' },

  // Zone 5 — Krampus Peak (top-center twilight citadel)
  { stageId: 13, regionTh: 'Coal Mine', regionEn: 'COAL MINE', x: 214, y: 72, landmark: 'outpost', hazardHint: '3 obstacles per turn' },
  { stageId: 14, regionTh: 'Shadow Pass', regionEn: 'SHADOW PASS', x: 184, y: 58, landmark: 'outpost', hazardHint: 'Assassination + stealth' },
  { stageId: 15, regionTh: 'Krampus Peak', regionEn: 'KRAMPUS PEAK', x: 160, y: 38, landmark: 'peak', hazardHint: 'Raging boss + full obstacle set' }
];
