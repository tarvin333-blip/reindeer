import { bodyRect } from './bodyAnchor';
import { wildFoe } from '../data/wildFoes';
import { REALMS } from '../data/realms';
import type { StageDef, BossIntentType } from '../data/itemsAndStages';
import { isChibi } from './chibiBoss';

const palettes: Record<string,string[]> = {
  ...Object.fromEntries(REALMS.map(({type,palette:p})=>[type,[p[10],p[11],p[12]]])),
  ginger: ['#ed5146', '#ffb640', '#fff4da'],
  snowman: ['#428bd9', '#65e6ff', '#ffffff'],
  nutcracker: ['#dc4638', '#ffb72f', '#fff7a2'],
  icequeen: ['#9357ff', '#6cffff', '#fbfaff'],
  krampus: ['#aa39db', '#ff4939', '#ffdd70'],
};
type Point = { x: number; y: number };
export type BoardImpact = Point & { kind: 'seal' | 'rise' | 'curse' | import('../battle/obstacleRules').Obstacle };
type Brush = (x: number, y: number, size: number, color: string) => void;

// One temporary, click-through pixel layer per cast. Both endpoints use viewport coordinates.
function layer(target: HTMLElement, duration: number, paint: (dot: Brush, t: number) => void) {
  const box = target.getBoundingClientRect(),
    cv = document.createElement('canvas');
  if (!box.width || !box.height) return;
  const unit = 3;
  cv.width = Math.ceil(box.width / unit);
  cv.height = Math.ceil(box.height / unit);
  cv.style.cssText =
    'position:fixed;pointer-events:none;image-rendering:pixelated;z-index:14;left:' +
    box.left +
    'px;top:' +
    box.top +
    'px;width:' +
    cv.width * unit +
    'px;height:' +
    cv.height * unit +
    'px';
  cv.className = 'boss-fx';
  document.body.append(cv);
  const ctx = cv.getContext('2d')!;
  const hudBottom = target.querySelector('.battle-hud-row')?.getBoundingClientRect().bottom ?? box.top;
  const dot: Brush = (x, y, size, col) => {
    if (y < hudBottom + unit) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round((x - box.left) / unit), Math.round((y - box.top) / unit), size, size);
  };
  const start = performance.now();
  function frame(now: number) {
    const t = Math.max(0, (now - start) / duration);
    if (t >= 1 || !target.getClientRects().length || !document.querySelector('#bBossCanvas.boss-chibi')) {
      cv.remove();
      return;
    }
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.globalAlpha = Math.min(1, (1 - t) * 4);
    paint(dot, t);
    requestAnimationFrame(frame);
  }
  frame(start);
}
function center(el: HTMLElement) {
  const b = bodyRect(el);
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}
function burst(dot: Brush, x: number, y: number, p: number, pal: string[], power: number) {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      r = p * power * (i % 2 ? 0.6 : 1);
    for (let j = 0; j < 4; j++) {
      const d = r * (1 - j * 0.09);
      dot(x + Math.cos(a) * d, y + Math.sin(a) * d + p * p * 10, j === 1 ? 2 : 1, pal[j % 3]);
    }
  }
}

export function bossCast(stage: StageDef, move: BossIntentType) {
  if (!isChibi(stage) || move === 'hazard') return;
  const stageEl = document.getElementById('battleStage'),
    boss = document.getElementById('bBossCanvas'),
    hero = document.getElementById('bPlayerCanvas');
  if (!stageEl || !boss || !hero) return;
  const family = REALMS[stage.zone-6]?.theme;
  const pattern = family === undefined ? stage.type : ['ginger','snowman','icequeen','nutcracker','krampus'][family];
  const pal = palettes[stage.type],
    [edge, light, core] = pal;
  const heavy = move === 'heavy',
    buff = move === 'heal' || move === 'shield',
    duration = heavy ? 670 : 470;
  const from = center(boss),
    { x, y } = center(buff ? boss : hero);
  layer(stageEl, duration, (raw, t) => {
    // offsets below were drawn for 4x fighters; they are 3x now (PATCH 207). A flying shot keeps its full travel in x.
    const sy = (py: number) => y + (py - y) * 0.75;
    const shot: Brush = (px, py, s, c) => raw(px, sy(py), s, c);
    const dot: Brush = (px, py, s, c) => raw(x + (px - x) * 0.75, sy(py), s, c);
    const p = Math.min(1, (t * duration) / 130),
      q = Math.max(0, (t * duration - 130) / (duration - 130));
    if (buff) {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 + t * 3,
          dx = x + Math.cos(a) * 48,
          dy = y + Math.sin(a) * 24 + 34 - t * 76;
        dot(dx, dy, 2, light);
        dot(dx, dy, 1, core);
        if (move === 'heal') {
          dot(dx - 3, dy, 1, core);
          dot(dx, dy - 3, 1, core);
        } else {
          dot(dx + 3, dy + 6, 1, edge);
          dot(dx - 3, dy - 3, 1, light);
        }
      }
      return;
    }
    const tip = from.x - 30 + (x - from.x + 30) * p;
    if (q < 0.42)
      for (let i = 0; i < 32; i++) {
        const u = i / 32;
        // Icing crescent, tumbling snow, saber streak, crystal lance, linked chain.
        if (pattern === 'ginger') {
          const a = u * 2.6 - 1.3;
          shot(tip + 42 - 46 * Math.cos(a), y + Math.sin(a) * 50, 3, edge);
          shot(tip + 40 - 46 * Math.cos(a), y + Math.sin(a) * 50, 2, core);
        } else if (pattern === 'snowman') {
          shot(tip + u * 55, y + Math.sin(i * 3.4 + t * 15) * 20, 3, light);
          shot(tip + u * 55, y - 3 + Math.sin(i * 3.4 + t * 15) * 20, 2, core);
        } else if (pattern === 'nutcracker') {
          shot(tip - 25 + u * 100, y + 36 - u * 76, 3, light);
          shot(tip - 25 + u * 100, y + 34 - u * 76, 1, core);
        } else if (pattern === 'icequeen') {
          const w = Math.sin(u * Math.PI) * 12;
          shot(tip + i * 3, y - w - i, 2, light);
          shot(tip + i * 3, y + w - i, 2, edge);
          shot(tip + i * 3, y - i, 1, core);
        } else {
          const cx = tip + u * (from.x - tip - 32);
          shot(cx, y + Math.sin(u * 7) * 12 + Math.cos((i * Math.PI) / 2) * 5, 2, light);
          shot(cx, y + Math.sin(u * 7) * 12, 1, core);
        }
      }
    if (!q) return;
    burst(dot, x, y, q, pal, heavy ? 83 : 49);
    if (!heavy) return;
    for (let i = -2; i <= 2; i++) {
      const cx = x + i * 22,
        delay = Math.abs(i) * 0.09,
        v = Math.max(0, (q - delay) * 1.4);
      if (!v || v > 1) continue;
      const cy = y + 42;
      for (let j = 0; j < 18; j++) {
        const u = j / 18;
        switch (pattern) {
          case 'ginger': // frosting geysers and cookie crumbs
            dot(
              cx + Math.sin(i + u * 4) * 5,
              cy - u * Math.sin(v * Math.PI) * (84 - Math.abs(i) * 17),
              j < 13 ? 3 : 2,
              j % 5 ? core : light,
            );
            break;
          case 'snowman': {
            const a = (j * Math.PI) / 9;
            dot(cx + Math.sin(a) * 13, y - 78 + v * 122 + Math.cos(a) * 12, 3, j < 10 ? core : light);
            break;
          }
          case 'nutcracker':
            dot(x + (u - 0.5) * 116, cy - 40 + (u - 0.5) * i * 54 * v, 2, j % 4 ? light : core);
            break;
          case 'icequeen':
            dot(
              cx + (1 - v) * 40 + u * 13,
              y - 89 + v * 125 - u * 55,
              Math.ceil(Math.sin(u * Math.PI) * 3),
              j % 3 ? light : core,
            );
            break;
          case 'krampus':
            dot(
              cx + Math.sin(j * 0.5 - v * 8 + i) * 6,
              cy - u * (86 - 12 * Math.abs(i)) * Math.sin(v * Math.PI),
              j < 10 ? 3 : 2,
              j < 6 ? core : j < 13 ? light : edge,
            );
            break;
        }
      }
    }
  });
}

export function boardCast(stage: StageDef, targets: BoardImpact[]) {
  const color = stage.trial?.color ?? wildFoe(stage.type)?.tint;
  if (!targets.length || (!color && !isChibi(stage))) return;
  const board = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
  const boss = document.getElementById('bBossCanvas'),
    game = document.getElementById('battleScreen');
  if (!board || !boss || !game) return;
  const box = board.getBoundingClientRect(),
    from = center(boss),
    pal = color ? [color,color,'#fff8cd'] : palettes[stage.type];
  const points = targets.map(({ x, y, kind }) => ({
    x: box.left + (x * box.width) / board.width,
    y: box.top + (y * box.height) / board.height,
    kind,
  }));
  layer(game, 580, (dot, t) => {
    for (const { x, y, kind } of points) {
      const light = kind === 'curse' ? '#d870ff' : kind === 'bomb' ? '#ff6642' : pal[1];
      if (t < 0.57) {
        for (let j = 0; j < 11; j++) {
          const phase = Math.max(0, t / 0.57 - j * 0.013);
          const u = phase*phase*(3-2*phase);
          const arc = Math.sin(Math.PI*u);
          let cx = from.x - 34 + (x - from.x + 34) * u;
          let cy = from.y + (y - from.y) * u;
          switch (stage.type) {
            case 'ginger': // tumbling crumbs
              cy -= 80*arc;
              if (j%3===0) dot(cx+arc*6,cy-arc*7,2,'#ffe2a8');
              break;
            case 'snowman': // snow spiral
              cx += 23*arc*Math.sin(phase*13);
              cy += 9*arc*Math.cos(phase*13);
              break;
            case 'nutcracker': // right-angle musket volley
              cx = x + (from.x-34-x)*Math.max(0,1-u*3);
              cy = from.y + (y-from.y)*Math.max(0,(u*3-1)/2);
              break;
            case 'icequeen': // converging ice lances
              dot(cx-arc*16,cy,1,pal[1]);dot(cx+arc*16,cy,1,pal[1]);
              break;
            case 'krampus': // barbed chain
              cx += arc*Math.sin(phase*24)*11;
              if (j%2===0) { dot(cx-4,cy,2,pal[0]);dot(cx+4,cy,2,pal[1]); }
              break;
            default: cy -= 42*arc;
          }
          dot(cx, cy, j < 3 ? 3 : 1, j === 0 ? pal[2] : j < 6 ? light : pal[0]);
        }
      } else {
        const v = (t - 0.57) / 0.43;
        if (kind === 'seal') {
          for (let i = 0; i < 14; i++)
            for (const side of [-1, 1])
              dot(x + side * 9, y + side * (i * 4 + v * 65), 2, i % 2 ? light : pal[0]);
        } else if (kind === 'rise') {
          for (let i = -4; i <= 4; i++) dot(x + i * 3, y - v * 36 + Math.abs(i) * 3, 2, light);
        } else burst(dot, x, y, v, [pal[0], light, pal[2]], 22);
      }
    }
  });
}
