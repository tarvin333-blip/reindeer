import { SFX } from '../audio/sfx';
import {
  CAMP_H,
  CAMP_W,
  FACILITIES,
  FACILITY_LIST,
  type FacilityDef,
  type FacilityId
} from '../data/campFacilities';
import { drawHero24 } from '../graphics/heroRenderer';
import { save, uiFlags } from '../state/saveStore';

interface Footprint {
  x: number;
  y: number;
  age: number;
}

const campHeroTmp = document.createElement('canvas');
campHeroTmp.width = 24;
campHeroTmp.height = 24;

const campSnow = Array.from({ length: 28 }, () => ({
  x: Math.random() * CAMP_W,
  y: Math.random() * CAMP_H,
  s: Math.random() < 0.35 ? 2 : 1,
  vy: 10 + Math.random() * 14,
  ph: Math.random() * 6.28
}));

const campSmoke = Array.from({ length: 5 }, (_, i) => ({ t: i * 0.45 }));

export const campState = {
  px: 107,
  py: 150,
  targetX: 107,
  targetY: 150,
  walking: false,
  facingLeft: false,
  stepTimer: 0,
  nearFacility: null as FacilityId | null,
  autoOpenTarget: null as FacilityId | null,
  footprints: [] as Footprint[],
  keys: new Set<string>()
};

let onOpenFacility: ((id: FacilityId) => void) | null = null;
let onProximityChange: ((id: FacilityId | null) => void) | null = null;

export function registerCampCallbacks(
  openCb: (id: FacilityId) => void,
  proxCb: (id: FacilityId | null) => void
): void {
  onOpenFacility = openCb;
  onProximityChange = proxCb;
}

export function walkToFacility(id: FacilityId, autoOpen = true): void {
  const f = FACILITIES[id];
  if (!f) return;
  SFX.click();
  campState.targetX = f.doorX;
  campState.targetY = f.doorY;
  campState.walking = true;
  campState.autoOpenTarget = autoOpen ? id : null;
}

export function initCampInputs(): void {
  const canvas = document.getElementById('campCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  canvas.addEventListener('pointerdown', e => {
    if (uiFlags.activeDrawer) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CAMP_W;
    const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CAMP_H;

    // Check if user tapped directly on any building footprint
    for (const f of FACILITY_LIST) {
      if (Math.abs(cx - f.x) <= 28 && Math.abs(cy - f.y) <= 26) {
        walkToFacility(f.id, true);
        return;
      }
    }

    // Otherwise walk smoothly to tapped snow spot
    campState.targetX = Math.max(16, Math.min(CAMP_W - 16, cx));
    campState.targetY = Math.max(46, Math.min(CAMP_H - 18, cy));
    campState.walking = true;
    campState.autoOpenTarget = null;
  });

  window.addEventListener('keydown', e => {
    if (!document.getElementById('lobbyScreen')?.classList.contains('active') || uiFlags.activeDrawer) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      campState.keys.add(k);
      campState.autoOpenTarget = null;
    } else if ((k === 'enter' || k === ' ') && campState.nearFacility && onOpenFacility) {
      e.preventDefault();
      onOpenFacility(campState.nearFacility);
    }
  });

  window.addEventListener('keyup', e => {
    campState.keys.delete(e.key.toLowerCase());
  });
}

function drawMiniPine(c: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  c.fillStyle = '#5e4c59';
  c.fillRect(x - 1, y - 3, 2, 4);
  c.fillStyle = '#4c6d80';
  c.fillRect(x - 5, y - 6, 10, 4);
  c.fillStyle = '#628599';
  c.fillRect(x - 4, y - 10, 8, 5);
  c.fillRect(x - 2, y - h, 4, Math.max(3, h - 9));
  c.fillStyle = '#edf3f7';
  c.fillRect(x - 3, y - 10, 4, 2);
  c.fillRect(x - 1, y - h, 2, 2);
}

function drawLockedLot(c: CanvasRenderingContext2D, f: FacilityDef): void {
  const x = Math.round(f.x - 20);
  const y = Math.round(f.y - 12);
  // Snow clearing + wooden construction sign & crates
  c.fillStyle = '#b9cbd9';
  c.fillRect(x, y + 6, 40, 18);
  c.fillStyle = '#a47d63';
  c.fillRect(x + 4, y + 10, 10, 8);
  c.fillStyle = '#7d5b45';
  c.fillRect(x + 4, y + 16, 10, 2);
  // Locked wooden signboard
  c.fillStyle = '#5c463d';
  c.fillRect(f.x - 1, y + 8, 2, 12);
  c.fillStyle = '#dfd2bf';
  c.fillRect(f.x - 11, y + 2, 22, 10);
  c.fillStyle = '#cf7278';
  c.fillRect(f.x - 2, y + 4, 4, 5);
  c.fillStyle = '#f5e1a8';
  c.fillRect(f.x - 1, y + 5, 2, 2);
}

function drawBuilding(c: CanvasRenderingContext2D, f: FacilityDef, lv: number, tSec: number): void {
  if (lv <= 0) {
    drawLockedLot(c, f);
    return;
  }

  const cx = Math.round(f.x);
  const by = Math.round(f.y + 14);

  if (f.id === 'gate') {
    // Frost-Stone Archway Gate to World Map
    c.fillStyle = '#70899e';
    c.fillRect(cx - 22, by - 26, 9, 26);
    c.fillRect(cx + 13, by - 26, 9, 26);
    c.fillStyle = '#9eb6c9';
    c.fillRect(cx - 21, by - 26, 4, 24);
    c.fillRect(cx + 14, by - 26, 4, 24);
    // Arch beam & snow cap
    c.fillStyle = '#5c748a';
    c.fillRect(cx - 24, by - 30, 48, 6);
    c.fillStyle = '#edf3f7';
    c.fillRect(cx - 25, by - 32, 50, 3);
    // Twin warm glowing gate lanterns
    const glow = Math.sin(tSec * 5) > 0 ? '#faecc2' : '#f2c978';
    c.fillStyle = glow;
    c.fillRect(cx - 19, by - 18, 3, 4);
    c.fillRect(cx + 16, by - 18, 3, 4);
    if (lv >= 2) {
      c.fillStyle = '#dfb96e';
      c.fillRect(cx - 4, by - 29, 8, 4);
    }
  } else if (f.id === 'cabin') {
    // Cozy Timber Chalet (My Cabin)
    const w = 42, x = cx - 21;
    // Chimney + rising pixel smoke
    c.fillStyle = '#6f6278';
    c.fillRect(x + 30, by - 34, 5, 14);
    for (const sm of campSmoke) {
      const sy = by - 36 - Math.round(sm.t * 10);
      const sx = x + 31 + Math.round(Math.sin(sm.t * 3) * 2);
      c.fillStyle = sm.t < 1.1 ? 'rgba(238,232,222,0.7)' : 'rgba(218,228,236,0.35)';
      c.fillRect(sx, sy, 3, 3);
    }
    // Warm timber walls
    c.fillStyle = '#87634d';
    c.fillRect(x, by - 18, w, 18);
    c.fillStyle = '#664a3b';
    c.fillRect(x, by - 18, 3, 18);
    c.fillRect(x + w - 3, by - 18, 3, 18);
    // Snow-draped pitched roof
    for (let dy = 0; dy < 14; dy++) {
      const half = Math.round(((dy + 2) / 15) * 24);
      c.fillStyle = dy < 5 ? '#f4eee2' : '#e3dad0';
      c.fillRect(cx - half, by - 31 + dy, half * 2, 2);
      c.fillStyle = '#8fa7bd';
      c.fillRect(cx - half, by - 29 + dy, 3, 1);
      c.fillRect(cx + half - 3, by - 29 + dy, 3, 1);
    }
    // Warm door & glowing windows
    c.fillStyle = '#4e3936';
    c.fillRect(cx - 4, by - 11, 8, 11);
    c.fillStyle = '#f4c978';
    c.fillRect(x + 6, by - 13, 6, 5);
    c.fillRect(x + w - 12, by - 13, 6, 5);
    c.fillStyle = 'rgba(244,201,120,0.28)';
    c.fillRect(x - 2, by, w + 4, 4);
    if (lv >= 2) {
      c.fillStyle = '#7ea890';
      c.fillRect(x + 3, by - 17, w - 6, 2);
      c.fillStyle = '#cf7278';
      c.fillRect(x + 9, by - 16, 2, 2);
      c.fillRect(x + 30, by - 16, 2, 2);
    }
  } else if (f.id === 'forge') {
    // Blacksmith Stone Forge with flickering ember hearth
    const w = 42, x = cx - 21;
    c.fillStyle = '#797287';
    c.fillRect(x, by - 20, w, 20);
    c.fillStyle = '#978fa6';
    c.fillRect(x + 2, by - 19, 14, 10);
    // Slanted snow roof
    c.fillStyle = '#5c556b';
    c.fillRect(x - 3, by - 25, w + 6, 6);
    c.fillStyle = '#e8dfd0';
    c.fillRect(x - 2, by - 27, w + 4, 3);
    // Glowing ember furnace
    c.fillStyle = '#43394f';
    c.fillRect(cx - 9, by - 12, 12, 12);
    const fl = Math.floor(tSec * 7) % 2;
    c.fillStyle = '#e07b67';
    c.fillRect(cx - 7, by - 8 - fl, 8, 8 + fl);
    c.fillStyle = '#faecc2';
    c.fillRect(cx - 5, by - 5, 4, 5);
    // Anvil beside door
    c.fillStyle = '#584c66';
    c.fillRect(cx + 8, by - 5, 8, 3);
    c.fillRect(cx + 10, by - 2, 4, 2);
  } else if (f.id === 'shop') {
    // Cozy Pastel Striped Awning Item Shop
    const w = 40, x = cx - 20;
    c.fillStyle = '#9c7860';
    c.fillRect(x + 2, by - 16, w - 4, 16);
    c.fillStyle = '#d9ccb8';
    c.fillRect(x + 4, by - 10, w - 8, 8);
    // Striped berry & cream awning
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 === 0 ? '#cf7278' : '#efe6d8';
      c.fillRect(x - 2 + i * 5 + 2, by - 23, 5, 8);
    }
    c.fillStyle = '#edf3f7';
    c.fillRect(x, by - 25, w, 3);
    // Pastel potion bottles on counter
    c.fillStyle = '#7ea890'; c.fillRect(x + 7, by - 13, 3, 4);
    c.fillStyle = '#83a8c2'; c.fillRect(x + 14, by - 13, 3, 4);
    c.fillStyle = '#dfb96e'; c.fillRect(x + 21, by - 13, 3, 4);
    c.fillStyle = '#a58fbc'; c.fillRect(x + 28, by - 13, 3, 4);
  } else if (f.id === 'tavern') {
    // Warm 2-Story Reindeer Tavern
    const w = 44, x = cx - 22;
    c.fillStyle = '#7d5a4b';
    c.fillRect(x, by - 24, w, 24);
    c.fillStyle = '#593e35';
    c.fillRect(x, by - 13, w, 2); // Timber crossbeam
    // Snow roof
    for (let dy = 0; dy < 12; dy++) {
      const half = Math.round(((dy + 3) / 14) * 25);
      c.fillStyle = dy < 4 ? '#f4eee2' : '#e3dad0';
      c.fillRect(cx - half, by - 35 + dy, half * 2, 2);
    }
    // Glowing tavern windows + golden hanging antler sign
    c.fillStyle = '#f4c978';
    c.fillRect(x + 5, by - 21, 7, 6);
    c.fillRect(x + w - 12, by - 21, 7, 6);
    c.fillRect(x + 5, by - 9, 7, 6);
    c.fillStyle = '#4e3936';
    c.fillRect(cx - 4, by - 10, 8, 10);
    c.fillStyle = '#dfb96e';
    c.fillRect(cx - 5, by - 18, 10, 5); // Hanging Tavern Crest
    c.fillStyle = 'rgba(244,201,120,0.32)';
    c.fillRect(x - 3, by, w + 6, 5);
  }
}

export function tickAndRenderCamp(dt: number, tSec: number): void {
  const canvas = document.getElementById('campCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const c = canvas.getContext('2d');
  if (!c) return;

  // 1) Update Hero Movement (Keyboard OR Tap-to-Walk)
  let vx = 0;
  let vy = 0;
  const speed = 64;

  if (!uiFlags.activeDrawer) {
    if (campState.keys.has('w') || campState.keys.has('arrowup')) vy -= 1;
    if (campState.keys.has('s') || campState.keys.has('arrowdown')) vy += 1;
    if (campState.keys.has('a') || campState.keys.has('arrowleft')) vx -= 1;
    if (campState.keys.has('d') || campState.keys.has('arrowright')) vx += 1;

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy) || 1;
      campState.px = Math.max(16, Math.min(CAMP_W - 16, campState.px + (vx / len) * speed * dt));
      campState.py = Math.max(46, Math.min(CAMP_H - 18, campState.py + (vy / len) * speed * dt));
      campState.targetX = campState.px;
      campState.targetY = campState.py;
      campState.walking = true;
      if (vx < 0) campState.facingLeft = true;
      else if (vx > 0) campState.facingLeft = false;
    } else if (campState.walking) {
      const dx = campState.targetX - campState.px;
      const dy = campState.targetY - campState.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= 2.5) {
        campState.px = campState.targetX;
        campState.py = campState.targetY;
        campState.walking = false;
        if (campState.autoOpenTarget) {
          const openId = campState.autoOpenTarget;
          campState.autoOpenTarget = null;
          if (onOpenFacility) onOpenFacility(openId);
        }
      } else {
        campState.px += (dx / dist) * speed * dt;
        campState.py += (dy / dist) * speed * dt;
        if (dx < -0.5) campState.facingLeft = true;
        else if (dx > 0.5) campState.facingLeft = false;
      }
    }
  }

  // Snow footprints while walking
  if (campState.walking) {
    campState.stepTimer += dt;
    if (campState.stepTimer >= 0.16) {
      campState.stepTimer = 0;
      campState.footprints.push({ x: campState.px, y: campState.py + 9, age: 0 });
    }
  }
  for (const fp of campState.footprints) fp.age += dt;
  campState.footprints = campState.footprints.filter(fp => fp.age < 2.2);

  // Smoke animation
  for (const sm of campSmoke) {
    sm.t += dt;
    if (sm.t > 2.2) sm.t = 0;
  }

  // Proximity detection for nearest building
  let nearest: FacilityId | null = null;
  let bestD = 32;
  for (const f of FACILITY_LIST) {
    const d = Math.hypot(campState.px - f.doorX, campState.py - f.doorY);
    if (d < bestD) {
      bestD = d;
      nearest = f.id;
    }
  }
  if (nearest !== campState.nearFacility) {
    campState.nearFacility = nearest;
    if (onProximityChange) onProximityChange(nearest);
  }

  // 2) Render Cozy Winter Pastel Camp
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#d3e1eb';
  c.fillRect(0, 0, CAMP_W, CAMP_H);

  // Subtle snow drifts
  c.fillStyle = '#e0ebf2';
  c.fillRect(0, 0, CAMP_W, 52);
  c.fillRect(10, 124, 195, 42);
  c.fillStyle = '#c5d7e3';
  c.fillRect(0, 232, CAMP_W, 32);

  // Winding warm stone/timber paths radiating from central campfire plaza
  c.fillStyle = '#c7bba8';
  c.fillRect(99, 44, 16, 114); // North path to Gate
  c.fillRect(42, 118, 132, 14); // Upper cross path (Cabin <-> Forge)
  c.fillRect(42, 164, 132, 14); // Lower cross path (Shop <-> Tavern)
  c.fillRect(92, 128, 30, 38);  // Central campfire plaza

  // Detailed cobblestone pavers along paths
  c.fillStyle = '#dfd4c3';
  for (let i = 0; i < 6; i++) {
    c.fillRect(101, 50 + i * 16, 6, 5);
    c.fillRect(108, 56 + i * 16, 5, 5);
  }
  for (let x = 48; x < 168; x += 14) {
    c.fillRect(x, 121, 8, 4);
    c.fillRect(x + 3, 167, 8, 4);
  }

  // Cozy wooden snow-topped perimeter fence posts
  c.fillStyle = '#7d5b45';
  c.fillRect(6, 54, 46, 2);
  c.fillRect(163, 54, 46, 2);
  c.fillRect(6, 232, 82, 2);
  c.fillRect(128, 232, 81, 2);
  for (let fx = 8; fx <= 206; fx += 14) {
    if (fx > 52 && fx < 162) continue;
    c.fillStyle = '#694a38';
    c.fillRect(fx, 51, 3, 7);
    c.fillStyle = '#edf3f7';
    c.fillRect(fx, 50, 3, 2);
  }

  // Warm glowing winter street lanterns along central plaza!
  const lanPulse = Math.sin(tSec * 4) * 0.06 + 0.2;
  const lanterns: [number, number][] = [[92, 114], [122, 114], [92, 178], [122, 178]];
  for (const [lx, ly] of lanterns) {
    c.fillStyle = `rgba(244, 206, 120, ${lanPulse.toFixed(2)})`;
    c.fillRect(lx - 7, ly - 7, 15, 14);
    c.fillStyle = '#544659';
    c.fillRect(lx, ly - 5, 2, 10);
    c.fillStyle = '#ffe380';
    c.fillRect(lx - 1, ly - 6, 4, 3);
  }

  // Decorative perimeter snow pines (multi-layered)
  drawMiniPine(c, 12, 46, 18);
  drawMiniPine(c, 28, 42, 16);
  drawMiniPine(c, 186, 42, 17);
  drawMiniPine(c, 203, 48, 19);
  drawMiniPine(c, 12, 152, 18);
  drawMiniPine(c, 203, 152, 18);
  drawMiniPine(c, 14, 246, 18);
  drawMiniPine(c, 107, 250, 16);
  drawMiniPine(c, 201, 246, 18);

  // Central Campfire & Warm Light Spill
  const cfX = 107, cfY = 144;
  const fl = Math.floor(tSec * 7) % 3;
  c.fillStyle = 'rgba(244, 201, 120, 0.25)';
  c.fillRect(cfX - 18, cfY - 12, 36, 24);
  c.fillStyle = '#6b5e73';
  c.fillRect(cfX - 7, cfY + 1, 14, 5); // Firepit stones
  c.fillStyle = '#7d5b45';
  c.fillRect(cfX - 5, cfY + 2, 10, 3); // Logs
  c.fillStyle = '#e07b67';
  c.fillRect(cfX - 4, cfY - 5 - fl, 8, 7 + fl);
  c.fillStyle = '#dfb96e';
  c.fillRect(cfX - 3, cfY - 3, 6, 5);
  c.fillStyle = '#faecc2';
  c.fillRect(cfX - 1, cfY - 1, 2, 3);

  // Snow footprints
  for (const fp of campState.footprints) {
    c.fillStyle = `rgba(128, 150, 168, ${(1 - fp.age / 2.2) * 0.6})`;
    c.fillRect(Math.round(fp.x - 1), Math.round(fp.y), 2, 2);
  }

  // Draw all 5 Buildings (crisp Thai labels are rendered in HTML #campLabelsLayer so they never stretch or blur!)
  for (const f of FACILITY_LIST) {
    const lv = save.facilities[f.id] || 0;
    drawBuilding(c, f, lv, tSec);
  }
  drawCampNpcs(c, tSec);
  syncCampDomLabels();

  // Draw Walkable Player Reindeer Hero (Y-sorted cleanly on top!)
  const walkBob = campState.walking ? Math.floor(tSec * 9) % 2 === 1 : Math.floor(tSec * 2.2) % 2 === 1;
  drawHero24(campHeroTmp, { abStage: 0, bob: walkBob });

  c.save();
  const hx = Math.round(campState.px);
  const hy = Math.round(campState.py - 12);
  if (campState.facingLeft) {
    c.translate(hx, hy);
    c.scale(-1, 1);
    c.drawImage(campHeroTmp, -12, 0, 24, 24);
  } else {
    c.drawImage(campHeroTmp, hx - 12, hy, 24, 24);
  }
  c.restore();

  // Gently falling pixel snow overlay
  for (const s of campSnow) {
    s.y += s.vy * dt;
    const sx = (s.x + Math.sin(tSec * 1.3 + s.ph) * 5 + CAMP_W) % CAMP_W;
    if (s.y > CAMP_H) {
      s.y = -2;
      s.x = Math.random() * CAMP_W;
    }
    c.fillStyle = s.s === 2 ? '#f4eee2' : '#e0ebf2';
    c.fillRect(Math.round(sx), Math.round(s.y), s.s, s.s);
  }
}

let lastCampLabelsSig = '';
function syncCampDomLabels(): void {
  const layer = document.getElementById('campLabelsLayer');
  if (!layer) return;
  const sig =
    (campState.nearFacility || '') +
    '|' +
    FACILITY_LIST.map(f => `${f.id}:${save.facilities[f.id] || 0}`).join(',');
  if (sig === lastCampLabelsSig) return;
  lastCampLabelsSig = sig;

  layer.innerHTML = FACILITY_LIST.map(f => {
    const lv = save.facilities[f.id] || 0;
    const isNear = campState.nearFacility === f.id;
    const label = lv > 0 ? `${f.name} LV.${lv}` : `🔒 ${f.name} (${f.unlockCost}G)`;
    const leftPct = ((f.x / CAMP_W) * 100).toFixed(2);
    const topPct = (((f.y + 22) / CAMP_H) * 100).toFixed(2);
    return `<div class="camp-label-tag ${isNear ? 'near' : ''}" style="left:${leftPct}%; top:${topPct}%;">${label}</div>`;
  }).join('');
}

function drawMiniNpc(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  coat: string,
  hat: string,
  skin: string,
  antlers: boolean,
  bob: number
): void {
  const by = y + bob;
  c.fillStyle = 'rgba(67, 57, 79, 0.28)';
  c.fillRect(x - 3, y + 6, 7, 2);
  // Legs & coat
  c.fillStyle = '#54424d';
  c.fillRect(x - 2, by + 4, 2, 2);
  c.fillRect(x + 1, by + 4, 2, 2);
  c.fillStyle = coat;
  c.fillRect(x - 3, by, 7, 4);
  // Head & eyes
  c.fillStyle = skin;
  c.fillRect(x - 2, by - 4, 5, 4);
  c.fillStyle = '#43394f';
  c.fillRect(x - 1, by - 2, 1, 1);
  c.fillRect(x + 1, by - 2, 1, 1);
  // Hat / Hair
  c.fillStyle = hat;
  c.fillRect(x - 3, by - 6, 7, 2);
  if (antlers) {
    c.fillStyle = '#9c6f4e';
    c.fillRect(x - 4, by - 8, 2, 2);
    c.fillRect(x + 3, by - 8, 2, 2);
  }
}

function drawCampNpcs(c: CanvasRenderingContext2D, tSec: number): void {
  const b1 = Math.floor(tSec * 2.2) % 2;
  const b2 = Math.floor(tSec * 2.5 + 1) % 2;
  // 1) Elder Reindeer NPC warming hands by the central campfire (always present!)
  drawMiniNpc(c, 86, 145, '#83a8c2', '#e8dfd0', '#e8c4a6', true, b1);
  // 2) Blacksmith Bear NPC beside Forge when unlocked
  if ((save.facilities.forge || 0) > 0) {
    drawMiniNpc(c, 190, 108, '#745e8c', '#dfb96e', '#d6b090', false, b2);
  }
  // 3) Shopkeeper Elf NPC beside Item Shop when unlocked
  if ((save.facilities.shop || 0) > 0) {
    drawMiniNpc(c, 74, 198, '#7ea890', '#cf7278', '#f2d3be', false, b1);
  }
  // 4) Tavern Bartender NPC beside Reindeer Tavern when unlocked
  if ((save.facilities.tavern || 0) > 0) {
    drawMiniNpc(c, 140, 198, '#cf7278', '#dfb96e', '#ecc8ae', true, b2);
  }
}
