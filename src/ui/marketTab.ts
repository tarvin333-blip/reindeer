/** Item Shop > STALLS (PATCH 281): look round the players' stalls, or fill my own. Rules in data/market.ts, server in online/market.ts. */
import { SFX } from '../audio/sfx';
import { fairPrice, isGear, NAME_MAX, payout, PLUS_SELL, priceFrame, sellable, slotsOf, STACK_MAX, STALL_SLOTS, buyBlock, type Listing } from '../data/market';
import { lootUse } from '../data/craft';
import { LOOT_BY_ID } from '../data/exploreData';
import { ITEMS, itemRarity, RARITY_COLOR } from '../data/itemsAndStages';
import { plain } from '../data/news';
import { isZoneUnlocked } from '../explore/exploreScene';
import { drawItemIcon16 } from '../graphics/itemRenderer';
import { hasGoodsArt } from '../graphics/winterArt';
import { currentAccount, preloadAccount } from '../online/account';
import { buyFromStall, isMine, loadMarket, marketState, onMarket, sellOnStall, settle, stallName, withdraw } from '../online/market';
import { persistSave, save, uiFlags } from '../state/saveStore';
import { openAccount } from './accountUi';
import { gearExtraHtml, renderLobby, statLine } from './lobbyScreen';
import { refuse, showToast } from './screenManager';

type Kind = 'all' | 'gear' | 'goods';
let view: 'look' | 'mine' = 'look', kind: Kind = 'all', pick = '', mine = '', q = 1, p = 0, busy = false, shown = false;
const nameOf = (i: string, l = 0): string => `${isGear(i) ? ITEMS[i].name : LOOT_BY_ID[i].name}${l ? ` +${l}` : ''}`;
const icon = (i: string, cls = ''): string => isGear(i) ? `<canvas class="px ic-16-2x ${cls}" data-gear="${i}" width="16" height="16"></canvas>`
  : hasGoodsArt(i) ? `<canvas class="px ic-12-2x ${cls}" data-icon="${i}" width="12" height="12"></canvas>` : `<span class="icon-emoji">${LOOT_BY_ID[i].icon}</span>`;
const tile = (id: string, i: string, sel: boolean, badge: string, act: string): string =>
  `<button class="icon-tile ${sel ? 'sel' : ''}" ${isGear(i) ? `data-rar="${itemRarity(i)}"` : ''} title="${nameOf(i)}" onclick="marketAct('${act}','${id}')">${icon(i)}${badge ? `<span class="slot-badge">${badge}</span>` : ''}</button>`;
const badgeOf = (i: string, n: number, l: number): string => isGear(i) ? (l ? `+${l}` : '') : `x${n}`;
const about = (i: string, l: number): string => isGear(i) ? `${statLine(i, l)}${gearExtraHtml(i)}` : `${lootUse(i) || 'Only good for selling'}.`;
const head = (i: string, n: number, l: number): string => `<div class="info-head">${icon(i)}<b>${nameOf(i, l)}</b><span class="info-tag" ${isGear(i) ? `style="color:${RARITY_COLOR[itemRarity(i)]}"` : ''}>${isGear(i) ? itemRarity(i).toUpperCase() : `x${n}`}</span></div>`;
/** How the price compares with the usual one. */
function worth(x: Listing): string {
  const d = Math.round((x.p / fairPrice(x.i, x.q, x.l) - 1) * 100);
  return d <= -8 ? `<b class="farm-good">${-d}% under the usual price</b>` : d >= 8 ? `${d}% over the usual price` : 'the usual price';
}
const signIn = `<button class="px-btn btn-gold" onclick="marketAct('sign')">SIGN IN TO TRADE</button>`;
export const stallsOpen = (): boolean => marketState.open;

export function stallsHtml(): string {
  const me = !!currentAccount(), tabs = `<div class="fit-tabs stall-tabs">
    <button class="px-btn ${view === 'look' ? 'btn-gold' : ''}" onclick="marketAct('view','look')">LOOK ROUND</button>
    <button class="px-btn ${view === 'mine' ? 'btn-gold' : ''}" onclick="marketAct('view','mine')">MY STALL ${slotsOf(save).length}/${STALL_SLOTS}</button>
    ${view === 'look' ? `<button class="px-btn" onclick="marketAct('kind')">${{ all: 'SHOW ALL', gear: 'GEAR', goods: 'MATERIALS' }[kind]}</button>` : ''}</div>`;
  let grid = '', info = '';
  if (view === 'look') {
    const list = marketState.list.filter(x => !isMine(x) && (kind === 'all' || isGear(x.i) === (kind === 'gear')));
    const x = list.find(a => a.k === pick) || list[0];
    grid = list.length ? `<div class="icon-grid">${list.map(a => tile(a.k, a.i, a === x, badgeOf(a.i, a.q, a.l), 'pick')).join('')}</div>`
      : `<div class="stall-empty">${marketState.busy ? 'Walking to the market...' : 'Nobody sells anything here right now.<br>Be the first: open MY STALL!'}</div>`;
    if (x) {
      const no = buyBlock(save, x, isZoneUnlocked), poor = save.coins < x.p;
      info = `${head(x.i, x.q, x.l)}<div class="info-text"><b>${x.s}</b> by ${x.n}, ${worth(x)}<br>${about(x.i, x.l)}${no && !poor ? `<br><span class="short">${no}</span>` : ''}</div>
        <div class="info-actions"><span class="info-price ${poor ? 'short' : ''}">🪙 ${x.p}\u00a0G</span>${me ? `<button class="px-btn btn-gold" ${no || busy ? 'disabled' : ''} onclick="marketAct('buy','${x.k}')">BUY</button>` : signIn}</div>`;
    } else info = `<div class="info-text">Goods from other heroes. Every stall has ${STALL_SLOTS} places, and prices stay between half and three times the usual one.</div>`;
  } else {
    const slots = slotsOf(save), ids = sellable(save), out = slots.find(s => s.k === mine), sel = out ? '' : ids.includes(mine) ? mine : ids[0] || '';
    grid = `<div class="stall-front"><input id="stallName" maxlength="${NAME_MAX}" value="${plain(stallName(), NAME_MAX)}" aria-label="Name of my stall" onchange="marketAct('name')"><div class="stall-places">${Array.from({ length: STALL_SLOTS }, (_, n) => slots[n] ? tile(slots[n].k, slots[n].i, slots[n] === out, badgeOf(slots[n].i, slots[n].q, slots[n].l), 'mine') : '<span class="icon-tile locked"></span>').join('')}</div></div>
      ${ids.length ? `<div class="icon-grid">${ids.map(i => tile(i, i, i === sel, isGear(i) ? badgeOf(i, 1, save.gearPlus?.[i] || 0) : `x${save.loot![i]}`, 'mine')).join('')}</div>` : '<div class="stall-empty">Nothing to sell yet. Worn gear and starter gear stay with you.</div>'}`;
    if (out) {
      info = `${head(out.i, out.q, out.l)}<div class="info-text">On your stall for <b>${out.p}\u00a0G</b>. ${out.sold ? 'SOLD! The money is on its way.' : out.up ? `You get ${payout(out.p)}\u00a0G when somebody buys it.` : 'Waiting for the connection...'}</div>
        <div class="info-actions"><button class="px-btn" ${busy || out.sold || !me ? 'disabled' : ''} onclick="marketAct('back','${out.k}')">TAKE BACK</button></div>`;
    } else if (sel) {
      const l = isGear(sel) ? save.gearPlus?.[sel] || 0 : 0, max = isGear(sel) ? 1 : Math.min(STACK_MAX, save.loot![sel]);
      q = Math.max(1, Math.min(max, q));
      const [lo, hi] = priceFrame(sel, q, l);
      p = Math.max(lo, Math.min(hi, p || fairPrice(sel, q, l)));
      const btn = (a: string, label: string, d: string): string => `<button class="px-btn" aria-label="${label}" onclick="marketAct('${a}','${d}1')">${d || '+'}</button>`;
      const amount = isGear(sel) ? '' : `<span class="stall-step">${btn('q', 'Less', '-')}<b>x${q}</b>${btn('q', 'More', '')}</span>`;
      info = `<div class="stall-head">${head(sel, save.loot?.[sel] || 1, l)}${amount}</div>
        <div class="stall-price">${btn('p', 'Cheaper', '-')}<input type="range" id="stallPrice" aria-label="Price" min="${lo}" max="${hi}" value="${p}" style="--v:${hi > lo ? ((p - lo) / (hi - lo)) * 100 : 0}%" onchange="marketAct('p=',this.value)">${btn('p', 'Dearer', '')}</div>
        <div class="info-text">Usual price ${fairPrice(sel, q, l)}\u00a0G. You get <b>${payout(p)}\u00a0G</b> after the 5% fee.</div>
        <div class="info-actions">${!me ? signIn : slots.length >= STALL_SLOTS ? '<button class="px-btn" disabled>STALL IS FULL</button>' : `<button class="px-btn btn-gold" ${busy ? 'disabled' : ''} onclick="marketAct('sell','${sel}')">SELL FOR ${p}\u00a0G</button>`}</div>`;
    } else info = `<div class="info-text">Gear found in the Wilds (up to +${PLUS_SELL}), materials, crops and fish can stand on your stall.</div>`;
  }
  return `${tabs}<div class="fit-scroll">${grid}</div><div class="px-inset info-panel">${info}</div>`;
}
export function stallsDraw(box: HTMLElement): void {
  if (!shown) { shown = true; void preloadAccount(); void loadMarket(true); void settle(true); }
  box.querySelectorAll<HTMLCanvasElement>('[data-gear]').forEach(c => drawItemIcon16(c, c.dataset.gear!));
}

const open = (): boolean => uiFlags.activeDrawer === 'shop';
async function work(job: Promise<string | null>, done: () => void): Promise<void> {
  busy = true;
  renderLobby();
  const no = await job;
  busy = false;
  if (no) refuse(no); else done();
  if (open()) renderLobby();
}
export function marketAct(a: string, v = ''): void {
  if (busy) return;
  if (a === 'sign') { openAccount(); return; }
  if (a === 'name') {
    const t = (document.getElementById('stallName') as HTMLInputElement | null)?.value.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    save.stall!.name = t || undefined;
    persistSave(); SFX.note(); showToast('Your stall has a new name. New goods will show it.');
    return;
  }
  if (a === 'buy') {
    const x = marketState.list.find(l => l.k === v);
    if (x) void work(buyFromStall(x, isZoneUnlocked), () => { SFX.pay(); showToast(`You bought ${nameOf(x.i, x.l)}${x.q > 1 ? ` x${x.q}` : ''}!`); });
    return;
  }
  if (a === 'sell') { const i = v, n = q, c = p; void work(sellOnStall(i, n, c), () => { SFX.coins(false); showToast(`${nameOf(i)} is on your stall!`); mine = ''; p = 0; }); return; }
  if (a === 'back') { void work(withdraw(v), () => { SFX.wear('outfit'); showToast('Back in your bag.'); mine = ''; }); return; }
  SFX.click();
  if (a === 'view') { view = v as typeof view; void loadMarket(); void settle(); }
  else if (a === 'kind') kind = kind === 'all' ? 'gear' : kind === 'gear' ? 'goods' : 'all';
  else if (a === 'pick') pick = v;
  else if (a === 'mine') { mine = v; q = 1; p = 0; }
  else if (a === 'p=') p = Math.round(Number(v));
  else {
    const i = sellable(save).includes(mine) ? mine : sellable(save)[0], l = isGear(i) ? save.gearPlus?.[i] || 0 : 0, d = Number(v);
    if (a === 'q') { const each = p / q; q = Math.max(1, Math.min(isGear(i) ? 1 : Math.min(STACK_MAX, save.loot![i]), q + d)); p = Math.round(each * q); }
    else p += d * Math.max(1, Math.round(fairPrice(i, q, l) * 0.05));
  }
  renderLobby();
}
/** The village asks now and then whether something was sold. */
export function marketTick(): void {
  if (!save.hasSave || !document.getElementById('lobbyScreen')?.classList.contains('active')) return;
  if (!marketState.open && !marketState.at) void loadMarket();
  if (marketState.open) void settle();
}
onMarket((msg, coins) => {
  if (msg && document.getElementById('lobbyScreen')?.classList.contains('active')) { if (coins) SFX.coins(true); else SFX.note(); showToast(msg); }
  if (open() && document.activeElement?.id !== 'stallName') renderLobby();
});
window.setInterval(() => { if (!document.hidden) marketTick(); }, 30_000);
