import { npcQuestState } from '../state/questState';
import { drawSquash, easeToward, hopPose } from '../graphics/motion';
import { SFX } from '../audio/sfx';
import { getActiveEventForNpc, VILLAGE_NPCS, type VillageNpcId, type VillageNpcMeta } from '../data/campEvents';
import {
  CAMP_H,
  CAMP_W,
  FACILITIES,
  FACILITY_LIST,
  type FacilityDef,
  type FacilityId
} from '../data/campFacilities';
import { getLoadedSprite } from '../graphics/assetLoader';
import { drawHero24 } from '../graphics/heroRenderer';
import { drawMapHero, mapHeroReady, mapHeroFrame } from '../graphics/heroSprites';
import { pvpState, syncHallOfFame, autoVillagePresence } from '../online/pvpService';
import { ensurePlayerPvpId, type PvpHeroProfile } from '../online/pvpTypes';
import { save, uiFlags } from '../state/saveStore';

interface Footprint {
  x: number;
  y: number;
  age: number;
}

interface CampVisitor {
  profile: PvpHeroProfile;
  x: number;
  y: number;
  tx: number;
  ty: number;
  pauseTimer: number;
  facingLeft: boolean;
  walking: boolean;
}

interface StrollingNpc {
  meta: VillageNpcMeta;
  x: number;
  y: number;
  tx: number;
  ty: number;
  pauseTimer: number;
  walking: boolean;
}

const CAMP_BG_PATH = `${import.meta.env.BASE_URL}assets/maps/camp_bg.png`;

const campSnow = Array.from({ length: 34 }, () => ({
  x: Math.random() * CAMP_W,
  y: Math.random() * CAMP_H,
  s: Math.random() < 0.35 ? 2 : 1,
  vy: 11 + Math.random() * 14,
  ph: Math.random() * 6.28
}));

const campSmoke = Array.from({ length: 5 }, (_, i) => ({ t: i * 0.45 }));

export const campState = {
  px: 120,
  py: 198,
  targetX: 120,
  targetY: 198,
  walking: false,
  facingLeft: false,
  stepTimer: 0,
  nearFacility: null as FacilityId | null,
  autoOpenTarget: null as FacilityId | null,
  footprints: [] as Footprint[],
  keys: new Set<string>()
};

let campVisitors: CampVisitor[] = [];
let visitorSyncRequested = false;
let visitorSourceSig = '';

const strollingNpcs: StrollingNpc[] = VILLAGE_NPCS.map((meta, idx) => ({
  meta,
  x: meta.homeX,
  y: meta.homeY,
  tx: meta.homeX,
  ty: meta.homeY,
  pauseTimer: 1.0 + idx * 0.9,
  walking: false
}));

let onOpenFacility: ((id: FacilityId) => void) | null = null;
let onProximityChange: ((id: FacilityId | null) => void) | null = null;
let onInspectVisitor: ((profile: PvpHeroProfile) => void) | null = null;
let onInteractNpc: ((npcId: VillageNpcId) => void) | null = null;

export function registerCampCallbacks(
  openCb: (id: FacilityId) => void,
  proxCb: (id: FacilityId | null) => void,
  visitorCb?: (profile: PvpHeroProfile) => void,
  npcCb?: (npcId: VillageNpcId) => void
): void {
  onOpenFacility = openCb;
  onProximityChange = proxCb;
  if (visitorCb) onInspectVisitor = visitorCb;
  if (npcCb) onInteractNpc = npcCb;
}

export function getCampVisitorById(profileId: string): PvpHeroProfile | null {
  const hit = campVisitors.find(v => v.profile.id === profileId);
  if (hit) return hit.profile;
  return pvpState.profiles.find(p => p.id === profileId) || null;
}

// Building footprints (240x320 camp world) that strolling NPCs / visitors must never walk through
const BUILDING_BLOCKS: [number, number, number, number][] = [
  [88, 152, 40, 104], // world gate
  [16, 86, 82, 144], // cabin
  [156, 226, 82, 144], // forge
  [12, 76, 196, 266], // shop
  [156, 226, 192, 266] // tavern
];

function isBlockedByBuilding(x: number, y: number): boolean {
  for (const [x0, x1, y0, y1] of BUILDING_BLOCKS) {
    if (x > x0 - 3 && x < x1 + 3 && y > y0 - 3 && y < y1 + 3) return true;
  }
  return false;
}

function pickVisitorSpot(): { x: number; y: number } {
  for (let i = 0; i < 14; i++) {
    const p = pickVisitorSpotRaw();
    if (!isBlockedByBuilding(p.x, p.y)) return p;
  }
  return { x: 120, y: 200 };
}

function pickVisitorSpotRaw(): { x: number; y: number } {
  // Walkable snowy plaza spots around campfire & shops
  const zones: [number, number, number, number][] = [
    [68, 172, 136, 212],
    [42, 198, 148, 224],
    [82, 158, 114, 158],
    [82, 158, 226, 274]
  ];
  const [x0, x1, y0, y1] = zones[Math.floor(Math.random() * zones.length)];
  return {
    x: x0 + Math.random() * (x1 - x0),
    y: y0 + Math.random() * (y1 - y0)
  };
}

const VILLAGE_CAP = 10;
const crowdShuffle = new Map<string, number>();
function pickVillageCrowd(pool: PvpHeroProfile[], friends: Set<string>, myLv: number): PvpHeroProfile[] {
  if (pool.length <= VILLAGE_CAP) return pool;
  const jitter = (id: string) => {
    if (!crowdShuffle.has(id)) crowdShuffle.set(id, Math.random() * 3);
    return crowdShuffle.get(id)!;
  };
  return [...pool]
    .sort((a, b) => {
      const fa = friends.has(a.id) ? 0 : 1;
      const fb = friends.has(b.id) ? 0 : 1;
      if (fa !== fb) return fa - fb;
      return Math.abs((a.level || 1) - myLv) + jitter(a.id) - (Math.abs((b.level || 1) - myLv) + jitter(b.id));
    })
    .slice(0, VILLAGE_CAP);
}

function ensureCampVisitors(): void {
  if (!visitorSyncRequested) visitorSyncRequested = true;
  autoVillagePresence();
  const myId = ensurePlayerPvpId();
  // Real online players ONLY — no AI rivals/bots wandering the village
  const pool = pvpState.profiles.filter(p => p.id !== myId && !p.isBot && !p.id.startsWith('BOT-'));
  if (pool.length === 0) {
    if (campVisitors.length > 0) {
      campVisitors = [];
      visitorSourceSig = '';
    }
    return;
  }

  // Village avatars (PATCH 48): saved hero snapshots from the server, NOT live players — they
  // stroll here even while their owner is offline, so you can add friends / challenge them.
  // Up to VILLAGE_CAP: everyone. Above it: friends first, then heroes closest to your level
  // (shuffled once per session so the crowd changes between visits).
  const chosen = pickVillageCrowd(pool, new Set(save.friends || []), save.level || 1);
  const sig = chosen.map(p => `${p.id}:${p.rating}`).join(',');
  if (sig === visitorSourceSig && campVisitors.length > 0) return;
  visitorSourceSig = sig;

  const existingById = new Map(campVisitors.map(v => [v.profile.id, v]));
  campVisitors = chosen.map((profile, idx) => {
    const prev = existingById.get(profile.id);
    if (prev) {
      prev.profile = profile;
      return prev;
    }
    const startSpots: [number, number][] = [
      [74, 166],
      [164, 174],
      [96, 224],
      [148, 218],
      [120, 146]
    ];
    const [sx, sy] = idx < startSpots.length ? startSpots[idx] : (() => { const sp = pickVisitorSpot(); return [sp.x, sp.y]; })();
    const nxt = pickVisitorSpot();
    return {
      profile,
      x: sx,
      y: sy,
      tx: nxt.x,
      ty: nxt.y,
      pauseTimer: 0.8 + Math.random() * 2.4,
      facingLeft: idx % 2 === 1,
      walking: false
    };
  });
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

let lastFitW = 0;
let lastFitH = 0;
function fitCampStageBox(): void {
  const vp = document.getElementById('campViewport');
  const box = document.getElementById('campStageBox');
  if (!vp || !box) return;
  const vw = vp.clientWidth;
  const vh = vp.clientHeight;
  if (vw <= 0 || vh <= 0 || (vw === lastFitW && vh === lastFitH)) return;
  lastFitW = vw;
  lastFitH = vh;
  // Tall phones: zoom up to 8% past the width (edges are only trees) so the empty band above/below shrinks
  const scale = Math.min((vw * 1.08) / CAMP_W, vh / CAMP_H);
  box.style.width = `${Math.floor(CAMP_W * scale)}px`;
  box.style.height = `${Math.floor(CAMP_H * scale)}px`;
}

export function initCampInputs(): void {
  const canvas = document.getElementById('campCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;

  window.addEventListener('resize', () => {
    lastFitW = 0;
    fitCampStageBox();
  });

  canvas.addEventListener('pointerdown', e => {
    if (uiFlags.activeDrawer) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * CAMP_W;
    const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CAMP_H;

    // 1) Check if user tapped any strolling Village NPC!
    for (const n of strollingNpcs) {
      if (Math.hypot(cx - n.x, cy - (n.y - 4)) <= 16) {
        SFX.click();
        if (onInteractNpc) onInteractNpc(n.meta.id);
        return;
      }
    }

    // 2) Check if user tapped any wandering hero in the village!
    for (const v of campVisitors) {
      if (Math.hypot(cx - v.x, cy - (v.y - 4)) <= 16) {
        SFX.click();
        if (onInspectVisitor) onInspectVisitor(v.profile);
        return;
      }
    }

    // 2) Check if user tapped directly on any building footprint
    for (const f of FACILITY_LIST) {
      if (Math.abs(cx - f.x) <= 34 && Math.abs(cy - f.y) <= 30) {
        walkToFacility(f.id, true);
        return;
      }
    }

    // 3) Otherwise walk smoothly to tapped snow spot
    campState.targetX = Math.max(18, Math.min(CAMP_W - 18, cx));
    campState.targetY = Math.max(76, Math.min(CAMP_H - 22, cy));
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

function drawBuildingStateOverlay(c: CanvasRenderingContext2D, f: FacilityDef, lv: number, tSec: number): void {
  const x = f.x;
  const y = f.y;

  if (lv <= 0) {
    // Subtle dark-frost veil + pixel padlock over locked buildings so players immediately see what's locked
    c.fillStyle = 'rgba(54, 45, 66, 0.42)';
    c.fillRect(x - 24, y - 16, 48, 32);
    // Golden pixel padlock in center
    c.fillStyle = '#43394f';
    c.fillRect(x - 6, y - 4, 12, 11);
    c.fillStyle = '#dfb96e';
    c.fillRect(x - 5, y - 3, 10, 9);
    c.fillStyle = '#faecc2';
    c.fillRect(x - 4, y - 2, 4, 3);
    c.fillStyle = '#43394f';
    c.fillRect(x - 1, y, 2, 4);
    // Shackle
    c.fillStyle = '#c8d6e3';
    c.fillRect(x - 3, y - 8, 6, 2);
    c.fillRect(x - 4, y - 7, 2, 4);
    c.fillRect(x + 2, y - 7, 2, 4);
    return;
  }

  // Animated chimney smoke for unlocked Cabin, Forge, Shop
  if (f.id === 'cabin' || f.id === 'forge' || f.id === 'shop') {
    const smX = f.id === 'cabin' ? 35 : f.id === 'forge' ? 202 : 36;
    const smY = f.id === 'cabin' ? 86 : f.id === 'forge' ? 84 : 204;
    for (const sm of campSmoke) {
      const p = (tSec * 0.45 + sm.t) % 1;
      const sx = smX + Math.sin(p * 6) * 2.5;
      const sy = smY - p * 16;
      c.fillStyle = `rgba(242, 237, 228, ${(0.55 * (1 - p)).toFixed(2)})`;
      c.fillRect(Math.round(sx), Math.round(sy), p > 0.5 ? 4 : 3, p > 0.5 ? 4 : 3);
    }
  }

  // A catenary of lights beneath the eaves. Keep entrances and labels clear.
  if (lv < 2) return;
  const top = y - (f.id === 'gate' ? 12 : 8);
  const span = f.id === 'gate' ? 20 : 26;
  const wire = (dx: number) => top + Math.round(5*(1-(dx/span)**2));
  for (let dx=-span; dx<=span; dx++) {
    c.fillStyle = lv >= 8 ? '#dca044' : '#235342';
    c.fillRect(x+dx,wire(dx),1,lv >= 4 ? 2 : 1);
  }
  const bulbs = lv >= 9 ? 12 : lv >= 6 ? 8 : lv >= 3 ? 6 : 4;
  for (let i=0; i<=bulbs; i++) {
    const dx = Math.round(span*(2*i/bulbs-1));
    const sy = wire(dx)+1;
    c.fillStyle = ['#ffd451','#e9444f','#6cffe2','#fff6ba'][i%4];
    c.fillRect(x+dx-1,sy,3,3);
    if (lv >= 5 && Math.sin(tSec*3+i) > 0) {
      c.fillStyle = '#fffce2';
      c.fillRect(x+dx,sy,1,2);
    }
  }
  if (lv >= 7) for (const side of [-1,1]) {
    const sx = x+side*span;
    c.fillStyle = '#aa2440';
    c.fillRect(sx-3,top-2,7,4);
    c.fillRect(sx-2,top+2,2,5);
    c.fillRect(sx+1,top+2,2,4);
    c.fillStyle = '#ffd964';
    c.fillRect(sx-1,top-1,3,3);
  }
  if (lv >= 10) {
    c.fillStyle = '#f4ac2a';
    c.fillRect(x-4,top+4,9,3);
    c.fillRect(x-2,top+2,5,7);
    c.fillStyle = '#fffac5';
    c.fillRect(x,top+1,1,9);
    c.fillRect(x-3,top+5,7,1);
  }
}

let campRenderAccum = 0;
let cachedPlayerSig = '';
const campPlayerBob0 = document.createElement('canvas');
campPlayerBob0.width = 24;
campPlayerBob0.height = 24;
const campPlayerBob1 = document.createElement('canvas');
campPlayerBob1.width = 24;
campPlayerBob1.height = 24;
const visitorSpriteCache = new Map<string, [HTMLCanvasElement, HTMLCanvasElement]>();

export function tickAndRenderCamp(dt: number, tSec: number): void {
  fitCampStageBox();
  // Skip heavy 60fps village canvas rendering when drawer or Elder tutorial covers the screen
  if (uiFlags.activeDrawer || document.getElementById('guidedTutModal')?.classList.contains('open')) {
    return;
  }
  campRenderAccum += dt;
  if (campRenderAccum < 0.032) return;
  const stepDt = Math.min(0.1, campRenderAccum);
  campRenderAccum = 0;
  dt = stepDt;

  const canvas = document.getElementById('campCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;

  // 1) Update Hero Movement (Keyboard OR Tap-to-walk)
  const spd = 76;
  let vx = 0;
  let vy = 0;
  if (!uiFlags.activeDrawer) {
    if (campState.keys.has('w') || campState.keys.has('arrowup')) vy -= 1;
    if (campState.keys.has('s') || campState.keys.has('arrowdown')) vy += 1;
    if (campState.keys.has('a') || campState.keys.has('arrowleft')) vx -= 1;
    if (campState.keys.has('d') || campState.keys.has('arrowright')) vx += 1;
  }

  if (vx !== 0 || vy !== 0) {
    const len = Math.hypot(vx, vy);
    campState.px += (vx / len) * spd * dt;
    campState.py += (vy / len) * spd * dt;
    campState.targetX = campState.px;
    campState.targetY = campState.py;
    campState.walking = true;
    if (vx < -0.1) campState.facingLeft = true;
    else if (vx > 0.1) campState.facingLeft = false;
  } else if (campState.walking && !uiFlags.activeDrawer) {
    const dx = campState.targetX - campState.px;
    const dy = campState.targetY - campState.py;
    const dist = Math.hypot(dx, dy);
    if (dist <= 2.5) {
      campState.px = campState.targetX;
      campState.py = campState.targetY;
      campState.walking = false;
      if (campState.autoOpenTarget && onOpenFacility) {
        const fid = campState.autoOpenTarget;
        campState.autoOpenTarget = null;
        onOpenFacility(fid);
      }
    } else {
      const step = Math.min(dist, spd * dt);
      campState.px += (dx / dist) * step;
      campState.py += (dy / dist) * step;
      if (dx < -0.2) campState.facingLeft = true;
      else if (dx > 0.2) campState.facingLeft = false;
    }
  } else {
    campState.walking = false;
  }

  // Clamp inside walkable snowy village clearing
  campState.px = Math.max(16, Math.min(CAMP_W - 16, campState.px));
  campState.py = Math.max(76, Math.min(CAMP_H - 22, campState.py));

  // Leave cute snow footprints while walking
  if (campState.walking) {
    campState.stepTimer += dt;
    if (campState.stepTimer >= 0.22) {
      campState.stepTimer = 0;
      campState.footprints.push({ x: campState.px, y: campState.py + 8, age: 0 });
      if (campState.footprints.length > 18) campState.footprints.shift();
    }
  }
  for (let i = campState.footprints.length - 1; i >= 0; i--) {
    campState.footprints[i].age += dt;
    if (campState.footprints[i].age > 2.2) campState.footprints.splice(i, 1);
  }

  // Detect nearest facility doorway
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

  // 2) Render High-Craft 16-bit Pixel-Art Village Backdrop at native 480x640!
  c.save();
  c.clearRect(0, 0, canvas.width, canvas.height);
  const bgImg = getLoadedSprite(CAMP_BG_PATH);
  if (bgImg) {
    c.imageSmoothingEnabled = false;
    c.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
  } else {
    c.fillStyle = '#c8dae8';
    c.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Switch to logical 240x320 pixel-art space (exact 2x scale onto 480x640!)
  c.scale(canvas.width / CAMP_W, canvas.height / CAMP_H);

  // Subtle animated warm glow pulse over central campfire & 4 lanterns
  const firePulse = Math.sin(tSec * 7.5) * 0.06 + 0.18;
  c.fillStyle = `rgba(255, 214, 128, ${firePulse.toFixed(2)})`;
  c.beginPath();
  c.arc(120, 175, 24, 0, Math.PI * 2);
  c.fill();

  // Animated spark embers rising from central campfire
  for (let i = 0; i < 3; i++) {
    const ep = (tSec * 0.9 + i * 0.33) % 1;
    const ex = 120 + Math.sin(tSec * 4 + i * 2.1) * 4;
    const ey = 172 - ep * 18;
    c.fillStyle = ep < 0.5 ? '#ffe380' : '#f29a66';
    c.fillRect(Math.round(ex), Math.round(ey), 1, 1);
  }

  // Snow footprints
  for (const fp of campState.footprints) {
    c.fillStyle = `rgba(98, 120, 140, ${(1 - fp.age / 2.2) * 0.55})`;
    c.fillRect(Math.round(fp.x - 1), Math.round(fp.y), 2, 2);
  }

  // Building state overlays (locks, smoke, upgrade stars)
  for (const f of FACILITY_LIST) {
    const lv = save.facilities[f.id] || 0;
    drawBuildingStateOverlay(c, f, lv, tSec);
  }

  // Strolling Village NPCs (all 4 Reindeer Tribe NPCs stroll around their plaza & offer ! events!)
  for (const n of strollingNpcs) {
    if (n.pauseTimer > 0) {
      n.pauseTimer -= dt;
      n.walking = false;
      if (n.pauseTimer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 8 + Math.random() * n.meta.roamRadius;
        const ntx = Math.max(26, Math.min(CAMP_W - 26, n.meta.homeX + Math.cos(ang) * rad));
        const nty = Math.max(96, Math.min(CAMP_H - 30, n.meta.homeY + Math.sin(ang) * rad));
        if (isBlockedByBuilding(ntx, nty)) {
          n.tx = n.x;
          n.ty = n.y;
          n.pauseTimer = 0.4;
        } else {
          n.tx = ntx;
          n.ty = nty;
        }
      }
    } else {
      const dx = n.tx - n.x;
      const dy = n.ty - n.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 1.8) {
        n.x = n.tx;
        n.y = n.ty;
        n.walking = false;
        n.pauseTimer = 2.0 + Math.random() * 2.8;
      } else {
        const nSpd = 18;
        const nnx = n.x + (dx / dist) * Math.min(dist, nSpd * dt);
        const nny = n.y + (dy / dist) * Math.min(dist, nSpd * dt);
        if (isBlockedByBuilding(nnx, nny)) {
          n.tx = n.x;
          n.ty = n.y;
          n.walking = false;
          n.pauseTimer = 1.0;
        } else {
          n.x = nnx;
          n.y = nny;
          n.walking = true;
        }
      }
    }
  }

  // Strolling Other Heroes from PvP Server / Rivals (interactive!)
  ensureCampVisitors();
  for (const v of campVisitors) {
    if (v.pauseTimer > 0) {
      v.pauseTimer -= dt;
      v.walking = false;
      if (v.pauseTimer <= 0) {
        const nxt = pickVisitorSpot();
        v.tx = nxt.x;
        v.ty = nxt.y;
      }
    } else {
      const dx = v.tx - v.x;
      const dy = v.ty - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 2) {
        v.x = v.tx;
        v.y = v.ty;
        v.walking = false;
        v.pauseTimer = 1.6 + Math.random() * 2.8;
      } else {
        const vSpd = 24;
        const nvx = v.x + (dx / dist) * Math.min(dist, vSpd * dt);
        const nvy = v.y + (dy / dist) * Math.min(dist, vSpd * dt);
        if (isBlockedByBuilding(nvx, nvy)) {
          v.tx = v.x;
          v.ty = v.y;
          v.walking = false;
          v.pauseTimer = 0.6;
        } else {
          v.x = nvx;
          v.y = nvy;
          v.walking = true;
          if (dx < -0.15) v.facingLeft = true;
          else if (dx > 0.15) v.facingLeft = false;
        }
      }
    }
  }

  // Draw all strolling NPCs + visitors + player hero sorted by Y for true 2D depth!
  const drawQueue: Array<{ y: number; draw: () => void }> = [];
  for (const n of strollingNpcs) {
    drawQueue.push({
      y: n.y,
      draw: () => {
        const a = motionOf(n, dt, n.walking, n.x);
        const pose = hopPose(tSec * 3.6 + n.meta.homeX * 0.1, a.moving, 2, tSec, n.meta.homeX);
        const nx = Math.round(n.x);
        const ny = Math.round(n.y);
        // shadow stays on the ground; the body hops, squashes and leans (pivot at the feet)
        c.fillStyle = 'rgba(54, 45, 66, 0.34)';
        c.fillRect(nx - 4, ny + 6, 9, 2);
        c.save();
        c.translate(nx, ny + 6 - pose.lift);
        c.rotate(a.moving * 0.06 * a.dir);
        c.scale(pose.sx * (Math.abs(a.faceS) < 0.15 ? 0.15 : Math.abs(a.faceS)), pose.sy);
        c.translate(-nx, -(ny + 6));
        drawMiniNpc(c, nx, ny, n.meta.coat, n.meta.hair, n.meta.skin, 0, false);
        c.restore();
        const bangBob = Math.round(Math.sin(tSec * 6.5 + n.meta.homeX) * 1.6);
        if (getActiveEventForNpc(n.meta.id, save)) {
          drawQuestBang(c, nx, ny - 15 + bangBob);
        } else {
          // PATCH 122: '?' = a real quest (gold = ready to turn in, pale = new quest to accept)
          const qs = npcQuestState(n.meta.id);
          if (qs.ready || qs.offer) drawQuestMark(c, nx, ny - 15 + bangBob, !!qs.ready);
        }
      }
    });
  }

  for (const v of campVisitors) {
    drawQueue.push({
      y: v.y,
      draw: () => {
        const va = motionOf(v, dt, v.walking, v.x);
        const vph = tSec * 4 + v.y * 0.05;
        const vBob = v.walking ? (vph % 1) < 0.5 : Math.floor(tSec * 2 + v.y) % 2 === 1;
        let pair = visitorSpriteCache.get(v.profile.id);
        if (!pair) {
          const c0 = document.createElement('canvas');
          c0.width = 24;
          c0.height = 24;
          const c1 = document.createElement('canvas');
          c1.width = 24;
          c1.height = 24;
          const baseOpts = {
            raceId: v.profile.raceId,
            classId: v.profile.classId,
            hairColor: v.profile.hairColor,
            hairStyle: v.profile.hairStyle,
            trimColor: v.profile.trimColor,
            equipped: v.profile.equipped,
            abStage: 0
          };
          drawHero24(c0, { ...baseOpts, bob: false });
          drawHero24(c1, { ...baseOpts, bob: true });
          pair = [c0, c1];
          visitorSpriteCache.set(v.profile.id, pair);
        }
        // Other heroes use their class's chibi map sprite (same as your own hero) when it exists
        const sp = mapHeroFrame(v.walking, vph, tSec + (v.y % 7) * 0.13, v.profile.classId) ?? (vBob ? pair[1] : pair[0]);
        const vx = Math.round(v.x);
        const vFoot = Math.round(v.y) + 10;
        const vp = hopPose(vph, va.moving, 2.5, tSec, v.y);
        const vsw = Math.round(10 * (1 - vp.air * 0.4));
        c.fillStyle = 'rgba(54, 45, 66, 0.30)';
        c.fillRect(vx - Math.round(vsw / 2), vFoot - 3, vsw, 2);
        va.faceS = easeToward(va.faceS, v.facingLeft ? -1 : 1, dt);
        drawSquash(c, sp, vx, vFoot - vp.lift, sp.width, vp.sx, vp.sy, va.faceS, va.moving * 0.06 * (v.facingLeft ? -1 : 1));
      }
    });
  }

  drawQueue.push({
    y: campState.py,
    draw: () => {
      heroMotion.moving += ((campState.walking ? 1 : 0) - heroMotion.moving) * Math.min(1, dt * 12);
      heroMotion.faceS = easeToward(heroMotion.faceS, campState.facingLeft ? -1 : 1, dt);
      const hph = tSec * 4.5;
      const walkBob = campState.walking ? (hph % 1) < 0.5 : Math.floor(tSec * 2.2) % 2 === 1;
      const pSig = `${save.raceId}|${save.classId}|${save.hairColor}|${save.hairStyle}|${save.trimColor}|${save.equipped.head}|${save.equipped.outfit}|${save.equipped.weapon}|${mapHeroReady()}`;
      if (pSig !== cachedPlayerSig) {
        cachedPlayerSig = pSig;
        drawMapHero(campPlayerBob0, false);
        drawMapHero(campPlayerBob1, true);
      }
      const sp = mapHeroFrame(campState.walking, hph, tSec) ?? (walkBob ? campPlayerBob1 : campPlayerBob0);
      const hx = Math.round(campState.px);
      const hFoot = Math.round(campState.py) + 10;
      const hp = hopPose(hph, heroMotion.moving, 3, tSec, 0);
      const hsw = Math.round(12 * (1 - hp.air * 0.4));
      c.fillStyle = 'rgba(54, 45, 66, 0.34)';
      c.fillRect(hx - Math.round(hsw / 2), hFoot - 3, hsw, 3);
      drawSquash(c, sp, hx, hFoot - hp.lift, sp.width, hp.sx, hp.sy, heroMotion.faceS, heroMotion.moving * 0.07 * (campState.facingLeft ? -1 : 1));
    }
  });

  drawQueue.sort((a, b) => a.y - b.y);
  drawQueue.forEach(item => item.draw());

  syncCampDomLabels();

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
  c.restore();
}

let lastCampLabelsSig = '';
let visitorTagSyncAccum = 0;
function syncCampDomLabels(): void {
  const layer = document.getElementById('campLabelsLayer');
  if (!layer) return;
  const friendsKey = (save.friends || []).join(',');
  const npcEvKey = strollingNpcs.map(n => { const q = npcQuestState(n.meta.id); return `${n.meta.id}:${getActiveEventForNpc(n.meta.id, save)?.id || ''}:${q.ready?.id || ''}:${q.offer?.id || ''}`; }).join(',');
  const sig =
    (campState.nearFacility || '') +
    '|' +
    FACILITY_LIST.map(f => `${f.id}:${save.facilities[f.id] || 0}`).join(',') +
    '|' +
    campVisitors.map(v => v.profile.id).join(',') +
    '|' +
    friendsKey +
    '|' +
    npcEvKey;

  if (sig !== lastCampLabelsSig) {
    lastCampLabelsSig = sig;
    const friends = new Set(save.friends || []);
    const facHtml = FACILITY_LIST.map(f => {
      const lv = save.facilities[f.id] || 0;
      const isNear = campState.nearFacility === f.id;
      const label = lv > 0 ? `${f.name} LV.${lv}` : `🔒 ${f.name} (${f.unlockCost}G)`;
      const leftPct = ((f.x / CAMP_W) * 100).toFixed(2);
      const topPct = (((f.y + 24) / CAMP_H) * 100).toFixed(2);
      return `<button class="camp-label-tag ${isNear ? 'near' : ''}" style="left:${leftPct}%; top:${topPct}%;" onclick="walkToFacility('${f.id}', true)">${label}</button>`;
    }).join('');

    const visHtml = campVisitors.map((v, idx) => {
      const isFriend = friends.has(v.profile.id);
      const leftPct = ((v.x / CAMP_W) * 100).toFixed(2);
      const topPct = (((v.y - 18) / CAMP_H) * 100).toFixed(2);
      const shortName = v.profile.name.slice(0, 9);
      return `<button id="visTag_${idx}" class="camp-visitor-tag ${isFriend ? 'friend' : ''}" style="left:${leftPct}%; top:${topPct}%;" onclick="openVisitorModal('${v.profile.id}')">${isFriend ? '♥ ' : ''}${shortName}</button>`;
    }).join('');

    const npcHtml = strollingNpcs.map(n => {
      const qs = npcQuestState(n.meta.id);
      const hasQ = !!(qs.ready || qs.offer);
      const hasEv = !!getActiveEventForNpc(n.meta.id, save) || hasQ;
      const leftPct = ((n.x / CAMP_W) * 100).toFixed(2);
      const topPct = (((n.y - (hasEv ? 22 : 12)) / CAMP_H) * 100).toFixed(2);
      return `<button id="npcTag_${n.meta.id}" class="camp-npc-tag ${hasEv ? 'has-quest' : ''}" style="left:${leftPct}%; top:${topPct}%;" onclick="interactCampNpc('${n.meta.id}')">${hasEv ? (hasQ && !getActiveEventForNpc(n.meta.id, save) ? '? ' : '❗ ') : '💬 '}${n.meta.shortName}</button>`;
    }).join('');

    layer.innerHTML = facHtml + visHtml + npcHtml;
    return;
  }

  // Smoothly update floating visitor & strolling NPC tag positions at ~20fps without recreating DOM!
  visitorTagSyncAccum++;
  if (visitorTagSyncAccum % 3 === 0) {
    campVisitors.forEach((v, idx) => {
      const el = document.getElementById(`visTag_${idx}`);
      if (el) {
        el.style.left = `${((v.x / CAMP_W) * 100).toFixed(2)}%`;
        el.style.top = `${(((v.y - 18) / CAMP_H) * 100).toFixed(2)}%`;
      }
    });
    strollingNpcs.forEach(n => {
      const el = document.getElementById(`npcTag_${n.meta.id}`);
      if (el) {
        const hasEv = el.classList.contains('has-quest');
        el.style.left = `${((n.x / CAMP_W) * 100).toFixed(2)}%`;
        el.style.top = `${(((n.y - (hasEv ? 22 : 12)) / CAMP_H) * 100).toFixed(2)}%`;
      }
    });
  }
}

// ── motion state (ease / squash & stretch / eased turn-around), see graphics/motion.ts ──
interface MotionState { moving: number; faceS: number; dir: number; lx: number }
const motionMap = new WeakMap<object, MotionState>();
const heroMotion = { moving: 0, faceS: 1 };
function motionOf(o: object, dt: number, walking: boolean, x: number): MotionState {
  let m = motionMap.get(o);
  if (!m) { m = { moving: 0, faceS: 1, dir: 1, lx: x }; motionMap.set(o, m); }
  m.moving += ((walking ? 1 : 0) - m.moving) * Math.min(1, dt * 10);
  if (Math.abs(x - m.lx) > 0.01) m.dir = x > m.lx ? 1 : -1;
  m.lx = x;
  m.faceS = easeToward(m.faceS, m.dir, dt);
  return m;
}

function drawQuestMark(c: CanvasRenderingContext2D, x: number, y: number, ready: boolean): void {
  // Pixel '?' badge: gold when the quest is done (turn it in), pale blue for a new quest
  c.fillStyle = '#43394f';
  c.fillRect(x - 3, y - 5, 7, 10);
  c.fillStyle = ready ? '#ffd54f' : '#cfe6f5';
  c.fillRect(x - 2, y - 4, 5, 8);
  c.fillStyle = ready ? '#8f2d38' : '#2f5f8a';
  c.fillRect(x - 1, y - 3, 3, 1);
  c.fillRect(x + 1, y - 2, 1, 1);
  c.fillRect(x, y - 1, 1, 2);
  c.fillRect(x, y + 2, 1, 1);
}

function drawQuestBang(c: CanvasRenderingContext2D, x: number, y: number): void {
  // Golden pixel exclamation mark badge (!) with dark plum outline
  c.fillStyle = '#43394f';
  c.fillRect(x - 3, y - 5, 7, 10);
  c.fillStyle = '#ffd54f';
  c.fillRect(x - 2, y - 4, 5, 8);
  c.fillStyle = '#fff3b0';
  c.fillRect(x - 2, y - 4, 5, 2);
  // Crisp red-plum '!' glyph inside
  c.fillStyle = '#8f2d38';
  c.fillRect(x, y - 3, 1, 4);
  c.fillRect(x, y + 2, 1, 1);
}

function drawMiniNpc(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  coat: string,
  hair: string,
  skin: string,
  bob: number,
  shadow = true
): void {
  const by = y + bob;
  if (shadow) {
    c.fillStyle = 'rgba(54, 45, 66, 0.34)';
    c.fillRect(x - 4, y + 6, 9, 2);
  }
  // Boots & coat
  c.fillStyle = '#4a3d52';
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
  // Hair & Reindeer Antlers (every village NPC belongs to the Reindeer Tribe!)
  c.fillStyle = hair;
  c.fillRect(x - 3, by - 6, 7, 2);
  c.fillStyle = '#9c6f4e';
  c.fillRect(x - 4, by - 8, 2, 2);
  c.fillRect(x + 3, by - 8, 2, 2);
}
