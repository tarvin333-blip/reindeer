import { BLIZZARD_HITS } from './iceStorms';
import { CLOCK } from './frostUlt';
// Which physics particles go with which combat effect. Attacks: motes GATHER on the caster
// (charge), then the hit BURSTS shards on the target that fall, bounce and cool down.
// The charge gathers on the WEAPON only (staff_crystal). Buffs gather on the hero's own body. Timings are fractions of the effect's duration so the
// particles line up with the drawn frames (impact = the frame where the hit lands).
import { RAIN } from './archerUlt';
import { HARVEST } from './reaperUlt';
import { COLOSSUS } from './vanguardUlt';
import { RUSH } from './strikerUlt';
import { PAL } from './pixelArtFx';
import { CLASS_HIT } from './classFx';
import { save } from '../state/saveStore';
import { anchorOf, burst, float, gather, landingX } from './pixelParticles';
import type { CombatVfxType } from './combatVfx';

/** What each class draws into its weapon. */
const CHARGE: Record<string, typeof PAL.ice> = { frost: PAL.ice, scythe: PAL.reaper, archer: PAL.green, striker: PAL.gold, vanguard: PAL.gold, cleric: PAL.gold };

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
      at(dur * 0.35, () => { const a = T(); burst(a.x, a.y, { count: 28, speed: 130, pal: PAL.fire, ground: a.ground, big: 0.45 }); });
      break;
    // ---- ice: charge on the caster, shards jump out of the spikes and rattle on the ice
    case 'skill_icelance': // cold gathers on the shaft; the point bursts out behind the enemy; the ridge sheds chips
      gather(anchorOf('hero').x + anchorOf('hero').w * 0.6, anchorOf('hero').y, { count: 22, radius: 34, ms: dur * 0.3, pal: PAL.ice });
      at(dur * 0.44, () => { const a = T(); burst(a.x + a.w * 0.3, a.y, { count: 26, speed: 230, pal: PAL.ice, angle: -0.15, spread: 0.7, ground: a.ground, life: 0.8, bounce: 0.4 }); });
      at(dur * 0.66, () => { const a = T(); burst(a.x, a.y, { count: 18, speed: 120, pal: PAL.ice, angle: -0.6, spread: 1.6, ground: a.ground, life: 0.8, big: 0.4 }); });
      break;
    case 'skill_ice':
      at(dur * 0.2, () => { const a = T(); burst(a.x, a.ground - 4, { count: 22, speed: 140, pal: PAL.ice, angle: -Math.PI / 2, spread: 1.6, ground: a.ground, life: 1.0, bounce: 0.5 }); });
      at(dur * 0.62, () => { const a = T(); burst(a.x, a.y + a.h * 0.2, { count: 26, speed: 110, pal: PAL.ice, ground: a.ground, life: 1.0, big: 0.5 }); });
      break;
    case 'skill_blizzard': // every wall that breaks throws snow on past the enemy
      BLIZZARD_HITS.forEach((h, k) => at(dur * h, () => { const a = T();
        burst(a.x, a.y, { count: 12 + k * 5, speed: 170 + k * 25, pal: PAL.ice, shape: 'spark', angle: -0.35, spread: 1.2, gravity: 260, ground: a.ground, life: 0.7, bounce: 0.3 }); }));
      break;
    case 'skill_polar': // motes of light rise out of the turning veil
      at(dur * 0.42, () => { const a = T(); float(a.x, a.ground, a.w * 1.3, { count: 16, pal: PAL.aurora, life: 1.4 }); });
      at(dur * 0.62, () => { const a = T(); float(a.x, a.ground, a.w * 1.3, { count: 14, pal: PAL.aurora, life: 1.4 }); });
      at(dur * 0.88, () => { const a = T(); burst(a.x, a.y, { count: 26, speed: 120, pal: PAL.aurora, angle: -Math.PI / 2, spread: 2.2, gravity: 40, ground: a.ground, life: 1 }); });
      break;
    case 'staff_crystal': { // motes swirl into the staff tip, then a small sparkle burst on release
      const h = anchorOf('hero');
      gather(h.x + h.w * 0.5, h.ground - h.h * 0.62, { count: 12, radius: 18, ms: dur * 0.4, pal: CHARGE[save.classId] ?? PAL.gold });
      break;
    }
    case 'skill_freeze':
      gather(T().x, T().y, { count: 30, radius: 40, ms: dur * 0.55, pal: PAL.ice });
      break;
    // ---- buffs on our own body
    case 'skill_flurry': // gold X slashes: charge, a spark spray on each slash frame, a big hit-spray on the peak
      at(dur * 0.1, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 150, pal: PAL.gold, angle: -0.6, spread: 1.2, gravity: 200, ground: a.ground, life: 0.5 }); });
      at(dur * 0.16, () => { const a = T(); burst(a.x, a.y, { count: 14, speed: 150, pal: PAL.gold, angle: 0.6, spread: 1.2, gravity: 200, ground: a.ground, life: 0.5 }); });
      at(dur * 0.22, () => { const a = T();
        burst(a.x, a.y, { count: 34, speed: 170, pal: PAL.gold, ground: a.ground, big: 0.5, bounce: 0.5, life: 0.9 });
        burst(a.x, a.ground - 1, { count: 12, speed: 80, pal: PAL.gold, angle: -Math.PI / 2, spread: 2.8, gravity: 320, ground: a.ground, life: 0.5 });
      });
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
      at(dur * hit, () => { const a = T(), low = type === 'skill_snare' || type === 'skill_volley', y = low ? a.ground - 3 : a.y;
        burst(a.x, y, { count: type === 'skill_execute' ? 30 : 18, speed: 190, pal, angle: low ? -Math.PI / 2 : 0, spread: low ? 2.4 : Math.PI * 2, gravity: 360, ground: a.ground, life: 0.9, bounce: 0.45, big: 0.4 });
        for (const side of [0, Math.PI]) burst(a.x, a.ground - 1, { count: 7, speed: 120, pal, angle: side, spread: 0.4, gravity: 200, ground: a.ground, life: 0.5 });
      });
      at(dur * (hit + 0.3), () => { const a = T(); float(a.x, a.ground, a.w * 0.7, { count: 10, pal }); });
      break;
    }
    case 'skill_barrage':
      for (let i = 0; i < 6; i++) at(320 + i * 120, () => { const a = T(); burst(a.x, a.y, { count: i === 5 ? 26 : 9, speed: 150, pal: PAL.green, spread: Math.PI * 2, gravity: 340, ground: a.ground, life: 0.7, bounce: 0.4 }); });
      break;
    case 'skill_scythe':
      at(dur * 0.4, () => { const a = T(); burst(a.x, a.y, { count: 24, speed: 120, pal: PAL.reaper, ground: a.ground }); });
      break;
    // ---- ultimates: big charge on the hero, big shatter on the boss
    case 'frost_skill':
      // Only what reads as ICE breaking: shards when the clock cracks. The snow itself is drawn by snowDrift (PATCH 208, user:
      // loose squares flying off the characters said nothing).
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
    case 'vanguard_skill': { // synced to COLOSSUS (vanguardUlt.ts)
      const h0 = anchorOf('hero');
      const L = (): { x: number; y: number; ground: number; w: number; h: number } => { const a = T(); const lx = landingX(); return lx === null ? a : { ...a, x: lx }; };
      at(dur * COLOSSUS.leap, () => burst(h0.x, h0.ground - 2, { count: 22, speed: 120, pal: PAL.earth, angle: -Math.PI / 2, spread: 2.6, gravity: 260, ground: h0.ground, life: 0.7, bounce: 0.3 }));
      at(dur * COLOSSUS.impact, () => { const a = L();
        burst(a.x, a.ground - 2, { count: 40, speed: 270, pal: PAL.earth, angle: -Math.PI / 2, spread: 2.2, gravity: 480, ground: a.ground, life: 1.0, bounce: 0.4, big: 0.6 });
        for (const d of [0, Math.PI]) burst(a.x, a.ground - 2, { count: 20, speed: 230, pal: PAL.gold, angle: d, spread: 0.5, gravity: 200, ground: a.ground, life: 0.8, big: 0.5, bounce: 0.3 });
      });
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
      // droplets as it starts to pour, a big creamy splash + side splashes on the crown (the heal), small hearts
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
