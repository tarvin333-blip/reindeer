/**
 * Wilds points of interest (PATCH 45): every map holds 5 landmarks in their own clearings —
 * Ancient Ruins (guarded relic chest), Abandoned Hut (search: supplies / stash / ambush),
 * Giant Tree (rest or shake the branches), Crystal Spring (full heal or fish), Deep Pit
 * (descend into a hard fight for a big reward).
 * Ground parts are painted into the static base canvas; tall parts (pillars, hut, tree) are drawn
 * in the y-sorted queue so the hero walks behind / in front of them correctly.
 * Code-drawn placeholders until the user's sprite art arrives (see LANDMARK_ART).
 */
import type { Biome } from '../data/exploreData';

export type LandmarkKind = 'ruins' | 'hut' | 'tree' | 'spring' | 'pit';
export const LANDMARK_KINDS: LandmarkKind[] = ['ruins', 'hut', 'tree', 'spring', 'pit'];
export const LANDMARK_NAME: Record<LandmarkKind, string> = {
  ruins: 'ANCIENT RUINS',
  hut: 'ABANDONED HUT',
  tree: 'GIANT TREE',
  spring: 'CRYSTAL SPRING',
  pit: 'DEEP PIT'
};
export const LANDMARK_ICON: Record<LandmarkKind, string> = { ruins: '🏛️', hut: '🛖', tree: '🌳', spring: '💧', pit: '🕳️' };

export interface Landmark {
  id: number; // 400 + index (saved in expedition.used when done)
  kind: LandmarkKind;
  tx: number;
  ty: number;
  /** interaction point in world px */
  x: number;
  y: number;
  done: boolean;
  armed: boolean;
  seen: boolean;
}

const T = 16;

/** Tiles each landmark blocks (kind 2 = water, 3 = solid structure), relative to its centre tile. */
export function landmarkFootprint(kind: LandmarkKind): { dx: number; dy: number; k: 2 | 3 }[] {
  const out: { dx: number; dy: number; k: 2 | 3 }[] = [];
  const add = (dx: number, dy: number, k: 2 | 3 = 3): void => { out.push({ dx, dy, k }); };
  switch (kind) {
    case 'ruins':
      add(-3, -2); add(-1, -3); add(1, -3); add(3, -2); // standing pillars
      break;
    case 'hut':
      for (let dy = -3; dy <= -1; dy++) for (let dx = -1; dx <= 1; dx++) add(dx, dy);
      break;
    case 'tree':
      add(-1, -1); add(0, -1);
      break;
    case 'spring':
      for (let dy = -3; dy <= -1; dy++) for (let dx = -2; dx <= 2; dx++) if (!(Math.abs(dx) === 2 && dy !== -2)) add(dx, dy, 2);
      break;
    case 'pit':
      for (let dy = -2; dy <= 0; dy++) for (let dx = -1; dx <= 1; dx++) add(dx, dy);
      break;
  }
  return out;
}

/** Interaction point (where the hero stands to trigger it), in world px. */
export function landmarkPoint(kind: LandmarkKind, tx: number, ty: number): { x: number; y: number } {
  switch (kind) {
    case 'tree': return { x: tx * T, y: ty * T + 8 + T };
    case 'spring': return { x: tx * T + 8, y: ty * T + 8 };
    case 'pit': return { x: tx * T + 8, y: (ty + 1) * T + 10 };
    default: return { x: tx * T + 8, y: ty * T + 8 };
  }
}

// ───────────────────────── drawing ─────────────────────────
function px(c: CanvasRenderingContext2D, col: string, x: number, y: number, w: number, h: number): void {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

/** Ground layer (base canvas, drawn once): floors, water rims, the pit hole. */
export function drawLandmarkGround(c: CanvasRenderingContext2D, lm: Landmark, bm: Biome): void {
  const cx = lm.tx * T + 8;
  const cy = lm.ty * T + 8;
  switch (lm.kind) {
    case 'ruins': {
      // cracked flagstone floor
      for (let dy = -3; dy <= 1; dy++) for (let dx = -3; dx <= 3; dx++) {
        if ((dx * 7 + dy * 3) % 5 === 0) continue; // missing stones
        const x = cx - 8 + dx * T;
        const y = cy - 8 + dy * T;
        px(c, '#b9b2a8', x + 1, y + 1, 14, 14);
        px(c, '#cfc8bd', x + 1, y + 1, 14, 2);
        px(c, '#9d958a', x + 1, y + 13, 14, 2);
        if ((dx + dy) & 1) px(c, '#8f877c', x + 5, y + 6, 5, 1);
      }
      break;
    }
    case 'hut':
      // trodden dirt yard + path to the door
      for (let dy = -3; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) px(c, 'rgba(140,110,80,0.22)', cx - 8 + dx * T, cy - 8 + dy * T, T, T);
      for (let i = 0; i < 4; i++) px(c, '#a88d6c', cx - 3 + ((i * 3) % 4) - 1, cy - 2 + i * 4, 6, 3);
      break;
    case 'tree':
      // big soft shadow + roots
      px(c, 'rgba(40,60,50,0.18)', cx - 40, cy - 28, 64, 30);
      px(c, 'rgba(40,60,50,0.16)', cx - 34, cy - 34, 52, 6);
      px(c, '#6a4a34', cx - 26, cy - 10, 8, 3); px(c, '#6a4a34', cx + 2, cy - 10, 10, 3);
      px(c, '#6a4a34', cx - 30, cy - 8, 5, 2); px(c, '#6a4a34', cx + 10, cy - 8, 6, 2);
      break;
    case 'spring': {
      // stone ring around the water (water tiles are drawn as ponds by the biome art)
      const top = cy - 3 * T - 8;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        const x = cx + Math.cos(a) * 44;
        const y = cy - 2 * T + Math.sin(a) * 28;
        if (y < top - 4) continue;
        px(c, '#8c95a4', x - 3, y - 2, 7, 5);
        px(c, '#b4bcc8', x - 3, y - 2, 7, 2);
      }
      void bm;
      break;
    }
    case 'pit': {
      const x0 = cx - 8 - T;
      const y0 = cy - 8 - 2 * T;
      // rocky rim, then rings getting darker towards the bottom (no outline, stepped colours)
      px(c, '#7d7468', x0 - 4, y0 - 3, 3 * T + 8, 3 * T + 6);
      px(c, '#5a5248', x0, y0, 3 * T, 3 * T);
      px(c, '#3e3730', x0 + 5, y0 + 6, 3 * T - 10, 3 * T - 10);
      px(c, '#28221d', x0 + 10, y0 + 12, 3 * T - 20, 3 * T - 20);
      px(c, '#140f0c', x0 + 15, y0 + 18, 3 * T - 30, 3 * T - 28);
      // rope ladder hanging in from the south lip
      for (let i = 0; i < 6; i++) px(c, '#c9a46a', cx - 4, y0 + 3 * T - 6 - i * 6, 9, 2);
      px(c, '#9a7848', cx - 5, y0 + 12, 2, 3 * T - 14); px(c, '#9a7848', cx + 4, y0 + 12, 2, 3 * T - 14);
      break;
    }
  }
}

/** Tall parts, drawn y-sorted with the hero. Returns the sort y (world px). */
export function landmarkTallY(lm: Landmark): number | null {
  switch (lm.kind) {
    case 'ruins': return lm.ty * T - 2 * T + 14;
    case 'hut': return lm.ty * T - 1;
    case 'tree': return lm.ty * T - 2;
    default: return null;
  }
}

export function drawLandmarkTall(c: CanvasRenderingContext2D, lm: Landmark, camX: number, camY: number, tSec: number, bm: Biome): void {
  const cx = lm.tx * T + 8 - camX;
  const cy = lm.ty * T + 8 - camY;
  switch (lm.kind) {
    case 'ruins': {
      const pillar = (dx: number, dy: number, h: number, broken: boolean): void => {
        const x = cx + dx * T - 6;
        const by = cy + dy * T + 6;
        px(c, 'rgba(54,45,66,0.25)', x - 1, by - 1, 14, 3);
        px(c, '#a8a196', x, by - h, 12, h);
        px(c, '#c9c2b6', x, by - h, 3, h);
        px(c, '#878074', x + 9, by - h, 3, h);
        px(c, '#d8d2c6', x - 2, by - h - 3, 16, 4); // capital
        if (broken) { px(c, '#a8a196', x + 2, by - h - 6, 5, 3); px(c, '#d8d2c6', x - 1, by - h - 3, 6, 1); }
        else px(c, bm.snow, x - 2, by - h - 5, 16, 2); // snow cap
        px(c, '#6f8a5e', x + 1, by - 9, 3, 6); // moss
      };
      pillar(-3, -2, 30, true);
      pillar(-1, -3, 40, false);
      pillar(1, -3, 36, true);
      pillar(3, -2, 26, false);
      break;
    }
    case 'hut': {
      const x = cx - 26;
      const base = cy - 2;
      px(c, 'rgba(54,45,66,0.28)', x - 2, base - 2, 56, 4);
      // walls (planks)
      for (let i = 0; i < 6; i++) px(c, i % 2 ? '#7a5a40' : '#8a6a4c', x + i * 8, base - 30, 8, 30);
      px(c, '#5e4430', x, base - 30, 48, 2);
      // broken door + dark window
      px(c, '#2c2330', x + 19, base - 20, 10, 20);
      px(c, '#6a4a34', x + 19, base - 20, 4, 20);
      px(c, '#2c2330', x + 33, base - 24, 9, 7);
      px(c, '#7a5a40', x + 37, base - 24, 1, 7);
      // sagging roof with snow and a hole
      for (let r = 0; r < 7; r++) px(c, r % 2 ? '#5a3e30' : '#6a4a38', x - 4 + r * 2, base - 32 - r * 3, 56 - r * 4, 3);
      px(c, bm.snow, x - 4, base - 34, 56, 2);
      px(c, bm.snow, x + 6, base - 46, 36, 2);
      px(c, '#2c2330', x + 30, base - 40, 6, 4);
      break;
    }
    case 'tree': {
      const x = cx - 8; // trunk spans the two footprint tiles
      const base = cy - 4;
      px(c, '#5a3e2c', x - 8, base - 40, 16, 40);
      px(c, '#7a5a40', x - 8, base - 40, 4, 40);
      px(c, '#46301f', x + 4, base - 40, 4, 40);
      px(c, '#2c1f16', x - 2, base - 22, 5, 8); // knot hole
      // canopy: stacked blobs, light top-left, dark bottom-right, gentle sway
      const sway = Math.round(Math.sin(tSec * 0.9 + lm.tx) * 1.5);
      const blob = (ox: number, oy: number, w: number, h: number, col: string): void => px(c, col, x + ox + sway, base + oy, w, h);
      blob(-38, -78, 76, 34, bm.treeDark);
      blob(-30, -92, 60, 18, bm.treeDark);
      blob(-20, -100, 40, 10, bm.treeDark);
      blob(-34, -84, 54, 20, bm.treeLight);
      blob(-24, -96, 34, 10, bm.treeLight);
      blob(-30, -88, 30, 3, bm.snow);
      blob(-18, -100, 26, 3, bm.snow);
      blob(6, -80, 26, 2, bm.snow);
      // glowing fruit / ornaments
      const tw = (k: number) => (Math.sin(tSec * 3 + k) > 0 ? '#f6c94a' : '#e0703c');
      px(c, tw(1), x - 22 + sway, base - 60, 3, 3);
      px(c, tw(2), x + 14 + sway, base - 66, 3, 3);
      px(c, tw(3), x - 4 + sway, base - 52, 3, 3);
      break;
    }
  }
}

/** Small animated extras on top of ground parts (spring sparkle, pit mist). */
export function drawLandmarkFx(c: CanvasRenderingContext2D, lm: Landmark, camX: number, camY: number, tSec: number): void {
  const cx = lm.tx * T + 8 - camX;
  const cy = lm.ty * T + 8 - camY;
  if (lm.kind === 'spring') {
    for (let i = 0; i < 6; i++) {
      if (Math.sin(tSec * 2.4 + i * 1.9) < 0.4) continue;
      px(c, i % 2 ? '#ffffff' : '#bff4ff', cx - 30 + ((i * 23) % 60), cy - 2 * T - 10 + ((i * 13) % 22), 2, 2);
    }
  } else if (lm.kind === 'pit') {
    for (let i = 0; i < 4; i++) {
      const k = (tSec * 0.4 + i / 4) % 1;
      c.fillStyle = `rgba(200,190,220,${(0.35 * (1 - k)).toFixed(2)})`;
      c.fillRect(Math.round(cx - 10 + i * 6), Math.round(cy - T - k * 22), 3, 3);
    }
  }
  if (!lm.done) {
    // marker over the interaction point: a gently bobbing sparkle
    const p = landmarkPoint(lm.kind, lm.tx, lm.ty);
    const bob = Math.round(Math.sin(tSec * 3 + lm.id) * 1.5);
    const x = Math.round(p.x - camX);
    const y = Math.round(p.y - camY) - 14 + bob;
    px(c, '#fffaf0', x - 1, y - 3, 2, 6);
    px(c, '#fffaf0', x - 3, y - 1, 6, 2);
    px(c, '#c9a0ff', x - 1, y - 1, 2, 2);
  }
}
