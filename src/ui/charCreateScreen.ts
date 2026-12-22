import { hasRig, mountRig } from '../graphics/artRig';
import { SFX } from '../audio/sfx';
import { CLASSES, describeNormalAttack, type ClassId } from '../data/racesAndClasses';
import { drawMenuHero } from '../graphics/heroSprites';
import { CLASS_UNLOCKS, ccDraft, DEFAULT_SAVE, isClassUnlocked, persistSave, save, setCcDraft, setSave, uiFlags } from '../state/saveStore';
import { publishMyDefenseProfile, pvpState, syncHallOfFame } from '../online/pvpService';
import { startGuidedTutorial } from './guidedTutorial';
import { enterLobbyWithPreload, showScreen, showToast } from './screenManager';

export function segBar(lbl: string, filled: number, type: string): string {
  const pips = Array.from({ length: 8 }, (_, i) => `<div class="seg-pip ${i < filled ? 'pip-' + type : ''}"></div>`).join('');
  return `<div class="seg-row"><span class="px-font seg-lbl">${lbl}</span><div class="seg-track">${pips}</div></div>`;
}

export function openRecustomize(): void {
  SFX.click();
  uiFlags.isRecustomize = true;
  setCcDraft({
    name: save.name,
    raceId: CLASSES[save.classId].raceId,
    hairColor: save.hairColor,
    hairStyle: save.hairStyle || 0,
    trimColor: save.trimColor,
    classId: save.classId
  });
  showScreen('charCreateScreen');
}

/** The placeholder name every hero used to start with: players must pick their own (PATCH 61). */
export function isDefaultHeroName(n: string | undefined): boolean {
  const t = (n || '').trim().toLowerCase();
  return !t || t === 'noel' || t === 'โนเอล';
}

/**
 * Hero names must be the player's own and unique among online heroes (case-insensitive).
 * The player's own online avatar (same pvpId) never counts as a clash. Offline: the cached list is used.
 */
async function checkHeroName(raw: string): Promise<string | null> {
  const n = raw.trim();
  if (n.length < 2) return 'Type a hero name first (2–12 letters).';
  if (isDefaultHeroName(n)) return '"Noel" is the sample name. Please choose your own!';
  try {
    await syncHallOfFame(true);
  } catch { /* offline: use the cached list */ }
  const key = n.toLowerCase();
  const taken = pvpState.profiles.some(p => !p.isBot && p.id !== save.pvpId && (p.name || '').trim().toLowerCase() === key);
  return taken ? `"${n}" is already taken by another hero. Try another name!` : null;
}

let nameChecking = false;
async function nameOk(inputId: string): Promise<boolean> {
  if (nameChecking) return false;
  const inp = document.getElementById(inputId) as HTMLInputElement | null;
  const nm = (inp?.value || ccDraft.name || '').trim();
  nameChecking = true;
  const err = await checkHeroName(nm);
  nameChecking = false;
  if (err) {
    SFX.lose();
    showToast(`✏️ ${err}`);
    if (inp) {
      inp.classList.remove('name-bad');
      void inp.offsetWidth;
      inp.classList.add('name-bad');
      inp.focus();
    }
    return false;
  }
  ccDraft.name = nm;
  return true;
}

export function ccGoBack(): void {
  SFX.click();
  if (isDefaultHeroName(save.name)) {
    showToast('✏️ Please give your hero a name of your own first!');
    return;
  }
  showScreen('lobbyScreen');
}

export function renderCharCreate(): void {
  const nameInp = document.getElementById('heroNameInput') as HTMLInputElement | null;
  if (nameInp) {
    nameInp.value = ccDraft.name;
    nameInp.oninput = () => {
      ccDraft.name = nameInp.value.trim();
    };
  }

  const nextTxt = document.getElementById('btnCcNextTxt');
  if (nextTxt) {
    nextTxt.textContent = 'SAVE & RETURN TO CAMP';
  }

  drawMenuHero(document.getElementById('ccPreviewCanvas') as HTMLCanvasElement | null, { classId: save.classId });

  const descBox = document.getElementById('ccDescBox');
  if (descBox) descBox.textContent = `${CLASSES[save.classId].en} LV.${save.level}. Friends see this name in their village and in PvP.`;
}

export async function goClassSelect(): Promise<void> {
  SFX.click();
  if (!(await nameOk('heroNameInput'))) return;
  save.name = ccDraft.name;
  persistSave();
  void publishMyDefenseProfile(); // friends' villages show the new name/look right away
  showToast('Hero name saved!');
  showScreen('lobbyScreen');
}

const CLASS_ORDER: ClassId[] = ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe'];

export const CLASS_QUOTES: Record<ClassId, string> = {
  striker: '⚔️ "Blade ready! Let\'s combo till the snow flies!"',
  vanguard: '🛡️ "Stay behind my shield... I will protect you!"',
  frost: '❄️ "Shall I freeze the enemy... or freeze your heart~?"',
  cleric: '🔔 "Tired? Have some warm cocoa before the fight ♥"',
  scythe: '❄️ "Winter is only a harvest. Shall we begin?"',
  archer: '🏹 "One arrow, one wish. Don\'t blink, deer-friend."'
};

const CLASS_ACCENT: Record<ClassId, string> = {
  striker: '#ff8f7a', vanguard: '#c8b0f4', frost: '#93dcff', cleric: '#ffe08a', archer: '#a6e08a', scythe: '#c79bff'
};
let skillTab = 1; // the ultimate is what sets the classes apart
export function csSkillTab(i: number): void {
  SFX.click();
  skillTab = i;
  renderClassSelect();
}

let csSwipeBound = false;
function ensureCarouselSwipe(): void {
  if (csSwipeBound) return;
  const stage = document.getElementById('csShowcaseStage');
  if (!stage) return;
  csSwipeBound = true;
  let startX = 0;
  stage.addEventListener('pointerdown', e => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'BUTTON') return;
    startX = e.clientX;
  });
  stage.addEventListener('pointerup', e => {
    if (!startX) return;
    const dx = e.clientX - startX;
    startX = 0;
    if (Math.abs(dx) >= 36) {
      stepCcClass(dx < 0 ? 1 : -1);
    }
  });
}

export function renderClassSelect(): void {
  ensureCarouselSwipe();
  const list = Object.values(CLASSES);
  const nameInp = document.getElementById('csHeroNameInput') as HTMLInputElement | null;
  if (nameInp) {
    nameInp.value = ccDraft.name;
    nameInp.oninput = () => {
      ccDraft.name = nameInp.value.trim();
    };
  }

  const classGrid = document.getElementById('classGrid');
  if (classGrid) {
    classGrid.innerHTML = list.map(cls => {
      const lk = !isClassUnlocked(cls.id);
      return `<button class="pick-slot ${ccDraft.classId === cls.id ? 'on' : ''} ${lk ? 'locked' : ''}" onclick="pickCcClass('${cls.id}')" title="${lk ? 'Locked' : cls.en}" aria-label="${lk ? 'Locked class' : cls.en}">
        <canvas id="csPrev_${cls.id}" class="px sp-24-2x" width="24" height="24"></canvas></button>`;
    }).join('') + `<div class="pick-slot locked soon" title="Coming soon: ${CLASS_UNLOCKS.postgame_slot.label}"><span>?</span></div>`;
  }

  list.forEach(cls =>
    drawMenuHero(document.getElementById('csPrev_' + cls.id) as HTMLCanvasElement | null, {
      raceId: cls.raceId,
      classId: cls.id,
      hairColor: ccDraft.hairColor,
      hairStyle: ccDraft.hairStyle,
      trimColor: ccDraft.trimColor,
      equipped: cls.starter
    })
  );

  const cur = CLASSES[ccDraft.classId] || CLASSES.striker;
  ccDraft.raceId = cur.raceId;
  const activeIdx = Math.max(0, CLASS_ORDER.indexOf(cur.id));

  const screen = document.getElementById('classSelectScreen');
  const stageEl = document.getElementById('csShowcaseStage');
  if (stageEl) stageEl.dataset.hero = isClassUnlocked(cur.id) ? cur.id : 'striker';
  screen?.style.setProperty('--cls', CLASS_ACCENT[cur.id]);

  // Rotate all 4 full-body heroes smoothly around the 3D Carousel Ring!
  const slides = document.querySelectorAll<HTMLElement>('#csCarouselRing .cs-car-slide');
  slides.forEach(el => {
    const cid = el.dataset.cid as ClassId;
    const idx = CLASS_ORDER.indexOf(cid);
    const n = CLASS_ORDER.length;
    const rel = (idx - activeIdx + n) % n; // 0 = center, 1 = right, n-1 = left, rest = back
    el.classList.remove('pos-center', 'pos-right', 'pos-back', 'pos-left');
    if (rel === 0) el.classList.add('pos-center');
    else if (rel === 1) el.classList.add('pos-right');
    else if (rel === n - 1) el.classList.add('pos-left');
    else el.classList.add('pos-back');
    el.classList.toggle('locked', !isClassUnlocked(cid));
    if (el instanceof HTMLImageElement) rigSlide(el, cid);
  });

  const csName = document.getElementById('csName');
  const csTag = document.getElementById('csTag');
  const csQuote = document.getElementById('csQuote');
  const csSkills = document.getElementById('csSkills');

  const locked = !isClassUnlocked(cur.id);
  if (csName) {
    csName.textContent = locked ? '???' : cur.en;
    csName.classList.remove('cs-pop');
    void csName.offsetWidth;
    csName.classList.add('cs-pop');
  }
  if (csTag) csTag.textContent = locked ? 'Hidden class' : `${cur.th} • ${cur.tag}`;
  if (csQuote) {
    csQuote.textContent = locked ? '🔒 A shadow lingers at the edge of camp...' : CLASS_QUOTES[cur.id];
    csQuote.classList.remove('cs-pop');
    void csQuote.offsetWidth;
    csQuote.classList.add('cs-pop');
  }

  // Smoothly glide all 5 stat bars to the newly selected class's values!
  const setSmoothBar = (key: string, pct: number, valLabel: string) => {
    const fill = document.getElementById(`csBar_${key}`);
    const val = document.getElementById(`csVal_${key}`);
    if (fill) fill.style.width = `${Math.max(12, Math.min(100, pct))}%`;
    if (val) val.textContent = valLabel;
  };
  setSmoothBar('hp', (cur.bars.hp / 8) * 100, `${cur.bars.hp}/8`);
  setSmoothBar('atk', (cur.bars.atk / 8) * 100, `${cur.bars.atk}/8`);
  setSmoothBar('def', (cur.bars.def / 8) * 100, `${cur.bars.def}/8`);
  setSmoothBar('mag', (cur.bars.mag / 8) * 100, `${cur.bars.mag}/8`);
  setSmoothBar('spd', Math.min(100, ((cur.baseSpd - 8) / 10) * 100), `${cur.baseSpd}`);

  const enter = document.getElementById('csEnterBtn') as HTMLButtonElement | null;
  if (enter) {
    enter.textContent = locked ? '🔒 LOCKED' : 'ENTER CAMP';
    enter.classList.toggle('btn-sage', !locked);
  }
  if (csSkills && locked) {
    const rule = CLASS_UNLOCKS[cur.id];
    const have = Math.min(rule.need, rule.progress());
    csSkills.innerHTML = `<div class="cs-skill-name">🔒 HOW TO UNLOCK</div><div class="cs-skill-text">${rule.label}</div>
      <div class="cs-unlock"><i style="width:${(have / rule.need) * 100}%"></i><span>${have} / ${rule.need}</span></div>`;
  } else if (csSkills) {
    const tabs = [
      ['⚔️', 'ATTACK', 'Normal attack', describeNormalAttack(cur.id)],
      ['⚡', 'ULTIMATE', cur.activeName, cur.activeDesc],
      ['✨', 'PASSIVE', 'Always on', cur.passiveDesc]
    ];
    const [, , name, text] = tabs[skillTab];
    csSkills.innerHTML = `<div class="cs-tabs">${tabs.map((t, i) =>
      `<button class="${i === skillTab ? 'on' : ''}" onclick="csSkillTab(${i})">${t[0]} ${t[1]}</button>`).join('')}</div>
      <div class="cs-skill-name">${name}</div><div class="cs-skill-text">${text}</div>`;
  }

  startGuidedTutorial('class', false);
}

/** Swap a still portrait for its moving canvas. The <img> stays in the page as the fallback. */
export function rigSlide(img: HTMLImageElement, cid: ClassId): void {
  if (img.dataset.rig || !hasRig(cid)) return;
  img.dataset.rig = '1';
  const view = mountRig(cid, img, () => {
    img.style.display = 'none';
    view!.canvas.style.visibility = '';
  });
  if (!view) return;
  const cv = view.canvas;
  cv.className = img.className;
  cv.dataset.cid = cid;
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', img.alt);
  cv.style.visibility = 'hidden';
  cv.addEventListener('rigfail', () => { img.style.display = ''; cv.remove(); });
  img.after(cv);
}

export function stepCcClass(delta: number): void {
  const curIdx = Math.max(0, CLASS_ORDER.indexOf(ccDraft.classId));
  const nextId = CLASS_ORDER[(curIdx + delta + CLASS_ORDER.length) % CLASS_ORDER.length];
  pickCcClass(nextId);
}

export function pickCcClass(cid: ClassId): void {
  SFX.carouselSpin(cid);
  ccDraft.classId = cid;
  ccDraft.raceId = CLASSES[cid].raceId;
  renderClassSelect();
}

export async function confirmClassAndEnterLobby(): Promise<void> {
  if (!isClassUnlocked(ccDraft.classId)) {
    SFX.click();
    showToast(`🔒 Locked: ${CLASS_UNLOCKS[ccDraft.classId].label}`);
    return;
  }
  if (!(await nameOk('csHeroNameInput'))) return;
  SFX.win();

  const cls = CLASSES[ccDraft.classId] || CLASSES.striker;
  const fresh = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), {
    hasSave: true,
    name: ccDraft.name,
    // One online identity per device: a New Game replaces the old avatar instead of leaving a copy behind
    pvpId: save.pvpId,
    raceId: cls.raceId,
    hairColor: ccDraft.hairColor,
    hairStyle: ccDraft.hairStyle,
    trimColor: ccDraft.trimColor,
    classId: cls.id,
    muted: save.muted,
    equipped: { head: cls.starter.head, outfit: cls.starter.outfit, weapon: cls.starter.weapon },
    inventory: [cls.starter.head, cls.starter.outfit, cls.starter.weapon]
  });
  setSave(fresh);
  uiFlags.selectedInvId = cls.starter.weapon;
  uiFlags.lobbyAbPreview = 0;
  persistSave();
  enterLobbyWithPreload(() => {
    showToast(`Welcome, ${save.name} (${cls.th})!`);
  });
}
