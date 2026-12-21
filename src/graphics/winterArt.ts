// Five columns of 40px tiles. Names follow the source sheets in reading order.
const goods = [
  'heal_soup','buff_cocoa','buff_haste','buff_crit','buff_royal',
  'buff_aegis','buff_starfury','heal_stew','buff_elixir','buy_gem3',
  'crumb','jelly','shard','fang','cog',
  'tail','crystal','wisp','coal','thread',
  'bauble','star_frag','enh_stone','heal_glacier','buy_gem'
];
const gear = [
  'head_summit','outfit_summit','wpn_summit','wpn_frostfang','wpn_aurorastaff',
  'head_wolfhood','outfit_snowmail','wpn_nutblade','wpn_starscepter','head_toycrown',
  'outfit_queenrobe','wpn_krampusmaw','wpn_eternalfrost','head_northstar','outfit_aurora',
  'head_hellcrown','outfit_hellmantle','wpn_hellbrand','head_elderwreath','outfit_smithapron',
  'wpn_elderlantern','head_hunterhorns','shield','bow','snowflake'
];
export const hasGoodsArt = (id: string) => goods.includes(id);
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

// Head, outfit, signature colour. Weapons share a silhouette across each class.
const sets: Record<string, [number,number,string]> = {
  ginger: [9,19,'#e89946'], holly: [18,14,'#40d98a'], snowking: [21,1,'#6ccfff'],
  nutcracker: [9,6,'#f14348'], star: [13,14,'#ffdb49'], queen: [13,10,'#bc98ff'],
  krampus: [15,16,'#e83581']
};
const weapons: Record<string,number> = { striker:3, vanguard:22, frost:2, cleric:20, archer:23, scythe:12 };

const pending = new WeakMap<HTMLCanvasElement, string>();
export function winterTile(canvas: HTMLCanvasElement, id: string, equipment = false): boolean {
  const size = equipment ? 16 : 12;
  pending.set(canvas,id);
  let tile = (equipment ? gear : goods).indexOf(id);
  const [,family,slot,job] = id.split('_');
  const set = equipment && id.startsWith('set_') && sets[family];
  if (set) tile = slot === 'head' ? set[0] : slot === 'outfit' ? set[1] : weapons[job];
  if (canvas.width !== size) canvas.width = canvas.height = size;
  if (!(tile >= 0)) return false;
  const image = winterImage(equipment ? 'gear' : 'goods');
  const paint = () => {
    if (pending.get(canvas) !== id) return;
    canvas.width = canvas.height = 40;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, tile%5*40, Math.floor(tile/5)*40,40,40,0,0,40,40);
    if (set) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = set[2];
      ctx.globalAlpha = .29;
      ctx.fillRect(0,0,40,40);
      ctx.restore();
      ctx.fillStyle = '#31253f';
      ctx.fillRect(0,3,10,6);
      ctx.fillRect(2,1,6,10);
      ctx.fillStyle = set[2];
      ctx.fillRect(2,3,6,6);
      ctx.fillStyle = '#fffbe2';
      ctx.fillRect(3,4,3,2);
    }
  };
  if (!image.complete) image.addEventListener('load',paint,{once:true});
  else if (image.naturalWidth) { paint(); return true; }
  return false; // allow the original pixel drawing while loading or offline
}
