/**
 * What every drawn effect sounds like, for as long as it is on the screen (PATCH 248, user rule: a sound fits its
 * animation; draw it out or repeat it, whichever suits). `spawnCombatVfx` calls `effectSound` for each effect it starts.
 * Fractions run from 0 (the effect appears) to 1 (it is gone) and come from the same marks the picture uses.
 * Blows that need the game's own clock (boom, recoil, damage) stay in combat.ts; `weightOf` says how heavy that boom is,
 * so ice cracks, arrows bite and light rings instead of everything exploding.
 * A new effect needs a row here. Reuse the samples we have before asking for new ones.
 */
import { CLASS_HIT } from '../graphics/classFx';
import { LANCE } from '../graphics/iceLance';
import { GEODE, JAWS, RAM, WALL } from '../graphics/goldEarth';
import { DAWN_HIT, HOLY_HIT, JUDGE_GAP, JUDGE_HIT, JUDGE_MS, SMITE_HIT, SMITE_MS } from '../graphics/buffFx';
import { RUSH } from '../graphics/strikerUlt';
import { CLOCK } from '../graphics/frostUlt';
import { RAIN } from '../graphics/archerUlt';
import { HARVEST } from '../graphics/reaperUlt';
import { SET_FX } from '../graphics/setFx';
import { COLOSSUS } from '../graphics/vanguardUlt';
import { PEAK_AT, playFit, playPeak, type SfxSampleKey } from './sfx';

interface Cue {
  s: SfxSampleKey;
  /** The sample starts here ... */
  at?: number;
  /** ... or its loudest moment falls here. */
  hit?: number;
  /** It has faded out by here (wind repeats without a seam until then). */
  to?: number;
  v: number;
  r?: number;
  /** Seconds into the sample. */
  from?: number;
  /** Share of its own length in which it swells / dies away. */
  rise?: number;
  out?: number;
}
type Table = Record<string, readonly Cue[]>;
const series = (n: number, one: (i: number) => Cue): Cue[] => Array.from({ length: n }, (_, i) => one(i));

let table: Table | null = null;
const cues = (): Table => table ??= {
  // every skill begins with the weapon raised: a small bell that lasts as long as the pose
  staff_crystal: [{ s: 'fx_orb', at: 0, to: 1, v: 0.15, out: 0.4 }],

  // an ordinary monster falls apart: frost creeps up, the body cracks, the flakes trickle down (deathFx.ts)
  foe_crumble: [
    { s: 'fx_freeze', at: 0, to: 0.24, from: 0.4, v: 0.3, rise: 0.4, out: 0.2 }, { s: 'fx_shatter', at: 0.22, v: 0.5, r: 0.86 },
    { s: 'fx_shatter', at: 0.4, v: 0.2, r: 1.35 }, { s: 'fx_shatter', at: 0.56, v: 0.12, r: 1.7 }
  ],

  // ───── Striker: steel, wind, fire ─────
  skill_flurry: [{ s: 'fx_crit', hit: 0.22, v: 0.36, r: 1.1 }, { s: 'fx_orb', at: 0.3, to: 1, v: 0.18, r: 1.3, out: 0.5 }],
  skill_wind: [{ s: 'fx_gale', at: 0, to: 1, v: 0.46, r: 1.3, rise: 0.18, out: 0.45 }],
  skill_adrenaline: [{ s: 'fx_gale', at: 0, to: 1, v: 0.5, r: 0.62, rise: 0.12, out: 0.5 }, { s: 'fx_skill_charge', at: 0, to: 0.85, v: 0.4, r: 1.1, out: 0.25 }],
  striker_skill: [
    { s: 'cry_reindeer', at: RUSH.rise + 0.02, v: 0.42, r: 0.86 },                                    // the spirit stag
    { s: 'fx_gale', at: 0, to: RUSH.cut[0], v: 0.42, r: 1.25, rise: 0.75, out: 0.2 },                 // gathers speed until it rams
    ...RUSH.cut.map((t, i): Cue => ({ s: 'atk_striker', hit: t + 0.02, v: 0.56, r: 1 + i * 0.08 })),
    { s: 'fx_crit', hit: RUSH.burst + 0.01, v: 0.5 }, { s: 'fx_orb', at: RUSH.burst + 0.05, to: 1, v: 0.3, r: 1.2, out: 0.5 }
  ],

  // ───── Ice Mage: glass, cold wind ─────
  skill_icelance: [
    { s: 'fx_freeze', at: 0, to: LANCE.go + 0.02, from: 0.4, v: 0.44, rise: 0.45, out: 0.12 },        // it grows out of the cold
    { s: 'atk_frost', hit: LANCE.hit, v: 0.5, r: 1.1 }, { s: 'fx_shatter', at: LANCE.hit, v: 0.4 }, { s: 'fx_shatter', at: LANCE.crack, v: 0.28, r: 1.25 }
  ],
  skill_freeze: [{ s: 'fx_freeze', at: 0, v: 0.6 }],
  skill_ward: [{ s: 'fx_polar', from: 1.1, at: 0, to: 1, v: 0.42, r: 1.15, rise: 0.25, out: 0.5 }],
  skill_blizzard: [{ s: 'fx_gale', at: 0, to: 1, v: 0.32, r: 0.9, rise: 0.3, out: 0.45 }],            // under the four gusts (SFX.gale)
  glacier_armor: [{ s: 'fx_shatter', at: 0.02, to: 0.75, v: 0.24, r: 0.84, out: 0.4 }],
  skill_ice: [{ s: 'fx_freeze', at: 0, to: 1, from: 0.35, v: 0.36, rise: 0.1, out: 0.3 }, { s: 'fx_shatter', at: 0.08, v: 0.36, r: 0.92 }],
  frost_skill: [
    { s: 'fx_polar', from: 0.7, at: CLOCK.open, to: CLOCK.stop, v: 0.3, r: 0.85, rise: 0.4, out: 0.1 }, // the glass clock hangs there
    { s: 'skill_frost', hit: CLOCK.stop, v: 0.66 }, { s: 'fx_shatter', at: CLOCK.crack + 0.03, v: 0.36, r: 0.85 }
  ],

  // ───── Vanguard: rock and gold ─────
  skill_shieldslam: [{ s: 'atk_vanguard', hit: RAM.hit, v: 0.5 }, ...series(3, i => ({ s: 'fx_crunch', at: 0.48 + i * 0.12, v: 0.34 - i * 0.08, r: 0.78 - i * 0.06 }))],
  skill_earthsplit: [
    { s: 'skill_vanguard', at: 0, to: JAWS.fall, v: 0.3, r: 0.8, rise: 0.25, out: 0.3 },               // the ground growls while it tears
    { s: 'fx_crunch', at: JAWS.rise, v: 0.44, r: 0.72 }, ...series(3, i => ({ s: 'fx_crunch', at: JAWS.fall + i * 0.09, v: 0.4 - i * 0.09, r: 0.72 - i * 0.05 }))
  ],
  skill_bulwark: [{ s: 'fx_shield', hit: WALL.ring, v: 0.58 }, { s: 'fx_gold', at: WALL.sink, to: 1, v: 0.32, r: 0.9, out: 0.4 }],
  skill_battlerest: [
    { s: 'fx_crunch', at: GEODE.up - 0.1, v: 0.42, r: 0.7 }, { s: 'fx_shatter', at: GEODE.split, v: 0.32, r: 0.78 },
    { s: 'fx_polar', from: 1.1, at: GEODE.split, to: GEODE.close + 0.04, v: 0.26, r: 0.95, rise: 0.25, out: 0.4 }, { s: 'fx_crunch', at: GEODE.close, v: 0.4, r: 0.66 }
  ],
  vanguard_skill: [
    { s: 'fx_windup', hit: COLOSSUS.gone, v: 0.42, r: 0.9 },                                          // the leap
    { s: 'fx_gale', at: COLOSSUS.gone, to: COLOSSUS.impact, v: 0.5, r: 0.7, rise: 0.85, out: 0.08 },  // something huge is coming down
    { s: 'skill_vanguard', hit: COLOSSUS.impact, v: 0.62 }, { s: 'land_armor', at: COLOSSUS.home, v: 0.3, r: 0.9 }
  ],

  // ───── Cleric: bells and voices ─────
  skill_smite: [{ s: 'atk_cleric', hit: SMITE_HIT, v: 0.56 }, { s: 'fx_orb', at: SMITE_HIT + 0.08, to: 1, v: 0.24, r: 1.15, out: 0.5 }],
  skill_judgement: [...series(3, i => ({ s: 'atk_cleric', hit: (SMITE_MS * JUDGE_HIT + i * JUDGE_GAP) / JUDGE_MS, v: 0.5 + i * 0.05, r: 1 + i * 0.07 })), { s: 'fx_orb', at: 0.66, to: 1, v: 0.26, r: 1.1, out: 0.5 }],
  skill_holylight: [{ s: 'skill_cleric', hit: HOLY_HIT, to: 1, v: 0.42, out: 0.5 }],
  skill_holy: [{ s: 'skill_cleric', hit: DAWN_HIT, to: 1, v: 0.42, r: 1.05, out: 0.5 }],
  zeal: [{ s: 'atk_cleric', hit: 0.3, v: 0.32, r: 1.15 }],
  cleric_skill: [{ s: 'skill_cleric', at: 0, v: 0.58 }, ...series(5, i => ({ s: 'fx_fuse', at: 0.27 + i * 0.05, v: 0.26, r: 0.85 + i * 0.08 }))], // glug, glug, glug

  // ───── Archer: bowstring, wood, wind ─────
  skill_pierce: [{ s: 'atk_archer', hit: CLASS_HIT.skill_pierce, v: 0.62 }, { s: 'fx_hit', at: CLASS_HIT.skill_pierce, v: 0.34, r: 1.35 }, { s: 'fx_orb', at: 0.42, to: 1, v: 0.18, r: 1.25, out: 0.5 }],
  skill_volley: [{ s: 'skill_archer', hit: CLASS_HIT.skill_volley, to: 1, v: 0.5, out: 0.35 }, ...series(3, i => ({ s: 'fx_hit', at: 0.36 + i * 0.1, v: 0.28, r: 1.3 + i * 0.1 }))],
  skill_barrage: [{ s: 'fx_gale', at: 0, to: 0.75, v: 0.2, r: 1.45, rise: 0.3, out: 0.4 }, { s: 'fx_orb', at: 0.7, to: 1, from: 0.06, v: 0.34, r: 1.2, out: 0.5 }],
  skill_snare: [{ s: 'land_armor', at: CLASS_HIT.skill_snare - 0.02, v: 0.62, r: 0.82 }, { s: 'fx_freeze', at: CLASS_HIT.skill_snare, to: 1, from: 0.2, v: 0.4, out: 0.35 }],
  archer_skill: [
    { s: 'fx_gale', at: 0, to: RAIN.gate + 0.04, v: 0.36, r: 1.35, rise: 0.6, out: 0.3 },             // the eagle beats its wings and is gone
    { s: 'fx_orb', at: RAIN.gate - 0.02, v: 0.32, r: 0.8 }, { s: 'skill_archer', hit: (RAIN.rain[0] + RAIN.rain[1]) / 2, v: 0.6 },
    { s: 'atk_archer', hit: RAIN.hit, v: 0.6, r: 0.8 }, { s: 'fx_orb', at: RAIN.hit + 0.03, to: 1, v: 0.32, r: 1.1, out: 0.5 }
  ],

  // ───── Winter Reaper: the blade, chains, cold breath ─────
  skill_reap: [{ s: 'atk_scythe', hit: CLASS_HIT.skill_reap, v: 0.62 }, { s: 'atk_scythe', hit: CLASS_HIT.skill_reap + 0.15, v: 0.34, r: 0.85 }],
  skill_execute: [{ s: 'skill_scythe', hit: CLASS_HIT.skill_execute, to: 1, v: 0.56, out: 0.4 }, { s: 'fx_gale', at: CLASS_HIT.skill_execute, to: 1, v: 0.28, r: 0.6, rise: 0.1, out: 0.5 }],
  skill_chain: [...series(5, i => ({ s: 'land_armor', at: 0.01 + i * 0.065, v: 0.26 + i * 0.03, r: 1.25 + i * 0.08 })), { s: 'fx_shatter', at: CLASS_HIT.skill_chain + 0.02, v: 0.36, r: 0.8 }],
  scythe_skill: [
    { s: 'fx_gale', at: 0, to: HARVEST.swing, v: 0.42, r: 0.58, rise: 0.7, out: 0.2 },                // a cold breath: the spirit rises
    { s: 'skill_scythe', hit: HARVEST.hit, v: 0.68 }, { s: 'fx_gale', at: HARVEST.hit, to: HARVEST.fade + 0.12, v: 0.24, r: 0.7, rise: 0.1, out: 0.7 }
  ],

  cookie_wall: [{ s: 'fx_crunch', at: 0.48, v: 0.42, r: 1.1 }],

  // ───── gear sets (setFx.ts): the blow itself is the boom in combat.ts, here is what brings it ─────
  set_star: [{ s: 'fx_orb', at: 0, to: 0.31, v: 0.3, r: 1.5, rise: 0.4, out: 0.2 }, { s: 'fx_shatter', at: 0.31, v: 0.26, r: 1.3 }],
  set_avalanche: [{ s: 'fx_gale', at: 0, to: 0.62, v: 0.5, r: 0.75, rise: 0.6, out: 0.3 }, { s: 'fx_shatter', at: 0.42, v: 0.3, r: 0.8 }],
  set_cannonVolley: SET_FX.cannonVolley!.hits.map((t, i): Cue => ({ s: 'atk_vanguard', hit: t / 1250, v: 0.4, r: 1.05 + i * 0.08 })),
  set_wishingStar: [{ s: 'fx_orb', at: 0, to: 1, v: 0.36, r: 1.35, out: 0.5 }],
  set_queensPrison: [{ s: 'fx_freeze', at: 0, to: 0.36, from: 0.4, v: 0.4, rise: 0.4, out: 0.1 }, { s: 'atk_frost', hit: 0.36, v: 0.46, r: 0.95 }],
  set_bloodFeast: [{ s: 'fx_gale', at: 0, to: 0.4, v: 0.4, r: 0.55, rise: 0.7, out: 0.2 }, { s: 'atk_scythe', hit: 0.4, v: 0.5, r: 0.85 }],
  set_eruption: [{ s: 'fx_gale', at: 0, to: 1, v: 0.5, r: 0.6, rise: 0.35, out: 0.5 }, ...series(3, i => ({ s: 'fx_crunch', at: i * 0.14, v: 0.36 + i * 0.05, r: 0.8 - i * 0.05 }))],
  set_sugarStorm: [{ s: 'fx_gale', at: 0, to: 1, v: 0.4, r: 1.35, rise: 0.25, out: 0.4 }],
  set_starfall: SET_FX.starfall!.hits.flatMap((t, i): Cue[] => [{ s: 'fx_orb', at: (t - 280) / 1550, to: t / 1550, v: 0.24, r: 1.5 - i * 0.08, rise: 0.4, out: 0.2 }, { s: 'fx_shatter', at: t / 1550, v: 0.26, r: 1.3 - i * 0.09 }]),
  set_lastBell: [{ s: 'fx_orb', at: 0.25, to: 0.62, v: 0.55, r: 0.55, out: 0.4 }, { s: 'fx_orb', at: 0.54, to: 1, v: 0.65, r: 0.5, out: 0.5 }, { s: 'fx_craft', at: 0.64, v: 0.3, r: 0.8 }],
  set_spiritClaws: SET_FX.spiritClaws!.hits.map((t, i): Cue => ({ s: 'atk_scythe', hit: t / 1350, v: 0.42, r: 1.2 + i * 0.1 }))
};

/** Starts everything an effect sounds like. `ms` = how long it is drawn. */
export function effectSound(target: 'hero' | 'boss', type: string, ms: number): void {
  const list = cues()[type === 'skill_holy' && target === 'boss' ? 'zeal' : type], T = ms / 1000;
  if (!list) return;
  for (const c of list) {
    const loop = c.s === 'fx_gale', rate = c.r ?? 1;
    if (c.hit !== undefined) {
      const end = c.to !== undefined ? (c.to - c.hit) * T : undefined; // counted from the loudest moment
      playPeakUntil(c, c.hit * T, end, rate);
    } else {
      const at = (c.at ?? 0) * T, dur = c.to !== undefined ? c.to * T - at : undefined;
      playFit(c.s, c.v, rate, { at, from: c.from, dur, loop, rise: (c.rise ?? 0) * (dur ?? 0), fall: dur && c.out !== undefined ? c.out * dur : undefined });
    }
  }
}
function playPeakUntil(c: Cue, hit: number, after: number | undefined, rate: number): void {
  if (after === undefined) { playPeak(c.s, hit, c.v, rate); return; }
  const dur = Math.min(hit, (PEAK_AT[c.s] ?? 0) / rate) + after;
  playPeak(c.s, hit, c.v, rate, { dur, fall: (c.out ?? 0.2) * dur });
}

/** How heavy the boom under a skill's hit is: 1 = rock and hammer, 0 = none. */
const WEIGHT: Record<string, number> = {
  skill_flurry: 0.5, skill_icelance: 0.5, skill_freeze: 0.3, skill_smite: 0.6, skill_judgement: 0.5, skill_pierce: 0.35, skill_volley: 0.35,
  skill_snare: 0.45, skill_reap: 0.45, skill_chain: 0.55, skill_execute: 0.9, skill_ice: 0.45, slash: 0.45
};
export const weightOf = (vfx?: string): number => WEIGHT[vfx ?? ''] ?? 1;

// ───────── enemies ─────────
type Voice = readonly [SfxSampleKey, number, number]; // sample, rate, volume
/** The ten zone bosses: [heavy move, plain move]. The loudest moment is the blow; wind and rumble swell up to it. */
const BOSS: Record<string, readonly [Voice, Voice]> = {
  ginger: [['atk_striker', 0.72, 0.5], ['atk_striker', 0.92, 0.4]], snowman: [['fx_gale', 0.75, 0.5], ['fx_gale', 1, 0.34]],
  nutcracker: [['atk_scythe', 1.05, 0.48], ['atk_striker', 1.25, 0.4]], icequeen: [['atk_frost', 0.85, 0.5], ['atk_frost', 1.15, 0.4]],
  krampus: [['fx_gale', 0.55, 0.55], ['atk_scythe', 0.8, 0.4]], realm6: [['fx_gale', 0.52, 0.6], ['atk_scythe', 1.15, 0.38]],
  realm7: [['fx_gale', 1.4, 0.5], ['ui_spin', 1.2, 0.4]], realm8: [['fx_skill_charge', 1.1, 0.44], ['atk_cleric', 1.2, 0.36]],
  realm9: [['fx_orb', 0.5, 0.6], ['atk_striker', 0.8, 0.36]], realm10: [['fx_gale', 1.1, 0.55], ['fx_gale', 1.3, 0.36]]
};
/** Everyone else: what the first drawn blow is made of. */
const MADE_OF: readonly [RegExp, Voice][] = [
  [/^slash|^stab/, ['atk_striker', 1.05, 0.38]], [/^claw|^bite/, ['atk_scythe', 1.15, 0.34]], [/^ice|^flower/, ['atk_frost', 1.1, 0.38]], [/^snow/, ['fx_gale', 1.1, 0.34]],
  [/^fire/, ['fx_gale', 0.65, 0.4]], [/^dark/, ['atk_scythe', 0.75, 0.38]], [/^holy/, ['atk_cleric', 1, 0.38]], [/^needle/, ['atk_archer', 1.1, 0.4]], [/./, ['atk_vanguard', 1.1, 0.3]]
];
/** The way an enemy's move sounds until it lands `hit` ms from now. `cls` = a rival hero, who strikes with their own weapon. */
export function enemySound(o: { boss?: string; heavy: boolean; art?: string; cls?: string }, hit: number): void {
  const [s, rate, vol] = o.cls ? [`atk_${o.cls}` as SfxSampleKey, o.heavy ? 0.9 : 1, 0.5] as const
    : o.boss ? (BOSS[o.boss] ?? BOSS.ginger)[o.heavy ? 0 : 1] : MADE_OF.find(m => m[0].test(o.art ?? ''))![1];
  const t = hit / 1000;
  if (s === 'fx_gale') playFit(s, vol, rate, { dur: t + 0.35, loop: true, rise: t, fall: 0.35 });
  else if (PEAK_AT[s]) playPeak(s, t, vol, rate);
  else playFit(s, vol, rate, { rise: 0.02 });
  if (s === 'atk_frost') playFit('fx_shatter', 0.3, 0.95, { at: t });
}
