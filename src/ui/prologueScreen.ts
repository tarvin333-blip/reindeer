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
    tag: 'บทที่ 1 • หมู่บ้านหิมะเหมันต์',
    text: 'ณ ดินแดนหิมะเหมันต์อันเงียบสงบ... หมู่บ้านเผ่ากวางเรนเดียร์เคยอยู่ร่วมกันอย่างอบอุ่นใต้แสงออโรร่า ทุกค่ำคืนเต็มไปด้วยเสียงหัวเราะและกลิ่นโกโก้ร้อน...'
  },
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_2.jpg`,
    tag: 'บทที่ 2 • คืนแห่งพายุปีศาจ',
    text: 'แต่แล้วคืนหนึ่ง... กองทัพปีศาจของจอมมารแครมปัสและราชินีน้ำแข็งก็ได้บุกเข้ามารุกราน แช่แข็งหุบเขาและช่วงชิงแสงดาวแห่งคริสต์มาสไปจนสิ้น!'
  },
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_3.jpg`,
    tag: 'บทที่ 3 • คำทำนาย 4 ผู้กล้า',
    text: 'ความหวังสุดท้ายของเผ่ากวางเรนเดียร์ จึงถูกฝากไว้กับ 4 ผู้กล้าแห่งเหมันต์ ที่จะออกเดินทางฝ่าพายุหิมะเพื่อทวงคืนแสงสว่างกลับคืนสู่หมู่บ้าน...'
  },
  {
    img: `${import.meta.env.BASE_URL}assets/story/intro_3.jpg`,
    tag: '✨ ชะตาแห่งผู้กล้า',
    text: 'และผู้กล้าที่จะกอบกู้ดินแดนเหมันต์คนนั้น... ก็คือเจ้า!',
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
    nextBtn.textContent = sl.isReveal ? '✨ เลือกผู้กล้าของคุณ! →' : 'แตะเพื่อไปต่อ →';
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
