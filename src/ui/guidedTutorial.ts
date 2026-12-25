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
  finishLabel?: string;
}

// Native direction of the standing portraits. NPCs and cut-ins use their own art.
const portraitFacing: Record<string, 'left' | 'right'> = {
  striker: 'right', cleric: 'right', scythe: 'right',
  archer: 'right', vanguard: 'right', frost: 'right',
};

function portraitFlip(art: string, side: 'left' | 'right'): boolean {
  const match = art.match(/\/portraits\/([a-z]+)\.png(?:[?#]|$)/);
  return !!match && portraitFacing[match[1]] === side;
}

// Few words before the first fight (PATCH 275): the screen explains itself, everything else is in the MANUAL.
const CLASS_TUTORIAL_STEPS: GuidedStep[] = [
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '❄️ A stranger in the snow',
    targetId: 'csShowcaseStage',
    title: 'Who are you, traveller?',
    body: '<b>Striker</b> is fast • <b>Vanguard</b> is tough • <b>Frost Mage</b> freezes • <b>Cleric</b> heals.<br>Pick the hero you like best and give them a name. You can have four heroes later.',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  }
];

const CAMP_STORY_STEPS: GuidedStep[] = [
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '❄️ Story begins',
    targetId: 'campViewport',
    title: 'You can fight! We need you. (1/2)',
    body: '<i>"Krampus and his demons have taken the snowlands around us. This village is all that is left. Help us rebuild it, and we will help you beat them!"</i>',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬇️ Village buildings',
    targetId: 'campQuickBar',
    title: 'Three small steps, then the Wilds (2/2)',
    body: '<b>Cabin</b>: your team and gear • <b>Tavern</b>: new units • <b>Forge</b>: make them stronger.<br>Follow the red arrow. After that the <b>gate</b> to the Wilds is open!',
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
        const shouldFlip = st.leftFlip ?? portraitFlip(st.leftArt, 'left');
        const leftFlipCls = shouldFlip ? ' vn-flip' : '';
        leftImg.className = `vn-art-img vn-art-left show${leftFlipCls} ${active === 'left' || active === 'both' ? 'vn-speaking' : 'vn-listening'}`;
      } else {
        leftImg.className = 'vn-art-img vn-art-left';
      }

      if (st.rightArt) {
        rightImg.src = st.rightArt;
        const shouldFlip = st.rightFlip ?? portraitFlip(st.rightArt, 'right');
        const flipCls = shouldFlip ? ' vn-flip' : '';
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
    const showElder = !hasVnArt && (activeKey === 'class' || activeKey === 'camp' || (st.speaker || '').includes('Elder'));
    elderAv.style.display = showElder ? 'block' : 'none';
  }
  if (spk) {
    spk.textContent = st.speaker || '';
    spk.style.display = st.speaker ? 'block' : 'none';
  }
  if (ptr) ptr.textContent = st.pointer;
  ttl.textContent = st.title;
  body.innerHTML = st.body;
  body.scrollTop = 0;
  if (okBtn) {
    const isLast = activeIdx === activeSteps.length - 1;
    okBtn.textContent = isLast ? (st.finishLabel || (activeKey === 'story' ? 'LET\'S GO! ⚔️' : 'OK (GOT IT!)')) : 'NEXT →';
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
