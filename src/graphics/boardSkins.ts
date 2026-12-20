import { isAdultMode, save } from '../state/saveStore';
import { sharedImage } from './assetLoader';

const root = import.meta.env.BASE_URL + 'assets/scenes/';
export const boards = [
  { id:'classic', name:'Classic Ice', file:'', price:0, note:'Original board' },
  { id:'cocoa', name:'Cocoa Pals', file:'row7', price:0, note:'Claim A Cozy Board' },
  { id:'wyrm', name:'Ember Wyrm', file:'row7', price:1200, note:'+1 ATK in PvE' },
  { id:'astral', name:'Starward', file:'wing0', price:0, note:'Unlock Hard Mode • +1 DEF in PvE' },
  { id:'velvet', name:'Velvet Eve', file:'wing1', price:900, note:'18+ • Cosmetic' }
];
type Board = typeof boards[number];
export function visibleBoards() {
  return boards.filter(b => b.id !== 'velvet' || isAdultMode());
}
export function ownsBoard(b: Board) {
  if (b.id === 'classic') return true;
  if (b.id === 'cocoa') return save.quests?.qs_board?.s === 'done';
  if (b.id === 'astral') return !!save.hardUnlocked;
  return Array.isArray(save.ownedBoards) && save.ownedBoards.includes(b.id);
}
export function equippedBoard() {
  return visibleBoards().find(b => b.id === save.boardSkin && ownsBoard(b)) || boards[0];
}
export function swatch(b: Board, full = false) {
  if (!b.file) return 'repeating-conic-gradient(#96abbc 0 25%,#8fa5b6 0 50%) 0 0 / 18px 18px';
  if (full) return `url(${root}${b.file}.webp) ${b.id==='wyrm'?'100%':'0%'} center / ${b.file==='row7'?200:100}% 100%`;
  return `url(${root}${b.file}.webp) ${b.id==='wyrm'?'67%':'0%'} center / ${b.file==='row7'?400:200}% auto`;
}
let active = boards[0];
export function prepareBoard() {
  active = equippedBoard();
  if (active.file) sharedImage(root+active.file+'.webp');
  return active.id;
}
// Keep both edge illustrations at their original aspect, expanding only the quiet middle.
let cache: HTMLCanvasElement | undefined;
let cachedKey = '';
export function paintBoard(ctx: CanvasRenderingContext2D,w:number,h:number,gutter:number) {
  if (!active.file) return false;
  const img = sharedImage(root+active.file+'.webp');
  if (!img.naturalWidth) return false;
  const key = [active.id,w,h,gutter].join('/');
  if (!cache || key !== cachedKey) {
    cache = document.createElement('canvas');
    cache.width = w;
    cache.height = h;
    renderPrint(cache.getContext('2d')!, img, w, h, gutter);
    cachedKey = key;
  }
  ctx.drawImage(cache,0,0);
  return true;
}
function renderPrint(c:CanvasRenderingContext2D,img:HTMLImageElement,w:number,h:number,gutter:number) {
  const x = active.id==='wyrm'?630:3;
  const side = Math.min(Math.min(Math.round(w*.42),Math.max(82,Math.round(gutter*1.36))),Math.round(h*.66));
  const height = Math.round(side*308/200), top = Math.round((h-height)/2);
  c.fillStyle='#1e132c'; c.fillRect(0,0,w,h);
  // Decorate the margins without stretching portraits or spilling into the grid.
  const accent = active.id==='wyrm' ? '#ff8951' : active.id==='astral' ? '#91dfff' : active.id==='cocoa' ? '#ffaad2' : '#ffc678';
  for (const cx of [gutter/2,w-gutter/2]) {
    const light=c.createRadialGradient(cx,h/2,0,cx,h/2,h*.62);
    light.addColorStop(0,accent+'44');light.addColorStop(1,accent+'00');
    c.fillStyle=light;c.fillRect(cx-gutter/2,0,gutter,h);
    c.fillStyle=accent;
    for(let j=0;j<22;j++) {
      const px=Math.floor(cx+((j*37)%79/79-.5)*gutter), py=Math.round((j*67)%h);
      c.globalAlpha=.3+(j%4)*.12;
      c.fillRect(px,py,2,2);
      if(j%4===0){ c.fillRect(px-2,py,6,1);c.fillRect(px,py-2,1,6); }
    }
    c.globalAlpha=1;
  }
  c.drawImage(img,x,3,200,307,0,top,side,height);
  c.drawImage(img,x+200,3,221,307,side,top,w-2*side,height);
  c.drawImage(img,x+421,3,200,307,w-side,top,side,height);
  // Blend to the surrounding matte on tall screens instead of cutting off the print.
  const edge = c.createLinearGradient(0,top,0,top+height);
  edge.addColorStop(0,'#1e132c');edge.addColorStop(.15,'#1e132c00');
  edge.addColorStop(.85,'#1e132c00');edge.addColorStop(1,'#1e132c');
  c.fillStyle=edge;c.fillRect(0,top,w,height);
  // Fine metal trim marks the top and bottom of each illustrated side panel.
  for (const left of [0,w-gutter]) {
    const cx=left+Math.floor(gutter/2);
    for(const sign of [-1,1]){
      const y=sign===-1?top:top+height;
      c.fillStyle=accent;
      c.fillRect(left,y,gutter,1);
      for(let i=0;i<6;i++) {
        c.fillRect(cx-5+i,y+sign*i,11-i*2,1);
        c.fillRect(left+i,y-sign*i,1,1);
        c.fillRect(left+gutter-1-i,y-sign*i,1,1);
      }
      c.fillStyle='#fff3cd';
      c.fillRect(cx-1,y+sign*10,3,3);
      c.fillRect(cx,y+sign*16,1,7);
    }
  }
  c.fillStyle='#130e241a';c.fillRect(0,0,w,h);
}
