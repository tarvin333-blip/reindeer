import { ensureAudio, playBgm, SFX } from '../audio/sfx';

interface PrologueSlide {
  img: string;
  tag: string;
  text: string;
  isReveal?: boolean;
}

const PROLOGUE_SLIDES: PrologueSlide[] = [
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_1.jpg`,
    tag: 'CHAPTER 1 • The Winter Village',
    text: 'In a quiet land of endless winter... the Reindeer Tribe once lived warmly together under the aurora. Every night was full of laughter and the smell of hot cocoa...'
  },
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_2.jpg`,
    tag: 'CHAPTER 2 • The Night of the Demon Storm',
    text: 'But one night... the demon army of Krampus and the Ice Queen invaded, froze the valley, and stole every last star of Christmas light!'
  },
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_3.jpg`,
    tag: 'CHAPTER 3 • The Prophecy of Four Heroes',
    text: 'The tribe\'s last hope rests with four heroes of winter, who will march through the blizzard to bring light back to the village...'
  },
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_3.jpg`,
    tag: '✨ THE HERO\'S FATE',
    text: 'And the hero who will save the frozen land... is YOU!',
    isReveal: true
  }
];

let slideIdx = -1;
let charIdx = 0;
let typeTimer: ReturnType<typeof setInterval> | null = null;
let onPrologueFinish: (() => void) | null = null;

function stopTypewriter(): void {
  if (typeTimer !== null) {
    clearInterval(typeTimer);
    typeTimer = null;
  }
}

function renderPrologueSlide(): void {
  stopTypewriter();
  const ov = document.getElementById('prologueOverlay');
  const imgEl = document.getElementById('prologueImg') as HTMLImageElement | null;
  const tagEl = document.getElementById('prologueTag');
  const txtEl = document.getElementById('prologueText');
  const nextBtn = document.getElementById('prologueNextBtn');
  const dotsEl = document.getElementById('prologueDots');
  if (!ov || !imgEl || !txtEl) return;

  if (slideIdx < 0 || slideIdx >= PROLOGUE_SLIDES.length) {
    ov.classList.remove('open');
    return;
  }

  const sl = PROLOGUE_SLIDES[slideIdx];
  imgEl.src = sl.img;
  imgEl.classList.toggle('reveal-zoom', !!sl.isReveal);
  if (tagEl) tagEl.textContent = sl.tag;
  if (dotsEl) {
    dotsEl.innerHTML = PROLOGUE_SLIDES.map((_, i) =>
      `<span class="pro-dot ${i === slideIdx ? 'active' : i < slideIdx ? 'done' : ''}"></span>`
    ).join('');
  }
  txtEl.classList.toggle('reveal-line', !!sl.isReveal);
  txtEl.textContent = '';
  if (nextBtn) {
    nextBtn.textContent = sl.isReveal ? '✨ CHOOSE YOUR HERO! →' : 'TAP TO CONTINUE →';
  }

  charIdx = 0;
  const full = sl.text;
  const stepMs = sl.isReveal ? 48 : 30;
  typeTimer = setInterval(() => {
    charIdx++;
    txtEl.textContent = full.slice(0, charIdx);
    if (charIdx >= full.length) {
      stopTypewriter();
    }
  }, stepMs);

  ov.classList.add('open');
}

export function startPrologueIntro(onDone: () => void): void {
  ensureAudio();
  playBgm('story', { crossfade: true });
  onPrologueFinish = onDone;
  slideIdx = 0;
  renderPrologueSlide();
}

export function advancePrologue(): void {
  ensureAudio();
  SFX.click();
  if (slideIdx < 0 || slideIdx >= PROLOGUE_SLIDES.length) return;
  const sl = PROLOGUE_SLIDES[slideIdx];
  const txtEl = document.getElementById('prologueText');

  // If typewriter is still typing, finish the sentence immediately on first tap!
  if (typeTimer !== null && txtEl) {
    stopTypewriter();
    charIdx = sl.text.length;
    txtEl.textContent = sl.text;
    return;
  }

  if (slideIdx + 1 >= PROLOGUE_SLIDES.length) {
    skipPrologue();
  } else {
    slideIdx++;
    renderPrologueSlide();
  }
}

export function skipPrologue(e?: Event): void {
  if (e) e.stopPropagation();
  stopTypewriter();
  SFX.click();
  slideIdx = -1;
  document.getElementById('prologueOverlay')?.classList.remove('open');
  const cb = onPrologueFinish;
  onPrologueFinish = null;
  if (cb) cb();
}
