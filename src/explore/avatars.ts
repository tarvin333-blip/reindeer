/**
 * AVATARS IN THE WILDS (PATCH 266, user: "it is too lonely; let the adventurers' avatars walk the maps while their owners are
 * offline, and fight them when we meet"). An avatar is the last hero card a REAL player saved: it wanders between places,
 * stops to say hello, and can be challenged. Its owner is away, so nothing that happens here ever reaches them.
 * With PK on the avatars are rivals: they come for you, get tired after a few seconds, and let you go.
 */
import { onlineOn, type Walker } from '../online/world';
import { fetchRoamers } from '../online/pvpService';
import type { PvpHeroProfile } from '../online/pvpTypes';
import { getRoster } from '../state/roster';
import { BRAWL, pickAvatars, placeAvatars } from '../data/avatarPicks';
import { save } from '../state/saveStore';
import { clearBrawls, findFoe, startBrawl, type Foe } from './brawl';

const WALK = 30, RUN = 46, SIGHT = 84, BREATH = 5;
export interface Avatar extends Walker {
  avatar: PvpHeroProfile;
  path: { x: number; y: number }[];
  rest: number;
  /** seconds it has been running after the hero; negative = catching its breath */
  run: number;
  /** seconds its greeting (or `say`) stays up */
  hello: number;
  say?: string;
  /** seconds before it takes on another monster */
  tired: number;
}
export const isAvatar = (w: Walker): w is Avatar => 'avatar' in w;

interface Map2 { seed: number; zone: number; hx: number; hy: number; grace: number; paused: boolean }
export interface Ground {
  tiles: () => { x: number; y: number; far: number }[];
  path: (fx: number, fy: number, x: number, y: number) => { x: number; y: number }[];
  free: (x: number, y: number) => boolean;
  foes: () => Foe[];
}
let trip: object | null = null;
let list: Avatar[] = [];
const mulberry = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function gather(map: Map2, g: Ground): Promise<void> {
  const all = await fetchRoamers();
  if (trip !== map) return;
  const rnd = mulberry(map.seed ^ 0x51ab), mine = getRoster().slots.flatMap(s => s?.pvpId ?? []);
  if (save.pvpId) mine.push(save.pvpId);
  const who = pickAvatars(all, mine, save.friends ?? [], save.level || 1, save.expedition?.beaten ?? [], rnd), spots = placeAvatars(g.tiles(), who.length, rnd), now = performance.now();
  list = spots.map(({ x, y }, i) => {
    const p = who[i];
    return { id: p.id, name: p.name, classId: p.classId, level: p.level, gear: p.look, x, y, sx: x, sy: y, vx: 0, vy: 0, movedAt: now, seen: now,
      face: 1, walking: false, seed: map.seed, mode: '', pk: false, busy: false, avatar: p, path: [], rest: 1 + rnd() * 3, run: 0, hello: 0, tired: 4 + rnd() * 6 };
  });
}

/** Walk them on. `pk` = the hero is looking for a fight. `here` = players who are really online on this map: never shown twice. */
export function tickAvatars(map: Map2, g: Ground, dt: number, pk: boolean, here: Walker[]): Avatar[] {
  if (!onlineOn()) { trip = null; return list = []; }
  if (trip !== map) { trip = map; list = []; clearBrawls(); void gather(map, g); }
  const out = list.filter(a => !here.some(w => w.id === a.id));
  if (map.paused) { for (const a of out) a.walking = false; return out; }
  for (const a of out) {
    a.pk = pk;
    a.hello = Math.max(0, a.hello - dt);
    if (!a.hello) a.say = undefined;
    a.tired = Math.max(0, a.tired - dt);
    if (a.busy) continue; // somewhere inside the dust
    const dx = map.hx - a.sx, dy = map.hy - a.sy, d = Math.hypot(dx, dy) || 1;
    if (a.run < 0) a.run = Math.min(0, a.run + dt);
    if (pk && map.grace <= 0 && a.run >= 0 && d < SIGHT) {
      a.run += dt;
      a.path = [];
      if (a.run > BREATH) { a.run = -BREATH; a.rest = 2; }
      a.walking = step(a, dx / d, dy / d, RUN * dt, g);
      continue;
    }
    if (a.run > 0) a.run = 0;
    const foe = findFoe(a, g.foes(), map.hx, map.hy);
    if (foe) { // at them!
      const fx = foe.x - a.sx, fy = foe.y - a.sy, l = Math.hypot(fx, fy) || 1;
      a.path = [];
      if (l < BRAWL.meet) { startBrawl(a, foe); continue; }
      a.walking = step(a, fx / l, fy / l, RUN * dt, g);
      if (!a.walking) a.tired = 3; // something is in the way
      continue;
    }
    if (!pk && d < 40) { // good manners: stand still and look at whoever comes up
      a.path = []; a.walking = false;
      a.face = dx < 0 ? -1 : 1;
      if (a.rest < 1.2) a.rest = 1.2;
      continue;
    }
    if (a.path.length) {
      const p = a.path[0], px = p.x - a.sx, py = p.y - a.sy, l = Math.hypot(px, py), s = WALK * dt;
      if (l <= s) { a.sx = p.x; a.sy = p.y; a.path.shift(); if (!a.path.length) a.rest = 1.5 + Math.random() * 4; }
      else if (!step(a, px / l, py / l, s, g)) { a.path = []; a.rest = 1; }
      a.walking = a.path.length > 0;
      continue;
    }
    a.walking = false;
    if ((a.rest -= dt) > 0) continue;
    // rested heroes go where the monsters are; those who strayed far off drift back towards the player, so the map feels lived in
    const near = g.tiles().filter(t => Math.abs(t.x - a.sx) < 220 && Math.abs(t.y - a.sy) < 220), any = () => near[Math.floor(Math.random() * near.length)];
    const prey = a.tired <= 0 && Math.random() < 0.6 ? findFoe(a, g.foes(), map.hx, map.hy, 240) : undefined;
    const far = d > 280 && near.length ? [any(), any(), any(), any()].sort((p, q) => Math.hypot(p.x - map.hx, p.y - map.hy) - Math.hypot(q.x - map.hx, q.y - map.hy))[0] : undefined;
    const to = prey ?? far ?? any();
    a.path = to ? g.path(a.sx, a.sy, to.x, to.y).slice(0, 40) : [];
    a.rest = 1;
  }
  return out;
}
function step(a: Avatar, dx: number, dy: number, s: number, g: Ground): boolean {
  const ox = a.sx, oy = a.sy;
  if (g.free(a.sx + dx * s, a.sy)) a.sx += dx * s;
  if (g.free(a.sx, a.sy + dy * s)) a.sy += dy * s;
  if (Math.abs(dx) > 0.2) a.face = dx < 0 ? -1 : 1;
  return Math.hypot(a.sx - ox, a.sy - oy) > s * 0.2;
}
/** Beaten: gone for the rest of this trip. */
export function dropAvatar(id: string): void {
  list = list.filter(a => a.id !== id);
  if (save.expedition) (save.expedition.beaten ??= []).push(id);
}
/** Everybody lets the hero go for a while after a fight. */
export function tireAvatars(): void { for (const a of list) a.run = -12; }
