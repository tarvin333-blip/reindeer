// Five columns of 40px tiles. Names follow the source sheets in reading order.
const goods = [
  'heal_soup','buff_cocoa','buff_haste','buff_crit','buff_royal',
  'buff_aegis','buff_starfury','heal_stew','buff_elixir','buy_gem3',
  'crumb','jelly','shard','fang','cog',
  'tail','crystal','wisp','coal','thread',
  'bauble','star_frag','enh_stone','heal_glacier','buy_gem',
  'realm_6','realm_6_b','realm_7','realm_7_b','realm_8',
  'realm_8_b','realm_9','realm_9_b','realm_10','realm_10_b',
  'meal_1','meal_2','meal_3','meal_4','meal_5',
  'meal_6','meal_7','meal_8','meal_9','meal_10',
  'crop_red','crop_blue','crop_green','crop_gold','fish_minnow',
  'fish_trout','fish_carp','fish_koi','bait','watercan',
  'hoe','compost','baitbox','tools'
];
const gear = [
  'head_summit','outfit_summit','wpn_summit','wpn_frostfang','wpn_aurorastaff',
  'head_wolfhood','outfit_snowmail','wpn_nutblade','wpn_starscepter','head_toycrown',
  'outfit_queenrobe','wpn_krampusmaw','wpn_eternalfrost','head_northstar','outfit_aurora',
  'head_hellcrown','outfit_hellmantle','wpn_hellbrand','head_elderwreath','outfit_smithapron',
  'wpn_elderlantern','head_hunterhorns','shield','bow','snowflake'
];
// deep.webp: nine columns; catches of the deep pools, rods, hooks, wild seeds and strange crops (PATCH 284)
const deep = [
  ...Array.from({ length: 10 }, (_, z) => [`deep_${z + 1}a`, `deep_${z + 1}b`, `deep_${z + 1}r`]).flat(), 'feast_1', 'feast_2', 'feast_3', 'feast_4', 'feast_5', 'deep_boot',
  'rod_1','rod_2','rod_3','rod_4','rod_5','hook_1','hook_2','hook_3','hook_4',
  'wpn_narwhal','wpn_galaxy','outfit_scales','outfit_serpent','seed_dream','seed_autumn','seed_winter','seed_spring','crop_snap',
  'crop_chili','crop_star','crop_eye','crop_bell','crop_carrot','crop_ghost','deep_chest','deep_pearl','deep_letter',
  'deep_anchor','glowworm','lure','deep_bones','deep_scale','deep_ink','deep_coral','deep_egg','deep_compass',
  'crop_corn','seed_summer','evo_star','crop_melon','dream_egg','crop_pop'
];
// materials of the far realms (zones 11+) have no picture of their own: borrow one from the five themes they repeat
const REALM_ART = ['crumb', 'shard', 'cog', 'crystal', 'coal'];
const alias = (id: string): string => { const z = Number(/^realm_(\d+)(_b)?$/.exec(id)?.[1] ?? 0); return z > 10 ? REALM_ART[(z - 1) % 5] : id; };
export const hasGoodsArt = (id: string) => goods.includes(alias(id)) || deep.includes(id);
/** Sheet, column count and tile index of a thing that is not gear. */
export const goodsTile = (id: string): [string, number, number] => deep.includes(id) ? ['deep', 9, deep.indexOf(id)] : ['goods', 5, goods.indexOf(alias(id))];
export function materialIcon(id: string, fallback: string): string {
  return hasGoodsArt(id)
    ? `<canvas class="px ic-12-2x" data-icon="${id}" width="12" height="12"></canvas>`
    : `<span class="icon-emoji small">${fallback}</span>`;
}

const images = new Map<string, HTMLImageElement>();
export function winterImage(name: string): HTMLImageElement {
  let image = images.get(name);
  if (!image) {
    image = new Image();
    image.src = import.meta.env.BASE_URL + 'assets/winter/' + name + '.webp';
    images.set(name, image);
  }
  return image;
}

// sets.webp: row 0 heads, row 1 outfits. weapons.webp: one row per class. Both have one column per set, in this order.
const sets = ['ginger', 'holly', 'snowking', 'nutcracker', 'star', 'queen', 'krampus', 'caldera', 'sugar', 'astral', 'clockwork', 'aurora'];
const weapons = ['striker', 'vanguard', 'frost', 'cleric', 'archer', 'scythe'];
// starter.webp: eight columns (starting and shop gear)
const starter = [
  'head_beanie','head_helm','head_wizard','head_hood','head_elfcap','head_frostantler','head_crown','head_antler',
  'outfit_striker','outfit_vanguard','outfit_frost','outfit_cleric','outfit_archer','outfit_reaper','outfit_apron','outfit_yukata',
  'wpn_sword','wpn_hammer','wpn_icestaff','wpn_bellwand','wpn_bow','wpn_scythe','wpn_candygs','wpn_krampaxe','wpn_shield'
];
/** Sheet, column count and tile index of an item's own picture. */
export function equipmentTile(id: string): [string, number, number] {
  const [, family, slot, job] = id.split('_');
  const set = id.startsWith('set_') ? sets.indexOf(family) : -1;
  if (set >= 0) return slot === 'wpn' ? ['weapons', sets.length, weapons.indexOf(job) * sets.length + set] : ['sets', sets.length, set + (slot === 'outfit' ? sets.length : 0)];
  if (deep.includes(id)) return ['deep', 9, deep.indexOf(id)];
  if (starter.includes(id)) return ['starter', 8, starter.indexOf(id)];
  return ['gear', 5, gear.indexOf(id)];
}

const pending = new WeakMap<HTMLCanvasElement, string>();
export function winterTile(canvas: HTMLCanvasElement, id: string, equipment = false): boolean {
  const size = equipment ? 16 : 12;
  pending.set(canvas,id);
  const [sheet, cols, tile] = equipment ? equipmentTile(id) : goodsTile(id);
  if (canvas.width !== size) canvas.width = canvas.height = size;
  if (!(tile >= 0)) return false;
  const image = winterImage(sheet);
  const paint = () => {
    if (pending.get(canvas) !== id) return;
    canvas.width = canvas.height = 40;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, tile%cols*40, Math.floor(tile/cols)*40,40,40,0,0,40,40);
  };
  if (!image.complete) image.addEventListener('load',paint,{once:true});
  else if (image.naturalWidth) { paint(); return true; }
  return false; // allow the original pixel drawing while loading or offline
}
