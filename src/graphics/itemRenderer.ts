import { winterTile } from '../graphics/winterArt';
import { ITEMS, lookOf } from '../data/itemsAndStages';
import { px, shadeHex } from './pixelPrimitives';

export function drawItemIcon16(canvasEl: HTMLCanvasElement | null, realId: string): void {
  const itemId = lookOf(realId);
  if (!canvasEl || winterTile(canvasEl, realId, true)) return;
  const c = canvasEl.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, 16, 16);
  const it = ITEMS[itemId];
  if (!it) return;

  if (it.slot === 'head') {
    if (itemId === 'head_beanie') {
      px(c, 3, 5, '#cf7278', 10, 6); px(c, 5, 3, '#e69ea3', 6, 3);
      px(c, 2, 10, '#efe6d8', 12, 3); px(c, 7, 1, '#efe6d8', 2, 2);
    } else if (itemId === 'head_helm') {
      px(c, 3, 4, '#a58fbc', 10, 8); px(c, 5, 4, '#d2c2e3', 5, 3);
      px(c, 3, 10, '#dfb96e', 10, 2); px(c, 7, 2, '#cf7278', 2, 4);
    } else if (itemId === 'head_wizard') {
      px(c, 1, 11, '#557994', 14, 3); px(c, 4, 6, '#83a8c2', 8, 5);
      px(c, 6, 2, '#b1cee3', 4, 4); px(c, 4, 10, '#dfb96e', 8, 1);
    } else if (itemId === 'head_hood') {
      px(c, 3, 4, '#7ea890', 10, 8); px(c, 5, 4, '#accbb9', 6, 3);
      px(c, 3, 10, '#efe6d8', 10, 2);
    } else if (itemId === 'head_frostantler') {
      px(c, 3, 9, '#b9e3f5', 10, 3); px(c, 3, 3, '#6d5a4f', 2, 6); px(c, 11, 3, '#6d5a4f', 2, 6); px(c, 7, 7, '#cf4b4b', 2, 2);
    } else if (itemId === 'head_elfcap') {
      px(c, 3, 4, '#3f7a4b', 10, 8); px(c, 5, 4, '#5f9a6e', 6, 3);
      px(c, 3, 10, '#2f5d39', 10, 2); px(c, 11, 2, '#e8dfd0', 2, 4);
    } else if (itemId === 'head_crown') {
      px(c, 2, 7, '#dfb96e', 12, 5); px(c, 2, 4, '#f0d89e', 3, 3);
      px(c, 6, 3, '#f0d89e', 4, 4); px(c, 11, 4, '#f0d89e', 3, 3);
      px(c, 7, 9, '#cf7278', 2, 2);
    } else {
      px(c, 3, 9, '#cf7278', 10, 3); px(c, 2, 3, '#dfb96e', 2, 6);
      px(c, 12, 3, '#dfb96e', 2, 6); px(c, 6, 7, '#7ea890', 4, 2);
    }
  } else if (it.slot === 'weapon') {
    if (itemId === 'wpn_scythe') {
      px(c, 8, 4, '#4a5663', 2, 11); px(c, 2, 2, '#9fdcf2', 10, 2); px(c, 1, 3, '#d5f3fc', 3, 2); px(c, 2, 5, '#73ccf5', 2, 1);
    } else if (itemId === 'wpn_bow') {
      px(c, 9, 1, '#b2302f', 3, 3); px(c, 8, 4, '#b2302f', 3, 8); px(c, 9, 12, '#2f6b3f', 3, 3);
      px(c, 6, 2, '#efe6d8', 1, 12); px(c, 3, 8, '#dfb96e', 5, 1);
    } else if (itemId === 'wpn_sword') {
      for (let i = 0; i < 8; i++) {
        px(c, 12 - i, 2 + i, '#dce7f0', 2, 2);
        px(c, 12 - i, 2 + i, '#f1e9db', 1, 1);
      }
      px(c, 3, 9, '#dfb96e', 5, 2); px(c, 2, 11, '#9e7250', 2, 3);
    } else if (itemId === 'wpn_hammer') {
      px(c, 7, 6, '#9e7250', 2, 9);
      px(c, 3, 2, '#a58fbc', 10, 5); px(c, 4, 2, '#d2c2e3', 6, 2);
      px(c, 3, 6, '#745e8c', 10, 1);
    } else if (itemId === 'wpn_icestaff') {
      px(c, 7, 6, '#8f6a56', 2, 9);
      px(c, 5, 1, '#83a8c2', 6, 6); px(c, 6, 2, '#e6f0f7', 4, 3);
    } else if (itemId === 'wpn_bellwand') {
      px(c, 7, 6, '#b8946e', 2, 9);
      px(c, 5, 2, '#dfb96e', 6, 5); px(c, 6, 3, '#f5e4b3', 3, 2);
    } else if (itemId === 'wpn_candygs') {
      px(c, 6, 1, '#cf7278', 4, 10); px(c, 6, 3, '#efe6d8', 4, 2); px(c, 6, 7, '#efe6d8', 4, 2);
      px(c, 4, 10, '#dfb96e', 8, 2); px(c, 7, 12, '#9c4d54', 2, 3);
    } else {
      px(c, 7, 3, '#6b5a7a', 2, 12);
      px(c, 2, 2, '#83a8c2', 5, 6); px(c, 9, 2, '#83a8c2', 5, 6);
      px(c, 2, 2, '#e6f0f7', 1, 6); px(c, 13, 2, '#e6f0f7', 1, 6);
    }
  } else if (it.slot === 'outfit') {
    const col = itemId === 'outfit_vanguard'
      ? '#a58fbc'
      : itemId === 'outfit_frost'
        ? '#83a8c2'
        : itemId === 'outfit_cleric'
          ? '#7ea890'
          : itemId === 'outfit_archer'
            ? '#4f8a5c'
          : itemId === 'outfit_reaper'
            ? '#a8293a'
          : itemId === 'outfit_apron'
            ? '#e8dfd0'
            : itemId === 'outfit_yukata'
              ? '#d98c9e'
              : '#cf7278';
    px(c, 3, 3, col, 10, 10); px(c, 4, 3, shadeHex(col, 22), 4, 4);
    px(c, 3, 11, shadeHex(col, -26), 10, 2); px(c, 6, 4, '#dfb96e', 4, 7);
  }
}
