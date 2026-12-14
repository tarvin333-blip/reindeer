import { SFX } from '../audio/sfx';
import { STAGES, ZONE_NAMES } from '../data/itemsAndStages';
import { BOSS_LORE } from '../data/storyData';
import { WORLD_H, WORLD_NODES, WORLD_W, type WorldMapNode } from '../data/worldMap';
import { getLoadedSprite } from '../graphics/assetLoader';
import { drawBoss24 } from '../graphics/bossAndUnitRenderer';
import { drawHero24 } from '../graphics/heroRenderer';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { getPlayerStats, save } from '../state/saveStore';
import { runLoading } from '../ui/loadingScreen';
import { showScreen, showToast } from '../ui/screenManager';

const WORLD_BG_PATH = `${import.meta.env.BASE_URL}assets/maps/world_map_bg.png`;

const wmHeroTmp = document.createElement('canvas');
wmHeroTmp.width = 24;
wmHeroTmp.height = 24;

const wmSnow = Array.from({ length: 30 }, () => ({
  x: Math.random() * WORLD_W,
  y: Math.random() * WORLD_H,
  s: Math.random() < 0.35 ? 2 : 1,
  vy: 9 + Math.random() * 12,
  ph: Math.random() * 6.28
}));

export const worldMapState = {
  selectedStageId: 1,
  heroX: WORLD_NODES[0].x,
  heroY: WORLD_NODES[0].y,
  targetX: WORLD_NODES[0].x,
  targetY: WORLD_NODES[0].y
};

let lastWmFitW = 0;
let lastWmFitH = 0;
function fitWorldStageBox(): void {
  const vp = document.getElementById('wmViewport');
  const box = document.getElementById('wmStageBox');
  if (!vp || !box) return;
  const vw = vp.clientWidth;
  const vh = vp.clientHeight;
  if (vw <= 0 || vh <= 0 || (vw === lastWmFitW && vh === lastWmFitH)) return;
  lastWmFitW = vw;
  lastWmFitH = vh;
  const scale = Math.min(vw / WORLD_W, vh / WORLD_H);
  box.style.width = `${Math.floor(WORLD_W * scale)}px`;
  box.style.height = `${Math.floor(WORLD_H * scale)}px`;
}

export function isStageUnlocked(stageId: number): boolean {
  return stageId === 1 || (save.stars[stageId - 1] || 0) > 0;
}

export function openWorldMap(): void {
  SFX.click();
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
  lastWmFitW = 0;
  lastWmLabelsSig = '';
  const base = import.meta.env.BASE_URL;
  runLoading(
    {
      label: 'OPENING WORLD MAP...',
      images: [
        WORLD_BG_PATH,
        `${base}assets/bosses/boss_1_stand.png`,
        `${base}assets/bosses/boss_2_stand.png`,
        `${base}assets/bosses/boss_3_stand.png`,
        `${base}assets/bosses/boss_4_stand.png`,
        `${base}assets/bosses/boss_5_stand.png`
      ],
      minMs: 550
    },
    () => showScreen('worldMapScreen')
  );
}

export function selectWorldNode(stageId: number): void {
  const node = WORLD_NODES.find(n => n.stageId === stageId);
  if (!node) return;
  if (!isStageUnlocked(stageId)) {
    SFX.click();
    showToast(`Clear stage ${stageId - 1} first to unlock ${node.regionTh}!`);
    return;
  }
  SFX.click();
  worldMapState.selectedStageId = stageId;
  worldMapState.targetX = node.x;
  worldMapState.targetY = node.y;
  lastWmLabelsSig = '';
  renderWorldMapCard();
}

export function initWorldMapInputs(): void {
  window.addEventListener('resize', () => {
    lastWmFitW = 0;
    fitWorldStageBox();
  });

  const canvas = document.getElementById('worldMapCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * WORLD_W;
    const cy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * WORLD_H;
    let nearest: WorldMapNode | null = null;
    let bestDist = 24;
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

let lastWmLabelsSig = '';
function syncWorldMapDomLabels(): void {
  const layer = document.getElementById('wmLabelsLayer');
  if (!layer) return;
  const sig =
    `${worldMapState.selectedStageId}|` +
    WORLD_NODES.map(n => `${n.stageId}:${save.stars[n.stageId] || 0}`).join(',');
  if (sig === lastWmLabelsSig) return;
  lastWmLabelsSig = sig;

  layer.innerHTML = WORLD_NODES.map(n => {
    const st = STAGES.find(s => s.id === n.stageId);
    const isBoss = !!st?.isBoss;
    const unlocked = isStageUnlocked(n.stageId);
    const active = n.stageId === worldMapState.selectedStageId;
    const stars = save.stars[n.stageId] || 0;
    const leftPct = ((n.x / WORLD_W) * 100).toFixed(2);
    const topPct = ((n.y / WORLD_H) * 100).toFixed(2);
    const cls = [
      'wm-map-badge',
      isBoss ? 'boss' : 'stage',
      active ? 'active' : '',
      !unlocked ? 'locked' : stars > 0 ? 'cleared' : ''
    ]
      .filter(Boolean)
      .join(' ');
    const txt = !unlocked
      ? `🔒${n.stageId}`
      : isBoss
        ? `👑${n.stageId}${stars > 0 ? '★'.repeat(stars) : ''}`
        : `${n.stageId}${stars > 0 ? '★' : ''}`;
    return `<button class="${cls}" style="left:${leftPct}%; top:${topPct}%;" onclick="selectWorldNode(${n.stageId})">${txt}</button>`;
  }).join('');
}

export function renderWorldMapCard(): void {
  fitWorldStageBox();
  syncWorldMapDomLabels();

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
      ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:5px; padding-top:4px; border-top:1px dashed rgba(67,57,79,0.25); font-size:12.5px;">
          <span style="color:var(--ink-muted); font-weight:700;">Town Gate LV.${gateLv} (coin bonus +${gateLv === 2 ? 15 : 0}% → +${gateLv === 1 ? 15 : 30}%)</span>
          <button class="px-btn btn-gold" style="font-size:11.5px; padding:3px 6px;" ${save.coins >= gateUpgradeCost ? '' : 'disabled'} onclick="unlockOrUpgradeFacility('gate'); renderWorldMapCard()">UPGRADE LV.${gateLv + 1} (${gateUpgradeCost}G)</button>
        </div>`
      : '';

  const bossArtBase = st.artId ? `${import.meta.env.BASE_URL}assets/bosses/boss_${st.artId}.png` : '';
  const bossStandSrc = st.artId ? `${import.meta.env.BASE_URL}assets/bosses/boss_${st.artId}_stand.png` : '';
  const bossLore = st.artId ? BOSS_LORE[st.artId] : null;
  const artHtml = bossStandSrc
    ? `<img src="${bossStandSrc}" onerror="this.onerror=null;this.src='${bossArtBase}'" class="wm-boss-art-img ${st.isBoss ? 'is-boss' : ''}" alt="${st.boss}" />`
    : `<canvas id="wmEnemyCanvas" class="px wm-enemy-canvas" width="24" height="24"></canvas>`;

  const loreHtml = bossLore
    ? `<div class="wm-boss-lore"><b>📜 ${bossLore.title}:</b> ${bossLore.backstory}</div>`
    : '';

  const pStats = getPlayerStats();
  const curHp = Math.max(1, Math.min(pStats.maxHp, save.currentHp ?? pStats.maxHp));
  const hpPct = Math.round((curHp / Math.max(1, pStats.maxHp)) * 100);
  const hpCol = hpPct <= 35 ? '#d45a65' : hpPct <= 65 ? '#dfb96e' : '#7ea890';
  const hpStatusNote = save.mealBuff
    ? '🍲 Warm Stew buff ready (+12% HP/ATK!)'
    : hpPct < 70
      ? '⚠️ Low HP — rest at the village or eat a meal!'
      : 'Fully ready to fight!';
  const hpStripHtml = `
    <div style="display:flex; align-items:center; gap:6px; margin-top:5px; padding:4px 6px; background:rgba(67,57,79,0.09); border:2px solid var(--ink);">
      <span style="font-size:13px; font-weight:700; color:var(--berry-d); flex-shrink:0;">❤️ ${curHp}/${pStats.maxHp}</span>
      <div style="flex:1; height:8px; background:rgba(67,57,79,0.25); border:1px solid var(--ink); overflow:hidden;">
        <div style="width:${hpPct}%; height:100%; background:${hpCol}; transition:width 0.25s;"></div>
      </div>
      <span style="font-size:11px; font-weight:700; color:${hpPct < 70 ? 'var(--berry-d)' : 'var(--sage-d)'}; flex-shrink:0;">${hpStatusNote}</span>
    </div>
  `;

  card.innerHTML = `
    <div class="wm-pill-row">${nodeButtons}</div>
    ${hpStripHtml}
    <div style="display:flex; align-items:flex-end; gap:9px; margin-top:7px;">
      <div class="wm-boss-art-box ${st.isBoss ? 'is-boss' : ''}">
        ${artHtml}
      </div>
      <div style="flex:1; min-width:0;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
          <span style="font-size:15.5px; font-weight:700; color:var(--ink);">STAGE ${st.id}: ${node.regionTh}</span>
          <span style="display:flex; gap:2px;">${starIcons}</span>
        </div>
        <div style="font-size:12.5px; font-weight:700; color:var(--ink-muted);">ZONE ${st.zone}: ${ZONE_NAMES[st.zone]}</div>
        <div style="font-size:15px; font-weight:700; color:var(--berry-d);">${st.isBoss ? '👑 BOSS' : 'ENEMY'}: ${st.boss}</div>
        <div style="font-size:13px; color:var(--ink-muted);">HP ${st.hp} • ATK ${st.atk} • ${node.hazardHint}</div>
        <div style="font-size:13px; font-weight:700; color:var(--sage-d); margin-top:2px;">
          REWARD: +${rewardCoins}G ${gateLv > 1 ? `(Gate LV.${gateLv})` : ''} • +${st.gems} gems • +${st.xp} XP
        </div>
      </div>
    </div>
    ${loreHtml}
    ${gateBarHtml}
    <button class="px-btn btn-berry" style="width:100%; font-size:17px; padding:8px; margin-top:7px;" onclick="startBattle(${st.id})">
      <canvas class="px ic-12-1x" data-icon="sword" width="12" height="12"></canvas>
      <span>FIGHT! Stage ${st.id} (${st.boss})</span>
    </button>
  `;

  if (!bossStandSrc) {
    drawBoss24(document.getElementById('wmEnemyCanvas') as HTMLCanvasElement | null, st, 0, false);
  }
  hydrateAllIcons();
}

export function tickAndRenderWorldMap(dt: number, tSec: number): void {
  fitWorldStageBox();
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
    const step = Math.min(dist, 125 * dt);
    worldMapState.heroX += (dx / dist) * step;
    worldMapState.heroY += (dy / dist) * step;
  }

  // 1) Render High-Craft 16-bit Pixel-Art Winter Continent Map at native 640x480!
  c.save();
  c.clearRect(0, 0, canvas.width, canvas.height);
  const bgImg = getLoadedSprite(WORLD_BG_PATH);
  if (bgImg) {
    c.imageSmoothingEnabled = false;
    c.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
  } else {
    c.fillStyle = '#5c6b8a';
    c.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Switch to logical 320x240 pixel-art space (exact 2x scale onto 640x480!)
  c.scale(canvas.width / WORLD_W, canvas.height / WORLD_H);

  // 2) Winding dotted snowy travel road connecting Stages 1 -> 15
  for (let i = 0; i < WORLD_NODES.length - 1; i++) {
    const a = WORLD_NODES[i];
    const b = WORLD_NODES[i + 1];
    const roadOpen = isStageUnlocked(b.stageId);
    const steps = Math.max(5, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 8));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const rx = Math.round(a.x + (b.x - a.x) * t);
      const ry = Math.round(a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 3);
      c.fillStyle = 'rgba(54, 45, 66, 0.55)';
      c.fillRect(rx - 2, ry - 2, 4, 4);
      c.fillStyle = roadOpen ? '#ffe380' : '#96abbc';
      c.fillRect(rx - 1, ry - 1, 2, 2);
    }
  }

  // 3) Subtle glowing beacon dots under every stage node (crisp text/stars live in HTML #wmLabelsLayer!)
  const pulse = Math.sin(tSec * 5) > 0;
  for (const n of WORLD_NODES) {
    const unlocked = isStageUnlocked(n.stageId);
    const selected = n.stageId === worldMapState.selectedStageId;
    const isBoss = n.landmark !== 'outpost';
    if (selected) {
      c.fillStyle = pulse ? 'rgba(255, 227, 128, 0.85)' : 'rgba(207, 114, 120, 0.85)';
      c.beginPath();
      c.arc(n.x, n.y, isBoss ? 11 : 8, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#43394f';
    c.fillRect(n.x - 4, n.y - 3, 8, 6);
    c.fillStyle = !unlocked ? '#8a99ad' : isBoss ? '#cf7278' : '#7ea890';
    c.fillRect(n.x - 3, n.y - 2, 6, 4);
  }

  // 4) Draw traveling Reindeer Hero marker on the map!
  const bob = moving ? Math.floor(tSec * 10) % 2 === 1 : Math.floor(tSec * 2.5) % 2 === 1;
  drawHero24(wmHeroTmp, { abStage: 0, bob });
  const hx = Math.round(worldMapState.heroX - 12);
  const hy = Math.round(worldMapState.heroY - 26);
  c.fillStyle = 'rgba(54, 45, 66, 0.42)';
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
  c.restore();

  syncWorldMapDomLabels();
}
