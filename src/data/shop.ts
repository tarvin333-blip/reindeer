import { hasGoodsArt } from '../graphics/winterArt';
import { getShopDiscountMult, SHOP_CONSUMABLES, type ShopConsumableDef } from './campFacilities';

import { baitMax, type FarmSave } from './farm';

export const BAG_STACK = 9;
type ShopSave = {
  stars?: Record<number, number>;
  clearedCampaign?: boolean;
  facilities: { shop: number };
  coins: number;
  gems: number;
  bag?: Record<string, number>;
  loot?: Record<string, number>;
  farm?: FarmSave;
};

export function endgameShopOpen(s: Pick<ShopSave, 'stars' | 'clearedCampaign'>): boolean {
  return !!s.clearedCampaign || (s.stars?.[15] || 0) > 0;
}
export function shopCatalog(s: ShopSave): ShopConsumableDef[] {
  return SHOP_CONSUMABLES.filter(item => (!item.postKrampus || endgameShopOpen(s)) && (!item.farm || !!s.farm));
}
export function shopItemIcon(item: ShopConsumableDef): string {
  return hasGoodsArt(item.id) ? item.id : item.icon || (item.type === 'gem' || item.type === 'gem3' ? 'gem' : 'potion');
}
export function shopPrice(item: ShopConsumableDef, lv: number): number {
  return Math.round(item.costCoins * getShopDiscountMult(lv));
}
function bagGrant(item: ShopConsumableDef): Record<string, number> {
  if (item.type === 'pack') return item.contents?.bag || {};
  return item.type === 'heal' || item.type === 'buff' ? { [item.id]: 1 } : {};
}
export function purchaseBlock(s: ShopSave, item: ShopConsumableDef): string | null {
  if (item.postKrampus && !endgameShopOpen(s)) return 'Defeat Krampus in Normal Zone 5 first!';
  if (s.facilities.shop < item.minShopLv) return `Upgrade the Shop to LV.${item.minShopLv} first!`;
  for (const [id, n] of Object.entries(bagGrant(item))) {
    if ((s.bag?.[id] || 0) + n > BAG_STACK) return 'Not enough Bag space for this purchase!';
  }
  if (item.contents?.bait && (!s.farm || s.farm.bait >= baitMax(s.farm))) return 'Your pond cannot hold more bait!';
  const price = shopPrice(item, s.facilities.shop);
  return s.coins < price ? `Not enough coins (need ${price}\u00a0G)` : null;
}
/** Check all constraints before changing anything; packs are delivered atomically. */
export function purchaseShopItem(s: ShopSave, item: ShopConsumableDef): string | null {
  const error = purchaseBlock(s, item);
  if (error) return error;
  s.coins -= shopPrice(item, s.facilities.shop);
  if (item.type === 'gem' || item.type === 'gem3') s.gems += item.type === 'gem' ? 1 : 3;
  for (const [id, n] of Object.entries(bagGrant(item))) {
    const bag = s.bag ||= {};
    bag[id] = (bag[id] || 0) + n;
  }
  if (item.contents?.bait && s.farm) s.farm.bait = Math.min(baitMax(s.farm), s.farm.bait + item.contents.bait);
  for (const [id, n] of Object.entries(item.contents?.loot || {})) {
    const loot = s.loot ||= {};
    loot[id] = (loot[id] || 0) + n;
  }
  return null;
}
