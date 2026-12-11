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

export function tone(
  freq: number,
  dur: number,
  type: OscillatorType = 'triangle',
  vol = 0.08,
  slideTo: number | null = null
): void {
  if (save.muted) return;
  try {
    ensureAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
    }
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // ignore audio errors
  }
}

export const SFX = {
  click: () => tone(520, 0.045, 'triangle', 0.06, 660),
  drop: () => tone(260, 0.075, 'triangle', 0.08, 160),
  land: () => tone(155, 0.065, 'triangle', 0.07, 95),
  orbArrive: (pitch = 680) => tone(pitch, 0.055, 'triangle', 0.045, pitch * 1.25),
  windup: () => tone(210, 0.14, 'triangle', 0.05, 340),
  merge: (tier: number, combo: number) => {
    const b = 330 + tier * 65 + Math.min(combo, 6) * 40;
    tone(b, 0.12, 'triangle', 0.1, b * 1.45);
  },
  boom: () => {
    tone(140, 0.26, 'square', 0.08, 55);
    tone(460, 0.2, 'triangle', 0.07, 780);
  },
  hit: (n: number) => tone(220 + n * 38, 0.1, 'square', 0.07, 110),
  crit: () => {
    tone(175, 0.22, 'sawtooth', 0.09, 68);
    tone(587, 0.14, 'triangle', 0.09, 988);
    setTimeout(() => tone(880, 0.18, 'triangle', 0.08, 1318), 65);
  },
  bossHit: () => tone(145, 0.22, 'square', 0.085, 64),
  armorBreak: () => {
    tone(620, 0.1, 'square', 0.07, 260);
    setTimeout(() => tone(240, 0.2, 'triangle', 0.09, 95), 85);
  },
  craft: () => {
    tone(523, 0.08, 'triangle', 0.08);
    setTimeout(() => tone(659, 0.08, 'triangle', 0.08), 75);
    setTimeout(() => tone(784, 0.14, 'triangle', 0.09), 150);
  },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.09), i * 105)),
  lose: () => [330, 294, 247, 196].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.08), i * 120))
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
