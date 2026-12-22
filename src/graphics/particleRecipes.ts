import { CLOCK } from './frostUlt';
// Which physics particles go with which combat effect. Attacks: motes GATHER on the caster
// (charge), then the hit BURSTS shards on the target that fall, bounce and cool down.
// Buffs gather on the hero's own body. Timings are fractions of the effect's duration so the
// particles line up with the drawn frames (impact = the frame where the hit lands).
import { RAIN } from './archerUlt';
import { HARVEST } from './reaperUlt';
import { RUSH } from './strikerUlt';
import { PAL } from './pixelArtFx';
import { CLASS_HIT } from './classFx';
import { save } from '../state/saveStore';
import { anchorOf, burst, float, gather, landingX } from './pixelParticles';
import type { CombatVfxType } from './combatVfx';

type Target = 'hero' | 'boss';
const at = (ms: number, f: () => void): void => { window.setTimeout(f, Math.max(0, ms)); };

export function particlesFor(target: Target, type: CombatVfxType, dur: number): void {
  const other: Target = target === 'hero' ? 'boss' : 'hero';
  const T = () => anchorOf(target);
  const C = () => anchorOf(other); // the caster for attacks
  switch (type) {
    // ---- plain hits: a spray of sparks thrown away from the attacker, falling to the floor
    case 'slash': case 'boss_hit': case 'pierce': case 'reap_hit': case 'arrow_hit': {
      const pal = type === 'boss_hit' ? PAL.blood : type === 'reap_hit' ? PAL.reaper : type === 'arrow_hit' ? PAL.green : PAL.gold;
      at(dur * 0.3, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 110, pal, angle: target === 'boss' ? -0.5 : Math.PI + 0.5, spread: 1.8, ground: a.ground, life: 0.6 }); });
      break;
    }
    case 'smash': case 'skill_quake':
      at(dur * 0.25, () => { const a = T(); burst(a.x, a.ground - 2, { count: 26, speed: 120, pal: type === 'smash' ? PAL.fire : PAL.gold, angle: -Math.PI / 2, spread: 2.4, ground: a.ground, life: 0.9, big: 0.5 }); });
      break;
    case 'skill_smite': case 'skill_judgement': { // follows the user's frames, once per pillar
      const shifts = type === 'skill_judgement' ? [-0.6, 0.3, 0] : [0];
      const one = type === 'skill_judgement' ? 1200 : dur;
      shifts.forEach((sh, i) => {
        const t0 = i * 300;
        const P = () => { const a = T(); return { ...a, x: a.x + sh * a.w }; };
        at(t0, () => { const a = P(); gather(a.x, a.ground - 3, { count: 10, radius: 26, ms: one * 0.2, pal: PAL.gold }); });
        at(t0 + one * (type === 'skill_judgement' ? 0.3 : 0.28), () => { const a = P(); burst(a.x, a.ground - 2, { count: 8, speed: 70, pal: PAL.gold, angle: -Math.PI / 2, spread: 2.6, gravity: 160, ground: a.ground, life: 0.4 }); });
        at(t0 + one * (type === 'skill_judgement' ? 0.38 : 0.36), () => { const a = P();                 // the burst: sparks fly up and out, some bounce
          burst(a.x, a.ground - 3, { count: 28, speed: 200, pal: PAL.gold, angle: -Math.PI / 2, spread: 2.2, gravity: 380, ground: a.ground, life: 0.8, bounce: 0.45, big: 0.4 });
          burst(a.x, a.ground - 1, { count: 8, speed: 120, pal: PAL.gold, angle: Math.PI, spread: 0.4, gravity: 200, ground: a.ground, life: 0.5 });
          burst(a.x, a.ground - 1, { count: 8, speed: 120, pal: PAL.gold, angle: 0, spread: 0.4, gravity: 200, ground: a.ground, life: 0.5 });
        });
        at(t0 + one * 0.66, () => { const a = P(); float(a.x, a.ground, a.w * 0.6, { count: 10, pal: PAL.gold }); });
      });
      break;
    }
    case 'skill_earthsplit': { // follows the user's frames: dust along the running crack, rocks thrown up on the
      // eruption, chunks dropping off when the pillars crack and crumble, dust settling at the end
      const h0 = anchorOf('hero');
      for (let i = 0; i < 4; i++) at(dur * (0.03 + i * 0.03), () => {
        const b = anchorOf('boss'), x0 = h0.x + h0.w * 0.3, k = ((i + 1) / 4) ** 2;
        burst(x0 + (b.x - x0) * k, b.ground - 1, { count: 5, speed: 60, pal: PAL.earth, angle: -Math.PI / 2, spread: 1.6, gravity: 300, ground: b.ground, life: 0.4 });
      });
      at(dur * 0.2, () => { const a = T(); burst(a.x, a.ground - 2, { count: 16, speed: 150, pal: PAL.earth, angle: -Math.PI / 2, spread: 1.4, gravity: 420, ground: a.ground, life: 0.8, bounce: 0.4, big: 0.6 }); });
      at(dur * 0.26, () => { const a = T();
        burst(a.x, a.ground - 4, { count: 30, speed: 220, pal: PAL.earth, angle: -Math.PI / 2, spread: 1.8, gravity: 480, ground: a.ground, life: 1.0, bounce: 0.45, big: 0.6 });
        burst(a.x - a.w * 0.5, a.ground - 1, { count: 10, speed: 110, pal: PAL.earth, angle: Math.PI, spread: 0.5, gravity: 200, ground: a.ground, life: 0.6 });
        burst(a.x + a.w * 0.5, a.ground - 1, { count: 10, speed: 110, pal: PAL.earth, angle: 0, spread: 0.5, gravity: 200, ground: a.ground, life: 0.6 });
      });
      at(dur * 0.58, () => { const a = T(); burst(a.x, a.ground - a.h * 1.1, { count: 14, speed: 70, pal: PAL.earth, spread: Math.PI * 2, gravity: 420, ground: a.ground, life: 1.0, bounce: 0.35, big: 0.6 }); });
      at(dur * 0.68, () => { const a = T(); burst(a.x, a.ground - a.h * 0.6, { count: 18, speed: 90, pal: PAL.earth, spread: Math.PI * 2, gravity: 420, ground: a.ground, life: 0.9, bounce: 0.35, big: 0.5 }); });
      at(dur * 0.8, () => { const a = T(); burst(a.x, a.ground - 2, { count: 14, speed: 50, pal: PAL.earth, angle: -Math.PI / 2, spread: 3.0, gravity: 40, drag: 3, ground: a.ground, life: 0.9 }); });
      break;
    }
    case 'skill_shieldslam': { // follows the user's frames: charge on the shield, air tears, dash trail, impact
      const h0 = anchorOf('hero');
      const shx = h0.x + h0.w * 0.4, shy = h0.y + h0.h * 0.2;            // the shield
      gather(shx, shy, { count: 16, radius: 24, ms: dur * 0.13, pal: PAL.ice });
      at(dur * 0.13, () => {                                              // the barrier tears: air shards blow back
        burst(shx, shy, { count: 30, speed: 160, big: 0.5, pal: PAL.ice, angle: Math.PI, spread: 1.7, gravity: 90, drag: 3, life: 0.55, ground: h0.ground });
        burst(shx, shy - 6, { count: 8, speed: 120, pal: PAL.ice, angle: -Math.PI / 2 - 0.4, spread: 0.7, gravity: 160, life: 0.5, ground: h0.ground });
        burst(shx, shy + 6, { count: 8, speed: 110, pal: PAL.ice, angle: Math.PI / 2 + 0.4, spread: 0.7, gravity: 200, life: 0.5, ground: h0.ground, bounce: 0.5 });
      });
      for (let i = 1; i <= 5; i++) at(dur * (0.13 + i * 0.03), () => {    // speed trail behind the charging shield
        const b = anchorOf('boss'), k = (i / 6) ** 2;
        const x = shx + (b.x - b.w * 0.4 - shx) * k;
        burst(x, shy + 2, { count: 7, speed: 80, big: 0.5, pal: PAL.ice, angle: Math.PI, spread: 0.5, gravity: 0, drag: 4, life: 0.3, jitter: 5 });
      });
      at(dur * 0.3, () => {                                               // impact: shards, sparks, floor dust
        const a = T();
        burst(a.x - a.w * 0.2, a.y, { count: 40, speed: 200, pal: PAL.ice, spread: Math.PI * 2, gravity: 220, ground: a.ground, life: 0.85, big: 0.5, bounce: 0.5 });
        burst(a.x, a.y, { count: 20, speed: 240, big: 0.5, pal: PAL.ice, angle: 0, spread: 1.0, gravity: 160, ground: a.ground, life: 0.6 });
        burst(a.x, a.ground - 1, { count: 22, speed: 100, big: 0.4, pal: PAL.ice, angle: -Math.PI / 2, spread: 2.8, gravity: 320, ground: a.ground, life: 0.6, bounce: 0.3 });
      });
      break;
    }
    case 'skill_bulwark': { // follows the user's frames: ring gathers, water splashes up, column rises, sparkles scatter
      const a0 = anchorOf('hero');
      gather(a0.x, a0.ground - 3, { count: 18, radius: 30, ms: dur * 0.12, pal: PAL.ice });
      at(dur * 0.12, () => { const a = anchorOf('hero');                  // the column sprouts: splash from the ring
        burst(a.x, a.ground - 2, { count: 26, speed: 150, pal: PAL.ice, angle: -Math.PI / 2, spread: 1.3, gravity: 300, ground: a.ground, life: 0.9, bounce: 0.5, big: 0.4 });
      });
      at(dur * 0.2, () => { const a = anchorOf('hero');                   // the full pillar lands: spray up the column + floor splash
        burst(a.x, a.ground - 4, { count: 18, speed: 240, pal: PAL.ice, angle: -Math.PI / 2, spread: 0.35, gravity: 110, life: 0.8, drag: 1.4 });
        burst(a.x - 6, a.ground - 1, { count: 10, speed: 120, pal: PAL.ice, angle: Math.PI + 0.35, spread: 0.6, gravity: 320, ground: a.ground, life: 0.6, bounce: 0.5 });
        burst(a.x + 6, a.ground - 1, { count: 10, speed: 120, pal: PAL.ice, angle: -0.35, spread: 0.6, gravity: 320, ground: a.ground, life: 0.6, bounce: 0.5 });
      });
      for (let i = 0; i < 5; i++) at(dur * (0.24 + i * 0.065), () => {   // motes keep rising along the pillar
        const a = anchorOf('hero');
        float(a.x, a.ground, a.w * 0.55, { count: 5, pal: PAL.ice, life: 1.0 });
      });
      at(dur * 0.55, () => { const a = anchorOf('hero');                  // the pillar breaks into drifting sparkles
        burst(a.x, a.y - a.h * 0.1, { count: 28, speed: 95, pal: PAL.ice, spread: Math.PI * 2, gravity: 30, drag: 2.6, life: 1.1, big: 0.35 });
      });
      break;
    }
    case 'star_bolt': case 'star_bolt_big': { // gold motes into the staff, then a ring of sparks on the burst
      const h = anchorOf('hero'), big = type === 'star_bolt_big';
      gather(h.x + h.w * 0.5 + 6, h.ground - h.h * 0.54, { count: big ? 16 : 10, radius: 22, ms: dur * 0.28, pal: PAL.gold });
      at(dur * 0.45, () => { const a = T();
        burst(a.x, a.y, { count: big ? 30 : 18, speed: big ? 160 : 120, pal: PAL.gold, spread: Math.PI * 2, gravity: 140, drag: 2.4, ground: a.ground, life: 0.7, big: big ? 0.5 : 0.3 });
      });
      at(dur * 0.7, () => { const a = T(); float(a.x, a.y + a.h * 0.3, a.w * 0.6, { count: big ? 10 : 6, pal: PAL.gold, life: 0.8 }); });
      break;
    }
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
    case 'skill_blizzard': // hail lands on the feet line: each drop splashes up and skitters along the floor
      for (let k = 0; k < 4; k++) at(dur * (0.2 + k * 0.19), () => { const a = T();
        burst(a.x + (k - 1.5) * 8, a.ground - 2, { count: 14, speed: 120, pal: PAL.ice, angle: -Math.PI / 2, spread: 1.8, gravity: 340, ground: a.ground, life: 0.7, bounce: 0.5 });
        burst(a.x, a.y, { count: 8, speed: 90, pal: PAL.ice, angle: 0.6, spread: 2.2, ground: a.ground, life: 0.6 }); });
      break;
    case 'staff_crystal': { // motes swirl into the staff tip, then a small sparkle burst on release
      const h = anchorOf('hero');
      gather(h.x + h.w * 0.5, h.ground - h.h * 0.62, { count: 12, radius: 18, ms: dur * 0.4, pal: save.classId === 'frost' || save.classId === 'scythe' ? PAL.ice : PAL.gold });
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
    case 'skill_holylight': { // follows the user's frames: gold motes drawn into the ring while it forms,
      // an upward spray when the wings open (the heal), rising motes in the light column, feathers drifting down
      at(0, () => { const a = T(); gather(a.x, a.ground - 2, { count: 14, radius: a.w * 0.9, ms: dur * 0.2, pal: PAL.gold }); });
      at(dur * 0.34, () => { const a = T();
        burst(a.x, a.ground - 2, { count: 22, speed: 160, pal: PAL.gold, angle: -Math.PI / 2, spread: 1.4, gravity: 160, ground: a.ground, life: 0.8, big: 0.4 });
        burst(a.x - a.w * 0.6, a.ground - 1, { count: 6, speed: 90, pal: PAL.gold, angle: Math.PI, spread: 0.4, gravity: 200, ground: a.ground, life: 0.5 });
        burst(a.x + a.w * 0.6, a.ground - 1, { count: 6, speed: 90, pal: PAL.gold, angle: 0, spread: 0.4, gravity: 200, ground: a.ground, life: 0.5 });
      });
      at(dur * 0.4, () => { const a = T(); float(a.x, a.ground, a.w * 0.7, { count: 14, pal: PAL.holy, life: 1.1 }); });
      at(dur * 0.55, () => { const a = T(); burst(a.x, a.ground - a.h * 1.05, { count: 10, speed: 40, pal: PAL.holy, spread: Math.PI * 2, gravity: 40, drag: 2.5, ground: a.ground, life: 1.2 }); });
      break;
    }
    case 'skill_battlerest': { // synced to the user's holly wreath: green motes into the sprouting ring, a green
      // splash when it glows (the heal), the heart's sparkle, leaves flung out when the wreath breaks, rising motes
      at(0, () => { const a = T(); gather(a.x, a.ground - 3, { count: 12, radius: a.w * 0.8, ms: dur * 0.16, pal: PAL.green }); });
      at(dur * 0.26, () => { const a = T();
        burst(a.x, a.ground - a.h * 0.35, { count: 20, speed: 110, pal: PAL.green, spread: Math.PI * 2, gravity: 120, ground: a.ground, life: 0.7, big: 0.4 });
        float(a.x, a.ground, a.w * 0.9, { count: 10, pal: PAL.green, life: 1.0 });
      });
      at(dur * 0.4, () => { const a = T(); burst(a.x + a.w * 0.55, a.ground - a.h * 0.75, { count: 8, speed: 50, pal: PAL.green, spread: Math.PI * 2, gravity: -20, drag: 3, life: 0.6 }); });
      at(dur * 0.56, () => { const a = T();
        burst(a.x - a.w * 0.4, a.ground - a.h * 0.35, { count: 8, speed: 120, pal: PAL.green, angle: Math.PI, spread: 1.0, gravity: 200, ground: a.ground, life: 0.7 });
        burst(a.x + a.w * 0.4, a.ground - a.h * 0.35, { count: 8, speed: 120, pal: PAL.green, angle: 0, spread: 1.0, gravity: 200, ground: a.ground, life: 0.7 });
        burst(a.x, a.ground - a.h * 0.35, { count: 6, speed: 80, pal: PAL.blood, spread: Math.PI * 2, gravity: 260, ground: a.ground, life: 0.5 });
      });
      break;
    }
    case 'heal': case 'skill_holy': {
      const pal = type === 'heal' ? PAL.green : PAL.holy;
      const a = T();
      float(a.x, a.ground, a.w * 0.8, { count: 16, pal });
      if (type === 'skill_holy') at(dur * 0.3, () => { const b = T(); burst(b.x, b.ground - 2, { count: 18, speed: 90, pal, angle: -Math.PI / 2, spread: 2.6, ground: b.ground }); });
      break;
    }
    case 'skill_flurry': // gold X slashes: charge, a spark spray on each slash frame, a big hit-spray on the peak
      gather(C().x, C().y, { count: 16, radius: 26, ms: dur * 0.12, pal: PAL.gold });
      at(dur * 0.1, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 150, pal: PAL.gold, angle: -0.6, spread: 1.2, gravity: 200, ground: a.ground, life: 0.5 }); });
      at(dur * 0.16, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 150, pal: PAL.gold, angle: 0.6, spread: 1.2, gravity: 200, ground: a.ground, life: 0.5 }); });
      at(dur * 0.22, () => { const a = T();
        burst(a.x, a.y, { count: 34, speed: 170, pal: PAL.gold, ground: a.ground, big: 0.5, bounce: 0.5, life: 0.9 });
        burst(a.x, a.ground - 1, { count: 12, speed: 80, pal: PAL.gold, angle: -Math.PI / 2, spread: 2.8, gravity: 320, ground: a.ground, life: 0.5 });
      });
      break;
    case 'skill_wind': // vortex: motes pulled into the spin, gusts while it holds, flung out when it breaks
      gather(T().x, T().y, { count: 22, radius: 36, ms: dur * 0.26, pal: PAL.ice });
      for (let i = 0; i < 5; i++) at(dur * (0.28 + i * 0.09), () => { const a = T(); const dir = i % 2 ? Math.PI : 0;
        burst(a.x - Math.cos(dir) * a.w * 0.4, a.y + (i % 3 - 1) * 6, { count: 6, speed: 110, pal: PAL.ice, angle: dir, spread: 0.4, gravity: -30, drag: 3, life: 0.45, jitter: 4 }); });
      at(dur * 0.74, () => { const a = T(); burst(a.x, a.y, { count: 28, speed: 120, pal: PAL.ice, gravity: 40, ground: a.ground, life: 0.8, drag: 2.4, big: 0.35 }); });
      break;
    case 'skill_adrenaline': // red flame from the feet: eruption, embers streaming up while it burns, last flicker
      at(dur * 0.1, () => { const a = T(); burst(a.x, a.ground - 2, { count: 26, speed: 150, pal: PAL.fire, angle: -Math.PI / 2, spread: 1.2, ground: a.ground, life: 0.7, big: 0.4 }); });
      for (let i = 0; i < 5; i++) at(dur * (0.22 + i * 0.09), () => { const a = T(); float(a.x, a.ground, a.w * 0.8, { count: 6, pal: PAL.fire, life: 0.8 }); });
      at(dur * 0.66, () => { const a = T(); burst(a.x, a.y - a.h * 0.3, { count: 16, speed: 70, pal: PAL.fire, angle: -Math.PI / 2, spread: 2.2, gravity: -20, drag: 2.5, life: 0.7 }); });
      break;
    case 'skill_haste':
      float(T().x, T().ground, T().w, { count: 12, pal: PAL.gold, life: 0.6 });
      break;
    case 'skill_arrow':
      at(dur * 0.55, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 100, pal: PAL.gold, angle: -0.4, spread: 1.6, ground: a.ground }); });
      break;
    // ---- class art (classFx.ts): charge on the caster, then a radial spray on the exact hit frame
    case 'skill_reap': case 'skill_execute': case 'skill_chain': case 'skill_snare': case 'skill_pierce': case 'skill_volley': {
      const green = type === 'skill_pierce' || type === 'skill_volley', ice = type === 'skill_chain' || type === 'skill_snare';
      const pal = green ? PAL.green : ice ? PAL.ice : PAL.reaper, hit = CLASS_HIT[type];
      gather(C().x, C().y, { count: 16, radius: 28, ms: dur * hit * 0.7, pal });
      at(dur * hit, () => { const a = T(), low = type === 'skill_snare' || type === 'skill_volley', y = low ? a.ground - 3 : a.y;
        burst(a.x, y, { count: type === 'skill_execute' ? 44 : 30, speed: 190, pal, angle: low ? -Math.PI / 2 : 0, spread: low ? 2.4 : Math.PI * 2, gravity: 360, ground: a.ground, life: 0.9, bounce: 0.45, big: 0.4 });
        for (const side of [0, Math.PI]) burst(a.x, a.ground - 1, { count: 7, speed: 120, pal, angle: side, spread: 0.4, gravity: 200, ground: a.ground, life: 0.5 });
      });
      at(dur * (hit + 0.3), () => { const a = T(); float(a.x, a.ground, a.w * 0.7, { count: 10, pal }); });
      break;
    }
    case 'skill_barrage':
      gather(C().x, C().y, { count: 16, radius: 26, ms: 240, pal: PAL.green });
      for (let i = 0; i < 6; i++) at(320 + i * 120, () => { const a = T(); burst(a.x, a.y, { count: i === 5 ? 26 : 9, speed: 150, pal: PAL.green, spread: Math.PI * 2, gravity: 340, ground: a.ground, life: 0.7, bounce: 0.4 }); });
      break;
    case 'skill_scythe':
      gather(C().x, C().y, { count: 18, radius: 30, ms: dur * 0.3, pal: PAL.reaper });
      at(dur * 0.4, () => { const a = T(); burst(a.x, a.y, { count: 24, speed: 120, pal: PAL.reaper, ground: a.ground }); });
      break;
    // ---- ultimates: big charge on the hero, big shatter on the boss
    case 'frost_skill':
      // synced to CLOCK (frostUlt.ts): frost is drawn into the clock while it runs, crystals burst on the stop, shards fall on the crack
      gather(C().x, C().y, { count: 24, radius: 40, ms: dur * 0.16, pal: PAL.ice });
      for (const t of [CLOCK.full, 0.26, 0.34]) at(dur * t, () => { const a = T(); gather(a.x, a.y, { count: 16, radius: 52, ms: dur * 0.12, pal: PAL.ice }); });
      at(dur * CLOCK.stop, () => { const a = T();
        burst(a.x, a.ground - 4, { count: 46, speed: 230, pal: PAL.ice, angle: -Math.PI / 2, spread: 2.4, gravity: 300, ground: a.ground, life: 1.0, big: 0.5, bounce: 0.5 });
        for (const d of [0, Math.PI]) burst(a.x, a.ground - 2, { count: 14, speed: 170, pal: PAL.ice, angle: d, spread: 0.4, gravity: 120, ground: a.ground, life: 0.7 });
        // snow that hangs still: almost no speed, no gravity
        burst(a.x, a.y - 6, { count: 34, speed: 5, pal: PAL.ice, jitter: 62, gravity: 0, drag: 4, life: dur * (CLOCK.crack - CLOCK.stop) / 1000 });
      });
      at(dur * CLOCK.crack, () => { const a = T(); burst(a.x, a.y - 8, { count: 44, speed: 150, pal: PAL.ice, spread: Math.PI * 2, gravity: 420, ground: a.ground, life: 1.1, big: 0.6, bounce: 0.5 }); });
      break;
    case 'scythe_skill':
      // synced to HARVEST (reaperUlt.ts): cold gathers behind the hero, the cut sprays forward, the spirit falls apart
      gather(C().x, C().y, { count: 40, radius: 48, ms: dur * 0.2, pal: PAL.reaper });
      at(dur * HARVEST.hit, () => { const a = T();
        burst(a.x, a.y, { count: 46, speed: 240, pal: PAL.reaper, angle: 0.2, spread: 1.4, gravity: 260, ground: a.ground, life: 1.0, big: 0.5, bounce: 0.4 });
        for (const d of [0, Math.PI]) burst(a.x, a.ground - 2, { count: 14, speed: 180, pal: PAL.ice, angle: d, spread: 0.4, gravity: 160, ground: a.ground, life: 0.7 });
      });
      at(dur * HARVEST.fade, () => { const a = T(); float(a.x - a.w * 0.4, a.ground, a.w, { count: 22, pal: PAL.reaper }); });
      break;
    case 'striker_skill':
      // synced to RUSH (strikerUlt.ts): spirit gathers, hooves kick up sparks, ram, three cuts, burst
      gather(C().x, C().y, { count: 36, radius: 44, ms: dur * RUSH.charge * 0.8, pal: PAL.fire });
      at(dur * RUSH.charge, () => { const a = anchorOf('hero'); burst(a.x, a.ground - 2, { count: 24, speed: 150, pal: PAL.fire, angle: Math.PI * 1.1, spread: 0.8, gravity: 240, ground: a.ground, life: 0.7, bounce: 0.3 }); });
      at(dur * RUSH.ram, () => { const a = T(); burst(a.x, a.y, { count: 34, speed: 210, pal: PAL.fire, angle: -0.3, spread: 1.6, gravity: 260, ground: a.ground, life: 0.8, bounce: 0.35 }); });
      RUSH.cut.forEach((t, i) => at(dur * (t + 0.03), () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 170, pal: PAL.gold, angle: i % 2 ? Math.PI * 1.2 : -0.6, spread: 0.9, gravity: 200, ground: a.ground, life: 0.6 }); }));
      at(dur * (RUSH.burst + 0.02), () => { const a = T(); burst(a.x, a.y, { count: 54, speed: 240, pal: PAL.gold, spread: Math.PI * 2, gravity: 180, ground: a.ground, life: 1.1, big: 0.5, bounce: 0.35 }); });
      break;
    case 'vanguard_skill': { // synced to the dive (POUND in combatVfx.ts): take-off dust at the hero (0.2),
      // dust sucked in at the landing spot just before the dive hits, impact eruption (0.5), crack (0.74), crumble (0.82)
      const h0 = anchorOf('hero');
      const L = (): { x: number; y: number; ground: number; w: number; h: number } => { const a = T(); const lx = landingX(); return lx === null ? a : { ...a, x: lx }; };
      at(dur * 0.2, () => { // two dust frames at the take-off spot
        burst(h0.x, h0.ground - 2, { count: 22, speed: 120, pal: PAL.earth, angle: -Math.PI / 2, spread: 2.6, gravity: 260, ground: h0.ground, life: 0.7, bounce: 0.3 });
      });
      at(dur * 0.42, () => { const a = L(); gather(a.x, a.ground - 4, { count: 18, radius: 40, ms: dur * 0.08, pal: PAL.earth }); });
      at(dur * 0.5, () => { const a = L();
        burst(a.x, a.ground - 2, { count: 46, speed: 260, pal: PAL.earth, angle: -Math.PI / 2, spread: 2.0, gravity: 480, ground: a.ground, life: 1.0, bounce: 0.4, big: 0.6 });
        burst(a.x - a.w * 0.7, a.ground - 1, { count: 16, speed: 150, pal: PAL.earth, angle: Math.PI, spread: 0.5, gravity: 220, ground: a.ground, life: 0.7 });
        burst(a.x + a.w * 0.7, a.ground - 1, { count: 16, speed: 150, pal: PAL.earth, angle: 0, spread: 0.5, gravity: 220, ground: a.ground, life: 0.7 });
        burst(a.x, a.ground - 6, { count: 22, speed: 180, pal: PAL.gold, spread: Math.PI * 2, gravity: 120, drag: 2.5, life: 0.6 });
      });
      at(dur * 0.74, () => { const a = L(); burst(a.x, a.ground - a.h * 0.9, { count: 18, speed: 80, pal: PAL.earth, spread: Math.PI * 2, gravity: 440, ground: a.ground, life: 1.0, bounce: 0.35, big: 0.6 }); });
      at(dur * 0.84, () => { const a = L(); burst(a.x, a.ground - 2, { count: 14, speed: 50, pal: PAL.earth, angle: -Math.PI / 2, spread: 3.0, gravity: 40, drag: 3, ground: a.ground, life: 0.9 }); });
      break;
    }
    case 'archer_skill':
      // synced to RAIN (archerUlt.ts): light gathers on the bow, the eagle kicks off, sparks where arrows land, the giant arrow bursts
      gather(C().x, C().y - 8, { count: 32, radius: 40, ms: dur * RAIN.fly, pal: PAL.gold });
      at(dur * RAIN.fly, () => { const a = C(); burst(a.x, a.y - 8, { count: 22, speed: 150, pal: PAL.gold, angle: Math.PI / 2, spread: 1.6, gravity: 200, life: 0.6 }); });
      for (let i = 0; i < 6; i++) at(dur * (RAIN.rain[0] + 0.055 + i * (RAIN.rain[1] - RAIN.rain[0]) / 5), () => { const a = T();
        burst(a.x + ((i * 5) % 7 - 3) / 3 * a.w * 0.6, a.ground - 2, { count: 9, speed: 110, pal: i % 2 ? PAL.green : PAL.gold, angle: -Math.PI / 2, spread: 1.8, gravity: 300, ground: a.ground, life: 0.6 }); });
      at(dur * RAIN.hit, () => { const a = T();
        burst(a.x, a.y, { count: 46, speed: 230, pal: PAL.gold, ground: a.ground, life: 1.1, big: 0.5 });
        burst(a.x, a.y, { count: 22, speed: 130, pal: PAL.green, gravity: 90, drag: 2.6, ground: a.ground, life: 1.4, big: 0.6 });
        for (const d of [0, Math.PI]) burst(a.x, a.ground - 2, { count: 12, speed: 170, pal: PAL.gold, angle: d, spread: 0.4, gravity: 120, ground: a.ground, life: 0.6 });
      });
      break;
    case 'cleric_skill': { // Warm Milk, synced to the user's frames: gold sparkles as the mug pops in above the head,
      // droplets as it starts to pour, a big creamy splash + side splashes on the crown (the heal), steam + pink motes
      // rising with the heart, a last puff of hearts as it drifts away. The pour lands about one body width in front of the hero.
      const M = () => { const a = anchorOf('hero'); return { ...a, x: a.x + a.w * 1.1 }; };
      at(0, () => { const a = M(); burst(a.x - a.w * 0.3, a.ground - a.h * 1.25, { count: 12, speed: 60, pal: PAL.gold, spread: Math.PI * 2, gravity: 30, drag: 3, life: 0.6 }); });
      at(dur * 0.2, () => { const a = M(); burst(a.x, a.ground - 1, { count: 8, speed: 70, pal: PAL.milk, angle: -Math.PI / 2, spread: 1.8, gravity: 260, ground: a.ground, life: 0.5 }); });
      at(dur * 0.34, () => { const a = M(); burst(a.x, a.ground - 1, { count: 14, speed: 100, pal: PAL.milk, angle: -Math.PI / 2, spread: 2.2, gravity: 280, ground: a.ground, life: 0.6, big: 0.5 }); });
      at(dur * 0.5, () => { const a = M();
        burst(a.x, a.ground - 2, { count: 26, speed: 170, pal: PAL.milk, angle: -Math.PI / 2, spread: 1.6, gravity: 320, ground: a.ground, life: 0.8, big: 0.5 });
        burst(a.x - a.w * 0.5, a.ground - 1, { count: 8, speed: 100, pal: PAL.milk, angle: Math.PI, spread: 0.5, gravity: 260, ground: a.ground, life: 0.5 });
        burst(a.x + a.w * 0.5, a.ground - 1, { count: 8, speed: 100, pal: PAL.milk, angle: 0, spread: 0.5, gravity: 260, ground: a.ground, life: 0.5 });
        float(a.x, a.ground, a.w * 0.8, { count: 12, pal: PAL.pink, life: 1.2 });
      });
      at(dur * 0.62, () => { const a = M(); float(a.x, a.ground, a.w * 0.6, { count: 10, pal: PAL.milk, life: 1.0 }); });
      at(dur * 0.82, () => { const a = M(); burst(a.x, a.ground - a.h * 0.8, { count: 10, speed: 40, pal: PAL.pink, spread: Math.PI * 2, gravity: -20, drag: 2.5, life: 1.0 }); });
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
