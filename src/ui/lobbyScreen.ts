import { SFX } from '../audio/sfx';
import { ITEMS, STAGES, type EquipSlot } from '../data/itemsAndStages';
import { CLASSES } from '../data/racesAndClasses';
import { TIER_SPECS, UNIT_STYLES, type UnitStyleKey } from '../data/units';
import { drawBoss24, getUnitSprite16 } from '../graphics/bossAndUnitRenderer';
import { drawHero24 } from '../graphics/heroRenderer';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { getPlayerStats, persistSave, save, uiFlags, xpToNext } from '../state/saveStore';
import { segBar } from './charCreateScreen';
import { showToast } from './screenManager';

interface DragState {
  id: string;
  slot: EquipSlot;
  startX: number;
  startY: number;
  dragging: boolean;
}

let dragState: DragState | null = null;

export function switchLobbyTab(name: 'Hero' | 'Dungeon' | 'Craft' | 'Deck'): void {
  SFX.click();
  (['Hero', 'Dungeon', 'Craft', 'Deck'] as const).forEach(t => {
    document.getElementById('tab' + t)?.classList.toggle('active', t === name);
    document.getElementById('pane' + t)?.classList.toggle('active', t === name);
  });
  renderLobby();
}

export function setAbPreview(st: number): void {
  SFX.click();
  uiFlags.lobbyAbPreview = st;
  [0, 1, 2].forEach(i => document.getElementById('abBtn' + i)?.classList.toggle('active', i === st));
  drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: uiFlags.lobbyAbPreview });
}

export function renderLobby(): void {
  const st = getPlayerStats();
  const cls = CLASSES[save.classId];

  const lbName = document.getElementById('lbName');
  const lbSub = document.getElementById('lbSub');
  const lbCoins = document.getElementById('lbCoins');
  const lbGems = document.getElementById('lbGems');
  if (lbName) lbName.textContent = save.name;
  if (lbSub) lbSub.textContent = `LV.${save.level} ${cls.en}`;
  if (lbCoins) lbCoins.textContent = String(save.coins);
  if (lbGems) lbGems.textContent = String(save.gems);

  drawHero24(document.getElementById('lobbyMiniCanvas') as HTMLCanvasElement | null, { abStage: 0 });
  drawHero24(document.getElementById('lobbyHeroCanvas') as HTMLCanvasElement | null, { abStage: uiFlags.lobbyAbPreview });

  const sheetTitle = document.getElementById('sheetTitle');
  const sheetXp = document.getElementById('sheetXp');
  const lobbyBars = document.getElementById('lobbyBars');
  if (sheetTitle) sheetTitle.textContent = `${save.name} — ${cls.th}`;
  if (sheetXp) sheetXp.textContent = `LV.${save.level} • XP ${save.xp}/${xpToNext(save.level)} • CRIT ${st.crit}%`;

  const toPip = (v: number, max: number) => Math.max(1, Math.min(8, Math.round((v / max) * 8)));
  if (lobbyBars) {
    lobbyBars.innerHTML =
      segBar('HP', toPip(st.maxHp, 360), 'hp') +
      segBar('ATK', toPip(st.atk, 70), 'atk') +
      segBar('DEF', toPip(st.def, 36), 'def') +
      segBar('MAG', toPip(st.mag, 55), 'mag');
  }

  const slotNames: Record<EquipSlot, string> = { head: 'หัว (หมวก)', weapon: 'มือ (อาวุธ)', outfit: 'ตัว (ชุด)' };
  const equip3Grid = document.getElementById('equip3Grid');
  if (equip3Grid) {
    equip3Grid.innerHTML = (['head', 'weapon', 'outfit'] as const).map(sl => {
      const it = ITEMS[save.equipped[sl]];
      return `<div id="eqDrop_${sl}" class="eq-slot" data-slot="${sl}" onclick="selectInv('${save.equipped[sl]}')">
        <span class="eq-slot-lbl">${slotNames[sl]}</span>
        <div class="eq-slot-icon-box"><canvas id="eqIco_${sl}" class="px ic-16-2x" width="16" height="16"></canvas></div>
        <span class="eq-slot-name">${it ? it.name : '-'}</span>
      </div>`;
    }).join('');
  }
  (['head', 'weapon', 'outfit'] as const).forEach(sl =>
    drawItemIcon16(document.getElementById('eqIco_' + sl) as HTMLCanvasElement | null, save.equipped[sl])
  );

  (['all', 'head', 'weapon', 'outfit'] as const).forEach(f => {
    document.getElementById('flt_' + f)?.classList.toggle('active', uiFlags.invFilter === f);
  });

  const filteredInv = save.inventory.filter(id => ITEMS[id] && (uiFlags.invFilter === 'all' || ITEMS[id].slot === uiFlags.invFilter));
  const invTotal = Math.max(10, Math.ceil(filteredInv.length / 5) * 5);
  const shortSlot: Record<EquipSlot, string> = { head: 'หัว', weapon: 'มือ', outfit: 'ตัว' };
  const cells: string[] = [];
  for (let i = 0; i < invTotal; i++) {
    const id = filteredInv[i];
    if (id && ITEMS[id]) {
      const it = ITEMS[id];
      const isEq = save.equipped[it.slot] === id;
      cells.push(`<div class="inv-cell ${isEq ? 'equipped' : ''} ${uiFlags.selectedInvId === id ? 'selected' : ''}" onpointerdown="onInvPointerDown(event,'${id}')">
        <span class="inv-cell-tag">${shortSlot[it.slot]}</span>
        <canvas id="invIco_${i}" class="px ic-16-2x" width="16" height="16"></canvas>
      </div>`);
    } else {
      cells.push(`<div class="inv-cell" style="opacity:0.38; cursor:default;"></div>`);
    }
  }
  const invGrid = document.getElementById('invGrid');
  if (invGrid) invGrid.innerHTML = cells.join('');
  filteredInv.forEach((id, i) =>
    drawItemIcon16(document.getElementById('invIco_' + i) as HTMLCanvasElement | null, id)
  );

  const info = document.getElementById('invInfo');
  if (info) {
    if (uiFlags.selectedInvId && ITEMS[uiFlags.selectedInvId]) {
      const it = ITEMS[uiFlags.selectedInvId];
      const isEq = save.equipped[it.slot] === uiFlags.selectedInvId;
      info.innerHTML = `<div style="min-width:0;"><b>${it.name}</b> <span style="color:var(--ink-muted);">(${shortSlot[it.slot]})</span><br/>HP+${it.hp} ATK+${it.atk} DEF+${it.def} MAG+${it.mag} <span style="color:#a8493c;">CRIT+${it.crit || 0}%</span></div>` +
        (isEq ? `<span class="px-font" style="font-size:7px; color:var(--sage-d); flex-shrink:0;">EQUIPPED</span>` : `<button class="px-btn btn-sage" style="font-size:10px; padding:5px 8px; flex-shrink:0;" onclick="equipItem('${it.id}')">สวมใส่</button>`);
    } else {
      info.innerHTML = '<span>ลากไอเทมไปวางในช่อง หัว/มือ/ตัว หรือแตะเพื่อดูสเตตัส</span>';
    }
  }

  // TAB 2: DUNGEON LIST
  const dungeonList = document.getElementById('dungeonList');
  if (dungeonList) {
    dungeonList.innerHTML = STAGES.map(s => {
      const stCount = save.stars[s.id] || 0;
      const starsHtml = [1, 2, 3].map(n => `<canvas class="px ic-12-1x" data-icon="${n <= stCount ? 'star' : 'star_empty'}" width="12" height="12"></canvas>`).join('');
      return `<div class="list-card">
        <div class="px-surface" style="padding:2px; background-color:var(--stage-slate);">
          <canvas id="dgBoss_${s.id}" class="px sp-24-2x" width="24" height="24"></canvas>
        </div>
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:4px;">
            <span class="px-font" style="font-size:7.5px; color:var(--berry-d);">STAGE ${s.id}</span>
            <span style="display:inline-flex; gap:2px;">${starsHtml}</span>
          </div>
          <div style="font-size:12px; font-weight:700;">${s.boss}</div>
          <div style="font-size:10px; color:var(--ink-muted);">HP ${s.hp} • ATK ${s.atk} • +${s.coins}G +${s.gems}เพชร</div>
        </div>
        <button class="px-btn btn-berry" style="font-size:10.5px; padding:6px 9px;" onclick="startBattle(${s.id})">ลุย!</button>
      </div>`;
    }).join('');
  }
  STAGES.forEach(s => drawBoss24(document.getElementById('dgBoss_' + s.id) as HTMLCanvasElement | null, s, 0, false));

  // TAB 3: CRAFT LIST
  const craftables = Object.values(ITEMS).filter(it => it.cost);
  const craftList = document.getElementById('craftList');
  if (craftList) {
    craftList.innerHTML = craftables.map(it => {
      const owned = save.inventory.includes(it.id);
      const cost = it.cost!;
      const canAfford = save.coins >= cost.coins && save.gems >= cost.gems;
      return `<div class="list-card">
        <div class="px-surface" style="padding:3px; background-color:var(--stage-slate);">
          <canvas id="crIco_${it.id}" class="px ic-16-2x" width="16" height="16"></canvas>
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:11.5px; font-weight:700;">${it.name} <span style="font-size:9.5px; color:var(--ink-muted);">(${shortSlot[it.slot]})</span></div>
          <div style="font-size:9.5px; color:var(--ink-muted);">HP+${it.hp} ATK+${it.atk} DEF+${it.def} MAG+${it.mag} CRIT+${it.crit || 0}%</div>
          <div style="font-size:10px; font-weight:700; color:var(--gold-d);">${cost.coins} เหรียญ • ${cost.gems} เพชร</div>
        </div>
        ${owned
          ? `<span class="px-font" style="font-size:7px; color:var(--sage-d);">OWNED</span>`
          : `<button class="px-btn btn-gold" style="font-size:10px; padding:6px 8px;" ${canAfford ? '' : 'disabled'} onclick="craftItem('${it.id}')">คราฟต์</button>`}
      </div>`;
    }).join('');
  }
  craftables.forEach(it => drawItemIcon16(document.getElementById('crIco_' + it.id) as HTMLCanvasElement | null, it.id));

  // TAB 4: DECK LIST
  const deckList = document.getElementById('deckList');
  if (deckList) {
    deckList.innerHTML = TIER_SPECS.map((ts, idx) => {
      const sk = save.deck[idx] || 'mascots';
      const u = UNIT_STYLES[sk][idx];
      return `<div class="list-card" style="padding:5px 7px;">
        <div class="px-surface" style="padding:2px; background-color:var(--stage-slate);">
          <canvas id="dkIco_${idx}" class="px ic-16-2x" width="16" height="16"></canvas>
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-size:11px; font-weight:700;">ขั้น ${ts.tier}: ${u.name}</div>
          <div style="font-size:9.5px; color:var(--ink-muted);">DMG ${ts.dmg} • ${ts.trait}</div>
        </div>
        <div style="display:flex; gap:3px;">
          <button class="deck-btn ${sk === 'boys' ? 'active' : ''}" onclick="setDeckTier(${idx},'boys')">ช</button>
          <button class="deck-btn ${sk === 'girls' ? 'active' : ''}" onclick="setDeckTier(${idx},'girls')">ญ</button>
          <button class="deck-btn ${sk === 'mascots' ? 'active' : ''}" onclick="setDeckTier(${idx},'mascots')">สัตว์</button>
        </div>
      </div>`;
    }).join('');
  }
  TIER_SPECS.forEach((ts, idx) => {
    const el = document.getElementById('dkIco_' + idx) as HTMLCanvasElement | null;
    if (el) {
      const c = el.getContext('2d');
      if (c) {
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, 16, 16);
        c.drawImage(getUnitSprite16(save.deck[idx] || 'mascots', ts.tier), 0, 0);
      }
    }
  });

  hydrateAllIcons();
}

export function setInvFilter(f: 'all' | EquipSlot): void {
  SFX.click();
  uiFlags.invFilter = f;
  renderLobby();
}

export function selectInv(id: string): void {
  SFX.click();
  uiFlags.selectedInvId = id;
  renderLobby();
}

export function equipItem(id: string): void {
  const it = ITEMS[id];
  if (!it) return;
  uiFlags.selectedInvId = id;
  save.equipped[it.slot] = id;
  SFX.craft();
  persistSave();
  renderLobby();
  showToast(`สวมใส่ ${it.name} แล้ว!`);
}

export function onInvPointerDown(e: PointerEvent, itemId: string): void {
  const it = ITEMS[itemId];
  if (!it) return;
  e.preventDefault();
  dragState = {
    id: itemId,
    slot: it.slot,
    startX: e.clientX,
    startY: e.clientY,
    dragging: false
  };
}

export function initLobbyDragAndDrop(): void {
  window.addEventListener('pointermove', e => {
    if (!dragState) return;
    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    if (!dragState.dragging && dist > 6) {
      dragState.dragging = true;
      const ghost = document.getElementById('dragGhost');
      drawItemIcon16(document.getElementById('dragGhostCanvas') as HTMLCanvasElement | null, dragState.id);
      ghost?.classList.add('active');
      document.getElementById('eqDrop_' + dragState.slot)?.classList.add('drop-ready');
    }
    if (dragState.dragging) {
      const ghost = document.getElementById('dragGhost');
      if (ghost) {
        ghost.style.left = `${e.clientX - 22}px`;
        ghost.style.top = `${e.clientY - 22}px`;
      }
      const target = document.getElementById('eqDrop_' + dragState.slot);
      if (target) {
        const r = target.getBoundingClientRect();
        const over = e.clientX >= r.left - 14 && e.clientX <= r.right + 14 && e.clientY >= r.top - 14 && e.clientY <= r.bottom + 14;
        target.classList.toggle('drop-hover', over);
      }
    }
  });

  window.addEventListener('pointerup', e => {
    if (!dragState) return;
    const st = dragState;
    dragState = null;
    document.getElementById('dragGhost')?.classList.remove('active');
    document.querySelectorAll('.eq-slot').forEach(el => el.classList.remove('drop-ready', 'drop-hover'));

    if (st.dragging) {
      const target = document.getElementById('eqDrop_' + st.slot);
      if (target) {
        const r = target.getBoundingClientRect();
        const over = e.clientX >= r.left - 18 && e.clientX <= r.right + 18 && e.clientY >= r.top - 18 && e.clientY <= r.bottom + 18;
        if (over) {
          equipItem(st.id);
          return;
        }
      }
    } else {
      if (uiFlags.selectedInvId === st.id) equipItem(st.id);
      else selectInv(st.id);
    }
  });
}

export function craftItem(id: string): void {
  const it = ITEMS[id];
  if (!it || !it.cost || save.inventory.includes(id) || save.coins < it.cost.coins || save.gems < it.cost.gems) return;
  save.coins -= it.cost.coins;
  save.gems -= it.cost.gems;
  save.inventory.push(id);
  save.equipped[it.slot] = id;
  uiFlags.selectedInvId = id;
  SFX.craft();
  persistSave();
  renderLobby();
  showToast(`คราฟต์และสวมใส่ ${it.name} แล้ว!`);
}

export function applyDeckPreset(p: UnitStyleKey | 'mixed'): void {
  SFX.click();
  save.deck = p === 'mixed' ? ['boys', 'girls', 'boys', 'girls', 'mascots', 'boys'] : [p, p, p, p, p, p];
  persistSave();
  renderLobby();
  showToast('อัปเดตเด็คยูนิตแล้ว!');
}

export function setDeckTier(idx: number, sk: UnitStyleKey): void {
  SFX.click();
  save.deck[idx] = sk;
  persistSave();
  renderLobby();
}
