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

const CLASS_TUTORIAL_STEPS: GuidedStep[] = [
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬆️ Character stage & hero name',
    targetId: 'csShowcaseStage',
    title: 'Choose your Reindeer Tribe hero (1/3)',
    body: 'Welcome to <b>Xmas Merge RPG!</b> Above is your hero\'s look. You can type any hero name you like in the box at the bottom.',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬇️ Pick 1 of 4 tribe classes',
    targetId: 'classGrid',
    title: 'Strengths of each class (2/3)',
    body: '<b>Striker</b> hits fast with strong combos • <b>Vanguard</b> is the toughest shield-bearer • <b>Frost Mage</b> freezes bosses • <b>Cleric</b> heals and raises shields (every class has different skills and ultimates!)',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬇️ Stats & class skills',
    targetId: 'csDetailPanel',
    title: 'Learn the stats (3/3)',
    body: '<b>HP</b> = health • <b>ATK</b> = attack damage • <b>DEF</b> = reduces boss damage • <b>MAG</b> = magic and healing power. Tap <b>ATTACK</b>, <b>ULTIMATE</b> and <b>PASSIVE</b> to read each skill. When ready, press <b>ENTER CAMP</b>!',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  }
];

const CAMP_STORY_STEPS: GuidedStep[] = [
  {
    speaker: '📜 PROLOGUE — The Reindeer Elder of the Winter Village',
    pointer: '❄️ Story begins',
    targetId: 'campViewport',
    title: 'The Reindeer Village is under attack! (1/4)',
    body: '<i>"The peaceful winter night has been shattered... Krampus\' demon army has seized all 5 snowlands! As a warrior of the Reindeer Tribe, rebuild the village and set out to defeat them!"</i>',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬆️ 2D snow camp & NPCs',
    targetId: 'campViewport',
    title: 'Explore the village freely (2/4)',
    body: 'Tap the snow to stroll around the campfire (or use WASD). <b>Villagers and merchants</b> return to their posts as you unlock buildings!',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬇️ Village building bar',
    targetId: 'campQuickBar',
    title: 'Farm coins to unlock & upgrade camp (3/4)',
    body: '<b>Cabin</b> (equip gear / build a 5-unit team) • <b>Shop</b> (buy buffs) • <b>Forge</b> (craft / level up units) • <b>Tavern</b> (recruit / quests / bonds ♥)',
    rightArt: './assets/npcs/cabin.png',
    activeSide: 'right'
  },
  {
    speaker: '🦌 Reindeer Elder',
    pointer: '⬇️ Gate to the outside (the Wilds)',
    targetId: 'qw_gate',
    title: 'Ready to hunt demons! (4/4)',
    body: 'When your team is ready, walk to the <b>gate</b> at the top and tap <b>EXPLORE</b> to roam the <b>snowy Wilds</b>, fight monsters and face your first boss!',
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
