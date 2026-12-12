import { SFX } from '../audio/sfx';
import { STAGES, ZONE_NAMES } from '../data/itemsAndStages';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { WORLD_H, WORLD_NODES, WORLD_W, type WorldMapNode } from '../data/worldMap';
import { drawHero24 } from '../graphics/heroRenderer';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { save } from '../state/saveStore';
import { showScreen, showToast } from '../ui/screenManager';

const wmHeroTmp = document.createElement('canvas');
wmHeroTmp.width = 24;
wmHeroTmp.height = 24;

const wmSnow = Array.from({ length: 24 }, () => ({
  x: Math.random() * WORLD_W,
  y: Math.random() * WORLD_H,
  s: Math.random() < 0.35 ? 2 : 1,
  vy: 8 + Math.random() * 12,
  ph: Math.random() * 6.28
}));

export const worldMapState = {
  selectedStageId: 1,
  heroX: WORLD_NODES[0].x,
  heroY: WORLD_NODES[0].y,
  targetX: WORLD_NODES[0].x,
  targetY: WORLD_NODES[0].y
};

export function isStageUnlocked(stageId: number): boolean {
  return stageId === 1 || (save.stars[stageId - 1] || 0) > 0;
}

export function openWorldMap(): void {
  SFX.click();
  // Default select highest unlocked stage
  let best = 1;
  for (const n of WORLD_NODES) {
    if (isStageUnlocked(n.stageId)) best = n.stageId;
  }
  const node = WORLD_NODES.find(n => n.stageId === best) || WORLD_NODES[0];
  worldMapState.selectedStageId = node.stageId;
  worldMapState.heroX = node.x;
  worldMapState.heroY = node.y;
  worldMapState.targetX = node.x;
  worldMapState.targetY = node.y;
  showScreen('worldMapScreen');
}

export function selectWorldNode(stageId: number): void {
  const node = WORLD_NODES.find(n => n.stageId === stageId);
  if (!node) return;
  if (!isStageUnlocked(stageId)) {
    SFX.click();
    showToast(`ผ่านด่าน ${stageId - 1} ก่อนเพื่อปลดล็อก ${node.regionTh}!`);
    return;
  }
  SFX.click();
  worldMapState.selectedStageId = stageId;
  worldMapState.targetX = node.x;
  worldMapState.targetY = node.y;
  renderWorldMapCard();
}

export function initWorldMapInputs(): void {
  const canvas = document.getElementById('worldMapCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * WORLD_W;
    const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * WORLD_H;
    let nearest: WorldMapNode | null = null;
    let bestDist = 16;
    for (const n of WORLD_NODES) {
      const d = Math.hypot(cx - n.x, cy - n.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = n;
      }
    }
    if (nearest) {
      selectWorldNode(nearest.stageId);
    }
  });
}

export function renderWorldMapCard(): void {
  const node = WORLD_NODES.find(n => n.stageId === worldMapState.selectedStageId) || WORLD_NODES[0];
  const st = STAGES.find(s => s.id === node.stageId) || STAGES[0];
  const stars = save.stars[st.id] || 0;
  const gateLv = save.facilities?.gate || 1;
  const gateMult = gateLv >= 3 ? 1.3 : gateLv === 2 ? 1.15 : 1.0;
  const rewardCoins = Math.round(st.coins * gateMult);

  const coinsEl = document.getElementById('wmCoins');
  const gemsEl = document.getElementById('wmGems');
  if (coinsEl) coinsEl.textContent = String(save.coins);
  if (gemsEl) gemsEl.textContent = String(save.gems);

  const card = document.getElementById('wmStageCard');
  if (!card) return;

  const starIcons = [0, 1, 2]
    .map(i => `<canvas class="px ic-12-1x" data-icon="${i < stars ? 'star' : 'star_off'}" width="12" height="12"></canvas>`)
    .join('');

  const nodeButtons = WORLD_NODES.map(n => {
    const unlocked = isStageUnlocked(n.stageId);
    const active = n.stageId === node.stageId;
    const st2 = STAGES.find(s => s.id === n.stageId);
    const isBossNode = !!st2?.isBoss;
    const starsN = save.stars[n.stageId] || 0;
    return `<button class="wm-node-pill ${active ? 'active' : ''} ${unlocked ? '' : 'locked'} ${isBossNode ? 'boss' : ''}" onclick="selectWorldNode(${n.stageId})">
      ${unlocked ? `${isBossNode ? '👑' : ''}${n.stageId}${starsN > 0 ? '✓' : ''}` : `🔒${n.stageId}`}
    </button>`;
  }).join('');

  const gateUpgradeCost = gateLv === 1 ? 120 : gateLv === 2 ? 260 : 0;
  const gateBarHtml =
    gateLv < 3
      ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:5px; padding-top:4px; border-top:1px dashed rgba(67,57,79,0.25); font-size:9.5px;">
          <span style="color:var(--ink-muted); font-weight:700;">ประตูเมือง LV.${gateLv} (โบนัสเหรียญ +${gateLv === 2 ? 15 : 0}% → +${gateLv === 1 ? 15 : 30}%)</span>
          <button class="px-btn btn-gold" style="font-size:9px; padding:3px 6px;" ${save.coins >= gateUpgradeCost ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('gate'); renderWorldMapCard()">อัป LV.${gateLv + 1} (${gateUpgradeCost}G)</button>
        </div>`
      : '';

  const bossArtBase = st.artId ? `${import.meta.env.BASE_URL}assets/bosses/boss_${st.artId}.png` : '';
  const bossStandSrc = st.artId ? `${import.meta.env.BASE_URL}assets/bosses/boss_${st.artId}_stand.png` : '';
  const artHtml = bossStandSrc
    ? `<img src="${bossStandSrc}" onerror="this.onerror=null;this.src='${bossArtBase}'" class="wm-boss-art-img" alt="${st.boss}" />`
    : `<canvas id="wmEnemyCanvas" class="px wm-enemy-canvas" width="24" height="24"></canvas>`;
  card.innerHTML = `
    <div class="wm-pill-row">${nodeButtons}</div>
    <div style="display:flex; align-items:center; gap:8px; margin-top:6px;">
      <div class="wm-boss-art-box">
        ${artHtml}
      </div>
      <div style="flex:1; min-width:0;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
          <span style="font-size:12px; font-weight:700; color:var(--ink);">ด่าน ${st.id}: ${node.regionTh}</span>
          <span style="display:flex; gap:2px;">${starIcons}</span>
        </div>
        <div style="font-size:9.5px; font-weight:700; color:var(--ink-muted);">เขต ${st.zone}: ${ZONE_NAMES[st.zone]}</div>
        <div style="font-size:11px; font-weight:700; color:var(--berry-d);">${st.isBoss ? '👑 บอส' : 'ศัตรู'}: ${st.boss}</div>
        <div style="font-size:10px; color:var(--ink-muted);">HP ${st.hp} • ATK ${st.atk} • ${node.hazardHint}</div>
        <div style="font-size:10px; font-weight:700; color:var(--sage-d); margin-top:2px;">
          รางวัล: +${rewardCoins}G ${gateLv > 1 ? `(ประตู LV.${gateLv})` : ''} • +${st.gems} เพชร • +${st.xp} XP
        </div>
      </div>
    </div>
    ${gateBarHtml}
    <button class="px-btn btn-berry" style="width:100%; font-size:13px; padding:8px; margin-top:7px;" onclick="startBattle(${st.id})">
      <canvas class="px ic-12-1x" data-icon="sword" width="12" height="12"></canvas>
      <span>ออกรบ! ลุยด่าน ${st.id} (${st.boss})</span>
    </button>
  `;

  if (!bossStandSrc) {
    drawBoss24(document.getElementById('wmEnemyCanvas') as HTMLCanvasElement | null, st, 0, false);
  }
  hydrateAllIcons();
}

function drawLandmark(c: CanvasRenderingContext2D, n: WorldMapNode, unlocked: boolean, selected: boolean, tSec: number): void {
  const x = n.x;
  const y = n.y;
  const pulse = Math.sin(tSec * 5) > 0;

  // Selection ring under node
  if (selected) {
    c.fillStyle = pulse ? '#f5e1a8' : '#dfb96e';
    c.fillRect(x - 16, y - 4, 32, 12);
    c.fillStyle = '#cf7278';
    c.fillRect(x - 14, y - 2, 28, 8);
  }

  // Base snow pad
  c.fillStyle = unlocked ? '#e6f0f7' : '#96abbc';
  c.fillRect(x - 12, y - 2, 24, 8);

  if (!unlocked) {
    // Muted silhouette + tiny golden padlock
    c.fillStyle = '#6c7c8f';
    c.fillRect(x - 7, y - 12, 14, 12);
    c.fillStyle = '#dfb96e';
    c.fillRect(x - 3, y - 8, 6, 5);
    c.fillStyle = '#43394f';
    c.fillRect(x - 1, y - 6, 2, 2);
  } else if (n.landmark === 'outpost') {
    // Small enemy outpost: pastel tent + tiny flag
    c.fillStyle = '#8f7a6a';
    c.fillRect(x - 1, y - 16, 1, 8);
    c.fillStyle = '#cf7278';
    c.fillRect(x, y - 16, 4, 3);
    c.fillStyle = '#a58fbc';
    c.fillRect(x - 6, y - 6, 12, 6);
    c.fillStyle = '#c7b6d9';
    c.fillRect(x - 4, y - 8, 8, 2);
    c.fillRect(x - 2, y - 10, 4, 2);
    c.fillStyle = '#5a4c69';
    c.fillRect(x - 1, y - 4, 2, 4);
  } else if (n.landmark === 'village') {
    c.fillStyle = '#b57b52';
    c.fillRect(x - 8, y - 10, 16, 10);
    c.fillStyle = '#cf7278';
    c.fillRect(x - 10, y - 13, 20, 4);
    c.fillStyle = '#f2e8d8';
    c.fillRect(x - 8, y - 15, 16, 3);
    c.fillStyle = '#f5dc8c';
    c.fillRect(x - 5, y - 7, 3, 3);
    c.fillRect(x + 2, y - 7, 3, 3);
  } else if (n.landmark === 'lake') {
    c.fillStyle = '#83a8c2';
    c.fillRect(x - 12, y - 4, 24, 6);
    c.fillStyle = '#b1cee3';
    c.fillRect(x - 4, y - 15, 8, 12);
    c.fillStyle = '#e6f0f7';
    c.fillRect(x - 2, y - 18, 4, 6);
  } else if (n.landmark === 'keep') {
    c.fillStyle = '#7c6f8c';
    c.fillRect(x - 8, y - 15, 16, 15);
    c.fillStyle = '#cf7278';
    c.fillRect(x - 10, y - 17, 6, 4);
    c.fillRect(x + 4, y - 17, 6, 4);
    c.fillStyle = '#dfb96e';
    c.fillRect(x - 2, y - 8, 4, 8);
  } else if (n.landmark === 'palace') {
    c.fillStyle = '#a9cce3';
    c.fillRect(x - 10, y - 14, 20, 14);
    c.fillStyle = '#d4e8f7';
    c.fillRect(x - 4, y - 21, 8, 10);
    c.fillRect(x - 9, y - 18, 4, 6);
    c.fillRect(x + 5, y - 18, 4, 6);
    c.fillStyle = '#faecc2';
    c.fillRect(x - 2, y - 11, 4, 4);
  } else {
    // Krampus Peak Citadel
    c.fillStyle = '#5a4463';
    c.fillRect(x - 11, y - 16, 22, 16);
    c.fillStyle = '#9c4d54';
    c.fillRect(x - 9, y - 20, 5, 6);
    c.fillRect(x + 4, y - 20, 5, 6);
    c.fillStyle = '#f08a90';
    c.fillRect(x - 2, y - 11, 4, 5);
  }

  // Tiny stage badge + earned stars below node
  const stars = save.stars[n.stageId] || 0;
  const small = n.landmark === 'outpost';
  const lw = small ? 18 : 32;
  c.fillStyle = selected ? '#43394f' : 'rgba(67, 57, 79, 0.8)';
  c.fillRect(x - lw / 2, y + 6, lw, small ? 8 : 10);
  c.fillStyle = selected ? '#ffe380' : stars > 0 ? '#eed59e' : '#f1e9db';
  c.font = `700 ${small ? 6 : 7}px "Chakra Petch", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(small ? `${n.stageId}${stars > 0 ? '★' : ''}` : `${n.stageId} ${'★'.repeat(stars)}${'·'.repeat(3 - stars)}`, x, y + (small ? 10 : 11));
}

export function tickAndRenderWorldMap(dt: number, tSec: number): void {
  const canvas = document.getElementById('worldMapCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.imageSmoothingEnabled = false;

  // Smooth hero travel toward selected node
  const dx = worldMapState.targetX - worldMapState.heroX;
  const dy = worldMapState.targetY - worldMapState.heroY;
  const dist = Math.hypot(dx, dy);
  const moving = dist > 1.5;
  if (moving) {
    const step = Math.min(dist, 95 * dt);
    worldMapState.heroX += (dx / dist) * step;
    worldMapState.heroY += (dy / dist) * step;
  }

  // 1) Twilight winter continent backdrop (NO #FFFFFF / #000000!)
  c.fillStyle = '#4f5d78';
  c.fillRect(0, 0, WORLD_W, 48);
  // Twinkling twilight stars
  const stars: [number, number][] = [[14, 8], [38, 14], [68, 6], [132, 9], [168, 15], [198, 7], [92, 18], [150, 5]];
  stars.forEach(([sx, sy], i) => {
    c.fillStyle = Math.floor(tSec * 3 + i) % 2 === 0 ? '#faecc2' : '#c2d4e6';
    c.fillRect(sx, sy, 1, 1);
  });
  // Soft pastel aurora ribbon at top
  c.fillStyle = '#7ea890';
  for (let x = 0; x < WORLD_W; x += 5) {
    const wy = 11 + Math.round(Math.sin(x * 0.055 + tSec * 1.6) * 3);
    c.fillRect(x, wy, 4, 5);
  }
  c.fillStyle = '#a58fbc';
  for (let x = 2; x < WORLD_W; x += 7) {
    const wy = 17 + Math.round(Math.cos(x * 0.045 + tSec * 1.2) * 3);
    c.fillRect(x, wy, 5, 3);
  }

  // Sculpted alpine mountain peaks across the horizon
  const peaks: [number, number, number][] = [[24, 52, 28], [66, 48, 34], [112, 46, 38], [164, 50, 32], [198, 54, 24]];
  for (const [px, py, pw] of peaks) {
    for (let dy = 0; dy < 22; dy++) {
      const span = Math.round((dy / 22) * pw);
      c.fillStyle = dy < 8 ? '#e6f0f7' : '#adc3d6';
      c.fillRect(px - span, py - 22 + dy, span, 1);
      c.fillStyle = dy < 8 ? '#c7dae8' : '#8da5ba';
      c.fillRect(px, py - 22 + dy, span, 1);
    }
  }

  // Layered snowy mountain plains & snowdrifts
  c.fillStyle = '#c4d8e8';
  c.fillRect(0, 48, WORLD_W, WORLD_H - 48);
  c.fillStyle = '#d5e4f0';
  c.fillRect(0, 76, WORLD_W, WORLD_H - 76);
  c.fillStyle = '#e0ebf5';
  c.fillRect(0, 118, WORLD_W, WORLD_H - 118);
  // Subtle curved snowdrift highlights
  c.fillStyle = '#edf3f7';
  c.fillRect(10, 82, 42, 4);
  c.fillRect(118, 92, 36, 4);
  c.fillRect(24, 134, 54, 4);
  c.fillRect(68, 174, 62, 4);

  // Glistening frozen pastel lake near Stage 2 with animated shimmer
  c.fillStyle = '#8db4cf';
  c.fillRect(122, 120, 74, 32);
  c.fillStyle = '#a9cce3';
  c.fillRect(126, 123, 66, 26);
  c.fillStyle = '#d4e8f7';
  const glOff = Math.round(Math.sin(tSec * 2.5) * 3);
  c.fillRect(136 + glOff, 129, 14, 2);
  c.fillRect(160 - glOff, 140, 18, 2);

  // Decorative multi-tier pine clusters
  const pines: [number, number][] = [
    [14, 168], [22, 174], [24, 134], [92, 162], [102, 168], [190, 166], [18, 92],
    [108, 114], [192, 92], [30, 58], [192, 50], [74, 58], [142, 48]
  ];
  for (const [px, py] of pines) {
    c.fillStyle = '#5e4c59';
    c.fillRect(px, py - 2, 2, 3);
    c.fillStyle = '#47687a';
    c.fillRect(px - 4, py - 6, 10, 4);
    c.fillStyle = '#62889c';
    c.fillRect(px - 3, py - 9, 8, 4);
    c.fillStyle = '#e6f0f7';
    c.fillRect(px - 2, py - 10, 5, 2);
  }

  // 2) Winding dotted snowy road connecting Stages 1 -> 5
  for (let i = 0; i < WORLD_NODES.length - 1; i++) {
    const a = WORLD_NODES[i];
    const b = WORLD_NODES[i + 1];
    const roadOpen = isStageUnlocked(b.stageId);
    const steps = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 6));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const rx = Math.round(a.x + (b.x - a.x) * t);
      const ry = Math.round(a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 3);
      c.fillStyle = roadOpen ? '#dfb96e' : '#8da3b5';
      c.fillRect(rx - 1, ry - 1, 3, 3);
      if (roadOpen) {
        c.fillStyle = '#faecc2';
        c.fillRect(rx, ry, 1, 1);
      }
    }
  }

  // 3) Draw 5 Region Landmarks
  for (const n of WORLD_NODES) {
    drawLandmark(c, n, isStageUnlocked(n.stageId), n.stageId === worldMapState.selectedStageId, tSec);
  }

  // 4) Draw traveling Reindeer Hero marker on the map!
  const bob = moving ? Math.floor(tSec * 10) % 2 === 1 : Math.floor(tSec * 2.5) % 2 === 1;
  drawHero24(wmHeroTmp, { abStage: 0, bob });
  const hx = Math.round(worldMapState.heroX - 12);
  const hy = Math.round(worldMapState.heroY - 24);
  c.fillStyle = 'rgba(67, 57, 79, 0.32)';
  c.fillRect(hx + 6, hy + 21, 12, 3);
  c.drawImage(wmHeroTmp, hx, hy, 24, 24);

  // 5) Gentle falling snow
  c.fillStyle = '#f2ede4';
  for (const s of wmSnow) {
    s.y += s.vy * dt;
    s.x += Math.sin(tSec * 1.4 + s.ph) * 6 * dt;
    if (s.y > WORLD_H) {
      s.y = -2;
      s.x = Math.random() * WORLD_W;
    }
    c.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s);
  }
}
