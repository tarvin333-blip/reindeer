import { SFX } from '../audio/sfx';
import { HAIR_COLORS, TRIM_COLORS } from '../data/palette';
import { CLASSES, HAIR_STYLES, RACES, type ClassId, type RaceId } from '../data/racesAndClasses';
import { drawHero24 } from '../graphics/heroRenderer';
import { ccDraft, DEFAULT_SAVE, persistSave, save, setCcDraft, setSave, uiFlags } from '../state/saveStore';
import { showScreen, showToast } from './screenManager';

export function segBar(lbl: string, filled: number, type: string): string {
  const pips = Array.from({ length: 8 }, (_, i) => `<div class="seg-pip ${i < filled ? 'pip-' + type : ''}"></div>`).join('');
  return `<div class="seg-row"><span class="px-font seg-lbl">${lbl}</span><div class="seg-track">${pips}</div></div>`;
}

export function openRecustomize(): void {
  SFX.click();
  uiFlags.isRecustomize = true;
  setCcDraft({
    name: save.name,
    raceId: save.raceId,
    hairColor: save.hairColor,
    hairStyle: save.hairStyle || 0,
    trimColor: save.trimColor,
    classId: save.classId
  });
  showScreen('charCreateScreen');
}

export function ccGoBack(): void {
  SFX.click();
  showScreen(uiFlags.isRecustomize ? 'lobbyScreen' : 'titleScreen');
}

export function renderCharCreate(): void {
  const nameInp = document.getElementById('heroNameInput') as HTMLInputElement | null;
  if (nameInp) {
    nameInp.value = ccDraft.name;
    nameInp.oninput = () => {
      ccDraft.name = nameInp.value.trim() || 'โนเอล';
    };
  }

  const nextTxt = document.getElementById('btnCcNextTxt');
  if (nextTxt) {
    nextTxt.textContent = uiFlags.isRecustomize ? 'บันทึกและกลับแคมป์' : 'ถัดไป: เลือกคลาส';
  }

  drawHero24(document.getElementById('ccPreviewCanvas') as HTMLCanvasElement | null, {
    raceId: ccDraft.raceId,
    hairColor: ccDraft.hairColor,
    hairStyle: ccDraft.hairStyle,
    trimColor: ccDraft.trimColor,
    naked: true
  });

  const hairSwatches = document.getElementById('hairSwatches');
  if (hairSwatches) {
    hairSwatches.innerHTML = HAIR_COLORS.map(col =>
      `<div class="swatch ${ccDraft.hairColor === col ? 'active' : ''}" style="background-color:${col};" onclick="pickCcHair('${col}')"></div>`
    ).join('');
  }

  const trimSwatches = document.getElementById('trimSwatches');
  if (trimSwatches) {
    trimSwatches.innerHTML = TRIM_COLORS.map(col =>
      `<div class="swatch ${ccDraft.trimColor === col ? 'active' : ''}" style="background-color:${col};" onclick="pickCcTrim('${col}')"></div>`
    ).join('');
  }

  const styles = HAIR_STYLES[ccDraft.raceId] || HAIR_STYLES.human_m;
  const hairStyleGrid = document.getElementById('hairStyleGrid');
  if (hairStyleGrid) {
    hairStyleGrid.innerHTML = styles.map((st, idx) =>
      `<button class="hair-btn ${ccDraft.hairStyle === idx ? 'active' : ''}" onclick="pickCcHairStyle(${idx})">${idx + 1}. ${st.name}</button>`
    ).join('');
  }

  const raceGrid = document.getElementById('raceGrid');
  if (raceGrid) {
    raceGrid.innerHTML = RACES.map(r => `
      <div class="race-card ${ccDraft.raceId === r.id ? 'selected' : ''}" onclick="pickCcRace('${r.id}')">
        <div class="race-art-pad"><canvas id="rcPrev_${r.id}" class="px sp-24-2x" width="24" height="24"></canvas></div>
        <span class="px-font" style="font-size:7.5px;">${r.en}</span>
        <span style="font-size:10.5px; font-weight:700; color:var(--ink-muted);">${r.th}</span>
      </div>
    `).join('');
  }

  RACES.forEach(r =>
    drawHero24(document.getElementById('rcPrev_' + r.id) as HTMLCanvasElement | null, {
      raceId: r.id,
      hairColor: ccDraft.hairColor,
      hairStyle: r.id === ccDraft.raceId ? ccDraft.hairStyle : 0,
      trimColor: ccDraft.trimColor,
      naked: true
    })
  );

  const curR = RACES.find(r => r.id === ccDraft.raceId) || RACES[0];
  const descBox = document.getElementById('ccDescBox');
  if (descBox) descBox.textContent = curR.desc;
}

export function pickCcHair(col: string): void {
  SFX.click();
  ccDraft.hairColor = col;
  renderCharCreate();
}

export function pickCcHairStyle(idx: number): void {
  SFX.click();
  ccDraft.hairStyle = idx;
  renderCharCreate();
}

export function pickCcTrim(col: string): void {
  SFX.click();
  ccDraft.trimColor = col;
  renderCharCreate();
}

export function pickCcRace(rid: RaceId): void {
  SFX.click();
  ccDraft.raceId = rid;
  ccDraft.hairStyle = 0;
  renderCharCreate();
}

export function goClassSelect(): void {
  SFX.click();
  const nameInp = document.getElementById('heroNameInput') as HTMLInputElement | null;
  const nm = nameInp ? nameInp.value.trim() : '';
  ccDraft.name = nm || 'โนเอล';
  if (uiFlags.isRecustomize) {
    save.name = ccDraft.name;
    save.raceId = ccDraft.raceId;
    save.hairColor = ccDraft.hairColor;
    save.hairStyle = ccDraft.hairStyle;
    save.trimColor = ccDraft.trimColor;
    persistSave();
    showToast('บันทึกการปรับแต่งตัวละครแล้ว!');
    showScreen('lobbyScreen');
    return;
  }
  showScreen('classSelectScreen');
}

export function renderClassSelect(): void {
  const list = Object.values(CLASSES);
  const classGrid = document.getElementById('classGrid');
  if (classGrid) {
    classGrid.innerHTML = list.map(cls => `
      <div class="class-card ${ccDraft.classId === cls.id ? 'selected' : ''}" onclick="pickCcClass('${cls.id}')">
        <div class="px-font class-card-top">${cls.en}</div>
        <div class="class-card-art"><canvas id="csPrev_${cls.id}" class="px sp-24-2x" width="24" height="24"></canvas></div>
        <div class="class-card-tag">${cls.tag}</div>
      </div>
    `).join('');
  }

  list.forEach(cls =>
    drawHero24(document.getElementById('csPrev_' + cls.id) as HTMLCanvasElement | null, {
      raceId: ccDraft.raceId,
      hairColor: ccDraft.hairColor,
      hairStyle: ccDraft.hairStyle,
      trimColor: ccDraft.trimColor,
      equipped: cls.starter
    })
  );

  const cur = CLASSES[ccDraft.classId] || CLASSES.striker;
  const csName = document.getElementById('csName');
  const csTag = document.getElementById('csTag');
  const csBars = document.getElementById('csBars');
  const csSkills = document.getElementById('csSkills');

  if (csName) csName.textContent = `${cur.en} — ${cur.th}`;
  if (csTag) csTag.textContent = `${cur.tag} • CRIT ${cur.baseCrit}%`;
  if (csBars) {
    csBars.innerHTML =
      segBar('HP', cur.bars.hp, 'hp') +
      segBar('ATK', cur.bars.atk, 'atk') +
      segBar('DEF', cur.bars.def, 'def') +
      segBar('MAG', cur.bars.mag, 'mag');
  }
  if (csSkills) {
    csSkills.innerHTML =
      `<div><b>⚡ Active (${cur.activeName}):</b> ${cur.activeDesc}</div>` +
      `<div style="margin-top:4px;"><b>✨ Passive:</b> ${cur.passiveDesc}</div>`;
  }
}

export function pickCcClass(cid: ClassId): void {
  SFX.click();
  ccDraft.classId = cid;
  renderClassSelect();
}

export function confirmClassAndEnterLobby(): void {
  SFX.craft();
  const cls = CLASSES[ccDraft.classId] || CLASSES.striker;
  const fresh = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SAVE)), {
    hasSave: true,
    name: ccDraft.name,
    raceId: ccDraft.raceId,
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
  showScreen('lobbyScreen');
  showToast(`ยินดีต้อนรับ ${save.name} (${cls.th})!`);
}
