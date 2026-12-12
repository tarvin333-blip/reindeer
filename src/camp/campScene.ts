import { SFX } from '../audio/sfx';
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
import { save, uiFlags } from '../state/saveStore';

interface Footprint {
  x: number;
  y: number;
  age: number;
}

const CAMP_BG_PATH = `${import.meta.env.BASE_URL}assets/maps/camp_bg.png`;

const campHeroTmp = document.createElement('canvas');
campHeroTmp.width = 24;
campHeroTmp.height = 24;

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
  const scale = Math.min(vw / CAMP_W, vh / CAMP_H);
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

    // Check if user tapped directly on any building footprint
    for (const f of FACILITY_LIST) {
      if (Math.abs(cx - f.x) <= 34 && Math.abs(cy - f.y) <= 30) {
        walkToFacility(f.id, true);
        return;
      }
    }

    // Otherwise walk smoothly to tapped snow spot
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

  // Golden upgrade stars hovering cleanly above upgraded buildings (LV.2 / LV.3)
  if (lv >= 2) {
    const bob = Math.round(Math.sin(tSec * 3.5 + x) * 1.2);
    const stars = lv >= 3 ? 2 : 1;
    for (let i = 0; i < stars; i++) {
      const sx = x + (stars === 2 ? (i === 0 ? -5 : 5) : 0);
      const sy = y - 24 + bob;
      c.fillStyle = '#43394f';
      c.fillRect(sx - 2, sy - 2, 5, 5);
      c.fillStyle = '#ffe380';
      c.fillRect(sx - 1, sy - 1, 3, 3);
    }
  }
}

export function tickAndRenderCamp(dt: number, tSec: number): void {
  fitCampStageBox();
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

  // Village NPCs (all Reindeer Tribe with antlers!)
  drawCampNpcs(c, tSec);
  syncCampDomLabels();

  // Walkable Player Reindeer Hero
  const walkBob = campState.walking ? Math.floor(tSec * 9) % 2 === 1 : Math.floor(tSec * 2.2) % 2 === 1;
  drawHero24(campHeroTmp, { abStage: 0, bob: walkBob });

  c.save();
  const hx = Math.round(campState.px);
  const hy = Math.round(campState.py - 14);
  // Crisp pixel ground shadow under hero
  c.fillStyle = 'rgba(54, 45, 66, 0.34)';
  c.fillRect(hx - 6, hy + 21, 12, 3);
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
  c.restore();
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
    const topPct = (((f.y + 24) / CAMP_H) * 100).toFixed(2);
    return `<button class="camp-label-tag ${isNear ? 'near' : ''}" style="left:${leftPct}%; top:${topPct}%;" onclick="walkToFacility('${f.id}', true)">${label}</button>`;
  }).join('');
}

function drawMiniNpc(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  coat: string,
  hair: string,
  skin: string,
  bob: number
): void {
  const by = y + bob;
  c.fillStyle = 'rgba(54, 45, 66, 0.34)';
  c.fillRect(x - 4, y + 6, 9, 2);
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

function drawCampNpcs(c: CanvasRenderingContext2D, tSec: number): void {
  const b1 = Math.floor(tSec * 2.2) % 2;
  const b2 = Math.floor(tSec * 2.5 + 1) % 2;
  // 1) Silver-Fox Elder warming hands beside central campfire (always present!)
  drawMiniNpc(c, 96, 178, '#9c3f4a', '#e6e2dc', '#e5c1a3', b1);
  // 2) Blacksmith Lady beside Forge anvil when unlocked
  if ((save.facilities.forge || 0) > 0) {
    drawMiniNpc(c, 158, 134, '#7d5b45', '#b85c38', '#d49d76', b2);
  }
  // 3) Plus-Size Shopkeeper Lady beside Item Shop when unlocked
  if ((save.facilities.shop || 0) > 0) {
    drawMiniNpc(c, 84, 246, '#7ea890', '#b5845a', '#f2d3be', b1);
  }
  // 4) Androgynous Bartender beside Reindeer Tavern when unlocked
  if ((save.facilities.tavern || 0) > 0) {
    drawMiniNpc(c, 154, 242, '#6b3a54', '#51416b', '#f0d4c2', b2);
  }
}
