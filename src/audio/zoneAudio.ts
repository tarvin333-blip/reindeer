import { REALMS } from '../data/realms';
/**
 * Procedural (WebAudio) exploration soundtrack + ambience for the 5 Wilds zones.
 * Nothing here is a recording: music and ambience are synthesised live, so there are
 * no audio files to ship. Each zone gets its own scale, tempo, instruments and a layer
 * of ambient sound (birds, wind, ice, creaking wood, water drips, lava...).
 *
 * Recorded layers (made with PixelLab /v2/music + /v2/sound-effects): when
 * `public/audio/explore_zoneN.mp3` exists it replaces the synth music and loops seamlessly
 * between LOOP_POINTS[N] (the intro plays once); `public/audio/amb_zoneN.mp3` replaces the
 * synth ambience. Either missing -> the synthesised layer keeps playing.
 */
import { save } from '../state/saveStore';
import { audioBus, ensureAudio, getAudioContext, stopBgm } from './sfx';

interface ChordDef { root: number; notes: number[] } // root in semitones above zone root, notes = intervals
interface ZoneMusic {
  bpm: number;
  root: number; // MIDI
  scale: number[];
  chords: ChordDef[];
  leadProb: number;
  leadOct: number; // octaves above root for lead
  lead: 'pluck' | 'bell' | 'xylo' | 'glass' | 'dark';
  bass: 'pizz' | 'soft' | 'wood' | 'drone';
  pad: boolean;
  perc: 'none' | 'wood' | 'drum';
  delay: number; // echo feedback 0..0.6
}

const MUSIC: Record<number, ZoneMusic> = {
  1: { // COOKIE MEADOW — bouncy music box, major pentatonic
    bpm: 94, root: 60, scale: [0, 2, 4, 7, 9],
    chords: [{ root: 0, notes: [0, 4, 7] }, { root: 5, notes: [0, 4, 7] }, { root: 7, notes: [0, 4, 7] }, { root: 5, notes: [0, 4, 7] }],
    leadProb: 0.55, leadOct: 1, lead: 'pluck', bass: 'pizz', pad: false, perc: 'none', delay: 0.25
  },
  2: { // FROST FIELD — slow airy Lydian, bells over a pad
    bpm: 62, root: 62, scale: [0, 2, 4, 6, 7, 9, 11],
    chords: [{ root: 0, notes: [0, 4, 7, 11] }, { root: 7, notes: [0, 4, 7] }, { root: 9, notes: [0, 3, 7] }, { root: 5, notes: [0, 4, 7] }],
    leadProb: 0.28, leadOct: 1, lead: 'bell', bass: 'soft', pad: true, perc: 'none', delay: 0.45
  },
  3: { // TOY WORKSHOP WOODS — clockwork march, xylophone + wood blocks
    bpm: 104, root: 57, scale: [0, 2, 3, 5, 7, 9, 10],
    chords: [{ root: 0, notes: [0, 3, 7] }, { root: 5, notes: [0, 3, 7] }, { root: 3, notes: [0, 4, 7] }, { root: 7, notes: [0, 3, 7] }],
    leadProb: 0.5, leadOct: 1, lead: 'xylo', bass: 'wood', pad: false, perc: 'wood', delay: 0.18
  },
  4: { // CRYSTAL HOLLOW — shimmering whole-tone glass, deep echo
    bpm: 76, root: 64, scale: [0, 2, 4, 6, 8, 10],
    chords: [{ root: 0, notes: [0, 7, 14] }, { root: 2, notes: [0, 7, 14] }, { root: 6, notes: [0, 7, 14] }, { root: 4, notes: [0, 7, 14] }],
    leadProb: 0.4, leadOct: 2, lead: 'glass', bass: 'soft', pad: true, perc: 'none', delay: 0.55
  },
  5: { // ASHEN PEAK — ominous Phrygian drone and slow drums
    bpm: 72, root: 48, scale: [0, 1, 3, 5, 7, 8, 10],
    chords: [{ root: 0, notes: [0, 7] }, { root: 1, notes: [0, 7] }, { root: 0, notes: [0, 7] }, { root: 8, notes: [0, 7] }],
    leadProb: 0.22, leadOct: 1, lead: 'dark', bass: 'drone', pad: true, perc: 'drum', delay: 0.4
  }
};

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

interface Running {
  zone: number;
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  amb: GainNode;
  /** Way in for the recorded ambience. */
  air: AudioNode;
  wide: GainNode;
  echo: GainNode;
  timer: ReturnType<typeof setInterval>;
  stops: (() => void)[];
  nextStepAt: number;
  step: number;
  nextEv: number[];
  fileMusic: boolean;
  fileAmb: boolean;
  an: AnalyserNode;
}

/** Seamless loop points (seconds) of each zone's music file: [loopStart, loopEnd]. */
const LOOP_POINTS: Record<number, [number, number]> = {
  1: [56.4245, 138.5949],
  2: [56.1691, 146.5903],
  3: [52.8022, 140.8009],
  4: [44.6055, 126.933],
  5: [49.8532, 113.1479]
};

const decoded = new Map<string, Promise<AudioBuffer | null>>();
function loadBuffer(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  let p = decoded.get(url);
  if (!p) {
    p = fetch(url).then(async res => {
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('audio')) return null;
      return await ctx.decodeAudioData(await res.arrayBuffer());
    }).catch(() => null);
    decoded.set(url, p);
  }
  return p;
}
let run: Running | null = null;
let noiseWhite: AudioBuffer | null = null;
let noiseBrown: AudioBuffer | null = null;

function noise(ctx: AudioContext, kind: 'white' | 'brown'): AudioBuffer {
  const cached = kind === 'white' ? noiseWhite : noiseBrown;
  if (cached && cached.sampleRate === ctx.sampleRate) return cached;
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  if (kind === 'white') noiseWhite = buf; else noiseBrown = buf;
  return buf;
}

// ───────────────────────── voices ─────────────────────────
function env(ctx: AudioContext, dest: AudioNode, t: number, peak: number, attack: number, dur: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  g.connect(dest);
  return g;
}

function osc(ctx: AudioContext, type: OscillatorType, freq: number, t: number, dur: number, dest: AudioNode, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.detune.value = detune;
  o.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
  return o;
}

function voice(r: Running, kind: string, freq: number, t: number, vel = 1): void {
  const { ctx, music, echo } = r;
  switch (kind) {
    case 'pluck': { // music box
      const g = env(ctx, music, t, 0.11 * vel, 0.004, 0.7);
      osc(ctx, 'sine', freq, t, 0.8, g);
      osc(ctx, 'sine', freq * 2.01, t, 0.4, g);
      g.connect(echo);
      break;
    }
    case 'bell': {
      const g = env(ctx, music, t, 0.09 * vel, 0.01, 2.2);
      osc(ctx, 'sine', freq, t, 2.3, g);
      osc(ctx, 'sine', freq * 2.76, t, 1.2, env(ctx, g, t, 0.35, 0.005, 1.1));
      g.connect(echo);
      break;
    }
    case 'xylo': {
      const g = env(ctx, music, t, 0.13 * vel, 0.002, 0.28);
      osc(ctx, 'triangle', freq, t, 0.3, g);
      osc(ctx, 'sine', freq * 3, t, 0.12, env(ctx, g, t, 0.3, 0.002, 0.1));
      break;
    }
    case 'glass': {
      const g = env(ctx, music, t, 0.08 * vel, 0.02, 3.0);
      osc(ctx, 'sine', freq, t, 3.1, g);
      osc(ctx, 'sine', freq * 1.5, t, 3.1, g, 6);
      g.connect(echo);
      break;
    }
    case 'dark': {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 700;
      f.connect(music);
      const g = env(ctx, f, t, 0.08 * vel, 0.08, 1.6);
      osc(ctx, 'sawtooth', freq, t, 1.7, g);
      osc(ctx, 'sawtooth', freq, t, 1.7, g, 9);
      g.connect(echo);
      break;
    }
    case 'pizz': { // plucked bass
      const g = env(ctx, music, t, 0.2 * vel, 0.004, 0.32);
      osc(ctx, 'triangle', freq, t, 0.4, g);
      break;
    }
    case 'soft': {
      const g = env(ctx, music, t, 0.18 * vel, 0.06, 1.6);
      osc(ctx, 'sine', freq, t, 1.7, g);
      break;
    }
    case 'wood': { // hollow wooden bass
      const g = env(ctx, music, t, 0.22 * vel, 0.003, 0.18);
      osc(ctx, 'triangle', freq, t, 0.2, g);
      osc(ctx, 'sine', freq * 2, t, 0.1, g);
      break;
    }
    case 'drone': {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      f.connect(music);
      const g = env(ctx, f, t, 0.26 * vel, 0.5, 3.4);
      osc(ctx, 'sawtooth', freq, t, 4.0, g);
      osc(ctx, 'sawtooth', freq * 1.005, t, 4.0, g);
      break;
    }
    case 'pad': {
      const g = env(ctx, music, t, 0.05 * vel, 1.2, 3.2);
      osc(ctx, 'sine', freq, t, 4.5, g);
      osc(ctx, 'triangle', freq, t, 4.5, g, 7);
      break;
    }
  }
}

function perc(r: Running, kind: string, t: number): void {
  const { ctx, music } = r;
  if (kind === 'wood') {
    const g = env(ctx, music, t, 0.16, 0.001, 0.06);
    osc(ctx, 'square', 880, t, 0.06, g);
  } else if (kind === 'drum') {
    const g = env(ctx, music, t, 0.5, 0.003, 0.5);
    const o = osc(ctx, 'sine', 90, t, 0.5, g);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.35);
  }
}

// ───────────────────────── music scheduler ─────────────────────────
function scheduleMusic(r: Running, horizon: number): void {
  const m = MUSIC[r.zone];
  const stepDur = 60 / m.bpm / 2; // eighth notes
  while (r.nextStepAt < r.ctx.currentTime + horizon) {
    const t = Math.max(r.nextStepAt, r.ctx.currentTime + 0.02);
    const bar = Math.floor(r.step / 8) % m.chords.length;
    const beat = r.step % 8;
    const chord = m.chords[bar];
    const base = m.root + chord.root;
    if (beat === 0) {
      voice(r, m.bass, mtof(base - 12), t);
      if (m.pad) chord.notes.forEach(n => voice(r, 'pad', mtof(base + n), t, 0.8));
    } else if (beat === 4 && m.bass !== 'drone') {
      voice(r, m.bass, mtof(base - 12 + (Math.random() < 0.3 ? 7 : 0)), t, 0.8);
    }
    if (m.perc === 'wood' && beat % 2 === 1) perc(r, 'wood', t);
    if (m.perc === 'drum' && (beat === 0 || beat === 5)) perc(r, 'drum', t);
    if (Math.random() < m.leadProb && beat !== 7) {
      const useChord = Math.random() < 0.55;
      const semis = useChord ? pick(chord.notes) + chord.root : pick(m.scale);
      const note = m.root + (semis % 12) + 12 * m.leadOct;
      voice(r, m.lead, mtof(note), t, rand(0.7, 1));
    }
    r.nextStepAt += stepDur;
    r.step++;
  }
}

// ───────────────────────── ambience ─────────────────────────
function loopNoise(r: Running, kind: 'white' | 'brown', filt: BiquadFilterType, freq: number, q: number, gain: number, lfoHz = 0, lfoDepth = 0, gainLfo = 0): void {
  const { ctx, amb } = r;
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx, kind);
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = filt;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(amb);
  src.start();
  r.stops.push(() => { try { src.stop(); } catch { /* already stopped */ } });
  if (lfoHz > 0) {
    const l = ctx.createOscillator();
    l.frequency.value = lfoHz;
    if (lfoDepth > 0) {
      const d = ctx.createGain();
      d.gain.value = lfoDepth;
      l.connect(d).connect(f.frequency);
    }
    if (gainLfo > 0) {
      const d2 = ctx.createGain();
      d2.gain.value = gainLfo;
      l.connect(d2).connect(g.gain);
    }
    l.start();
    r.stops.push(() => { try { l.stop(); } catch { /* already stopped */ } });
  }
}

function drone(r: Running, f1: number, f2: number, gain: number): void {
  const { ctx, amb } = r;
  const g = ctx.createGain();
  g.gain.value = gain;
  g.connect(amb);
  [f1, f2].forEach(f => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(g);
    o.start();
    r.stops.push(() => { try { o.stop(); } catch { /* already stopped */ } });
  });
}

function startAmbience(r: Running): void {
  switch (r.zone) {
    case 1: loopNoise(r, 'white', 'bandpass', 700, 0.4, 0.035, 0.07, 250); break;
    case 2: loopNoise(r, 'white', 'bandpass', 520, 3, 0.09, 0.06, 320, 0.03); break;
    case 3: loopNoise(r, 'white', 'bandpass', 420, 0.6, 0.03, 0.05, 120); break;
    case 4: drone(r, 55, 55.8, 0.04); loopNoise(r, 'white', 'bandpass', 2600, 6, 0.008, 0.1, 400); break;
    default:
      loopNoise(r, 'brown', 'lowpass', 150, 0.7, 0.42, 0.18, 0, 0.12);
      loopNoise(r, 'white', 'bandpass', 260, 2, 0.05, 0.05, 90);
  }
  r.nextEv = [0, 0, 0];
}

function chirp(r: Running, t: number): void {
  const { ctx, amb } = r;
  const n = 2 + Math.floor(Math.random() * 3);
  const base = rand(2400, 4200);
  for (let i = 0; i < n; i++) {
    const tt = t + i * 0.11;
    const g = env(ctx, amb, tt, 0.045, 0.01, 0.07);
    const o = osc(ctx, 'sine', base, tt, 0.09, g);
    o.frequency.exponentialRampToValueAtTime(base * (Math.random() < 0.5 ? 1.35 : 0.75), tt + 0.08);
  }
}

function ambientEvents(r: Running): void {
  const { ctx, amb } = r;
  const now = ctx.currentTime;
  const due = (i: number, min: number, max: number): boolean => {
    if (now < r.nextEv[i]) return false;
    r.nextEv[i] = now + rand(min, max);
    return true;
  };
  const ping = (f: number, dur: number, gain: number, dest: AudioNode = amb): void => {
    const g = env(ctx, dest, now + 0.02, gain, 0.004, dur);
    osc(ctx, 'sine', f, now + 0.02, dur, g);
  };
  switch (r.zone) {
    case 1:
      if (due(0, 1.2, 4.5)) chirp(r, now + 0.05);
      break;
    case 2:
      if (due(0, 1.8, 5)) { const f = rand(3200, 6200); ping(f, 0.9, 0.03); ping(f * 1.5, 0.7, 0.018); } // ice tinkle
      if (due(1, 6, 14)) chirp(r, now + 0.05); // a lone far-off bird
      break;
    case 3:
      if (due(0, 3, 8)) { // wood creak
        const g = env(ctx, amb, now + 0.02, 0.09, 0.15, rand(0.5, 1));
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 420;
        f.Q.value = 7;
        f.connect(g);
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        const b = rand(90, 160);
        o.frequency.setValueAtTime(b, now + 0.02);
        o.frequency.linearRampToValueAtTime(b * rand(0.7, 1.35), now + 0.9);
        o.connect(f);
        o.start(now + 0.02);
        o.stop(now + 1.2);
      }
      if (due(1, 0.9, 1.1)) { // clock tick
        const g = env(ctx, amb, now + 0.02, 0.03, 0.001, 0.025);
        osc(ctx, 'square', Math.random() < 0.5 ? 2400 : 1900, now + 0.02, 0.03, g);
      }
      break;
    case 4:
      if (due(0, 1.5, 5)) { // water drip
        const g = env(ctx, amb, now + 0.02, 0.06, 0.002, 0.14);
        const o = osc(ctx, 'sine', 1100, now + 0.02, 0.15, g);
        o.frequency.exponentialRampToValueAtTime(320, now + 0.14);
        g.connect(r.echo);
      }
      if (due(1, 4, 9)) { // crystal chime
        [0, 4, 9].forEach((s, i) => {
          const g = env(ctx, amb, now + 0.05 + i * 0.09, 0.03, 0.005, 1.6);
          osc(ctx, 'sine', mtof(88 + s), now + 0.05 + i * 0.09, 1.6, g);
          g.connect(r.echo);
        });
      }
      break;
    default:
      if (due(0, 0.4, 2)) { // lava bubble
        const g = env(ctx, amb, now + 0.02, 0.08, 0.004, 0.1);
        const o = osc(ctx, 'sine', rand(120, 220), now + 0.02, 0.12, g);
        o.frequency.exponentialRampToValueAtTime(rand(380, 560), now + 0.09);
      }
      if (due(1, 2, 5)) { // crackle cluster
        const n = 3 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) {
          const tt = now + 0.02 + i * rand(0.02, 0.09);
          const src = ctx.createBufferSource();
          src.buffer = noise(ctx, 'white');
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 2200;
          const g = env(ctx, amb, tt, 0.05, 0.001, 0.025);
          src.connect(hp).connect(g);
          src.start(tt, Math.random() * 3, 0.05);
        }
      }
      if (due(2, 10, 22)) { // distant rock rumble
        const g = env(ctx, amb, now + 0.02, 0.2, 0.4, 1.8);
        const o = osc(ctx, 'sine', 48, now + 0.02, 2.4, g);
        o.frequency.linearRampToValueAtTime(34, now + 2.0);
      }
  }
}

// ───────────────────────── lifecycle ─────────────────────────
function playFile(r: Running, buf: AudioBuffer, loop: [number, number] | undefined, vol: number, out: AudioNode = r.master): void {
  const src = r.ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  if (loop && loop[1] > loop[0] && loop[1] <= buf.duration + 0.05) { src.loopStart = loop[0]; src.loopEnd = loop[1]; }
  const g = r.ctx.createGain();
  g.gain.value = 0.0001;
  g.gain.setTargetAtTime(vol, r.ctx.currentTime, 0.6);
  src.connect(g).connect(out);
  src.start();
  r.stops.push(() => { try { src.stop(); } catch { /* already stopped */ } });
}

/** Ambience lies far under the music (PATCH 299, user: "so loud it breaks, and annoying"). Its sudden peaks (cracking ice, bells) stood 20 dB over the rest: they are pressed flat and the hiss is taken off. */
const AMB_VOL = 0.26;
/** Per zone, so that every place ends at about -44 dB RMS, 16 dB under its music. */
const AIR = [0, 0.3, 0.3, 0.21, 0.085, 0.085];
function airChain(ctx: AudioContext, zone: number): [AudioNode, AudioNode] {
  const press = ctx.createDynamicsCompressor(), soft = ctx.createBiquadFilter(), out = ctx.createGain();
  press.threshold.value = -34; press.knee.value = 10; press.ratio.value = 12; press.attack.value = 0.002; press.release.value = 0.25;
  soft.type = 'lowpass'; soft.frequency.value = 4200;
  out.gain.value = AIR[zone] ?? 0.2; // the compressor lifts everything by itself (make-up gain)
  press.connect(soft).connect(out);
  return [press, out];
}

function loadFiles(zone: number, r: Running): void {
  const base = `${import.meta.env.BASE_URL}audio/`;
  void loadBuffer(r.ctx, `${base}explore_zone${zone}.mp3`).then(buf => {
    if (!buf || run !== r) return;
    r.fileMusic = true;
    r.music.gain.setTargetAtTime(0, r.ctx.currentTime, 0.3); // fade the synth out, the file takes over
    playFile(r, buf, LOOP_POINTS[zone], 0.55);
  });
  void loadBuffer(r.ctx, `${base}amb_zone${zone}.mp3`).then(buf => {
    if (!buf || run !== r) return;
    r.fileAmb = true;
    r.amb.gain.setTargetAtTime(0, r.ctx.currentTime, 0.4);
    playFile(r, buf, undefined, AMB_VOL, r.air);
  });
}

export function startZoneAudio(zone: number): void {
  const z = REALMS[zone-6]?.family ?? Math.max(1, Math.min(5, zone));
  if (run && run.zone === z) return;
  stopZoneAudio();
  stopBgm();
  ensureAudio();
  const ctx = getAudioContext();
  if (!ctx) return;
  const master = ctx.createGain();
  master.gain.value = 0.0001;
  master.connect(audioBus(ctx, 'bgm'));
  const music = ctx.createGain();
  music.gain.value = 0.9;
  music.connect(master);
  const amb = ctx.createGain();
  amb.gain.value = 0.4;
  const wide = ctx.createGain(); // same fade as the music, own volume setting
  wide.gain.value = 0.0001;
  wide.connect(audioBus(ctx, 'amb'));
  const [air, airOut] = airChain(ctx, z);
  airOut.connect(wide);
  amb.connect(wide);
  // shared echo (feedback delay) for space
  const echo = ctx.createGain();
  echo.gain.value = 0.55;
  const dl = ctx.createDelay(1.5);
  dl.delayTime.value = (60 / MUSIC[z].bpm) * 0.75;
  const fb = ctx.createGain();
  fb.gain.value = MUSIC[z].delay;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2800;
  echo.connect(dl);
  dl.connect(lp);
  lp.connect(fb);
  fb.connect(dl);
  lp.connect(master);

  const r: Running = {
    zone: z, ctx, master, wide, music, amb, air, echo,
    timer: setInterval(() => tick(), 120),
    stops: [], nextStepAt: ctx.currentTime + 0.3, step: 0, nextEv: [0, 0, 0], fileMusic: false, fileAmb: false, an: ctx.createAnalyser()
  };
  master.connect(r.an);
  wide.connect(r.an);
  run = r;
  startAmbience(r);
  loadFiles(z, r);
  for (const g of [master, wide]) g.gain.linearRampToValueAtTime(save.muted ? 0.0001 : 0.8, ctx.currentTime + 1.8);
}

function tick(): void {
  const r = run;
  if (!r) return;
  const muted = !!save.muted;
  const target = muted ? 0.0001 : 0.8;
  if (r.ctx.currentTime > 2) for (const g of [r.master, r.wide]) if (Math.abs(g.gain.value - target) > 0.02) g.gain.setTargetAtTime(target, r.ctx.currentTime, 0.15);
  if (muted || r.ctx.state !== 'running') return;
  if (!r.fileMusic) scheduleMusic(r, 0.45);
  if (!r.fileAmb) ambientEvents(r);
}

export function stopZoneAudio(): void {
  const r = run;
  if (!r) return;
  run = null;
  clearInterval(r.timer);
  const t = r.ctx.currentTime;
  for (const g of [r.master, r.wide]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.18); }
  window.setTimeout(() => {
    r.stops.forEach(s => s());
    try { r.master.disconnect(); r.wide.disconnect(); } catch { /* ignore */ }
  }, 900);
}

/** Test hook: peak level of the running mix (0..1). */
export function zoneAudioDebug(): { zone: number; level: number; state: string; fileMusic: boolean; fileAmb: boolean } | null {
  if (!run) return null;
  const buf = new Float32Array(run.an.fftSize);
  run.an.getFloatTimeDomainData(buf);
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  return { zone: run.zone, level: peak, state: run.ctx.state, fileMusic: run.fileMusic, fileAmb: run.fileAmb };
}
