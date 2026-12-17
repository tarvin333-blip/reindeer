// Which physics particles go with which combat effect. Attacks: motes GATHER on the caster
// (charge), then the hit BURSTS shards on the target that fall, bounce and cool down.
// Buffs gather on the hero's own body. Timings are fractions of the effect's duration so the
// particles line up with the drawn frames (impact = the frame where the hit lands).
import { PAL } from './pixelArtFx';
import { save } from '../state/saveStore';
import { anchorOf, burst, float, gather } from './pixelParticles';
import type { CombatVfxType } from './combatVfx';

type Target = 'hero' | 'boss';
const at = (ms: number, f: () => void): void => { window.setTimeout(f, Math.max(0, ms)); };

export function particlesFor(target: Target, type: CombatVfxType, dur: number): void {
  const other: Target = target === 'hero' ? 'boss' : 'hero';
  const T = () => anchorOf(target);
  const C = () => anchorOf(other); // the caster for attacks
  switch (type) {
    // ---- plain hits: a spray of sparks thrown away from the attacker, falling to the floor
    case 'slash': case 'boss_hit': case 'pierce': {
      const pal = type === 'boss_hit' ? PAL.blood : PAL.gold;
      at(dur * 0.3, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 110, pal, angle: target === 'boss' ? -0.5 : Math.PI + 0.5, spread: 1.8, ground: a.ground, life: 0.6 }); });
      break;
    }
    case 'smash': case 'skill_quake':
      at(dur * 0.25, () => { const a = T(); burst(a.x, a.ground - 2, { count: 26, speed: 120, pal: type === 'smash' ? PAL.fire : PAL.gold, angle: -Math.PI / 2, spread: 2.4, ground: a.ground, life: 0.9, big: 0.5 }); });
      break;
    case 'skill_shieldslam': // white shards blown away from the hero on the star burst
      at(dur * 0.3, () => { const a = T(); burst(a.x, a.y, { count: 22, speed: 130, pal: PAL.ice, angle: 0, spread: 2.0, ground: a.ground, life: 0.8, big: 0.4 }); });
      break;
    case 'ice_bolt': { // charge motes into the staff tip, trail behind the ball, burst on impact
      const h = anchorOf('hero');
      gather(h.x + h.w * 0.5 + 6, h.ground - h.h * 0.54, { count: 14, radius: 22, ms: dur * 0.34, pal: PAL.ice });
      at(dur * 0.53, () => { const a = T(); burst(a.x, a.y, { count: 20, speed: 120, pal: PAL.ice, angle: 0, spread: 2.2, ground: a.ground, life: 0.8, big: 0.4 }); });
      break;
    }
    case 'magic':
      gather(T().x, T().y, { count: 16, radius: 26, ms: dur * 0.45, pal: PAL.violet });
      at(dur * 0.42, () => { const a = T(); burst(a.x, a.y, { count: 18, speed: 90, pal: PAL.violet, gravity: 120, ground: a.ground }); });
      break;
    case 'skill_slash':
      gather(C().x, C().y, { count: 18, radius: 30, ms: dur * 0.3, pal: PAL.fire });
      at(dur * 0.35, () => { const a = T(); burst(a.x, a.y, { count: 28, speed: 130, pal: PAL.fire, ground: a.ground, big: 0.45 }); });
      break;
    // ---- ice: charge on the caster, shards jump out of the spikes and rattle on the ice
    case 'skill_ice':
      gather(C().x, C().y, { count: 20, radius: 30, ms: dur * 0.25, pal: PAL.ice });
      at(dur * 0.2, () => { const a = T(); burst(a.x, a.ground - 4, { count: 22, speed: 140, pal: PAL.ice, angle: -Math.PI / 2, spread: 1.6, ground: a.ground, life: 1.0, bounce: 0.5 }); });
      at(dur * 0.62, () => { const a = T(); burst(a.x, a.y + a.h * 0.2, { count: 26, speed: 110, pal: PAL.ice, ground: a.ground, life: 1.0, big: 0.5 }); });
      break;
    case 'skill_blizzard':
      for (let k = 0; k < 4; k++) at(dur * (0.2 + k * 0.19), () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 100, pal: PAL.ice, angle: 0.6, spread: 2.2, ground: a.ground, life: 0.9 }); });
      break;
    case 'staff_crystal': { // motes swirl into the staff tip, then a small sparkle burst on release
      const h = anchorOf('hero');
      gather(h.x + h.w * 0.5, h.ground - h.h * 0.62, { count: 12, radius: 18, ms: dur * 0.4, pal: save.classId === 'frost' ? PAL.ice : PAL.gold });
      break;
    }
    case 'glacier_armor':
      at(dur * 0.18, () => { const a = T(); burst(a.x, a.ground - 3, { count: 18, speed: 110, pal: PAL.ice, angle: -Math.PI / 2, spread: 1.8, ground: a.ground, life: 0.8 }); });
      at(dur * 0.72, () => { const a = T(); burst(a.x, a.y + a.h * 0.25, { count: 20, speed: 90, pal: PAL.ice, ground: a.ground, life: 0.8 }); });
      break;
    case 'skill_freeze':
      gather(T().x, T().y, { count: 30, radius: 40, ms: dur * 0.55, pal: PAL.ice });
      break;
    // ---- buffs on our own body
    case 'shield': case 'skill_ward': {
      const pal = type === 'skill_ward' ? PAL.ice : PAL.ice;
      gather(T().x, T().y, { count: 24, radius: 36, ms: dur * 0.3, pal });
      at(dur * 0.72, () => { const a = T(); burst(a.x, a.y, { count: 26, speed: 80, pal, gravity: 90, ground: a.ground, life: 0.7, drag: 3 }); });
      break;
    }
    case 'heal': case 'skill_holy': {
      const pal = type === 'heal' ? PAL.green : PAL.holy;
      const a = T();
      float(a.x, a.ground, a.w * 0.8, { count: 16, pal });
      if (type === 'skill_holy') at(dur * 0.3, () => { const b = T(); burst(b.x, b.ground - 2, { count: 18, speed: 90, pal, angle: -Math.PI / 2, spread: 2.6, ground: b.ground }); });
      break;
    }
    case 'skill_flurry':
      gather(C().x, C().y, { count: 14, radius: 26, ms: dur * 0.2, pal: PAL.gold });
      at(dur * 0.24, () => { const a = T(); burst(a.x, a.y, { count: 26, speed: 130, pal: PAL.gold, ground: a.ground, big: 0.4 }); });
      break;
    case 'skill_wind':
      gather(T().x, T().y, { count: 20, radius: 34, ms: dur * 0.28, pal: PAL.ice });
      at(dur * 0.74, () => { const a = T(); burst(a.x, a.y, { count: 18, speed: 70, pal: PAL.ice, gravity: 40, ground: a.ground, life: 0.6, drag: 3 }); });
      break;
    case 'skill_adrenaline':
      at(dur * 0.22, () => { const a = T(); burst(a.x, a.ground - 2, { count: 22, speed: 120, pal: PAL.fire, angle: -Math.PI / 2, spread: 1.4, ground: a.ground, life: 0.7 }); });
      float(T().x, T().ground, T().w, { count: 10, pal: PAL.fire, life: 0.6 });
      break;
    case 'skill_haste':
      float(T().x, T().ground, T().w, { count: 12, pal: PAL.gold, life: 0.6 });
      break;
    case 'skill_arrow':
      at(dur * 0.55, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 100, pal: PAL.gold, angle: -0.4, spread: 1.6, ground: a.ground }); });
      break;
    case 'skill_scythe':
      gather(C().x, C().y, { count: 18, radius: 30, ms: dur * 0.3, pal: PAL.reaper });
      at(dur * 0.4, () => { const a = T(); burst(a.x, a.y, { count: 24, speed: 120, pal: PAL.reaper, ground: a.ground }); });
      break;
    // ---- ultimates: big charge on the hero, big shatter on the boss
    case 'frost_skill':
      gather(C().x, C().y, { count: 40, radius: 44, ms: dur * 0.25, pal: PAL.ice });
      at(dur * 0.5, () => { const a = T(); burst(a.x, a.ground - 6, { count: 50, speed: 170, pal: PAL.ice, angle: -Math.PI / 2, spread: 2.2, ground: a.ground, life: 1.3, big: 0.5, bounce: 0.55 }); });
      break;
    case 'scythe_skill':
      gather(C().x, C().y, { count: 40, radius: 44, ms: dur * 0.25, pal: PAL.reaper });
      at(dur * 0.62, () => { const a = T(); burst(a.x, a.y, { count: 50, speed: 160, pal: PAL.ice, ground: a.ground, life: 1.2, big: 0.5 }); });
      break;
    case 'striker_skill':
      gather(C().x, C().y, { count: 36, radius: 40, ms: dur * 0.2, pal: PAL.gold });
      at(dur * 0.75, () => { const a = T(); burst(a.x, a.y, { count: 50, speed: 170, pal: PAL.gold, ground: a.ground, life: 1.1, big: 0.5 }); });
      break;
    case 'vanguard_skill':
      gather(C().x, C().y, { count: 36, radius: 40, ms: dur * 0.25, pal: PAL.fire });
      at(dur * 0.45, () => { const a = T(); burst(a.x, a.ground - 2, { count: 56, speed: 180, pal: PAL.fire, angle: -Math.PI / 2, spread: 2.8, ground: a.ground, life: 1.2, big: 0.55 }); });
      break;
    case 'archer_skill':
      gather(C().x, C().y, { count: 30, radius: 38, ms: dur * 0.25, pal: PAL.gold });
      at(dur * 0.7, () => { const a = T(); burst(a.x, a.y, { count: 44, speed: 160, pal: PAL.gold, ground: a.ground, life: 1.1 }); });
      break;
    case 'cleric_skill': { // healer ult targets the hero: gather on the hero, holy burst on the boss
      const h = anchorOf('hero');
      gather(h.x, h.y, { count: 36, radius: 42, ms: dur * 0.25, pal: PAL.holy });
      float(h.x, h.ground, h.w, { count: 20, pal: PAL.green, life: 1.2 });
      at(dur * 0.6, () => { const b = anchorOf('boss'); burst(b.x, b.ground - 4, { count: 44, speed: 150, pal: PAL.holy, angle: -Math.PI / 2, spread: 2.4, ground: b.ground, life: 1.1 }); });
      break;
    }
  }
}

/** Freeze crystal events (freezeFx.ts): motes gather as ice forms, shards rain down on the shatter. */
export function freezeParticles(kind: 'form' | 'shatter'): void {
  const a = anchorOf('boss');
  if (kind === 'form') gather(a.x, a.y, { count: 26, radius: 40, ms: 360, pal: PAL.ice });
  else burst(a.x, a.y, { count: 48, speed: 150, pal: PAL.ice, ground: a.ground, life: 1.2, big: 0.55, bounce: 0.55 });
}
