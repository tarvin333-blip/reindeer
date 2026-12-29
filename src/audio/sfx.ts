import { save } from '../state/saveStore';

let audioCtx: AudioContext | null = null;

// Device preferences survive hero switches. 100% preserves the original mix.
export type Channel = 'bgm' | 'amb' | 'sfx';
const mixKey = 'reindeer_mix_v1';
const mix = { bgm: { level: 100, off: false }, amb: { level: 100, off: false }, sfx: { level: 100, off: false } };
const channels = ['bgm', 'amb', 'sfx'] as const;
try {
  const stored = JSON.parse(localStorage.getItem(mixKey) || '{}');
  for (const key of channels) {
    const v = stored?.[key];
    if (Number.isInteger(v?.level) && v.level >= 0 && v.level <= 100) mix[key].level = v.level;
    mix[key].off = v?.off === true;
  }
} catch { /* use defaults */ }

export function audioPreference(key: Channel): Readonly<typeof mix.bgm> { return mix[key]; }
function level(key: Channel): number {
  return save.muted || mix[key].off ? 0 : mix[key].level / 100;
}
const buses: Partial<Record<Channel, GainNode>> = {};
/** Many sounds at once (a ULT) would clip and crackle: everything up to 0.7 passes untouched, louder tops are rounded off. */
let top: AudioNode | null = null;
function softTop(ctx: AudioContext): AudioNode {
  if (top) return top; // one for all channels: music, ambience and effects together must not clip either (PATCH 299)
  const half = ctx.createGain(), shape = ctx.createWaveShaper(), N = 2049, curve = new Float32Array(N);
  half.gain.value = 0.5; // the curve covers -2..2
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x);
    curve[i] = a <= 0.7 ? x : Math.sign(x) * (0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26));
  }
  shape.curve = curve;
  half.connect(shape);
  shape.connect(ctx.destination);
  return top = half;
}
export function audioBus(ctx: AudioContext, key: Channel): GainNode {
  let bus = buses[key];
  if (!bus) {
    bus = buses[key] = ctx.createGain();
    bus.connect(softTop(ctx));
  }
  bus.gain.value = level(key);
  return bus;
}

export function adjustAudio(key: Channel, value?: number): void {
  const pref = mix[key];
  if (value === undefined) {
    if (!pref.level) { pref.level = 100; pref.off = false; }
    else pref.off = !pref.off;
  } else {
    pref.level = Math.round(Math.max(0, Math.min(100, value)));
    pref.off = false;
  }
  try { localStorage.setItem(mixKey, JSON.stringify(mix)); } catch { /* session only */ }
  syncBgmMute();
}

export type BgmTrack = 'intro' | 'story' | 'main' | 'battle_calm' | 'battle' | 'boss' | 'danger' | 'victory';

const BGM_FILES: Record<BgmTrack, string> = {
  intro: 'audio/bgm_intro.mp3',
  story: 'audio/bgm_story.mp3',
  main: 'audio/bgm_town.mp3',
  battle_calm: 'audio/battle_normal.mp3',
  battle: 'audio/battle_1.mp3',
  boss: 'audio/boss_1.mp3',
  danger: 'audio/boss_2.mp3',
  victory: 'audio/bgm_victory.mp3'
};

const TARGET_BGM_VOL = 0.30;
let bgmAudio: HTMLAudioElement | null = null;
let currentBgmTrack: BgmTrack | null = null;

// Keep track fades independent of channel gain, including on mobile Safari.
const tracks = new Map<HTMLAudioElement, { volume: number; node?: MediaElementAudioSourceNode }>();
function setTrackVolume(audio: HTMLAudioElement, volume: number): void {
  const track = tracks.get(audio);
  if (!track) return;
  track.volume = volume;
  if (audioCtx && !track.node) {
    try {
      track.node = audioCtx.createMediaElementSource(audio);
      track.node.connect(audioBus(audioCtx, 'bgm'));
    } catch { /* HTML audio fallback */ }
  }
  audio.muted = !level('bgm');
  audio.volume = volume * (track.node ? 1 : level('bgm'));
}
function releaseTrack(audio: HTMLAudioElement): void {
  audio.pause();
  audio.currentTime = 0;
  tracks.get(audio)?.node?.disconnect();
  tracks.delete(audio);
}

/** Shared AudioContext (null until the first user gesture calls ensureAudio). */
export function getAudioContext(): AudioContext | null {
  return audioCtx;
}

export function ensureAudio(): void {
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      audioCtx = new AC();
      for (const [audio, t] of tracks) setTrackVolume(audio, t.volume);
    }
  }
  if (audioCtx && audioCtx.state !== 'running' && audioCtx.state !== 'closed' && !away()) {
    void audioCtx.resume();
  }
  if (audioCtx && !sfxPackStarted) {
    void preloadSfxPack();
  }
  if (bgmAudio && !save.muted && !away() && bgmAudio.paused && currentBgmTrack) {
    void bgmAudio.play().catch(() => {});
  }
}

function fadeAudioVolume(audio: HTMLAudioElement, from: number, to: number, durMs: number, stopAtEnd = false): void {
  const t0 = performance.now();
  setTrackVolume(audio, from);
  function step(now: number): void {
    const p = Math.min(1, (now - t0) / Math.max(1, durMs));
    if (!tracks.has(audio) || (!stopAtEnd && bgmAudio !== audio)) return;
    setTrackVolume(audio, from + (to - from) * p);
    if (p < 1) {
      requestAnimationFrame(step);
    } else if (stopAtEnd) {
      releaseTrack(audio);
    }
  }
  requestAnimationFrame(step);
}

/* PATCH 255: a scene that is being set up behind the loading screen makes no sound. One-shots are dropped,
   and the music it asks for starts when the screen is really on the glass. */
let covered = false;
const away = (): boolean => typeof document !== 'undefined' && document.hidden;
let heldBgm: [BgmTrack, { crossfade?: boolean; rate?: number }] | null = null;
export function coverSound(on: boolean): void {
  covered = on;
  if (on) heldBgm = null;
  // a tick later: whoever waited for the screen may ask for other music first, and that one wins
  else setTimeout(() => { const h = heldBgm; heldBgm = null; if (h && !covered) playBgm(...h); }, 0);
}

export function playBgm(track: BgmTrack, opts: { crossfade?: boolean; rate?: number } = {}): void {
  if (covered) { heldBgm = [track, opts]; return; }
  heldBgm = null;
  stopCozyFantasyBgm();
  stopVictoryBgm();
  const src = `${import.meta.env.BASE_URL}${BGM_FILES[track]}`;
  const rate = opts.rate ?? 1.0;

  if (currentBgmTrack === track && bgmAudio) {
    syncBgmMute();
    if (Math.abs(bgmAudio.playbackRate - rate) > 0.01) {
      bgmAudio.playbackRate = rate;
    }
    if (!save.muted && !away() && bgmAudio.paused) {
      void bgmAudio.play().catch(() => {});
    }
    return;
  }

  const prevAudio = bgmAudio;
  currentBgmTrack = track;

  try {
    const audio = new Audio(src);
    audio.loop = true;
    audio.playbackRate = rate;
    tracks.set(audio, { volume: TARGET_BGM_VOL });
    setTrackVolume(audio, TARGET_BGM_VOL);
    bgmAudio = audio;

    if (prevAudio) {
      if (opts.crossfade && !save.muted) {
        fadeAudioVolume(prevAudio, tracks.get(prevAudio)?.volume ?? TARGET_BGM_VOL, 0, 550, true);
      } else {
        releaseTrack(prevAudio);
      }
    }

    if (!save.muted && !away()) {
      void audio
        .play()
        .then(() => {
          if (opts.crossfade && bgmAudio === audio) {
            fadeAudioVolume(audio, 0.02, TARGET_BGM_VOL, 650, false);
          }
        })
        .catch(() => {
          // Browser autoplay policy: will resume cleanly on first user tap via ensureAudio()
        });
    }
  } catch {
    // ignore audio errors
  }
}

export function stopBgm(): void {
  heldBgm = null;
  stopCozyFantasyBgm();
  stopVictoryBgm();
  if (bgmAudio) {
    for (const audio of tracks.keys()) releaseTrack(audio);
    bgmAudio = null;
  }
  currentBgmTrack = null;
}

export function syncBgmMute(): void {
  for (const key of channels) {
    const bus = buses[key];
    if (bus) bus.gain.value = level(key);
  }
  for (const [audio, t] of tracks) setTrackVolume(audio, t.volume);
  if (!bgmAudio) return;
  if (save.muted) {
    bgmAudio.pause();
  } else if (currentBgmTrack && !away() && bgmAudio.paused) {
    void bgmAudio.play().catch(() => {});
  }
}

/** PATCH 325: a game you switched away from is silent. It picks up where it was when you come back. */
export function initBackgroundSound(): void {
  const follow = (): void => {
    if (document.hidden) {
      bgmAudio?.pause();
      for (const audio of tracks.keys()) audio.pause();
      void audioCtx?.suspend().catch(() => {});
    } else {
      void audioCtx?.resume().catch(() => {});
      syncBgmMute();
    }
  };
  document.addEventListener('visibilitychange', follow);
  window.addEventListener('pagehide', () => { void audioCtx?.suspend().catch(() => {}); bgmAudio?.pause(); });
  window.addEventListener('pageshow', follow);
}

let cachedNoiseBuf: AudioBuffer | null = null;
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuf && cachedNoiseBuf.sampleRate === ctx.sampleRate) return cachedNoiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.45);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  cachedNoiseBuf = buf;
  return buf;
}

function noiseBurst(
  dur: number,
  vol = 0.09,
  filterFreq = 1800,
  filterType: BiquadFilterType = 'bandpass',
  delay = 0
): void {
  if (covered || away() || !level('sfx')) return;
  try {
    ensureAudio();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime + delay;
    const src = audioCtx.createBufferSource();
    src.buffer = getNoiseBuffer(audioCtx);
    const flt = audioCtx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.Q.setValueAtTime(1.4, t0);
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(audioBus(audioCtx, 'sfx'));
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch {
    // ignore audio errors
  }
}

export function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'triangle',
  vol = 0.08,
  slideTo: number | null = null,
  delay = 0
): void {
  if (covered || away() || !level('sfx')) return;
  try {
    ensureAudio();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    }
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audioBus(audioCtx, 'sfx'));
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // ignore audio errors
  }
}

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

// ===== STUDIO-SYNTHESIZED WAV SFX BUFFER ENGINE (ZERO-LATENCY POLYPHONIC) =====
export type SfxSampleKey =
  | 'land_unit'
  | 'land_crash'
  | 'land_star'
  | 'land_ice'
  | 'land_bomb'
  | 'land_armor'
  | 'skill_striker'
  | 'skill_vanguard'
  | 'skill_frost'
  | 'skill_cleric'
  | 'atk_striker'
  | 'atk_vanguard'
  | 'atk_frost'
  | 'atk_cleric'
  | 'fx_heal'
  | 'fx_shield'
  | 'fx_freeze'
  | 'fx_gold'
  | 'farm_seed' | 'farm_sweep' | 'farm_pluck' | 'farm_giant' | 'farm_sell' | 'farm_pat' | 'farm_cast' | 'farm_catch'
  | 'fx_crit_buff'
  | 'fx_skill_charge'
  | 'fx_burst'
  | 'boss_enrage'
  | 'boss_heal'
  | 'boss_shield'
  | 'boss_hazard'
  | 'fx_bomb_defuse'
  | 'splat_light'
  | 'splat_heavy'
  | 'cry_reindeer'
  | 'cry_cookie'
  | 'cry_elf_girl'
  | 'cry_princess'
  | 'cry_bear'
  | 'cry_slime'
  | 'cry_penguin'
  | 'cry_owl'
  | 'cry_fox'
  | 'cry_fairy'
  | 'cry_wood'
  | 'cry_imp'
  | 'cry_heavy_man'
  | 'atk_archer'
  | 'atk_scythe'
  | 'skill_archer'
  | 'skill_scythe'
  | 'fx_windup'
  | 'fx_crit'
  | 'boss_hit'
  | 'fx_boom'
  | 'fx_clear'
  | 'fx_shatter'
  | 'fx_armor_break'
  | 'fx_hurt_heavy'
  | 'ui_click'
  | 'fx_win'
  | 'fx_lose'
  | 'fx_drop' | 'fx_anvil' | 'fx_crunch' | 'fx_fuse' | 'fx_heart' | 'fx_orb' | 'fx_hit' | 'fx_gale' | 'fx_polar'
  | 'fx_ready' | 'fx_fight' | 'fx_craft' | 'fx_fail' | 'fx_deny' | 'ui_spin';

const ALL_SFX_KEYS: SfxSampleKey[] = [
  'land_unit', 'land_crash', 'land_star', 'land_ice', 'land_bomb', 'land_armor',
  'skill_striker', 'skill_vanguard', 'skill_frost', 'skill_cleric',
  'atk_striker', 'atk_vanguard', 'atk_frost', 'atk_cleric',
  'fx_heal', 'fx_shield', 'fx_freeze', 'fx_gold', 'fx_crit_buff', 'fx_skill_charge', 'fx_burst',
  'boss_enrage', 'boss_heal', 'boss_shield', 'boss_hazard', 'fx_bomb_defuse',
  'splat_light', 'splat_heavy',
  'cry_reindeer', 'cry_cookie', 'cry_elf_girl', 'cry_princess', 'cry_bear',
  'cry_slime', 'cry_penguin', 'cry_owl', 'cry_fox', 'cry_fairy',
  'cry_wood', 'cry_imp', 'cry_heavy_man',
  // PixelLab-generated combat pack (PATCH 21)
  'atk_archer', 'atk_scythe', 'skill_archer', 'skill_scythe',
  'fx_windup', 'fx_crit', 'boss_hit', 'fx_boom', 'fx_clear', 'fx_shatter', 'fx_armor_break', 'fx_hurt_heavy', 'ui_click',
  // PATCH 24: PixelLab win/lose jingles
  'fx_win', 'fx_lose',
  // PATCH 248: the owner's picks (tools/sound/build.py cuts them to the length of their animations)
  'fx_drop', 'fx_anvil', 'fx_crunch', 'fx_fuse', 'fx_heart', 'fx_orb', 'fx_hit', 'fx_gale', 'fx_polar',
  'fx_ready', 'fx_fight', 'fx_craft', 'fx_fail', 'fx_deny', 'ui_spin',
  'farm_seed', 'farm_sweep', 'farm_pluck', 'farm_giant', 'farm_sell', 'farm_pat', 'farm_cast', 'farm_catch'
];

/** Seconds skipped at the start of an impact sample so its loudest moment lands on the hit frame. */
const SAMPLE_LEAD: Partial<Record<SfxSampleKey, number>> = {
  fx_crit: 0.22, boss_hit: 0.16, fx_boom: 0.3, fx_hurt_heavy: 0.2
};

const sfxBuffers = new Map<SfxSampleKey, AudioBuffer>();
const sfxLoading = new Map<SfxSampleKey, Promise<AudioBuffer | null>>();
let sfxPackStarted = false;
let lastLandPlayMs = 0;
let lastSplatPlayMs = 0;
let lastCrunchMs = 0, lastOrbMs = 0, orbStep = 0;

async function loadSfxBuffer(key: SfxSampleKey): Promise<AudioBuffer | null> {
  const existing = sfxBuffers.get(key);
  if (existing) return existing;
  const inflight = sfxLoading.get(key);
  if (inflight) return inflight;

  const p = (async () => {
    try {
      ensureAudio();
      if (!audioCtx) return null;
      const url = `${import.meta.env.BASE_URL}audio/sfx/${key}.wav`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const buf = await audioCtx.decodeAudioData(arr);
      sfxBuffers.set(key, buf);
      return buf;
    } catch {
      return null;
    }
  })();

  sfxLoading.set(key, p);
  return p;
}

export function preloadSfxPack(): Promise<void> {
  sfxPackStarted = true;
  return Promise.all(ALL_SFX_KEYS.map(k => loadSfxBuffer(k))).then(() => undefined);
}

/** Shapes a sample to an animation. All in seconds. */
export interface Fit {
  /** Starts after this long. */
  at?: number;
  /** Starts this far inside the sample. */
  from?: number;
  /** Sounds this long (cut with a soft end, or repeated when `loop`). */
  dur?: number;
  loop?: boolean;
  rise?: number;
  fall?: number;
}
/** Runs `play` and returns a way to silence everything it started, even sounds that are still to come. */
let voices: GainNode[] | null = null;
export function trackVoices(play: () => void): () => void {
  const mine: GainNode[] = voices = [];
  try { play(); } finally { voices = null; }
  return () => { for (const g of mine) { const now = g.context.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.02); } };
}
export function playFit(key: SfxSampleKey, vol = 0.55, rate = 1, fit: Fit = {}, fallback?: () => void): void {
  if (covered || away() || !level('sfx')) return;
  try {
    ensureAudio();
    if (!audioCtx) return;
    if (!sfxPackStarted) void preloadSfxPack();
    const buf = sfxBuffers.get(key);
    if (!buf) {
      void loadSfxBuffer(key);
      fallback?.();
      return;
    }
    const src = audioCtx.createBufferSource(), gain = audioCtx.createGain(), g = gain.gain;
    const speed = Math.max(0.5, Math.min(2, rate)), from = fit.loop ? (fit.from ?? 0) % buf.duration : Math.min(buf.duration * 0.8, Math.max(0, fit.from ?? 0));
    const rest = (buf.duration - from) / speed, len = Math.max(0.03, fit.loop ? fit.dur ?? rest : Math.min(fit.dur ?? rest, rest));
    const v = Math.max(0.01, Math.min(1, vol)), t0 = audioCtx.currentTime + Math.max(0, fit.at ?? 0);
    const cut = fit.loop || len < rest - 0.01, fall = Math.min(len * 0.9, fit.fall ?? (cut ? 0.06 : 0)), rise = Math.min(len - fall, fit.rise ?? 0);
    src.buffer = buf;
    src.playbackRate.value = speed;
    src.loop = !!fit.loop;
    g.setValueAtTime(rise > 0 ? 0.0001 : v, t0);
    if (rise > 0) g.linearRampToValueAtTime(v, t0 + rise);
    if (fall > 0) {
      g.setValueAtTime(v, t0 + len - fall);
      g.exponentialRampToValueAtTime(0.001, t0 + len); // eases out
    }
    src.connect(gain);
    gain.connect(audioBus(audioCtx, 'sfx'));
    voices?.push(gain);
    src.start(t0, from);
    if (cut) src.stop(t0 + len + 0.01);
  } catch {
    fallback?.();
  }
}
function playSfxSample(key: SfxSampleKey, vol = 0.55, rate = 1, fallback?: () => void): void {
  playFit(key, vol, rate, { from: SAMPLE_LEAD[key] }, fallback);
}

/** Where each longer sample is loudest (seconds): the moment that belongs on the hit. */
export const PEAK_AT: Partial<Record<SfxSampleKey, number>> = {
  atk_striker: 0.2, atk_vanguard: 0.3, atk_frost: 0.27, atk_cleric: 0.24, atk_archer: 0.22, atk_scythe: 0.3,
  skill_striker: 0.3, skill_vanguard: 0.07, skill_frost: 0.75, skill_cleric: 0.3, skill_archer: 0.5, skill_scythe: 0.6,
  fx_shield: 0.2, fx_heal: 0.3, fx_crit: 0.28, fx_boom: 0.32, fx_skill_charge: 0.55, fx_windup: 0.4, fx_gold: 0.24
};
/** Plays a sample so that its loudest moment comes `inSec` from now; what would lie in the past is skipped. */
export function playPeak(key: SfxSampleKey, inSec: number, vol = 0.55, rate = 1, fit: Fit = {}, fallback?: () => void): void {
  const lead = (PEAK_AT[key] ?? 0) / rate, at = inSec - lead;
  playFit(key, vol, rate, { rise: at < 0 ? 0.012 : 0, ...fit, at: Math.max(0, at), from: Math.max(0, -at) * rate }, fallback);
}
/** Seconds between playing a sound and hearing it: things that beat with the picture start that much earlier. */
export function soundLag(): number {
  const c = audioCtx as (AudioContext & { outputLatency?: number }) | null;
  return Math.max(0, Math.min(0.15, c?.outputLatency || c?.baseLatency || 0));
}

export type BlockLandKind = 'unit' | 'crash' | 'star_bomb' | 'ice' | 'bomb' | 'armor';
export type HeroClassKey = 'striker' | 'vanguard' | 'frost' | 'cleric' | 'archer' | 'scythe';
export type UnitSkillKey = 'gold' | 'heal' | 'crit' | 'freeze' | 'shield' | 'skill' | 'burst';

export type FarmSound = 'seed' | 'sweep' | 'pluck' | 'giant' | 'sell' | 'pat' | 'cast' | 'catch';
let farmRun = 0, farmLast = { kind: '' as FarmSound | '', at: 0 };
export const SFX = {
  click: () => {
    playSfxSample('ui_click', 0.38, 0.96 + Math.random() * 0.08, () => {
      tone(660, 0.045, 'sine', 0.07, 880);
      tone(1320, 0.03, 'triangle', 0.035, 1560);
    });
  },
  /* PATCH 277: menus say what happened. All of these are samples the game already had, cut short. */
  /** A window or a building opens ... */
  open: () => { SFX.click(); playFit('ui_spin', 0.24, 1.2, { from: 0.1, dur: 0.24, fall: 0.16 }); },
  /** ... and closes: the same move, lower and shorter. */
  close: () => { SFX.click(); playFit('ui_spin', 0.18, 0.85, { from: 0.12, dur: 0.18, fall: 0.13 }); },
  /** Money leaves the purse (one short clink) ... */
  pay: () => { playFit('fx_gold', 0.3, 0.88, { dur: 0.24, fall: 0.14 }, () => tone(880, 0.12, 'triangle', 0.06, 660)); },
  /** ... or comes in: brighter, and longer for a big sale. */
  coins: (many = false) => { playFit('fx_gold', many ? 0.46 : 0.36, many ? 1 : 1.12, many ? {} : { dur: 0.42, fall: 0.2 }, () => tone(880, 0.14, 'triangle', 0.07, 1320)); },
  /** Something is put on: steel rings, a coat falls heavily, a hat hardly makes a sound. */
  wear: (slot: 'head' | 'outfit' | 'weapon') => {
    if (slot === 'weapon') { playFit('land_armor', 0.3, 1.25); playFit('fx_crit_buff', 0.26, 1.45, { at: 0.05, dur: 0.4, fall: 0.25 }); }
    else playFit(slot === 'outfit' ? 'land_armor' : 'land_unit', slot === 'outfit' ? 0.44 : 0.34, slot === 'outfit' ? 0.9 : 0.8);
  },
  /** A skill, a rune or the ULT grows. */
  learn: () => { playSfxSample('fx_skill_charge', 0.46, 1.06, () => SFX.craftSynth()); },
  /** PATCH 288: the farm's own voices. The same one again within 0.9 s climbs a little higher. */
  farm: (kind: FarmSound) => {
    const t = performance.now();
    farmRun = kind === farmLast.kind && t - farmLast.at < 900 ? Math.min(farmRun + 1, 6) : 0;
    farmLast = { kind, at: t };
    playFit(`farm_${kind}`, kind === 'giant' || kind === 'catch' ? 0.6 : 0.5, 1 + farmRun * 0.06);
  },
  /** A quest goes into the log: one firm tap. */
  note: () => { playFit('fx_drop', 0.4, 0.8); },
  drop: () => {
    playSfxSample('fx_drop', 0.5, 0.96 + Math.random() * 0.08, () => tone(360, 0.085, 'sine', 0.085, 185));
  },
  land: (kind: BlockLandKind = 'unit', intensity = 0.85) => {
    // Soft throttle (32ms) so cascading blocks make a crisp rhythmic clack-clack instead of clipping
    const now = performance.now();
    if (now - lastLandPlayMs < 32 && kind === 'unit') return;
    lastLandPlayMs = now;

    const map: Record<BlockLandKind, SfxSampleKey> = {
      unit: 'land_unit',
      crash: 'land_crash',
      star_bomb: 'land_star',
      ice: 'land_ice',
      bomb: 'land_bomb',
      armor: 'land_armor'
    };
    const key = map[kind] || 'land_unit';
    const clamped = Math.max(0.45, Math.min(1.0, intensity));
    const jitter = 0.94 + Math.random() * 0.12;
    const vol = (kind === 'unit' ? 0.56 : 0.64) * (0.72 + clamped * 0.28);
    playSfxSample(key, vol, jitter * (0.94 + clamped * 0.1), () => {
      // Audible mid-frequency wooden/ceramic thud fallback (clearly heard on phone & laptop speakers)
      tone(240, 0.085, 'sine', 0.16, 85);
      tone(520, 0.045, 'triangle', 0.11, 260);
      noiseBurst(0.04, 0.08, 1200, 'bandpass');
    });
  },
  /** The class's own weapon. `inMs` = when the blow lands: the sample's loudest moment is put exactly there. */
  classAttack: (classId: HeroClassKey, hitIdx = 1, inMs?: number, vol = 0.64) => {
    const key = `atk_${classId}` as SfxSampleKey;
    const pitch = 0.95 + Math.min(hitIdx - 1, 4) * 0.065 + (Math.random() * 0.04 - 0.02);
    if (inMs === undefined) playSfxSample(key, vol, pitch, () => SFX.hit(hitIdx));
    else playPeak(key, inMs / 1000, vol, pitch, {}, () => SFX.hit(hitIdx));
  },
  /** A strike on the map: the swing leads into the blow; when nothing is there, only the swing is heard. */
  mapStrike: (classId: HeroClassKey, impactMs: number, lands: boolean) => {
    const at = impactMs / 1000, key = `atk_${classId}` as SfxSampleKey, lead = PEAK_AT[key] ?? 0.2;
    playPeak(key, at, lands ? 0.62 : 0.5, 0.97 + Math.random() * 0.06, lands ? {} : { dur: Math.min(at, lead) + 0.05, fall: 0.12 });
    if (!lands) return;
    // what the weapon leaves in the enemy: steel, a stone-hard shield, ice, light, an arrowhead, cold steel
    switch (classId) {
      case 'vanguard': playFit('fx_hit', 0.62, 0.94, { at }); break;
      case 'striker': playPeak('fx_crit', at, 0.36, 1.12); playFit('fx_hit', 0.24, 1.15, { at }); break;
      case 'scythe': playFit('fx_shatter', 0.2, 0.78, { at, dur: 0.4, fall: 0.25 }); playFit('fx_hit', 0.24, 1.05, { at }); break;
      case 'frost': playFit('fx_shatter', 0.46, 1, { at }); break;
      case 'cleric': playFit('fx_orb', 0.4, 1.1, { at, from: 0.08, dur: 0.6, fall: 0.35 }); playFit('fx_hit', 0.2, 1.2, { at }); break;
      case 'archer': playFit('fx_hit', 0.36, 1.4, { at }); break;
    }
  },
  unitSkill: (effect: UnitSkillKey) => {
    const map: Record<UnitSkillKey, SfxSampleKey> = {
      gold: 'fx_gold',
      heal: 'fx_heal',
      crit: 'fx_crit_buff',
      freeze: 'fx_freeze',
      shield: 'fx_shield',
      skill: 'fx_skill_charge',
      burst: 'fx_burst'
    };
    const key = map[effect];
    const jitter = 0.97 + Math.random() * 0.06;
    playSfxSample(key, 0.52, jitter, () => {
      SFX.orbArrive();
    });
  },
  heal: () => {
    playSfxSample('fx_heal', 0.58, 1.0, () => {
      tone(587.33, 0.16, 'triangle', 0.09, 880);
      tone(880, 0.22, 'sine', 0.08, 1174.66, 0.07);
    });
  },
  shield: () => {
    playSfxSample('fx_shield', 0.58, 1.0, () => {
      tone(330, 0.14, 'triangle', 0.09, 660);
      tone(660, 0.22, 'sine', 0.08, 990, 0.05);
    });
  },
  bossEnrage: () => {
    playSfxSample('boss_enrage', 0.74, 1.0, () => {
      tone(110, 0.42, 'sawtooth', 0.14, 220);
      SFX.boom();
    });
  },
  bossHeal: () => {
    playSfxSample('boss_heal', 0.58, 1.0, () => {
      tone(311, 0.22, 'triangle', 0.09, 466);
      tone(466, 0.26, 'sine', 0.08, 622, 0.08);
    });
  },
  bossShield: () => {
    playSfxSample('boss_shield', 0.62, 1.0, () => {
      tone(160, 0.2, 'sine', 0.15, 70);
      tone(320, 0.24, 'triangle', 0.1, 440, 0.04);
    });
  },
  bossHazard: () => {
    playSfxSample('boss_hazard', 0.62, 1.0, () => {
      tone(480, 0.28, 'sawtooth', 0.08, 140);
      noiseBurst(0.22, 0.11, 1800, 'bandpass');
    });
  },
  bombDefuse: () => {
    playSfxSample('fx_bomb_defuse', 0.60, 1.0, () => {
      tone(520, 0.16, 'triangle', 0.1, 1280);
      noiseBurst(0.14, 0.09, 2600, 'highpass', 0.04);
    });
  },
  splat: (intensity = 2) => {
    const now = performance.now();
    if (now - lastSplatPlayMs < 130) return;
    lastSplatPlayMs = now;
    const isHeavy = intensity >= 3;
    const key: SfxSampleKey = isHeavy ? 'splat_heavy' : 'splat_light';
    const vol = isHeavy ? 0.64 : 0.50;
    const jitter = 0.92 + Math.random() * 0.16;
    playSfxSample(key, vol, jitter, () => {
      noiseBurst(0.14, 0.11, 1100, 'bandpass');
      tone(220, 0.09, 'sine', 0.12, 65);
    });
  },
  unitCry: (unitId: string) => {
    // All 20 unique units mapped to bespoke burst/creature cries with individual pitch character!
    const map: Record<string, [SfxSampleKey, number]> = {
      stag_knight:    ['cry_reindeer', 1.00],  // กวางเรนเดียร์ร้องก้อง + เขาแตก!
      ginger_scout:   ['cry_cookie', 1.00],    // คุกกี้กร๊อบแกร๊บแตกกระจาย
      candy_rogue:    ['cry_cookie', 1.18],    // ลูกกวาดแตกกรุบ + เสียงใส
      elf_barista:    ['cry_elf_girl', 1.04],  // เอลฟ์บาริสต้าร้องน่ารัก
      mrs_claus:      ['cry_elf_girl', 0.88],  // คุณนายซานต้าเสียงอบอุ่น
      snow_princess:  ['cry_princess', 1.00],  // เจ้าหญิงหิมะร้องใส + ผลึกน้ำแข็ง
      star_angel:     ['cry_princess', 1.16],  // นางฟ้าดาวเหนือเสียงโซปราโนสว่าง
      polar_guardian: ['cry_bear', 0.96],      // หมีขาวคำรามทุ้ม
      yeti_cub:       ['cry_bear', 1.24],      // ลูกเยติร้องทุ้มปนน่ารัก
      cocoa_slime:    ['cry_slime', 1.00],     // สไลม์โกโก้ บลุ๊บ-แผละ!
      penguin_mage:   ['cry_penguin', 1.00],   // เพนกวิน แคว้ก-แคว้ก!
      winter_owl:     ['cry_owl', 1.00],       // นกฮูก ฮู่ว์-ฮู่ว์!
      ice_fox:        ['cry_fox', 1.00],       // จิ้งจอกเก้าหาง กิ๊ง-ยิป!
      bell_fairy:     ['cry_fairy', 1.05],     // ภูตกระดิ่งทอง คิก-กริ๊ง!
      pine_spirit:    ['cry_fairy', 0.86],     // ภูตต้นสนหิมะกังวาน
      nutcracker:     ['cry_wood', 1.00],      // นัทแครกเกอร์ไม้ลั่น+แตรของเล่น
      krampus_imp:    ['cry_imp', 1.00],       // อิมพ์แครมปัส กีกี๊-ฮิ่!
      santa_brawler:  ['cry_heavy_man', 1.00], // ซานต้าสายกล้าม โฮ่-ฮ่าห์!
      snowman_king:   ['cry_heavy_man', 0.88], // ราชาตุ๊กตาหิมะทุ้มกังวาน
      crystal_golem:  ['cry_heavy_man', 0.74]  // โกเลมผลึกน้ำแข็งทุ้มหนัก
    };
    const [key, baseRate] = map[unitId] || ['cry_reindeer', 1.0];
    const jitter = 0.96 + Math.random() * 0.08;
    playSfxSample(key, 0.56, baseRate * jitter, () => {
      tone(420, 0.12, 'triangle', 0.08, 220);
    });
  },
  /** The next hero comes round: one soft swish that thins out as the slide comes to rest. */
  carouselSpin: () => {
    playSfxSample('ui_spin', 0.3, 0.97 + Math.random() * 0.06, () => noiseBurst(0.11, 0.045, 2400, 'bandpass'));
  },
  /** Power reaches the hero's plate; several in a row climb a scale. */
  orbArrive: (step?: number) => {
    const now = performance.now(), gap = now - lastOrbMs;
    if (step === undefined && gap < 45) return;
    orbStep = step ?? (gap < 900 ? Math.min(8, orbStep + 1) : 0);
    lastOrbMs = now;
    playSfxSample('fx_orb', 0.34, 1 + orbStep * 0.06, () => tone(660 + orbStep * 60, 0.09, 'sine', 0.055, 880 + orbStep * 60));
  },
  windup: () => {
    playSfxSample('fx_windup', 0.34, 1.0, () => {
      tone(180, 0.18, 'triangle', 0.06, 460);
      noiseBurst(0.16, 0.045, 2200, 'bandpass');
    });
  },
  /** Merged Power Block heartbeat: lub and dub sit exactly on the block's own beat (HEART_DUB in physics.ts). */
  heartbeat: () => {
    playSfxSample('fx_heart', 0.46, 1, () => { tone(72, 0.13, 'sine', 0.085, 44); tone(64, 0.11, 'sine', 0.055, 42, 0.24); });
  },
  /** The smith's hammer on the anvil: rings clear, a little higher with every blow; a failed piece answers low and short. */
  anvil: (step = 0, bad = false) => {
    playFit('fx_anvil', bad ? 0.5 : 0.46 + step * 0.05, bad ? 0.66 : 1 + step * 0.06, bad ? { dur: 0.3, fall: 0.2 } : {}, () => SFX.crunch(step));
  },
  /** One hard block giving way (skill block-breaks, one per block): pitch climbs with the chain, quick rolls stay crisp. */
  crunch: (step = 0) => {
    const now = performance.now(), roll = now - lastCrunchMs < 130;
    lastCrunchMs = now;
    playFit('fx_crunch', roll ? 0.44 : 0.5, 0.92 + Math.min(step, 10) * 0.05, roll ? { dur: 0.2, fall: 0.09 } : {}, () => {
      tone(200 + step * 20, 0.07, 'square', 0.07, 70);
      noiseBurst(0.05, 0.1, 1500 + step * 150, 'bandpass');
    });
  },
  /** Big rock tears loose or crumbles: the same stone, deep and slow. */
  rock: (step = 0, vol = 0.46) => {
    playFit('fx_crunch', vol, 0.66 + Math.min(step, 6) * 0.05, {}, () => SFX.boomSynth());
  },
  /** One gust of the Blizzard: swells for a third of a second until its wall of snow breaks over the enemy, then sinks. */
  gale: (step = 0) => {
    playFit('fx_gale', 0.44 + step * 0.08, 1 + step * 0.05, { from: step * 0.55, dur: 0.95, loop: true, rise: 0.33, fall: 0.55 }, () => noiseBurst(0.5, 0.06, 620, 'bandpass'));
  },
  /** Frost creeping over something: quiet crackle, starts after `at` ms. */
  frost: (at: number, ms: number) => {
    playFit('fx_freeze', 0.3, 0.88, { at: at / 1000, dur: ms / 1000, rise: 0.3, fall: 0.35 });
  },
  /** Wind that lasts exactly as long as the thing it carries. */
  wind: (ms: number, vol = 0.3, rate = 1, rise = 0.25, fall = 0.4) => {
    const d = ms / 1000;
    playFit('fx_gale', vol, rate, { dur: d, loop: true, rise: rise * d, fall: fall * d });
  },
  /** Polar Night (3 s): glass swells until the light falls at 1.2 s, then rings on while the sky clears. */
  polar: () => {
    playSfxSample('fx_polar', 0.66, 1, () => [392, 587, 740, 880, 1175].forEach((f, i) => tone(f, 0.75, 'sine', 0.045, f * 1.004, i * 0.16)));
  },
  iceShatter: (step = 0, vol = 0.42) => {
    playSfxSample('fx_shatter', vol, 0.92 + Math.min(step, 8) * 0.06, () => noiseBurst(0.085, 0.11, 4200 + step * 200, 'highpass'));
  },
  /** A group breaks: the block it starts in. Pitch climbs with the combo. */
  merge: (tier: number, combo: number) => {
    playSfxSample('fx_clear', Math.min(0.66, 0.5 + tier * 0.025), Math.min(1.6, 0.96 + (combo - 1) * 0.08), () => {
      noiseBurst(0.11, 0.09, 3800, 'highpass');
      tone(PENTATONIC[Math.min(PENTATONIC.length - 1, combo)], 0.2, 'triangle', 0.1, null, 0.015);
    });
  },
  /** ... and every ring the break runs through after it: short, one step higher each time. */
  ring: (i: number, combo: number) => {
    playFit('fx_clear', 0.36, Math.min(1.9, 0.96 + (combo - 1) * 0.08 + i * 0.09), { dur: 0.14, fall: 0.08 });
  },
  boom: (weight = 1) => {
    if (weight < 0.05) return;
    playSfxSample('fx_boom', 0.6 * weight, (weight < 1 ? 1.08 : 0.95) + Math.random() * 0.1, () => SFX.boomSynth());
  },
  boomSynth: () => {
    tone(125, 0.34, 'sine', 0.18, 34); // Heavy 808 sub drop
    tone(220, 0.22, 'sawtooth', 0.07, 55);
    noiseBurst(0.28, 0.13, 620, 'lowpass');
    noiseBurst(0.18, 0.07, 2400, 'highpass', 0.02);
    tone(587, 0.22, 'triangle', 0.06, 880, 0.04);
  },
  /** A dull blow against a body. */
  hit: (n: number) => {
    playSfxSample('fx_hit', 0.55, 0.92 + n * 0.05, () => { tone(165 + n * 24, 0.13, 'sine', 0.15, 48); noiseBurst(0.09, 0.11, 1800 + n * 250, 'bandpass'); });
  },
  /** Super flash: a blade catches the light, right before a move comes out (the star is widest at 0.15 s). */
  ching: (foe = false) => {
    playPeak('fx_orb', 0.15, foe ? 0.3 : 0.42, foe ? 0.92 : 1.36, { dur: 0.55 });
    playPeak('fx_crit_buff', 0.15, foe ? 0.2 : 0.26, foe ? 0.9 : 1.5, { dur: 0.4 });
  },
  crit: () => {
    playSfxSample('fx_crit', 0.62, 1.0);
    // golden chime on top of the sampled impact
    tone(130, 0.32, 'sine', 0.12, 32);
    tone(784, 0.16, 'triangle', 0.1, 1046.5, 0.02);
    tone(1046.5, 0.22, 'sine', 0.09, 1567.98, 0.07);
    tone(1567.98, 0.28, 'sine', 0.065, 2093, 0.13);
  },
  /** Two fighters roll about in the dust somewhere near (`near` 0..1). */
  scuffle: (near: number) => { playFit('fx_hit', 0.2 * near, 0.8 + Math.random() * 0.5, { dur: 0.3, fall: 0.15 }); },
  bossHit: () => {
    playSfxSample('boss_hit', 0.62, 0.94 + Math.random() * 0.12, () => {
      tone(110, 0.32, 'sine', 0.2, 30);
      tone(160, 0.22, 'sawtooth', 0.09, 48);
      noiseBurst(0.24, 0.14, 480, 'lowpass');
    });
  },
  hurtHeavy: () => {
    playSfxSample('fx_hurt_heavy', 0.7, 0.95, () => SFX.boomSynth());
  },
  armorBreak: () => {
    // Dramatic metallic plate SHATTER + power drop!
    playSfxSample('fx_armor_break', 0.7, 1.0);
    noiseBurst(0.26, 0.08, 3600, 'highpass');
    noiseBurst(0.22, 0.12, 1100, 'bandpass', 0.04);
    tone(880, 0.12, 'sawtooth', 0.075, 220);
    tone(145, 0.36, 'sine', 0.2, 36, 0.05);
    tone(523.25, 0.26, 'triangle', 0.08, 261.63, 0.09);
  },
  craft: () => {
    playSfxSample('fx_craft', 0.6, 1, () => SFX.craftSynth());
  },
  craftSynth: () => {
    tone(1046.5, 0.09, 'sine', 0.08, 1174.66);
    tone(659.25, 0.14, 'triangle', 0.085, null, 0.07);
    tone(783.99, 0.16, 'triangle', 0.09, null, 0.14);
    tone(1046.5, 0.24, 'sine', 0.1, null, 0.21);
  },
  /** Battle won: PixelLab fanfare (falls back to the short chime). */
  victory: () => {
    playSfxSample('fx_win', 0.6, 1.0, () => SFX.win());
  },
  /** Battle lost: PixelLab sting (falls back to the short descending chime). */
  defeat: () => {
    playSfxSample('fx_lose', 0.6, 1.0, () => SFX.lose());
  },
  /** Short success chime used by UI (purchases, upgrades). */
  win: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, 0.24, 'triangle', 0.1, null, i * 0.105);
      tone(f * 1.5, 0.2, 'sine', 0.045, null, i * 0.105 + 0.02);
    });
  },
  /** One line of the victory reward lands: a soft bell that climbs. */
  payTick: (step = 0) => { playFit('fx_orb', 0.13, 1 + Math.min(step, 8) * 0.07, { dur: 0.4 }); },
  /** It did not work: the last note is held and lets go slowly. */
  lose: () => {
    playSfxSample('fx_fail', 0.55, 1, () => SFX.loseSynth());
  },
  /** Not possible right now (a full column, a name that is taken): the first note only, it can come many times. */
  deny: () => {
    playSfxSample('fx_deny', 0.5, 1, () => tone(311, 0.2, 'triangle', 0.09, 262));
  },
  loseSynth: () => {
    [392.0, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, 0.26, 'triangle', 0.09, f * 0.96, i * 0.14));
  },
  /** Blocks melt into a bigger one: higher for every step it grows. */
  fuse: (mult = 2, isPower = false) => {
    const up = Math.min(5, Math.max(0, mult - 2));
    playSfxSample('fx_fuse', isPower ? 0.62 : 0.5, 1 + up * 0.07, () => tone(230 * (1 + up * 0.11), 0.09, 'sine', 0.14, 560));
  },
  /** One heavy drum, then a roll that comes closer and faster until FIGHT!! falls (1.8 s, battleController.ts). */
  ready: () => {
    playSfxSample('fx_ready', 0.72, 1, () => { tone(440, 0.14, 'triangle', 0.09, 523.25); tone(587.33, 0.18, 'triangle', 0.09, 659.25, 0.12); });
  },
  fight: () => {
    playSfxSample('fx_fight', 0.8, 1, () => { tone(110, 0.34, 'sine', 0.22, 36); noiseBurst(0.18, 0.13, 2400, 'bandpass'); });
  }
};

// ===== COZY WESTERN FANTASY WINTER WALTZ (Music-Box + Celtic Harp + Warm Pad) =====
// Pure Final Fantasy / Ghibli / Stardew Winter Town harmony (Fmaj7 -> G6 -> Em7 -> Am7 -> Dm9 -> G7 -> Cmaj9)
// Zero pentatonic/Eastern scale intervals!
interface WaltzBar {
  bass: number;
  arp: [number, number, number, number, number, number];
  melody: [number, number, number];
}

const COZY_WALTZ_BARS: WaltzBar[] = [
  // Bar 1: Cmaj7
  { bass: 130.81, arp: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63], melody: [659.25, 0, 783.99] },
  // Bar 2: G/B
  { bass: 123.47, arp: [246.94, 293.66, 392.0, 493.88, 392.0, 293.66], melody: [739.99, 659.25, 587.33] },
  // Bar 3: Am9
  { bass: 110.0,  arp: [220.0, 261.63, 329.63, 493.88, 329.63, 261.63], melody: [523.25, 0, 587.33] },
  // Bar 4: Em7
  { bass: 164.81, arp: [246.94, 293.66, 329.63, 392.0, 329.63, 293.66], melody: [659.25, 587.33, 493.88] },
  // Bar 5: Fmaj7 (Lydian sparkle!)
  { bass: 174.61, arp: [261.63, 329.63, 349.23, 440.0, 349.23, 329.63], melody: [523.25, 659.25, 587.33] },
  // Bar 6: C/E
  { bass: 164.81, arp: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63], melody: [523.25, 0, 493.88] },
  // Bar 7: Dm9
  { bass: 146.83, arp: [220.0, 261.63, 293.66, 329.63, 293.66, 261.63], melody: [440.0, 523.25, 587.33] },
  // Bar 8: G7sus4 -> G7
  { bass: 196.0,  arp: [246.94, 293.66, 349.23, 392.0, 349.23, 293.66], melody: [587.33, 493.88, 392.0] }
];

let cozyBgmTimer: ReturnType<typeof setInterval> | null = null;
let cozyStep = 0;

function startCozyFantasyBgm(): void {
  if (save.muted || cozyBgmTimer !== null) return;
  cozyStep = 0;
  // Gentle 3/4 winter music-box waltz (6 eighth-notes per bar, 275ms per eighth)
  cozyBgmTimer = setInterval(() => {
    if (save.muted || currentBgmTrack !== 'main') {
      stopCozyFantasyBgm();
      return;
    }
    if (!audioCtx || audioCtx.state !== 'running') return;
    const bar = COZY_WALTZ_BARS[Math.floor(cozyStep / 6) % COZY_WALTZ_BARS.length];
    const beat = cozyStep % 6;

    // Warm resonant cello/harp bass on beat 1
    if (beat === 0) {
      tone(bar.bass, 1.35, 'sine', 0.048);
      tone(bar.bass * 2, 0.9, 'triangle', 0.022);
    }
    // Delicate Celtic harp arpeggio on every eighth note
    const harpFreq = bar.arp[beat];
    tone(harpFreq, 0.55, 'triangle', 0.024);

    // Shimmering celesta / snow music-box melody on beats 1, 3, 5
    if (beat % 2 === 0) {
      const melFreq = bar.melody[beat / 2];
      if (melFreq > 0) {
        tone(melFreq, 0.72, 'sine', 0.036);
        tone(melFreq * 2, 0.35, 'sine', 0.012, null, 0.01); // Music-box sparkle overtone
      }
    }
    cozyStep++;
  }, 275);
}

function stopCozyFantasyBgm(): void {
  if (cozyBgmTimer) {
    clearInterval(cozyBgmTimer);
    cozyBgmTimer = null;
  }
}

// ===== JOYFUL COZY JRPG VICTORY FANFARE BGM (Celebratory Brass + Sleigh Bell + Harp) =====
const VICTORY_BARS: { bass: number; chord: [number, number, number]; mel: [number, number, number, number] }[] = [
  // Bar 1: C major triumphant fanfare
  { bass: 130.81, chord: [261.63, 329.63, 392.0], mel: [523.25, 659.25, 783.99, 1046.5] },
  // Bar 2: F major warm lift
  { bass: 174.61, chord: [349.23, 440.0, 523.25], mel: [880.0, 0, 783.99, 698.46] },
  // Bar 3: G7 heroic stride
  { bass: 196.0, chord: [392.0, 493.88, 587.33], mel: [783.99, 880.0, 987.77, 783.99] },
  // Bar 4: C major sparkling resolution
  { bass: 130.81, chord: [261.63, 329.63, 392.0], mel: [1046.5, 0, 783.99, 1046.5] }
];

let victoryBgmTimer: ReturnType<typeof setInterval> | null = null;
let victoryStep = 0;

function startVictoryBgm(): void {
  if (save.muted || victoryBgmTimer !== null) return;
  victoryStep = 0;
  // Bright 4/4 celebratory march (215ms per eighth-note beat)
  victoryBgmTimer = setInterval(() => {
    if (save.muted || currentBgmTrack !== 'victory') {
      stopVictoryBgm();
      return;
    }
    if (!audioCtx || audioCtx.state !== 'running') return;
    const bar = VICTORY_BARS[Math.floor(victoryStep / 8) % VICTORY_BARS.length];
    const beat = victoryStep % 8;

    // Bouncy bass on beats 0 and 4
    if (beat === 0 || beat === 4) {
      tone(beat === 0 ? bar.bass : bar.bass * 1.5, 0.38, 'triangle', 0.055);
    }
    // Festive harp chord shimmer on off-beats
    if (beat % 2 === 1) {
      const ch = bar.chord[(beat - 1) / 2 % 3];
      tone(ch, 0.28, 'sine', 0.025);
    }
    // Triumphant brass/bell melody on quarter beats (0, 2, 4, 6)
    if (beat % 2 === 0) {
      const m = bar.mel[beat / 2];
      if (m > 0) {
        tone(m, 0.36, 'triangle', 0.048);
        tone(m * 2, 0.22, 'sine', 0.016, null, 0.01); // celebratory bell sparkle
      }
    }
    victoryStep++;
  }, 215);
}

function stopVictoryBgm(): void {
  if (victoryBgmTimer) {
    clearInterval(victoryBgmTimer);
    victoryBgmTimer = null;
  }
}

export function startPrelude(): void {
  playBgm('intro');
}

export function stopPrelude(): void {
  // Handled seamlessly by playBgm / stopBgm
}

export function isPreludePlaying(): boolean {
  return cozyBgmTimer !== null || victoryBgmTimer !== null || (bgmAudio !== null && !bgmAudio.paused);
}
