import { isAdultMode, save } from '../state/saveStore';
import { sharedImage } from './assetLoader';
import { UNIT_SHEET, setTileScale, unitBlock } from './blockArt';

const root = import.meta.env.BASE_URL + 'assets/boards/';
export const boards = [
  { id:'classic', name:'Classic Ice', price:0, note:'Original board' },
  { id:'cocoa', name:'Cocoa Pals', price:0, note:'Claim A Cozy Board' },
  { id:'wyrm', name:'Ember Wyrm', price:1200, note:'+1 ATK in PvE' },
  { id:'astral', name:'Starward', price:0, note:'Unlock Hard Mode • +1 DEF in PvE' },
  { id:'velvet', name:'Velvet Eve', price:900, note:'18+ • Cosmetic' },
  { id:'mecha', name:'Iron Colossus', price:1500, note:'Cosmetic' },
  { id:'garage', name:'Midnight Garage', price:1500, note:'Cosmetic' },
  { id:'viking', name:'Northern Raid', price:1800, note:'Cosmetic' },
  { id:'ronin', name:'Oni Gate', price:1800, note:'Cosmetic' }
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
const sheetOf = (b: Board) => `${root}${b.id}.webp`;
const CLASSIC = 'repeating-conic-gradient(#96abbc 0 25%,#8fa5b6 0 50%) 0 0 / 18px 18px';
export function swatch(b: Board) {
  const t = themes[b.id];
  return t ? `url(${sheetOf(b)}) 0% ${t.tile}% / 220% auto no-repeat, linear-gradient(${t.sky}, ${t.glow})` : CLASSIC;
}
// The shop must never change the equipped skin or overwrite the battle cache.
export function previewBoard(canvas:HTMLCanvasElement, board:Board) {
  if (!themes[board.id]) {
    canvas.style.background = CLASSIC;
    return;
  }
  const image = sharedImage(sheetOf(board));
  const draw = () => {
    if (!canvas.isConnected || !image.naturalWidth) return;
    const cell = 33, w = canvas.width, h = canvas.height, gutter = (w-cell*6)/2;
    const c = canvas.getContext('2d')!;
    const made = compose(image,w,h,gutter,cell,w-gutter,board.id);
    c.drawImage(made.back,0,0);
    // a small pile of the player's own blocks shows how the scenery overlaps the board
    setTileScale(1);
    const rows = Math.floor(h/cell), y0 = h-rows*cell;
    for (let y=1;y<rows;y++) for (let x=0;x<6;x++) {
      c.fillStyle = (x+y)%2 ? '#14172bcf' : '#292941cf';
      c.fillRect(gutter+x*cell,y0+y*cell,cell,cell);
      if (y>=rows-[4,3,2,2,3,4][x]) c.drawImage(unitBlock(save.deck[(y*2+x*3)%save.deck.length],cell,1,1,false,false),gutter+x*cell,y0+y*cell);
    }
    c.drawImage(made.front,0,0);
  };
  for (const img of [image,sharedImage(UNIT_SHEET)]) if (!img.complete) img.addEventListener('load',draw,{once:true});
  draw();
}

let active = boards[0];
/** Art of the equipped skin (null = Classic), for the loading screen. */
export const boardArtPath = () => themes[equippedBoard().id] ? sheetOf(equippedBoard()) : null;
export function prepareBoard() {
  active = equippedBoard();
  const themed = !!themes[active.id];
  document.getElementById('iceArena')?.classList.toggle('themed-board', themed);
  if (themed) sharedImage(sheetOf(active));
  return active.id;
}

/**
 * PATCH 190 (user): each skin is a pair of 96x304 cut-outs (left | right in one sheet) standing against the
 * sides of the playfield at the blocks' own pixel size. They have no frame: the top opens into the sky, and
 * whatever crosses the edge of the board stands IN FRONT of the outer columns with a drop shadow.
 */
const SIDE_W = 96;
/** Lamp positions are measured on the lowest 304 rows; tall sheets only add sky above. */
const BASE_H = 304;
interface Theme { sky:string; glow:string; light:string; drift:'rise'|'fall'|'ember'; tile:number; lamps:[side:0|1,x:number,y:number,r:number,color:string][] }
const themes: Record<string, Theme> = {
  cocoa: { sky:'#1c1636', glow:'#8a3c56', light:'#fff0dc', drift:'fall', tile:92, lamps:[[1,38,90,14,'#ffb040'],[1,73,138,14,'#ffb040'],[1,30,250,16,'#ffb040']] },
  wyrm: { sky:'#150c1e', glow:'#8c2a26', light:'#ffa23c', drift:'ember', tile:25, lamps:[[1,37,118,20,'#ff8a2c'],[1,64,185,18,'#ff5a1c'],[0,60,240,20,'#ff4a1c']] },
  astral: { sky:'#080c2c', glow:'#3a3fa8', light:'#a8ecff', drift:'rise', tile:30, lamps:[[1,46,245,24,'#4ce8ff']] },
  velvet: { sky:'#16060f', glow:'#6c1a34', light:'#ffd48c', drift:'rise', tile:90, lamps:[[0,55,74,24,'#ffb84c'],[1,48,140,22,'#ffd88c']] },
  mecha: { sky:'#0a1424', glow:'#2c5878', light:'#ffb04c', drift:'ember', tile:48, lamps:[[0,62,62,12,'#ff6a4c'],[1,64,150,26,'#3cc8ff'],[1,44,250,14,'#3cc8ff']] },
  garage: { sky:'#0c0a1c', glow:'#54205c', light:'#ff7a4c', drift:'rise', tile:75, lamps:[[0,45,58,28,'#ff6a2c'],[1,64,71,18,'#ffa02c']] },
  viking: { sky:'#0c1a2c', glow:'#3c7490', light:'#e4f6ff', drift:'fall', tile:40, lamps:[[1,40,104,12,'#4cc8ff'],[1,56,190,24,'#4cc8ff']] },
  ronin: { sky:'#140812', glow:'#8c2430', light:'#ff5c44', drift:'fall', tile:40, lamps:[[0,68,188,18,'#ff3c2c'],[1,71,108,14,'#ff9c3c'],[1,8,139,14,'#ff9c3c'],[1,14,189,14,'#ff9c3c']] }
};
interface Scene { back:HTMLCanvasElement; front:HTMLCanvasElement; edge:[number,number]; top:number; poke:number; lamps:HTMLCanvasElement[] }
let scene: Scene | undefined;
let sceneKey = '';
let place = { gutter:0, right:0, cell:0 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function sheet(w:number,h:number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1,w); cv.height = Math.max(1,h);
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  return [cv,c];
}

/** One flat-coloured copy of a side, for shadows and far silhouettes. */
function shade(img:HTMLImageElement,side:number,color:string) {
  const SIDE_H = img.naturalHeight;
  const [cv,c] = sheet(SIDE_W,SIDE_H);
  c.drawImage(img,side*SIDE_W,0,SIDE_W,SIDE_H,0,0,SIDE_W,SIDE_H);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0,0,SIDE_W,SIDE_H);
  return cv;
}

function compose(img:HTMLImageElement,w:number,h:number,gutter:number,cell:number,right:number,id:string): Scene {
  const t = themes[id], SIDE_H = img.naturalHeight;
  const [back,c] = sheet(w,h);
  const sky = c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,t.sky); sky.addColorStop(.78,t.glow); sky.addColorStop(1,t.sky);
  c.fillStyle = sky;
  c.fillRect(0,0,w,h);
  // stars thin out toward the ground
  c.fillStyle = t.light;
  for (let j=0;j<60;j++) {
    const x = Math.floor(((j*137+j*j*31+5)%997)/997*w), v = ((j*83)%173)/173;
    c.globalAlpha = (.25+(j%5)*.13)*(1-v*.7);
    const y = Math.floor(v*h*.6);
    c.fillRect(x,y,2,2);
    if (j%7===0) { c.fillRect(x-2,y,6,1); c.fillRect(x,y-2,1,6); }
  }
  c.globalAlpha = 1;
  // the scenery may reach at most a third of a cell over the outer columns
  const poke = Math.round(Math.min(cell*.34,gutter*.4));
  const top = h-SIDE_H;
  const edge: [number,number] = [gutter+poke-SIDE_W, right-poke];
  // far layer: the same shapes twice as large, flat and dim, rising into the sky
  c.globalAlpha = .3;
  c.drawImage(shade(img,1,t.sky),Math.round(gutter*.2)-SIDE_W,h-SIDE_H*2+60,SIDE_W*2,SIDE_H*2);
  c.drawImage(shade(img,0,t.sky),Math.round(w-gutter*.2)-SIDE_W,h-SIDE_H*2+60,SIDE_W*2,SIDE_H*2);
  c.globalAlpha = 1;
  // rim light behind each side, so dark figures read against the dark sky
  for (const [side,dx] of [[0,2],[1,-2]] as const) {
    c.globalAlpha = .55;
    c.drawImage(shade(img,side,t.light),edge[side]+dx,top);
  }
  c.globalAlpha = 1;
  const [front,f] = sheet(w,h);
  // wide margins (short phones): carry the scenery outward with its own mirror image
  if (edge[0]>0) for (const side of [0,1] as const) {
    c.save();
    c.translate(side ? edge[1]+SIDE_W*2 : edge[0],top);
    c.scale(-1,1);
    c.drawImage(img,side*SIDE_W,0,SIDE_W,SIDE_H,0,0,SIDE_W,SIDE_H);
    c.restore();
  }
  for (const side of [0,1] as const) f.drawImage(img,side*SIDE_W,0,SIDE_W,SIDE_H,edge[side],top,SIDE_W,SIDE_H);
  if (top<0) { // short boards: the tops melt into the sky instead of being cut
    f.globalCompositeOperation = 'destination-out';
    const fade = f.createLinearGradient(0,0,0,cell*2);
    fade.addColorStop(0,'#000'); fade.addColorStop(1,'transparent');
    f.fillStyle = fade; f.fillRect(0,0,w,cell*2);
    f.globalCompositeOperation = 'source-over';
  }
  c.drawImage(front,0,0);
  // the front layer keeps only what crosses the playfield, on top of its own shadow
  const [over,o] = sheet(w,h);
  o.save();
  o.beginPath(); o.rect(gutter,0,right-gutter,h); o.clip();
  o.globalAlpha = .42;
  o.drawImage(shade(img,0,'#070512'),edge[0]+4,top+4);
  o.drawImage(shade(img,1,'#070512'),edge[1]-4,top+4);
  o.globalAlpha = 1;
  o.drawImage(front,0,0);
  o.clearRect(0,0,w,cell*2.2); // the drop lane and the overflow line stay clean
  o.restore();
  // lamp glows are painted once: three flat rings each
  const lamps = t.lamps.map(([,,,r,color]) => {
    const [cv,g] = sheet(r*2,r*2);
    g.fillStyle = color;
    g.globalAlpha = .16;
    for (let k=1;k<=3;k++) {
      const R = Math.round(r*k/3);
      for (let yy=-R;yy<R;yy+=2) {
        const half = Math.round(Math.sqrt(R*R-yy*yy)/2)*2;
        g.fillRect(r-half,r+yy,half*2,2);
      }
    }
    return cv;
  });
  return { back, front:over, edge, top:h-BASE_H, poke, lamps };
}

export function paintBoard(ctx:CanvasRenderingContext2D,w:number,h:number,gutter:number,cell:number,right:number) {
  if (!themes[active.id]) return false;
  const img = sharedImage(sheetOf(active));
  if (!img.naturalWidth) return false;
  const key = [active.id,w,h,gutter,cell,right].join('/');
  if (!scene || key !== sceneKey) {
    scene = compose(img,w,h,gutter,cell,right,active.id);
    place = { gutter, right, cell };
    // stored opaque and at device size, so every frame is a plain copy
    const k = ctx.canvas.width/w, full = document.createElement('canvas');
    full.width = ctx.canvas.width; full.height = ctx.canvas.height;
    const b = full.getContext('2d',{alpha:false})!;
    b.imageSmoothingEnabled = false;
    b.scale(k,k); b.drawImage(scene.back,0,0);
    scene.back = full;
    sceneKey = key;
  }
  ctx.drawImage(scene.back,0,0,w,h);
  return true;
}

let clear: [number,number] = [1,1];
/** Drawn over the blocks. `hover` = column being aimed at: the scenery turns glassy over an aimed edge column. */
export function paintBoardEdges(c:CanvasRenderingContext2D,t:number,hover:number,cols:number) {
  if (!scene) return;
  const { front, edge, top, poke, lamps } = scene, { width:w, height:h } = front, { gutter, right } = place;
  clear = clear.map((v,i) => v+((hover===(i ? cols-1 : 0) ? .3 : 1)-v)*.2) as [number,number];
  c.save();
  // only the two strips that cross the playfield (+4px of shadow)
  c.globalAlpha = clear[0]; c.drawImage(front,gutter,0,poke+5,h,gutter,0,poke+5,h);
  c.globalAlpha = clear[1]; c.drawImage(front,right-poke-5,0,poke+5,h,right-poke-5,0,poke+5,h);
  const theme = themes[active.id];
  // lamps, eyes and lava breathe in a few hard steps
  theme.lamps.forEach(([side,x,y,r],i) => {
    c.globalAlpha = reduced.matches ? .7 : .65+Math.round(Math.sin(t*(2.1+i*.6)+i*2)*2)/2*.35;
    c.drawImage(lamps[i],edge[side]+x-r,top+y-r);
  });
  if (!reduced.matches) {
    c.fillStyle = theme.light;
    for (const dir of [1,-1]) for (let i=0;i<14;i++) {
      const line = dir===1 ? gutter : right, margin = dir===1 ? gutter : w-right;
      const f = (i*.618+t*(theme.drift==='ember' ? .12 : .05)*(1+i%3*.26))%1;
      const x = Math.round(line-dir*margin*(.5+.42*Math.sin(i*7+t*.8)));
      const y = Math.round(theme.drift==='fall' ? h*f : h*(.96-f*.9));
      c.globalAlpha = Math.sin(f*Math.PI)*.9;
      c.fillRect(x,y,2,theme.drift==='ember' ? 4 : 2);
    }
  }
  c.restore();
}
