/**
 * Skills of a complete gear set (PATCH 252). Each set throws the thing its zone is about, drawn from the art the zone's
 * guardian already uses (boss_fx.webp, hits.webp), so wearing the set feels like borrowing that power.
 * `hits` = ms at which a blow lands: combat.ts takes the HP, shakes and shows the number on those frames.
 * Cookie Fortress and Holly Bloom wrap the body with their own buffs (buffFx.ts).
 */
import type { SetP3 } from '../data/gearSets';
import type { FxStage } from './classFx';
import { cel, clamp, easeIn, easeOut, loop, play, smooth, type Art, type CelOpt, type Draw } from './hitFx';

export interface SetScene { ms: number; hits: readonly number[]; draw: Draw }
type P = readonly [number, number];

/** The drawn projectiles point down-left; the hero throws to the right, so everything here is turned round. */
const boss = (s: FxStage, n: Art, ms: number, dx = 0, dy = 0, o: CelOpt = {}): void => { play(s.front, s, n, ms, s.bb.cx + dx * s.half * 2, s.bb.cy + dy * s.half * 2, { flip: true, ...o }); };
const floor = (s: FxStage, n: Art, ms: number, x: number, o: CelOpt = {}, c = s.front): void => { play(c, s, n, ms, x, s.ground + s.half * 2, o); };
/** Flies from a to b with two fading echoes; `lift` bends the path upwards. */
function fly(s: FxStage, n: Art, ms: number, from: number, to: number, a: P, b: P, lift = 0, o: CelOpt & { every?: number } = {}): void {
  if (ms < from || ms >= to) return;
  const u = s.half * 2, q = (ms - from) / (to - from), e = 0.45 * q + 0.55 * easeIn(q);
  for (const [lag, al] of [[0.16, 0.25], [0.08, 0.5], [0, 1]]) {
    const t = e - lag;
    if (t < 0) continue;
    cel(s.front, u, n, o.every ? Math.floor(ms / o.every) : 0, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * lift * u, { flip: true, k: 0.67, ...o, a: al });
  }
}
const hand = (s: FxStage): P => [s.hb.cx + s.hb.w * 0.45, s.hb.cy - s.hb.h * 0.12];
const sky = (s: FxStage, dx: number): P => [s.bb.cx - dx * s.half * 2, s.bb.cy - 46 * s.half * 2];

const BOMBS = [260, 460, 660], STARS = [280, 430, 580, 730, 900], CLAWS = [240, 430, 640], TOLL = [330, 700];

/** One star of the Starless Deep set (2 pieces): falls on every CHAIN step. */
export const FALLING_STAR: SetScene = {
  ms: 900, hits: [280],
  draw: (s, ms) => { fly(s, 'p_star', ms, 0, 280, sky(s, 34), [s.bb.cx, s.bb.cy], 0); boss(s, 'nova', ms - 255); }
};

export const SET_FX: Partial<Record<SetP3, SetScene>> = {
  // the Snow King's own avalanche rolls the other way
  avalanche: { ms: 1250, hits: [520], draw: (s, ms) => {
    const u = s.half * 2, q = smooth(ms / 470), x = s.hb.cx + 6 * u + (s.bb.cx - 14 * u - s.hb.cx - 6 * u) * q;
    const f = ms < 330 ? Math.floor(ms / 42) % 9 : Math.min(16, 9 + Math.floor((ms - 330) / 38));
    if (ms < 640) for (const [dx, a, c] of [[-16, 0.55, s.back], [0, 1, s.front]] as const) cel(c, u, 'wave', f + (dx && ms < 330 ? 3 : 0), x + dx * u, s.ground + u, { flip: true, up: easeOut(ms / 170), a: a * (1 - clamp((ms - 560) / 80)) });
    boss(s, 'snowBig', ms - 500, 0, 2); boss(s, 'snowBlast', ms - 540, 3, -4);
  } },
  // three shells arc over from the marshal's battery
  cannonVolley: { ms: 1250, hits: BOMBS, draw: (s, ms) => {
    BOMBS.forEach((t, i) => {
      const u = s.half * 2, dy = [-7, 6, -1][i] * u, dx = [-5, 4, 0][i] * u;
      fly(s, 'p_bomb', ms, t - 260, t, hand(s), [s.bb.cx + dx, s.bb.cy + dy], 20 - i * 5);
      boss(s, i === 2 ? 'fireBig' : 'fire', ms - t + 40, dx / u, dy / u);
      if (i === 2) boss(s, 'smashBig', ms - t);
    });
  } },
  // a star falls slanting into the hero's hands and opens
  wishingStar: { ms: 950, hits: [330], draw: (s, ms) => {
    const u = s.half * 2;
    fly(s, 'comet', ms, 0, 330, [s.hb.cx + 78 * u, s.hb.cy - 34 * u], [s.hb.cx, s.hb.cy - 6 * u], 0, { every: 60 });
    play(s.back, s, 'holyBig', ms - 300, s.hb.cx, s.hb.cy);
  } },
  // the queen's crystal spear grows, flies, and an ice flower opens on the wound
  queensPrison: { ms: 1200, hits: [430], draw: (s, ms) => {
    const u = s.half * 2, a: P = [s.hb.cx + 30 * u, s.hb.cy - 18 * u], b: P = [s.bb.cx - 12 * u, s.bb.cy - 6 * u];
    if (ms < 440) {
      const go = easeIn((ms - 300) / 115), grow = easeOut(ms / 220);
      for (const l of go > 0 ? [0.3, 0.15, 0] : [0]) { const t = Math.max(0, go - l), x0 = a[0] - smooth((ms - 200) / 100) * 6 * u; cel(s.front, u, 'spear', 0, x0 + (b[0] - x0) * t, a[1] + (b[1] - a[1]) * t, { flip: true, a: l ? 0.35 : 1, up: grow }); }
    }
    boss(s, 'flower', ms - 400);
  } },
  // the pact is paid in shadow, then the jaws close
  bloodFeast: { ms: 1000, hits: [400], draw: (s, ms) => {
    play(s.back, s, 'darkBig', ms, s.hb.cx, s.hb.cy);
    boss(s, 'bite', ms - 325); boss(s, 'clawBig', ms - 400); boss(s, 'smashV', ms - 430, -2, 2);
  } },
  // three geysers walk along the floor and the last one stands under the enemy
  eruption: { ms: 1250, hits: [430], draw: (s, ms) => {
    const x0 = s.hb.cx + s.hb.w * 0.9, d = s.bb.cx - x0;
    floor(s, 'lava', ms, x0 + d * 0.12, { k: 0.67 }, s.back); floor(s, 'lava', ms - 170, x0 + d * 0.52, { k: 0.67 }, s.back);
    floor(s, 'lava', ms - 350, s.bb.cx); boss(s, 'fireBig', ms - 390, 0, 2);
  } },
  // a peppermint whirlwind behind the hero, sweets circling in front
  sugarStorm: { ms: 1300, hits: [420], draw: (s, ms) => {
    const u = s.half * 2, a = Math.min(clamp(ms / 160), 1 - clamp((ms - 1020) / 260));
    loop(s.back, s, 'tornado', ms, 55, s.hb.cx, s.ground + u, { up: easeOut(ms / 260), a });
    for (let i = 0; i < 5; i++) {
      const an = ms / 210 + i * Math.PI * 0.4, near = Math.cos(an) >= 0, y = s.ground - (4 + i * 5 + ms / 90) * u;
      cel(near ? s.front : s.back, u, 'p_mint', 0, s.hb.cx + Math.sin(an) * (11 + i * 1.6) * u, y + Math.cos(an) * 2.5 * u, { a: a * (near && y < s.hb.cy - 2 * u ? 0.55 : 1), k: 0.67, flip: Math.sin(an) > 0 });
    }
  } },
  // five stars out of a black sky, each from a little further away
  starfall: { ms: 1550, hits: STARS, draw: (s, ms) => {
    STARS.forEach((t, i) => {
      const dx = [-6, 6, -2, 5, 0][i], dy = [4, -6, -9, 7, 0][i], u = s.half * 2, last = i === 4;
      fly(s, last ? 'p_meteor' : 'p_star', ms, t - 280, t, sky(s, 26 + i * 6), [s.bb.cx + dx * u, s.bb.cy + dy * u]);
      if (last) boss(s, 'nova', ms - t + 40, dx, dy);
      else if (ms >= t) boss(s, 'dark', ms - t + 78, dx, dy); // no white flash for the small ones: five in a row would flicker
      if (last) boss(s, 'darkBig', ms - t + 10);
    });
  } },
  // the great bell tolls twice; the second wave of sound breaks the enemy's clock
  lastBell: { ms: 1300, hits: [TOLL[1] + 130], draw: (s, ms) => {
    const u = s.half * 2, mid = (s.hb.cx + s.bb.cx) / 2, swing = [0, 1, 2, 3, 2, 1][Math.floor(ms / 62) % 6];
    cel(s.back, u, 'bell', swing, mid, s.ground - 28 * u + (1 - easeOut(ms / 240)) * -34 * u, { a: Math.min(clamp(ms / 120), 1 - clamp((ms - 1000) / 250)), k: 0.67 });
    for (const t of TOLL) {
      const q = (ms - t) / 150;
      if (q > 0 && q < 1) cel(s.front, u, 'arcs', 0, mid + (s.bb.cx - mid) * q, s.bb.cy, { flip: true, k: 0.67, a: Math.min(1, (1 - q) * 3) });
    }
    boss(s, 'smash', ms - TOLL[0] - 110); boss(s, 'gears', ms - TOLL[1] - 90); boss(s, 'smashBig', ms - TOLL[1] - 90);
  } },
  // the shrine fox runs past three times, each time a gust and a claw of light
  spiritClaws: { ms: 1350, hits: CLAWS, draw: (s, ms) => {
    const u = s.half * 2;
    CLAWS.forEach((t, i) => {
      const q = (ms - t + 230) / 250, up = i % 2 === 1;
      if (q > 0 && q < 1) loop(s.front, s, 'gust', ms, 42, s.hb.cx + 12 * u + (s.bb.cx - s.hb.cx - 14 * u) * q * q, s.bb.cy + [3, -7, 0][i] * u, { flip: true, a: Math.min(1, q * 6, (1 - q) * 4), k: 0.67 });
      boss(s, 'clawIce', ms - t + 40, [-2, 3, 0][i], [2, -4, 0][i], { flip: !up });
    });
    boss(s, 'aurora', ms - CLAWS[2] + 10);
  } }
};
