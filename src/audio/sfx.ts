import { save } from '../state/saveStore';

let audioCtx: AudioContext | null = null;

export type BgmTrack = 'main' | 'battle_calm' | 'battle' | 'boss' | 'danger';

const BGM_FILES: Record<BgmTrack, string> = {
  main: 'audio/main_1.mp3',
  battle_calm: 'audio/magic_1.mp3',
  battle: 'audio/battle_1.mp3',
  boss: 'audio/boss_1.mp3',
  danger: 'audio/boss_2.mp3'
};

const TARGET_BGM_VOL = 0.28;
let bgmAudio: HTMLAudioElement | null = null;
let currentBgmTrack: BgmTrack | null = null;

export function ensureAudio(): void {
  if (!audioCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  if (bgmAudio && !save.muted && bgmAudio.paused && currentBgmTrack) {
    void bgmAudio.play().catch(() => {});
  }
}

function fadeAudioVolume(audio: HTMLAudioElement, from: number, to: number, durMs: number, stopAtEnd = false): void {
  const t0 = performance.now();
  audio.volume = Math.max(0, Math.min(1, from));
  function step(now: number): void {
    const p = Math.min(1, (now - t0) / Math.max(1, durMs));
    audio.volume = Math.max(0, Math.min(1, from + (to - from) * p));
    if (p < 1) {
      requestAnimationFrame(step);
    } else if (stopAtEnd) {
      audio.pause();
      audio.currentTime = 0;
    }
  }
  requestAnimationFrame(step);
}

export function playBgm(track: BgmTrack, opts: { crossfade?: boolean; rate?: number } = {}): void {
  const src = `${import.meta.env.BASE_URL}${BGM_FILES[track]}`;
  const rate = opts.rate ?? 1.0;

  if (currentBgmTrack === track && bgmAudio) {
    bgmAudio.muted = save.muted;
    if (Math.abs(bgmAudio.playbackRate - rate) > 0.01) {
      bgmAudio.playbackRate = rate;
    }
    if (!save.muted && bgmAudio.paused) {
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
    audio.muted = save.muted;
    audio.volume = opts.crossfade && prevAudio ? 0.01 : TARGET_BGM_VOL;
    bgmAudio = audio;

    if (prevAudio) {
      if (opts.crossfade && !save.muted) {
        fadeAudioVolume(prevAudio, prevAudio.volume, 0, 550, true);
      } else {
        prevAudio.pause();
        prevAudio.currentTime = 0;
      }
    }

    if (!save.muted) {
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
  if (bgmAudio) {
    bgmAudio.pause();
    bgmAudio.currentTime = 0;
    bgmAudio = null;
  }
  currentBgmTrack = null;
}

export function syncBgmMute(): void {
  if (!bgmAudio) return;
  bgmAudio.muted = save.muted;
  if (save.muted) {
    bgmAudio.pause();
  } else if (currentBgmTrack) {
    bgmAudio.volume = TARGET_BGM_VOL;
    void bgmAudio.play().catch(() => {});
  }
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
  if (save.muted) return;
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
    gain.connect(audioCtx.destination);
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
  if (save.muted) return;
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
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // ignore audio errors
  }
}

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export const SFX = {
  click: () => {
    tone(660, 0.045, 'sine', 0.07, 880);
    tone(1320, 0.03, 'triangle', 0.035, 1560);
  },
  drop: () => {
    tone(320, 0.085, 'sine', 0.08, 170);
    noiseBurst(0.06, 0.035, 1400, 'highpass');
  },
  land: () => {
    tone(135, 0.09, 'sine', 0.13, 52); // Deep tactile thump
    tone(290, 0.045, 'triangle', 0.045, 160);
    noiseBurst(0.04, 0.04, 900, 'bandpass');
  },
  orbArrive: (pitch = 680) => {
    tone(pitch, 0.09, 'sine', 0.055, pitch * 1.25);
    tone(pitch * 2, 0.07, 'triangle', 0.028, pitch * 2.2, 0.015);
  },
  windup: () => {
    tone(180, 0.18, 'triangle', 0.06, 460);
    noiseBurst(0.16, 0.045, 2200, 'bandpass');
  },
  iceShatter: (step = 0) => {
    // Crisp crystalline ice crack + shimmering frost shard tinkle!
    const base = 1850 + Math.min(step, 8) * 240;
    noiseBurst(0.085, 0.11, 4200 + step * 200, 'highpass');
    noiseBurst(0.06, 0.075, 2400, 'bandpass', 0.015);
    tone(base, 0.09, 'sine', 0.065, base * 1.18);
    tone(base * 1.48, 0.11, 'triangle', 0.045, base * 1.62, 0.018);
    tone(base * 0.5, 0.07, 'triangle', 0.04, base * 0.35, 0.01);
  },
  merge: (tier: number, combo: number) => {
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1 + Math.floor(tier / 2)));
    const f = PENTATONIC[idx];
    // Shimmering ice shatter + ascending crystal chime!
    noiseBurst(0.11, 0.09, 3800, 'highpass');
    tone(f * 2, 0.14, 'sine', 0.06, f * 2.12);
    tone(f, 0.2, 'triangle', 0.1, f * 1.03, 0.015);
    tone(f * 1.5, 0.22, 'sine', 0.065, f * 1.52, 0.04);
    tone(150 + combo * 16, 0.11, 'sine', 0.08, 68);
  },
  boom: () => {
    tone(125, 0.34, 'sine', 0.18, 34); // Heavy 808 sub drop
    tone(220, 0.22, 'sawtooth', 0.07, 55);
    noiseBurst(0.28, 0.13, 620, 'lowpass');
    noiseBurst(0.18, 0.07, 2400, 'highpass', 0.02);
    tone(587, 0.22, 'triangle', 0.06, 880, 0.04);
  },
  hit: (n: number) => {
    tone(165 + n * 24, 0.13, 'sine', 0.15, 48); // Punchy body impact
    tone(320 + n * 45, 0.08, 'sawtooth', 0.055, 110);
    noiseBurst(0.09, 0.11, 1800 + n * 250, 'bandpass');
  },
  crit: () => {
    // Dramatic anime CRIT! Sub-bass slam + metallic flash + golden chime!
    tone(130, 0.32, 'sine', 0.2, 32);
    noiseBurst(0.16, 0.14, 2800, 'bandpass');
    tone(784, 0.16, 'triangle', 0.1, 1046.5, 0.02);
    tone(1046.5, 0.22, 'sine', 0.09, 1567.98, 0.07);
    tone(1567.98, 0.28, 'sine', 0.065, 2093, 0.13);
  },
  bossHit: () => {
    tone(110, 0.32, 'sine', 0.2, 30);
    tone(160, 0.22, 'sawtooth', 0.09, 48);
    noiseBurst(0.24, 0.14, 480, 'lowpass');
  },
  armorBreak: () => {
    // Dramatic metallic plate SHATTER + power drop!
    noiseBurst(0.26, 0.16, 3600, 'highpass');
    noiseBurst(0.22, 0.12, 1100, 'bandpass', 0.04);
    tone(880, 0.12, 'sawtooth', 0.075, 220);
    tone(145, 0.36, 'sine', 0.2, 36, 0.05);
    tone(523.25, 0.26, 'triangle', 0.08, 261.63, 0.09);
  },
  craft: () => {
    tone(1046.5, 0.09, 'sine', 0.08, 1174.66);
    tone(659.25, 0.14, 'triangle', 0.085, null, 0.07);
    tone(783.99, 0.16, 'triangle', 0.09, null, 0.14);
    tone(1046.5, 0.24, 'sine', 0.1, null, 0.21);
  },
  win: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, 0.24, 'triangle', 0.1, null, i * 0.105);
      tone(f * 1.5, 0.2, 'sine', 0.045, null, i * 0.105 + 0.02);
    });
  },
  lose: () => {
    [392.0, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, 0.26, 'triangle', 0.09, f * 0.96, i * 0.14));
  },
  ready: () => {
    tone(440, 0.14, 'triangle', 0.09, 523.25, 0);
    tone(587.33, 0.18, 'triangle', 0.09, 659.25, 0.12);
    tone(880, 0.14, 'sine', 0.05, null, 0.14);
  },
  fight: () => {
    tone(110, 0.34, 'sine', 0.22, 36); // Big arcade punch!
    noiseBurst(0.18, 0.13, 2400, 'bandpass');
    tone(523.25, 0.32, 'sawtooth', 0.075);
    tone(659.25, 0.32, 'triangle', 0.09, null, 0.02);
    tone(783.99, 0.34, 'triangle', 0.09, null, 0.04);
    tone(1046.5, 0.38, 'sine', 0.1, null, 0.06);
  }
};

let preludeTimer: ReturnType<typeof setInterval> | null = null;
let preludeIdx = 0;
const PRELUDE_NOTES = [261.6, 293.7, 329.6, 392.0, 523.3, 587.3, 659.3, 784.0, 1046.5, 784.0, 659.3, 587.3, 523.3, 392.0, 329.6, 293.7];

export function startPrelude(): void {
  playBgm('main');
  stopPrelude();
  if (save.muted) return;
  preludeIdx = 0;
  preludeTimer = setInterval(() => {
    const titleEl = document.getElementById('titleScreen');
    if (save.muted || !titleEl || !titleEl.classList.contains('active') || (bgmAudio && !bgmAudio.paused)) {
      stopPrelude();
      return;
    }
    const f = PRELUDE_NOTES[preludeIdx % PRELUDE_NOTES.length];
    tone(f, 0.32, 'triangle', 0.045);
    preludeIdx++;
  }, 210);
}

export function stopPrelude(): void {
  if (preludeTimer) {
    clearInterval(preludeTimer);
    preludeTimer = null;
  }
}

export function isPreludePlaying(): boolean {
  return preludeTimer !== null || (bgmAudio !== null && !bgmAudio.paused);
}
