import { save, persistSave, getPlayerStats } from '../state/saveStore';
import { SHOP_CONSUMABLES } from '../data/campFacilities';
import { LOOT_BY_ID } from '../data/exploreData';
import { SFX } from '../audio/sfx';
import { showToast } from './screenManager';
import { setExplorePaused } from '../explore/exploreScene';
import { drawPixelIcon } from '../graphics/pixelPrimitives';

/** Max copies of one consumable the bag holds. */
export const BAG_STACK = 9;

// The bag (🎒): consumables bought in the Item Shop live here until used.
// Heal food restores HP right away (HP carries over between Wilds fights);
// buffs are armed for the start of the next fight (save.activeBuffs).

function hpNow(): { hp: number; max: number } {
  const max = getPlayerStats().maxHp;
  return { hp: Math.min(max, save.currentHp ?? max), max };
}

function render(): void {
  const body = document.getElementById('bagModalBody');
  if (!body) return;
  const bag = save.bag || {};
  const { hp, max } = hpNow();
  const items = SHOP_CONSUMABLES.filter(i => (bag[i.id] || 0) > 0);
  const active = save.activeBuffs.map(id => SHOP_CONSUMABLES.find(s => s.id === id)?.name).filter(Boolean);
  const loot = Object.entries(save.loot || {}).filter(([id, n]) => n > 0 && LOOT_BY_ID[id]);
  body.innerHTML = `
    <div class="px-inset" style="padding:6px 8px; font-size:14px;">
      ❤️ <b>HP ${hp}/${max}</b>
      <div style="height:6px; background:#3d3347; margin-top:3px;"><div style="height:100%; width:${Math.round((hp / max) * 100)}%; background:#e0546a;"></div></div>
      <div style="margin-top:4px; font-size:13px;"><b>Active for the next fight:</b> ${active.length ? active.join(' • ') : 'none'}</div>
    </div>
    ${items.length === 0
      ? `<div class="px-inset" style="padding:8px; font-size:13.5px; color:var(--ink-muted);">No items yet. Buy soup, potions and buffs at the <b>Item Shop</b> in the village.</div>`
      : items.map(it => {
          const n = bag[it.id] || 0;
          const isHeal = it.type === 'heal';
          const armed = !isHeal && save.activeBuffs.includes(it.id);
          const full = isHeal && hp >= max;
          const label = isHeal ? 'USE' : armed ? 'ARMED' : 'USE';
          return `<div class="list-card">
            <div class="px-surface" style="padding:4px; background-color:var(--stage-slate);"><canvas class="px ic-12-2x" data-icon="potion" width="12" height="12"></canvas></div>
            <div style="flex:1; min-width:0;">
              <div style="font-size:15px; font-weight:700;">${it.name} <span style="color:var(--sage-d);">x${n}</span></div>
              <div style="font-size:12.5px; color:var(--ink-muted);">${it.desc}</div>
            </div>
            <button class="px-btn btn-gold" style="font-size:13px; padding:6px 8px;" ${armed || full ? 'disabled' : ''} onclick="useBagItem('${it.id}')">${label}</button>
          </div>`;
        }).join('')}
    <div class="px-inset" style="padding:6px 8px; font-size:13px;">
      <b>Materials</b> <span style="color:var(--ink-muted);">(monster materials: sell at the Item Shop)</span>
      <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:4px;">
        ${loot.filter(([id]) => !LOOT_BY_ID[id].use).length ? loot.filter(([id]) => !LOOT_BY_ID[id].use).map(([id, n]) => `<span class="res-chip" style="font-size:12.5px;">${LOOT_BY_ID[id].icon} ${LOOT_BY_ID[id].name} x${n}</span>`).join('') : '<span style="color:var(--ink-muted);">nothing yet</span>'}
      </div>
      ${loot.filter(([id]) => LOOT_BY_ID[id].use).map(([id, n]) => `<div style="margin-top:4px; font-size:12.5px;"><b>${LOOT_BY_ID[id].icon} ${LOOT_BY_ID[id].name} x${n}</b> <span style="color:var(--ink-muted);">— ${LOOT_BY_ID[id].use}</span></div>`).join('')}
    </div>`;
  body.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach(el => drawPixelIcon(el, el.getAttribute('data-icon') || 'potion'));
}

export function openBag(): void {
  SFX.click();
  setExplorePaused(true);
  render();
  document.getElementById('bagModal')?.classList.add('open');
}

export function closeBag(): void {
  SFX.click();
  document.getElementById('bagModal')?.classList.remove('open');
  setExplorePaused(false);
}

export function useBagItem(id: string): void {
  const it = SHOP_CONSUMABLES.find(s => s.id === id);
  const bag = save.bag || (save.bag = {});
  if (!it || !(bag[id] > 0)) return;
  if (it.type === 'heal') {
    const { hp, max } = hpNow();
    if (hp >= max) { showToast('HP is already full'); return; }
    const after = Math.min(max, Math.round(hp + max * (it.heal || 0.4)));
    save.currentHp = after;
    SFX.heal?.();
    showToast(`${it.name}: +${after - hp} HP`);
  } else {
    if (save.activeBuffs.includes(id)) { showToast('That buff is already armed for the next fight'); return; }
    save.activeBuffs.push(id);
    SFX.craft();
    showToast(`${it.name} armed — it fires at the start of your next fight!`);
  }
  bag[id] -= 1;
  if (bag[id] <= 0) delete bag[id];
  persistSave();
  render();
}
