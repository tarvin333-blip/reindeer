import { SFX } from '../audio/sfx';
import { persistSave, save } from '../state/saveStore';
import { clearTutorialSpotlight } from './tutorialSpotlight';

export interface GuidedStep {
  speaker?: string;
  pointer: string;
  targetId?: string;
  title: string;
  body: string;
  /** Optional Visual Novel Full-Art portraits (Hero on LEFT, Boss/NPC on RIGHT) */
  leftArt?: string;
  rightArt?: string;
  activeSide?: 'left' | 'right' | 'both';
  leftFlip?: boolean;
  rightFlip?: boolean;
}

const CLASS_TUTORIAL_STEPS: GuidedStep[] = [
  {
    speaker: '🦌 ผู้เฒ่าเรนเดียร์',
    pointer: '⬆️ เวทีแสดงตัวละคร & ตั้งชื่อฮีโร่',
    targetId: 'csShowcaseStage',
    title: 'เลือกฮีโร่เผ่ากวางเรนเดียร์ของคุณ (1/3)',
    body: 'ยินดีต้อนรับสู่ <b>Xmas Merge RPG!</b> ด้านบนคือหน้าตาฮีโร่ของคุณ สามารถตั้งชื่อฮีโร่ที่ต้องการในช่องซ้ายล่างได้เลย',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 ผู้เฒ่าเรนเดียร์',
    pointer: '⬇️ เลือก 1 จาก 4 อาชีพประจำเผ่า',
    targetId: 'classGrid',
    title: 'จุดเด่นของแต่ละอาชีพ (2/3)',
    body: '<b>Striker</b> ตีไวคอมโบแรง • <b>Vanguard</b> ถือโล่ถึกสุด • <b>Frost Mage</b> แช่แข็งบอส • <b>Cleric</b> ฮีลและกางโล่ (แต่ละอาชีพมีสกิลและท่าไม้ตายต่างกัน!)',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 ผู้เฒ่าเรนเดียร์',
    pointer: '⬇️ ค่าสถานะ & สกิลประจำอาชีพ',
    targetId: 'csDetailPanel',
    title: 'ทำความรู้จักค่าสถานะ (3/3)',
    body: '<b>HP</b> = พลังชีวิต • <b>ATK</b> = ดาเมจโจมตี • <b>DEF</b> = ลดดาเมจบอส • <b>MAG</b> = พลังเวทและฮีล พร้อมแล้วกด <b>ยืนยันเข้าแคมป์</b> ได้เลย!',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  }
];

const CAMP_STORY_STEPS: GuidedStep[] = [
  {
    speaker: '📜 บทนำ — ผู้เฒ่าเรนเดียร์แห่งหมู่บ้านเหมันต์',
    pointer: '❄️ เนื้อเรื่องเปิดฉาก',
    targetId: 'campViewport',
    title: 'หมู่บ้านเรนเดียร์กำลังถูกรุกราน! (1/4)',
    body: '<i>"ค่ำคืนเหมันต์อันสงบสุขถูกทำลายลง... กองทัพปิศาจของจอมมารแครมปัสเข้ายึดครองดินแดนหิมะทั้ง 5 แห่ง! เจ้าในฐานะนักรบแห่งเผ่ากวางเรนเดียร์ จงฟื้นฟูหมู่บ้านและออกเดินทางปราบพวกมันให้จงได้!"</i>',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 ผู้เฒ่าเรนเดียร์',
    pointer: '⬆️ ฉากแคมป์หิมะ 2D & เหล่า NPC',
    targetId: 'campViewport',
    title: 'เดินสำรวจหมู่บ้านได้อย่างอิสระ (2/4)',
    body: 'แตะที่พื้นหิมะเพื่อเดินเล่นรอบกองไฟ (หรือใช้ปุ่ม WASD) เหล่า <b>NPC ชาวบ้านและพ่อค้า</b> จะค่อยๆ กลับมาประจำร้านเมื่อคุณปลดล็อกอาคารต่างๆ!',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 ผู้เฒ่าเรนเดียร์',
    pointer: '⬇️ แถบอาคารสำคัญในหมู่บ้าน',
    targetId: 'campQuickBar',
    title: 'ฟาร์มเงินปลดล็อก & อัปเกรดแคมป์ (3/4)',
    body: '<b>กระท่อม</b> (ใส่ของ/จัดทีม 5 ตัว) • <b>ร้านค้า</b> (ซื้อบัฟ) • <b>ตีอาวุธ</b> (คราฟต์/อัปเวลยูนิต) • <b>บาร์</b> (รับสมัคร/ทำเควส/สานสัมพันธ์ ♥)',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 ผู้เฒ่าเรนเดียร์',
    pointer: '⬇️ ประตูสู่นอกหมู่บ้าน (World Map)',
    targetId: 'qw_gate',
    title: 'พร้อมออกเดินทางปราบปิศาจ! (4/4)',
    body: 'เมื่อจัดทีมพร้อมแล้ว แตะปุ่ม <b>ออกแมพ</b> (หรือเดินไปที่ประตูด้านบน) เพื่อเข้าสู่ <b>แผนที่โลกหิมะ</b> และเริ่มภารกิจด่านแรกได้เลย!',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  }
];

let activeSteps: GuidedStep[] = [];
let activeIdx = -1;
let activeKey: 'class' | 'camp' | 'story' | null = null;
let activeStoryId: string | null = null;
let activeOnDone: (() => void) | null = null;

function clearHighlights(): void {
  document.querySelectorAll('.tut-highlight').forEach(el => el.classList.remove('tut-highlight'));
  clearTutorialSpotlight();
}

function renderGuidedModal(): void {
  const bg = document.getElementById('guidedTutModal');
  const spk = document.getElementById('gtSpeaker');
  const ptr = document.getElementById('gtPointer');
  const ttl = document.getElementById('gtTitle');
  const body = document.getElementById('gtBody');
  const okBtn = document.getElementById('gtOkBtn');
  const vnStage = document.getElementById('gtVnStage');
  const leftImg = document.getElementById('gtLeftArt') as HTMLImageElement | null;
  const rightImg = document.getElementById('gtRightArt') as HTMLImageElement | null;
  const modalBox = document.getElementById('gtModalBox');
  if (!bg || !ttl || !body) return;

  clearHighlights();

  if (activeIdx < 0 || activeIdx >= activeSteps.length) {
    bg.classList.remove('open');
    if (vnStage) vnStage.style.display = 'none';
    modalBox?.classList.remove('vn-box-left', 'vn-box-right');
    window.dispatchEvent(new Event('guided-tut-closed'));
    return;
  }

  const st = activeSteps[activeIdx];
  const hasVnArt = !!(st.leftArt || st.rightArt);

  if (vnStage && leftImg && rightImg) {
    if (hasVnArt) {
      vnStage.style.display = 'flex';
      const active = st.activeSide || (st.rightArt && !st.leftArt ? 'right' : 'left');

      if (st.leftArt) {
        leftImg.src = st.leftArt;
        const shouldFlip = st.leftFlip ?? (st.leftArt.includes('/portraits/') && !st.leftArt.includes('cleric'));
        const leftFlipCls = shouldFlip ? ' vn-flip' : '';
        leftImg.className = `vn-art-img vn-art-left show${leftFlipCls} ${active === 'left' || active === 'both' ? 'vn-speaking' : 'vn-listening'}`;
      } else {
        leftImg.className = 'vn-art-img vn-art-left';
      }

      if (st.rightArt) {
        rightImg.src = st.rightArt;
        const flipCls = st.rightFlip ? ' vn-flip' : '';
        rightImg.className = `vn-art-img vn-art-right show${flipCls} ${active === 'right' || active === 'both' ? 'vn-speaking' : 'vn-listening'}`;
      } else {
        rightImg.className = 'vn-art-img vn-art-right';
      }

      modalBox?.classList.toggle('vn-box-left', active === 'left');
      modalBox?.classList.toggle('vn-box-right', active === 'right');
    } else {
      vnStage.style.display = 'none';
      leftImg.className = 'vn-art-img vn-art-left';
      rightImg.className = 'vn-art-img vn-art-right';
      modalBox?.classList.remove('vn-box-left', 'vn-box-right');
    }
  }

  const elderAv = document.getElementById('gtElderAvatar');
  if (elderAv) {
    const showElder = !hasVnArt && (activeKey === 'class' || activeKey === 'camp' || (st.speaker || '').includes('ผู้เฒ่า'));
    elderAv.style.display = showElder ? 'block' : 'none';
  }
  if (spk) {
    spk.textContent = st.speaker || '';
    spk.style.display = st.speaker ? 'block' : 'none';
  }
  if (ptr) ptr.textContent = st.pointer;
  ttl.textContent = st.title;
  body.innerHTML = st.body;
  if (okBtn) {
    const isLast = activeIdx === activeSteps.length - 1;
    okBtn.textContent = isLast ? (activeKey === 'story' ? 'ลุยเลย! ⚔️' : 'ตกลง (เข้าใจแล้ว!)') : 'ถัดไป →';
  }
  if (st.targetId) {
    document.getElementById(st.targetId)?.classList.add('tut-highlight');
  }
  bg.classList.add('open');
}

export function startGuidedTutorial(which: 'class' | 'camp', force = false): void {
  if (!force) {
    if (which === 'class' && save.seenClassTut) return;
    if (which === 'camp' && save.seenCampTut) return;
  }
  activeKey = which;
  activeStoryId = null;
  activeOnDone = null;
  activeSteps = which === 'class' ? CLASS_TUTORIAL_STEPS : CAMP_STORY_STEPS;
  activeIdx = 0;
  renderGuidedModal();
}

export function playStorySequence(storyId: string | null, steps: GuidedStep[], onDone?: () => void): void {
  if (storyId) {
    if (!Array.isArray(save.seenStoryIds)) save.seenStoryIds = [];
    if (save.seenStoryIds.includes(storyId)) {
      if (onDone) onDone();
      return;
    }
  }
  activeKey = 'story';
  activeStoryId = storyId;
  activeOnDone = onDone || null;
  activeSteps = steps;
  activeIdx = 0;
  renderGuidedModal();
}

export function nextGuidedStep(): void {
  SFX.click();
  if (activeIdx + 1 >= activeSteps.length) {
    skipGuidedTutorial();
  } else {
    activeIdx++;
    renderGuidedModal();
  }
}

export function skipGuidedTutorial(): void {
  SFX.click();
  if (activeKey === 'class') save.seenClassTut = true;
  if (activeKey === 'camp') save.seenCampTut = true;
  if (activeKey === 'story' && activeStoryId) {
    if (!Array.isArray(save.seenStoryIds)) save.seenStoryIds = [];
    if (!save.seenStoryIds.includes(activeStoryId)) save.seenStoryIds.push(activeStoryId);
  }
  persistSave();
  const doneCb = activeOnDone;
  activeIdx = -1;
  activeKey = null;
  activeStoryId = null;
  activeOnDone = null;
  activeSteps = [];
  renderGuidedModal();
  if (doneCb) doneCb();
}
