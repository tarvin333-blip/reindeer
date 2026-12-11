import { SFX } from '../audio/sfx';
import { CLASSES } from '../data/racesAndClasses';
import { getUnitById, getUnitPower, TIER_SPECS } from '../data/units';
import { drawUnitToken, getDeckUnitIdForTier } from '../graphics/bossAndUnitRenderer';
import { spawnPixelSplatter, spawnStageSplatter } from '../graphics/splatterFx';
import { save } from '../state/saveStore';

export type BattlePhase = 'PUZZLE' | 'ACTION' | 'CUTIN';

export interface PhysicsBody {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  tier: number;
  isIce: boolean;
  scale: number;
  age: number;
  merged: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  sz: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  lw: number;
  life: number;
  maxLife: number;
}

export interface CanvasText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export const battle = {
  active: false,
  stageId: 1,
  phase: 'PUZZLE' as BattlePhase,
  playerMaxHp: 150,
  playerHp: 150,
  playerAtk: 20,
  playerDef: 6,
  playerMag: 10,
  playerCrit: 18,
  playerCritMult: 1.75,
  playerShield: 0,
  playerStage: 0,
  bossMaxHp: 210,
  bossHp: 210,
  bossAtk: 15,
  bossStage: 0,
  bossFrozen: false,
  skillGauge: 35,
  swing: false,
  maxDrops: 4,
  dropsLeft: 4,
  dropsUsed: 0,
  turnDmg: 0,
  turnHeal: 0,
  turnShield: 0,
  turnCombo: 0,
  turnCritBonus: 0,
  dashRush: false,
  settleTimer: 0
};

export const phys = {
  cw: 320,
  ch: 220,
  dangerY: 38,
  aimX: 160,
  isDown: false,
  dropCD: 0,
  hitStop: 0,
  canvasShake: 0,
  nextUid: 1,
  curTier: 1,
  nxtTier: 1,
  bodies: [] as PhysicsBody[],
  particles: [] as Particle[],
  shockwaves: [] as Shockwave[],
  canvasTexts: [] as CanvasText[]
};

let hudUpdater: (() => void) | null = null;
export function registerHudUpdater(fn: () => void): void {
  hudUpdater = fn;
}
export function notifyHudUpdate(): void {
  if (hudUpdater) hudUpdater();
}

export function getGameCanvas(): HTMLCanvasElement | null {
  return document.getElementById('gameCanvas') as HTMLCanvasElement | null;
}

export function resizeBattleCanvas(): void {
  const box = document.getElementById('iceArena');
  const canvas = getGameCanvas();
  if (!box || !canvas) return;
  const rect = box.getBoundingClientRect();
  phys.cw = Math.max(200, Math.floor(rect.width));
  phys.ch = Math.max(160, Math.floor(rect.height));
  canvas.width = phys.cw;
  canvas.height = phys.ch;
  phys.dangerY = Math.round(phys.ch * 0.16);
  if (phys.aimX <= 0 || phys.aimX > phys.cw) phys.aimX = phys.cw / 2;
}

export function tierRadius(t: number): number {
  return Math.round(TIER_SPECS[t - 1].r * Math.min(1, phys.cw / 365));
}

export function pickTier(): number {
  const r = Math.random();
  return r < 0.56 ? 1 : r < 0.88 ? 2 : 3;
}

export function spawnBody(x: number, y: number, tier: number, isIce = false): void {
  const r = isIce ? Math.round(19 * Math.min(1, phys.cw / 365)) : tierRadius(tier);
  phys.bodies.push({
    id: phys.nextUid++,
    x: Math.max(r + 2, Math.min(phys.cw - r - 2, x)),
    y,
    vx: (Math.random() - 0.5) * 14,
    vy: 0,
    r,
    tier,
    isIce,
    scale: 0.3,
    age: 0,
    merged: false
  });
}

export function spawnParticles(x: number, y: number, col: string, n = 12): void {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
    const spd = 65 + Math.random() * 140;
    phys.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 25,
      sz: 4 + Math.floor(Math.random() * 4),
      color: i % 3 === 0 ? '#f8f4ec' : i % 3 === 1 ? '#e6c67e' : col,
      life: 0.42 + Math.random() * 0.3,
      maxLife: 0.72
    });
  }
}

export function spawnShockwave(x: number, y: number, maxR: number, color = '#e6c67e', lw = 4): void {
  phys.shockwaves.push({ x, y, r: 8, maxR, color, lw, life: 0.3, maxLife: 0.3 });
}

export function spawnCanvasText(x: number, y: number, text: string, color = '#3d3347'): void {
  phys.canvasTexts.push({
    x: Math.max(54, Math.min(phys.cw - 54, x)),
    y: Math.max(36, y),
    text,
    color,
    life: 0.8,
    maxLife: 0.8
  });
}

export function applyBlast(cx: number, cy: number, rad: number, force: number): void {
  for (const b of phys.bodies) {
    const dx = b.x - cx;
    const dy = b.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > 1 && d < rad) {
      const s = (1 - d / rad) * force;
      b.vx += (dx / d) * s;
      b.vy += (dy / d) * s - s * 0.3;
    }
  }
}

export function getComboMult(): number {
  return 1 + Math.max(0, battle.turnCombo - 1) * (0.2 + CLASSES[save.classId].comboBonus) + (battle.dashRush ? 0.35 : 0);
}

export function triggerAppShake(heavy = false): void {
  const a = document.getElementById('app');
  if (!a) return;
  a.classList.remove('shake-px', 'shake-heavy');
  void a.offsetWidth;
  a.classList.add(heavy ? 'shake-heavy' : 'shake-px');
}

export function spawnFloat(text: string, onBoss: boolean, variant = 'dmg-normal'): void {
  const layer = document.getElementById('battleFxLayer');
  if (!layer) return;
  const el = document.createElement('div');
  el.className = `float-dmg ${variant}`;
  el.textContent = text;
  el.style.left = onBoss ? `${54 + Math.random() * 14}%` : `${10 + Math.random() * 14}%`;
  el.style.top = `${26 + Math.random() * 16}%`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), variant === 'dmg-crit' ? 1320 : 1120);
}

export function canvasToAppPt(cx: number, cy: number): { x: number; y: number } {
  const appEl = document.getElementById('app');
  const canvas = getGameCanvas();
  if (!appEl || !canvas) return { x: cx, y: cy };
  const appRect = appEl.getBoundingClientRect();
  const cRect = canvas.getBoundingClientRect();
  return {
    x: (cRect.left - appRect.left) + (cx / phys.cw) * cRect.width,
    y: (cRect.top - appRect.top) + (cy / phys.ch) * cRect.height
  };
}

function pulseHudEl(el: HTMLElement | null): void {
  if (!el) return;
  el.classList.remove('hud-pulse');
  void el.offsetWidth;
  el.classList.add('hud-pulse');
  setTimeout(() => el.classList.remove('hud-pulse'), 210);
}

export function spawnFlyOrb(
  cx: number,
  cy: number,
  targetId: string,
  bgColor: string,
  borderColor: string,
  label: string,
  pitch = 660,
  delayMs = 0
): void {
  const targetEl = document.getElementById(targetId);
  const layer = document.getElementById('flyFxLayer');
  const appEl = document.getElementById('app');
  if (!targetEl || !layer || !appEl) return;

  const start = canvasToAppPt(cx, cy);
  const appRect = appEl.getBoundingClientRect();
  const tRect = targetEl.getBoundingClientRect();
  const endX = (tRect.left - appRect.left) + tRect.width * 0.5;
  const endY = (tRect.top - appRect.top) + tRect.height * 0.5;

  const ctrlX = (start.x + endX) * 0.5 + (Math.random() - 0.5) * 76;
  const ctrlY = Math.min(start.y, endY) - 42 - Math.random() * 26;

  setTimeout(() => {
    const el = document.createElement('div');
    el.className = 'fly-orb';
    el.style.backgroundColor = bgColor;
    el.style.border = `2px solid ${borderColor}`;
    el.innerHTML = `<span class="fly-orb-dot"></span><span>${label}</span>`;
    layer.appendChild(el);

    const dur = 460;
    const t0 = performance.now();
    function step(now: number): void {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 2.2);
      const inv = 1 - ease;
      const x = inv * inv * start.x + 2 * inv * ease * ctrlX + ease * ease * endX;
      const y = inv * inv * start.y + 2 * inv * ease * ctrlY + ease * ease * endY;
      const sc = p < 0.25 ? 0.8 + p * 1.4 : 1.15 - (p - 0.25) * 0.35;
      el.style.transform = `translate(${Math.round(x - 18)}px, ${Math.round(y - 10)}px) scale(${sc.toFixed(2)})`;
      el.style.opacity = p > 0.88 ? ((1 - p) / 0.12).toFixed(2) : '1';
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        el.remove();
        pulseHudEl(targetEl);
        SFX.orbArrive(pitch);
      }
    }
    requestAnimationFrame(step);
  }, delayMs);
}

export function triggerFeverBlast(cx: number, cy: number): void {
  SFX.boom();
  phys.hitStop = 0.075;
  phys.canvasShake = 11;
  triggerAppShake(true);
  spawnShockwave(cx, cy, phys.cw * 0.82, '#e6c67e', 6);
  spawnParticles(cx, cy, '#e07b67', 26);
  spawnCanvasText(phys.cw / 2, phys.ch * 0.42, `FEVER BLAST x${battle.turnCombo}!`, '#b55443');

  const ice = phys.bodies.filter(b => b.isIce);
  const low = phys.bodies.filter(b => !b.isIce && b.tier <= 2).sort((a, b) => a.tier - b.tier).slice(0, 3);
  const popSet = new Set([...ice, ...low].map(u => u.id));
  let popped = 0;
  phys.bodies = phys.bodies.filter(u => {
    if (popSet.has(u.id)) {
      spawnParticles(u.x, u.y, u.isIce ? '#8bb3ce' : '#e07b67', 12);
      popped++;
      return false;
    }
    return true;
  });

  const blastDmg = popped * 38 + battle.playerAtk * 2;
  const skillAdd = Math.round(16 * CLASSES[save.classId].chargeMult);
  battle.turnDmg += blastDmg;
  battle.skillGauge = Math.min(100, battle.skillGauge + skillAdd);

  const appPt = canvasToAppPt(cx, cy);
  spawnPixelSplatter(appPt.x, appPt.y, 4);

  spawnFlyOrb(cx, cy, 'bTurnDmgWrap', '#e07b67', '#b55443', `+${blastDmg} ATK`, 720, 40);
  spawnFlyOrb(cx, cy, 'bSkillBarWrap', '#a68bc4', '#745b91', `+${skillAdd}% SKL`, 820, 120);

  if (save.classId === 'cleric') {
    const healAmt = Math.round(battle.playerMaxHp * 0.08);
    battle.turnHeal += healAmt;
    spawnFlyOrb(cx, cy, 'bTurnHealWrap', '#72b38e', '#4d8565', `+${healAmt} HP`, 780, 180);
  }
  applyBlast(cx, cy, 200, 210);
}

export function handleMerge(a: PhysicsBody, b: PhysicsBody): void {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const nt = Math.min(6, a.tier + 1);
  const srcUnitId = getDeckUnitIdForTier(a.tier);
  const srcUnit = getUnitById(srcUnitId);
  const nextUnit = getUnitById(getDeckUnitIdForTier(nt));
  const unitLv = save.unitLevels[srcUnitId] || 1;
  const tierMult = TIER_SPECS[Math.min(5, a.tier - 1)].dmgMult;

  battle.turnCombo++;
  SFX.merge(a.tier, battle.turnCombo);
  battle.settleTimer = 0.92;

  spawnShockwave(mx, my, 42 + nt * 14, nextUnit.bg, 4);
  phys.canvasShake = Math.min(10, phys.canvasShake + 2 + nt);
  if (nt >= 4 || battle.turnCombo >= 2) phys.hitStop = Math.max(phys.hitStop, 0.045);
  applyBlast(mx, my, 75 + nt * 16, 85 + nt * 18);

  if (battle.turnCombo >= 2) spawnCanvasText(mx, my - 10, `COMBO x${battle.turnCombo}!`, '#b55443');

  let dmg = Math.round(getUnitPower(srcUnit, unitLv) * tierMult) + battle.playerAtk;
  let extraSkill = 0;

  switch (srcUnit.effectType) {
    case 'gold': {
      const goldGain = srcUnit.effectValue + Math.floor((unitLv - 1) * 2);
      save.coins += goldGain;
      spawnCanvasText(mx, my + 12, `+${goldGain}G`, '#ba954a');
      break;
    }
    case 'heal': {
      const pct = (srcUnit.effectValue + (unitLv - 1) * 0.5) / 100;
      const hAmt = Math.round(battle.playerMaxHp * pct);
      battle.turnHeal += hAmt;
      spawnFlyOrb(mx, my, 'bTurnHealWrap', '#72b38e', '#4d8565', `+${hAmt} HP`, 760, 70);
      if (srcUnit.id === 'cocoa_slime' || srcUnit.id === 'mrs_claus') {
        const bonusG = srcUnit.id === 'mrs_claus' ? 14 : 6;
        save.coins += bonusG;
        spawnCanvasText(mx, my + 12, `+${bonusG}G`, '#ba954a');
      } else if (srcUnit.id === 'bell_fairy') {
        extraSkill += 8;
      }
      break;
    }
    case 'crit': {
      const critGain = srcUnit.effectValue + Math.floor((unitLv - 1) * 1.5);
      dmg = Math.round(dmg * 1.25);
      battle.turnCritBonus += critGain;
      spawnFlyOrb(mx, my, 'bTurnDmgWrap', '#e6c67e', '#ba954a', `CRIT+${critGain}%`, 840, 80);
      break;
    }
    case 'freeze': {
      battle.bossFrozen = true;
      spawnFlyOrb(mx, my, 'bBossWrap', '#75a7cc', '#4d7b9e', 'FREEZE!', 620, 90);
      if (srcUnit.id === 'winter_owl') battle.turnCritBonus += 10;
      if (srcUnit.id === 'snowman_king') battle.turnShield += 15;
      break;
    }
    case 'shield': {
      const shGain = srcUnit.effectValue + (unitLv - 1) * 3;
      battle.turnShield += shGain;
      spawnFlyOrb(mx, my, 'bTurnShieldWrap', '#75a7cc', '#4d7b9e', `+${shGain} DEF`, 700, 70);
      if (srcUnit.id === 'pine_spirit') {
        const hAmt = Math.round(battle.playerMaxHp * 0.05);
        battle.turnHeal += hAmt;
        spawnFlyOrb(mx, my, 'bTurnHealWrap', '#72b38e', '#4d8565', `+${hAmt} HP`, 760, 120);
      }
      break;
    }
    case 'skill': {
      extraSkill += srcUnit.effectValue;
      break;
    }
    case 'burst': {
      const burstMult = srcUnit.effectValue / 100;
      dmg = Math.round(dmg * burstMult);
      if (srcUnit.id === 'star_angel') {
        const hAmt = Math.round(battle.playerMaxHp * 0.06);
        battle.turnHeal += hAmt;
        spawnFlyOrb(mx, my, 'bTurnHealWrap', '#72b38e', '#4d8565', `+${hAmt} HP`, 760, 100);
      }
      break;
    }
  }

  if (a.tier === 6) {
    dmg = Math.round(dmg * 2.1);
    SFX.boom();
    phys.hitStop = 0.08;
    phys.canvasShake = 12;
    spawnShockwave(mx, my, phys.cw, '#e6c67e', 8);
    spawnParticles(mx, my, '#e6c67e', 30);
    spawnCanvasText(phys.cw / 2, my, 'BIG BLAST!!', '#b55443');
    spawnStageSplatter('boss', 3);
  } else {
    spawnBody(mx, my, nt, false);
    spawnParticles(mx, my, nextUnit.bg, 14 + nt * 2);
  }

  const skillGain = Math.round((10 + a.tier * 4 + extraSkill) * CLASSES[save.classId].chargeMult);
  battle.turnDmg += dmg;
  battle.skillGauge = Math.min(100, battle.skillGauge + skillGain);

  const appPt = canvasToAppPt(mx, my);
  spawnPixelSplatter(appPt.x, appPt.y, Math.min(4, 1 + Math.floor(nt / 2) + (battle.turnCombo >= 2 ? 1 : 0)));

  spawnFlyOrb(mx, my, 'bTurnDmgWrap', '#e07b67', '#b55443', `+${dmg} ATK`, 650, 0);
  spawnFlyOrb(mx, my, 'bSkillBarWrap', '#a68bc4', '#745b91', `+${skillGain}%`, 790, 110);

  if (battle.turnCombo > 0 && battle.turnCombo % 3 === 0) triggerFeverBlast(mx, my);
  notifyHudUpdate();
}

export function stepPhysics(dt: number): void {
  const g = 860;
  const sub = 4;
  const sdt = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const b of phys.bodies) {
      b.vy += g * sdt;
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;
      b.vx *= 0.996;
      b.vy *= 0.996;
      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.3; }
      if (b.x + b.r > phys.cw) { b.x = phys.cw - b.r; b.vx = -Math.abs(b.vx) * 0.3; }
      if (b.y + b.r > phys.ch) { b.y = phys.ch - b.r; b.vy = -Math.abs(b.vy) * 0.2; b.vx *= 0.9; }
    }
    const merges: { a: PhysicsBody; b: PhysicsBody }[] = [];
    for (let i = 0; i < phys.bodies.length; i++) {
      for (let j = i + 1; j < phys.bodies.length; j++) {
        const a = phys.bodies[i];
        const b = phys.bodies[j];
        if (a.merged || b.merged) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const md = a.r + b.r;
        if (!a.isIce && !b.isIce && a.tier === b.tier && a.tier <= 6) {
          const mag = md * 1.4;
          if (d2 >= md * md && d2 < mag * mag) {
            const d = Math.sqrt(d2) || 1;
            const pull = 270 * sdt;
            a.vx += (dx / d) * pull; a.vy += (dy / d) * pull;
            b.vx -= (dx / d) * pull; b.vy -= (dy / d) * pull;
          }
        }
        if (d2 < md * md) {
          if (!a.isIce && !b.isIce && a.tier === b.tier && a.tier <= 6) {
            a.merged = true;
            b.merged = true;
            merges.push({ a, b });
            continue;
          }
          const d = Math.sqrt(d2) || 0.001;
          const nx = dx / d;
          const ny = dy / d;
          const ov = (md - d) * 0.52;
          a.x -= nx * ov; a.y -= ny * ov;
          b.x += nx * ov; b.y += ny * ov;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const imp = -1.2 * vn * 0.5;
            a.vx -= imp * nx; a.vy -= imp * ny;
            b.vx += imp * nx; b.vy += imp * ny;
          }
        }
      }
    }
    if (merges.length) {
      phys.bodies = phys.bodies.filter(b => !b.merged);
      for (const m of merges) handleMerge(m.a, m.b);
    }
  }
  for (const b of phys.bodies) {
    b.age += dt;
    b.scale += (1 - b.scale) * Math.min(1, dt * 14);
  }
}

export function renderBattleCanvas(): void {
  const canvas = getGameCanvas();
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.clearRect(0, 0, phys.cw, phys.ch);
  if (phys.canvasShake > 0.2) {
    ctx.translate(
      Math.round((Math.random() - 0.5) * phys.canvasShake),
      Math.round((Math.random() - 0.5) * phys.canvasShake)
    );
  }

  ctx.strokeStyle = '#d88388';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, phys.dangerY);
  ctx.lineTo(phys.cw, phys.dangerY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (battle.phase === 'PUZZLE' && battle.dropsLeft > 0 && phys.dropCD <= 0) {
    const r = tierRadius(phys.curTier);
    const cx = Math.max(r + 2, Math.min(phys.cw - r - 2, phys.aimX));
    ctx.strokeStyle = '#ba9952';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, phys.dangerY - 10);
    ctx.lineTo(cx, phys.ch);
    ctx.stroke();
    ctx.setLineDash([]);
    drawUnitToken(ctx, cx, Math.max(r + 4, phys.dangerY - 12), r, phys.curTier, false, 0.92);
  }

  for (const b of phys.bodies) drawUnitToken(ctx, b.x, b.y, b.r, b.tier, b.isIce, b.scale);
  for (const sw of phys.shockwaves) {
    const pr = 1 - sw.life / sw.maxLife;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lw;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * pr, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of phys.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.sz, p.sz);
  }
  for (const ct of phys.canvasTexts) {
    ctx.font = '700 13px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8f4ec';
    ctx.fillText(ct.text, ct.x + 1, ct.y + 1);
    ctx.fillStyle = ct.color;
    ctx.fillText(ct.text, ct.x, ct.y);
  }
  ctx.restore();
}
