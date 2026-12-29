import { materialIcon } from '../graphics/winterArt';
import { bumpQuest } from '../state/questState';
import { save, persistSave, getPlayerStats, uiFlags } from '../state/saveStore';
import { BAG_STACK, shopItemIcon } from '../data/shop';
import { SHOP_CONSUMABLES } from '../data/campFacilities';
import { BAG_ITEMS, lootUse, MEAL_FIGHTS, mealOf, lootNeeds, sortLoot } from '../data/craft';
import { LOOT_BY_ID } from '../data/exploreData';
import { SFX } from '../audio/sfx';
import { showToast } from './screenManager';
import { setExplorePaused } from '../explore/exploreScene';
import { drawPixelIcon } from '../graphics/pixelPrimitives';

/** Max copies of one consumable the bag holds. */
export { BAG_STACK };

// The bag (🎒): consumables bought in the Item Shop live here until used.
// Heal food restores HP right away (HP carries over between Wilds fights);
// buffs are armed for the start of the next fight (save.activeBuffs).

function hpNow(): { hp: number; max: number } {
  const max = getPlayerStats().maxHp;
  return { hp: Math.min(max, save.currentHp ?? max), max };
}

const FOOD = SHOP_CONSUMABLES.filter(s => s.type === 'heal').map(s => s.id);
export const hasFood = (): boolean => FOOD.some(id => (save.bag?.[id] || 0) > 0);

let bagTab: 'all' | 'items' | 'mats' = 'all';
let bagSel = '';
export function setBagTab(t: 'all' | 'items' | 'mats'): void { SFX.click(); bagTab = t; toTop(); render(); }
export function cycleLootSort(): void { SFX.click(); uiFlags.lootSort = uiFlags.lootSort === 'value' ? 'count' : uiFlags.lootSort === 'count' ? 'zone' : 'value'; toTop(); render(); }
function toTop(): void { const l = document.querySelector('#bagModalBody .fit-scroll'); if (l) l.scrollTop = 0; }
/** Have / need chips: what the picked material would make. */
export function needsHtml(id: string): string {
  const have = save.loot?.[id] || 0;
  const list = lootNeeds(save, id).slice(0, 3);
  return list.length ? `<div class="need-row">${list.map(n => `<span class="need ${have >= n.need ? 'ok' : ''}">${n.name} ${Math.min(have, n.need)}/${n.need}</span>`).join('')}</div>` : '';
}
export function selectBagItem(id: string): void { SFX.click(); bagSel = id; render(); }

/** PATCH 114 (user UI rule): fixed HP + tabs, icon grid scrolls, fixed info panel with the action. */
function render(): void {
  const body = document.getElementById('bagModalBody');
  if (!body) return;
  const bag = save.bag || {};
  const { hp, max } = hpNow();
  const eaten = mealOf(save.meal?.id);
  const active = save.activeBuffs.map(id => SHOP_CONSUMABLES.find(s => s.id === id)?.name).filter(Boolean);
  if (eaten) active.push(`${eaten.name} (${save.meal!.left} left)`);
  type Cell = { id: string; kind: 'item' | 'mat'; n: number };
  const cells: Cell[] = [];
  if (bagTab !== 'mats') for (const it of BAG_ITEMS) if ((bag[it.id] || 0) > 0) cells.push({ id: it.id, kind: 'item', n: bag[it.id] });
  if (bagTab !== 'items') for (const [id, n] of sortLoot(Object.entries(save.loot || {}), uiFlags.lootSort)) if (n > 0 && LOOT_BY_ID[id]) cells.push({ id, kind: 'mat', n });
  const sel = cells.find(c => c.id === bagSel) || cells[0];
  const tab = (t: typeof bagTab, label: string) => `<button class="inv-filter-btn ${bagTab === t ? 'active' : ''}" onclick="setBagTab('${t}')">${label}</button>`;
  const grid = cells.length
    ? `<div class="icon-grid">${cells.map(c => {
        const it = c.kind === 'item' ? BAG_ITEMS.find(s => s.id === c.id) : null;
        const armed = !!it && save.activeBuffs.includes(c.id);
        return `<button class="icon-tile ${sel && c.id === sel.id ? 'sel' : ''}" onclick="selectBagItem('${c.id}')" title="${it ? it.name : LOOT_BY_ID[c.id].name}">
          ${it ? `<canvas class="px ic-12-2x" data-icon="${shopItemIcon(it)}" width="12" height="12"></canvas>` : materialIcon(c.id, LOOT_BY_ID[c.id].icon)}
          ${armed ? '<span class="slot-lock">⚡</span>' : ''}
          <span class="slot-badge">x${c.n}</span></button>`;
      }).join('')}</div>`
    : `<div class="info-text" style="padding:10px; text-align:center; color:var(--ink-muted);">${bagTab === 'mats' ? 'No materials yet. Defeat monsters in the Wilds!' : 'Empty. Buy soup, potions and buffs at the Item Shop.'}</div>`;
  let info = '<div class="info-text" style="color:var(--ink-muted);">Tap an item to see what it does.</div>';
  if (sel) {
    if (sel.kind === 'item') {
      const it = BAG_ITEMS.find(s => s.id === sel.id)!;
      const isMeal = it.type === 'meal', other = isMeal && save.meal && save.meal.id !== it.id;
      const isHeal = it.type === 'heal';
      const armed = isMeal ? save.meal?.id === it.id && save.meal.left >= MEAL_FIGHTS : !isHeal && save.activeBuffs.includes(it.id);
      const full = isHeal && hp >= max;
      info = `<div class="info-head"><canvas class="px ic-12-2x" data-icon="${shopItemIcon(it)}" width="12" height="12"></canvas><b>${it.name}</b><span class="info-tag">x${sel.n}</span></div>
        <div class="info-text">${it.desc}</div>
        <div class="info-actions"><span class="info-price" style="color:var(--ink-muted); font-size:12px;">${isHeal ? 'Heals now' : other ? `Replaces ${eaten!.name}` : isMeal ? `Lasts ${MEAL_FIGHTS} fights (not in PvP)` : 'Fires at the start of your next fight'}</span>
          <button class="px-btn btn-gold" ${armed || full ? 'disabled' : ''} onclick="useBagItem('${it.id}')">${armed ? isMeal ? 'EATEN' : 'ARMED' : full ? 'HP FULL' : isMeal ? 'EAT' : 'USE'}</button></div>`;
    } else {
      const d = LOOT_BY_ID[sel.id];
      info = `<div class="info-head">${materialIcon(sel.id, d.icon)}<b>${d.name}</b><span class="info-tag">x${sel.n}</span></div>
        <div class="info-text">${needsHtml(sel.id) || (lootUse(sel.id) ? `${lootUse(sel.id)}.` : 'Sell it at the Item Shop.')}</div>
        <div class="info-actions"><span class="info-price">🪙 ${d.price}\u00a0G each • all ${d.price * sel.n}\u00a0G</span></div>`;
    }
  }
  const heal = sel?.kind === 'item' ? BAG_ITEMS.find(s => s.id === sel.id)! : null;
  const after = heal?.type === 'heal' && hp < max ? Math.min(max, Math.round(hp + max * (heal.heal || 0.4))) : hp;
  const scrolled = body.querySelector('.fit-scroll')?.scrollTop || 0;
  body.innerHTML = `
    <div class="px-inset" style="padding:5px 8px; font-size:13.5px; flex-shrink:0;">
      ❤️ <b>HP ${hp}/${max}</b>${after > hp ? ` <b class="hp-up">▲${after}</b>` : ''} <span style="font-size:12px; color:var(--ink-muted);">• next fight: ${active.length ? active.join(', ') : 'nothing armed'}</span>
      <div class="bag-hp"><i style="width:${Math.round((after / max) * 100)}%"></i><b style="width:${Math.round((hp / max) * 100)}%"></b></div>
    </div>
    <div class="fit-tabs">${tab('all', 'ALL')}${tab('items', 'ITEMS')}${tab('mats', 'MATERIALS')}${bagTab !== 'items' ? `<button class="inv-filter-btn" onclick="cycleLootSort()">⇅${uiFlags.lootSort.toUpperCase()}</button>` : ''}</div>
    <div class="fit-scroll">${grid}</div>
    <div class="px-inset info-panel">${info}</div>`;
  body.querySelector('.fit-scroll')!.scrollTop = scrolled;
  body.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach(el => drawPixelIcon(el, el.getAttribute('data-icon') || 'potion'));
}

export function openBag(): void {
  SFX.open();
  setExplorePaused(true);
  const { hp, max } = hpNow();
  if (hp < max / 2 && hasFood()) { bagTab = 'items'; bagSel = FOOD.find(id => (save.bag?.[id] || 0) > 0)!; } // hurt: the food is already picked
  render();
  document.getElementById('bagModal')?.classList.add('open');
}

export function closeBag(): void {
  SFX.close();
  document.getElementById('bagModal')?.classList.remove('open');
  setExplorePaused(false);
}

export function useBagItem(id: string): void {
  const it = BAG_ITEMS.find(s => s.id === id);
  const bag = save.bag || (save.bag = {});
  if (!it || (it.type !== 'buff' && it.type !== 'heal' && it.type !== 'meal') || !(bag[id] > 0)) return;
  if (it.type === 'heal') {
    const { hp, max } = hpNow();
    if (hp >= max) { showToast('HP is already full'); return; }
    const after = Math.min(max, Math.round(hp + max * (it.heal || 0.4)));
    save.currentHp = after;
    SFX.heal?.();
    showToast(`${it.name}: +${after - hp} HP`);
  } else if (it.type === 'meal') {
    if (save.meal?.id === id && save.meal.left >= MEAL_FIGHTS) return;
    save.meal = { id, left: MEAL_FIGHTS };
    SFX.heal?.();
    showToast(`${it.name}: helps you in the next ${MEAL_FIGHTS} fights`);
  } else {
    if (save.activeBuffs.includes(id)) { SFX.deny(); showToast('That buff is already armed for the next fight'); return; }
    save.activeBuffs.push(id);
    SFX.unitSkill('crit');
    showToast(`${it.name} armed — it fires at the start of your next fight!`);
  }
  bag[id] -= 1;
  if (bag[id] <= 0) delete bag[id];
  bumpQuest('bag');
  persistSave();
  render();
}
