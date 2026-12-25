import { isAdultMode, save } from '../state/saveStore';
import { sharedImage } from './assetLoader';
import { UNIT_SHEET, setTileScale, unitBlock } from './blockArt';
import { CAT_LAMPS, CAT_MOVES } from './boardMoves';

const root = import.meta.env.BASE_URL + 'assets/boards/';
export const boards = [
  { id:'classic', name:'Classic Ice', price:0, note:'A calm wall of deep ice' },
  { id:'cats', name:'Kitten Christmas', price:0, note:'Beta gift in your MAIL • Moving kittens' },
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
const movesOf = (id: string) => `${root}${id}_moves.webp`;
const ICE = `${root}ice.webp`;
export function swatch(b: Board) {
  const t = themes[b.id];
  return t ? `url(${sheetOf(b)}) 0% ${t.tile}% / 220% auto no-repeat, linear-gradient(${t.sky}, ${t.glow})` : `url(${ICE}) 0% 100% / 230% auto no-repeat, #0f2c49`;
}
/** What the preview shows, so a finger can take hold of a figure. */
let shown: { sides:[Side,Side]; w:number; h:number; cell:number } | undefined;
/** Drag a figure in the preview to move it (PATCH 238). */
export function dragPreview(canvas:HTMLCanvasElement,changed:() => void) {
  let held: { i:number; x:number; y:number; vx:number; vy:number } | undefined;
  const spot = (e:PointerEvent) => { // pointer in preview units, whatever object-fit and app zoom do
    const r = canvas.getBoundingClientRect(), { w, h } = shown!, cover = getComputedStyle(canvas).objectFit === 'cover';
    const s = (cover ? Math.max : Math.min)(r.width/w,r.height/h);
    return { x:(e.clientX-r.left-(r.width-w*s)/2)/s, y:(e.clientY-r.top-(r.height-h*s)*(cover ? 1 : .5))/s };
  };
  canvas.onpointerdown = e => {
    if (!shown) return;
    const p = spot(e), v = boardView(), on = shown.sides.map(s => p.x>s.from-6 && p.x<s.to+6 && p.y>s.y);
    const i = on[0] !== on[1] ? (on[1] ? 1 : 0) : Math.abs(p.x-(shown.sides[0].from+shown.sides[0].to)/2) <= Math.abs(p.x-(shown.sides[1].from+shown.sides[1].to)/2) ? 0 : 1;
    held = { i, ...p, vx:i ? v.rx : v.lx, vy:i ? v.ry : v.ly };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('held');
  };
  canvas.onpointermove = e => {
    if (!held || !shown) return;
    const p = spot(e), s = shown.sides[held.i], v = boardView(), { cell, w, h } = shown, [nx,ny] = held.i ? [v.rx,v.ry] : [v.lx,v.ly];
    // its middle always stays on the board, so a figure can never be lost
    const mid = (s.from+s.to)/2-nx*cell/100, top = s.y-ny*cell/100;
    const x = Math.max(-mid,Math.min(w-mid,held.vx*cell/100+p.x-held.x)), y = Math.max(-top,Math.min(s.h*.5,h*.35,held.vy*cell/100+p.y-held.y));
    const to = [Math.round(x/cell*100),Math.round(y/cell*100)];
    setBoardView(held.i ? { rx:to[0], ry:to[1] } : { lx:to[0], ly:to[1] });
    changed();
  };
  canvas.onpointerup = canvas.onpointercancel = () => { held = undefined; canvas.classList.remove('held'); };
}
let running = 0;
// The shop must never change the equipped skin or overwrite the battle cache.
export function previewBoard(canvas:HTMLCanvasElement, board:Board) {
  if (!themes[board.id]) {
    canvas.style.background = `url(${ICE}) 50% 100% / cover no-repeat, #0f2c49`;
    canvas.style.imageRendering = 'pixelated';
    return;
  }
  canvas.style.background = '';
  const image = sharedImage(sheetOf(board)), film = themes[board.id].moves && sharedImage(movesOf(board.id)), mine = ++running;
  const draw = () => {
    if (!canvas.isConnected || !image.naturalWidth || mine !== running) return;
    // the margins have the proportions of this phone's own battle board, at twice the pixels so small sizes stay clean
    const cell = 33, gutter = Math.round(cell*margin()), h = canvas.height/2, w = canvas.width = (gutter+cell*3)*4;
    const show = canvas.getContext('2d')!, [still,c] = sheet(w,canvas.height);
    const made = compose(image,w/2,h,gutter,cell,w/2-gutter,board.id,2);
    shown = { sides:made.sides, w:w/2, h, cell };
    c.save();
    c.scale(2,2);
    c.drawImage(made.back,0,0,w/2,h);
    // a small pile of the player's own blocks shows how the scenery overlaps the board
    setTileScale(2);
    const rows = Math.floor(h/cell), y0 = h-rows*cell;
    for (let y=1;y<rows;y++) for (let x=0;x<6;x++) {
      c.fillStyle = (x+y)%2 ? '#14172bcf' : '#292941cf';
      c.fillRect(gutter+x*cell,y0+y*cell,cell,cell);
      if (y>=rows-[4,3,2,2,3,4][x]) c.drawImage(unitBlock(save.deck[(y*2+x*3)%save.deck.length],cell,1,1,false,false),gutter+x*cell,y0+y*cell,cell,cell);
    }
    c.restore();
    const look = () => {
      if (!canvas.isConnected || mine !== running) return;
      show.globalAlpha = 1;
      show.drawImage(still,0,0);
      show.save();
      show.scale(2,2);
      show.globalAlpha = boardView().alpha/100;
      for (const s of made.sides) drawSide(show,s,performance.now()/1000);
      show.restore();
      if (made.sides.some(s => s.parts.length)) setTimeout(look,90);
    };
    look();
  };
  for (const img of film ? [image,film,sharedImage(UNIT_SHEET)] : [image,sharedImage(UNIT_SHEET)]) if (!img.complete) img.addEventListener('load',draw,{once:true});
  draw();
}

/**
 * PATCH 237 (user): the scenery is never trimmed. Each side is one whole figure in front of the blocks; the PLAYER decides
 * how big it stands (and so how much of the board it covers), how see-through it is, WHERE it stands and whether both sides
 * show the same figure (PATCH 238) or only one of them stands there (PATCH 243). Kept per device. lx / ly / rx / ry = how far the left / right figure was moved, in 1/100 cell.
 */
/** left / right = that figure on both sides, `mirror` turns the copy round; onlyL / onlyR = that figure alone, `turn` turns it round. */
export type Pair = 'both' | 'left' | 'right' | 'onlyL' | 'onlyR';
const PAIR_IDS: readonly unknown[] = ['both','left','right','onlyL','onlyR'];
export interface BoardView { size:number; alpha:number; lx:number; ly:number; rx:number; ry:number; pair:Pair; mirror:boolean; turn:boolean; /** a figure turns glassy while the column behind it is aimed at */ glass:boolean }
export const VIEW_RANGE = { size:[40,180], alpha:[20,100], x:[-900,900], y:[-1000,300] } as const;
export const VIEW_DEFAULT: BoardView = { size:80, alpha:100, lx:0, ly:0, rx:0, ry:0, pair:'both', mirror:true, turn:false, glass:false };
const VIEW_KEY = 'reindeer_board_view_v1', MARGIN_KEY = 'reindeer_board_margin_v1';
let view: BoardView | undefined;
export function boardView(): BoardView {
  if (view) return view;
  let raw: Partial<BoardView> = {};
  try { raw = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}') || {}; } catch { /* defaults */ }
  const fit = (v:unknown,[lo,hi]:readonly [number,number],d:number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo,Math.min(hi,Math.round(v))) : d;
  return view = { size:fit(raw.size,VIEW_RANGE.size,VIEW_DEFAULT.size), alpha:fit(raw.alpha,VIEW_RANGE.alpha,VIEW_DEFAULT.alpha),
    lx:fit(raw.lx,VIEW_RANGE.x,0), ly:fit(raw.ly,VIEW_RANGE.y,0), rx:fit(raw.rx,VIEW_RANGE.x,0), ry:fit(raw.ry,VIEW_RANGE.y,0),
    pair:PAIR_IDS.includes(raw.pair) ? raw.pair! : 'both', mirror:raw.mirror !== false, turn:raw.turn === true, glass:raw.glass === true };
}
export function setBoardView(next:Partial<BoardView>) {
  view = { ...boardView(), ...next };
  try { localStorage.setItem(VIEW_KEY,JSON.stringify(view)); } catch { /* private mode */ }
}
/** Side margin of this phone's battle board, in cells (measured in the last fight). */
function margin() {
  let m = 0;
  try { m = Number(localStorage.getItem(MARGIN_KEY)); } catch { /* default */ }
  return m > .2 && m < 6 ? Math.min(3,m) : 1.25;
}

let active = boards[0];
/** Art of the equipped skin, for the loading screen. */
export const boardArtPaths = () => {
  const b = equippedBoard(), t = themes[b.id];
  return t ? t.moves ? [sheetOf(b),movesOf(b.id)] : [sheetOf(b)] : [ICE];
};
export function prepareBoard() {
  const was = active;
  active = equippedBoard();
  if (was !== active) scene = undefined;
  const themed = !!themes[active.id];
  document.getElementById('iceArena')?.classList.toggle('themed-board', themed);
  for (const path of boardArtPaths()) sharedImage(path);
  return active.id;
}

/**
 * PATCH 190 / 237 (user): each skin is a pair of whole cut-out figures (left | right halves of one sheet) standing against
 * the sides of the playfield. They have no frame: the top opens into the sky, and what crosses the edge of the board
 * stands IN FRONT of the blocks. One art pixel = one CSS pixel at size 100 on a 46px cell.
 */
interface Theme { sky:string; glow:string; light:string; drift:'rise'|'fall'|'ember'; tile:number; lamps:[side:0|1,x:number,y:number,r:number,color:string][]; moves?:readonly Move[] }
/**
 * A living part of a figure (PATCH 240): a window of the half sheet at x / y, redrawn from a strip of frames in `{id}_moves.webp`.
 * The loop starts and ends on the still picture, then rests `rest` ms, so every part has its own rhythm.
 */
export interface Move { side:0|1; x:number; y:number; w:number; h:number; sx:number; sy:number; n:number; ms:number; rest:number; at:number }
const themes: Record<string, Theme> = {
  cats: { sky:'#141a3c', glow:'#7a4a70', light:'#fff4e0', drift:'fall', tile:100, lamps:CAT_LAMPS, moves:CAT_MOVES },
  cocoa: { sky:'#1c1636', glow:'#8a3c56', light:'#fff0dc', drift:'fall', tile:92, lamps:[[1,57,100,14,'#ffb040'],[1,41,160,14,'#ffb040'],[1,35,272,16,'#ffb040']] },
  wyrm: { sky:'#150c1e', glow:'#8c2a26', light:'#ffa23c', drift:'ember', tile:25, lamps:[[1,66,160,20,'#ff8a2c'],[1,67,215,20,'#ff5a1c'],[1,93,114,14,'#ffb040'],[0,60,235,20,'#ff4a1c']] },
  astral: { sky:'#080c2c', glow:'#3a3fa8', light:'#a8ecff', drift:'rise', tile:30, lamps:[[1,30,262,24,'#4ce8ff'],[0,43,268,18,'#b07cff']] },
  velvet: { sky:'#16060f', glow:'#6c1a34', light:'#ffd48c', drift:'rise', tile:90, lamps:[[0,58,18,26,'#ffb84c'],[1,58,120,22,'#ffd88c']] },
  mecha: { sky:'#0a1424', glow:'#2c5878', light:'#ffb04c', drift:'ember', tile:48, lamps:[[0,66,24,10,'#ff6a4c'],[1,53,180,26,'#3cc8ff'],[1,60,235,20,'#3cc8ff']] },
  garage: { sky:'#0c0a1c', glow:'#54205c', light:'#ff7a4c', drift:'rise', tile:75, lamps:[[0,71,42,28,'#ff6a2c'],[1,94,22,16,'#ffa02c']] },
  viking: { sky:'#0c1a2c', glow:'#3c7490', light:'#e4f6ff', drift:'fall', tile:40, lamps:[[1,75,177,26,'#4cc8ff']] },
  ronin: { sky:'#140812', glow:'#8c2430', light:'#ff5c44', drift:'fall', tile:40, lamps:[[1,39,178,16,'#ff9c3c'],[1,96,98,14,'#ff9c3c'],[0,106,60,16,'#ff3c2c'],[0,106,25,14,'#ff3c2c']] }
};
/** `from` / `to` = where the figure itself starts and ends (its picture has empty room around it). */
interface Side { art:HTMLCanvasElement; x:number; y:number; w:number; h:number; k:number; from:number; to:number; parts:Part[] }
/** One moving window of a side, in the pixels of `art`: all its frames stand side by side in `strip` (0 = the still picture), `made` = the ones painted so far, `now` = the one on show. */
interface Part { x:number; y:number; w:number; h:number; move:Move; strip:HTMLCanvasElement; made:boolean[]; build:(i:number)=>void; now:number }
interface Lamp { art:HTMLCanvasElement; side:number; x:number; y:number }
interface Scene { back:HTMLCanvasElement; sides:[Side,Side]; lamps:Lamp[] }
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

/** One half of the sheet: the figure alone, plus where its opaque part starts and ends. */
const cuts = new Map<string,{art:HTMLCanvasElement; x0:number; x1:number}>();
function cut(img:HTMLImageElement,side:number,flip:boolean) {
  const key = img.src+side+flip, old = cuts.get(key);
  if (old) return old;
  const W = img.naturalWidth/2, H = img.naturalHeight, [art,c] = sheet(W,H), scan = document.createElement('canvas');
  scan.width = W; scan.height = H;
  const look = scan.getContext('2d',{willReadFrequently:true})!; // read on a copy: a canvas that is read back becomes slow to draw
  for (const g of [c,look]) {
    if (flip) { g.translate(W,0); g.scale(-1,1); }
    g.drawImage(img,side*W,0,W,H,0,0,W,H);
  }
  const px = look.getImageData(0,0,W,H).data;
  let x0 = W, x1 = 0;
  for (let i=3;i<px.length;i+=4) if (px[i]) { const x = ((i-3)/4)%W; if (x<x0) x0 = x; if (x>x1) x1 = x; }
  const made = { art, x0, x1:x1+1 };
  cuts.set(key,made);
  return made;
}
/** One flat-coloured copy of a side, for shadows and far silhouettes. */
function shade(src:HTMLCanvasElement,color:string) {
  const [cv,c] = sheet(src.width,src.height);
  c.drawImage(src,0,0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0,0,cv.width,cv.height);
  return cv;
}
/** Work canvases, used again and again: making hundreds of small ones is what made a phone stutter (PATCH 251). */
const desk = new Map<string,[HTMLCanvasElement,CanvasRenderingContext2D]>();
function work(name:string,w:number,h:number) {
  let d = desk.get(name);
  if (!d) desk.set(name,d = sheet(w,h));
  if (d[0].width < w || d[0].height < h) { d[0].width = Math.max(w,d[0].width); d[0].height = Math.max(h,d[0].height); }
  d[1].setTransform(1,0,0,1,0,0);
  d[1].globalAlpha = 1;
  d[1].globalCompositeOperation = 'source-over';
  d[1].clearRect(0,0,d[0].width,d[0].height);
  return d;
}

/**
 * A figure at its final size, with shadow and rim, plus the films of its moving parts. Kept by size, so a new board height,
 * the next fight or a moved figure costs nothing.
 */
interface Figure { whole:HTMLCanvasElement; parts:Part[] }
const figures = new Map<string,Figure>();
function figure(id:string,art:HTMLCanvasElement,film:HTMLImageElement|undefined,side:number,half:number,flip:boolean,dw:number,dh:number,dpr:number): Figure {
  const t = themes[id], moves = !film?.naturalWidth || reduced.matches ? [] : (t.moves ?? []).filter(m => m.side === half);
  const key = [id,side,half,flip,dw,dh,dpr,moves.length].join('/'), old = figures.get(key);
  if (old) { figures.delete(key); figures.set(key,old); return old; }
  const pad = Math.round(4*dpr), step = Math.max(1,Math.round(dpr));
  // any size stays crisp: whole pixels first (nearest), then one smooth step down
  const up = Math.max(1,Math.ceil(dw/art.width)), [big,b] = sheet(art.width*up,art.height*up);
  b.drawImage(art,0,0,big.width,big.height);
  /** The piece [X, Y, w, h] of the finished figure, painted into `out` at ox. */
  const paint = (out:CanvasRenderingContext2D,ox:number,X:number,Y:number,w:number,h:number) => {
    const fw = w+pad*2, fh = h+pad*2, set = fw*fh > 9e4 ? 'L' : 'S', [flat,f] = work('flat'+set,fw,fh);
    f.imageSmoothingEnabled = dw !== big.width;
    f.imageSmoothingQuality = 'high';
    f.drawImage(big,pad*2-X,pad*2-Y,dw,dh);
    const tint = (name:string,color:string) => {
      const [cv,g] = work(name+set,fw,fh);
      g.drawImage(flat,0,0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0,0,cv.width,cv.height);
      return cv;
    };
    const dark = tint('dark','#070512'), rim = tint('rim',t.light);
    out.save();
    out.beginPath(); out.rect(ox,0,w,h); out.clip();
    const lay = (src:HTMLCanvasElement,x:number,y:number,a:number) => { out.globalAlpha = a; out.drawImage(src,0,0,fw,fh,ox+x,y,fw,fh); };
    lay(dark,-pad+(side ? -pad : pad)*.8,0,.4);
    for (const [dx,dy] of [[-step,0],[step,0],[0,-step]]) lay(rim,dx-pad,dy-pad,.3);
    lay(flat,-pad,-pad,1);
    out.restore();
  };
  const [whole,c] = sheet(dw+pad*2,dh+pad);
  paint(c,0,0,0,whole.width,whole.height);
  const parts = moves.map((move): Part => {
    // the window in device pixels. Windows are cut a few art pixels wider than what moves in them, so rim and shadow fit too
    const mx = flip ? art.width-move.x-move.w : move.x, x = pad+Math.floor(mx/art.width*dw), y = pad+Math.floor(move.y/art.height*dh);
    const w = pad+Math.ceil((mx+move.w)/art.width*dw)-x, h = Math.min(whole.height,pad+Math.ceil((move.y+move.h)/art.height*dh))-y;
    const [strip,g] = sheet(w*(move.n+1),h), made: boolean[] = [];
    const clean = () => b.clearRect(mx*up,move.y*up,move.w*up,move.h*up);
    const build = (n:number) => {
      if (made[n]) return;
      made[n] = true;
      if (n) {
        clean();
        b.save();
        b.translate((flip ? mx+move.w : mx)*up,move.y*up);
        if (flip) b.scale(-1,1);
        b.drawImage(film!,move.sx+(n-1)*move.w,move.sy,move.w,move.h,0,0,move.w*up,move.h*up);
        b.restore();
      }
      paint(g,n*w,x,y,w,h);
      if (n) { clean(); b.drawImage(art,mx,move.y,move.w,move.h,mx*up,move.y*up,move.w*up,move.h*up); }
    };
    return { x, y, w, h, move, strip, made, build, now:0 };
  });
  const made = { whole, parts };
  figures.set(key,made);
  while (figures.size > 6) figures.delete(figures.keys().next().value!); // the size slider makes many
  return made;
}
/** Paint every film of the board on show, a few frames at a time (behind the loading screen). */
export async function warmBoard() {
  const frame = () => new Promise(r => requestAnimationFrame(r));
  // the board is put together by its first drawn frame
  for (let i=0;i<30 && themes[active.id] && !scene;i++) await frame();
  let n = 0;
  for (const s of scene?.sides ?? []) for (const p of s.parts) for (let i=0;i<=p.move.n;i++) if (!p.made[i]) {
    p.build(i);
    if (++n%6 === 0) await frame();
  }
}
/** A side as it looks at time t (seconds). */
function drawSide(c:CanvasRenderingContext2D,s:Side,t:number) {
  // the figure is one picture: a window is repainted only when its film moves on, so a frame costs one copy
  let g: CanvasRenderingContext2D | undefined;
  for (const p of s.parts) {
    const { move:m, x, y, w, h } = p, film = m.n*m.ms, q = (t*1000+m.at)%(film+m.rest), n = q < film ? 1+Math.floor(q/m.ms) : 0;
    if (n === p.now) continue;
    g ??= s.art.getContext('2d')!;
    p.build(n);
    g.clearRect(x,y,w,h);
    g.drawImage(p.strip,n*w,0,w,h,x,y,w,h);
    p.now = n;
  }
  c.drawImage(s.art,s.x,s.y,s.w,s.h);
}

function compose(img:HTMLImageElement,w:number,h:number,gutter:number,cell:number,right:number,id:string,dpr:number): Scene {
  const t = themes[id];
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
  const v = boardView(), W = img.naturalWidth/2;
  // which half stands on each side, and whether it is turned round
  const alone = v.pair === 'onlyL' ? 0 : v.pair === 'onlyR' ? 1 : -1;
  const who = [0,1].map(i => { const half = v.pair === 'left' ? 0 : v.pair === 'right' ? 1 : i; return { half, on:alone < 0 || alone === i, flip:alone < 0 ? half !== i && v.mirror : v.turn }; });
  const pair = who.map(s => cut(img,s.half,s.flip));
  // far layer: the same shapes much larger, flat and dim, rising into the sky
  c.globalAlpha = .3;
  const far = [shade(pair[1].art,t.sky),shade(pair[0].art,t.sky)], fw = far[0].width*2, fh = far[0].height*2;
  c.drawImage(far[0],Math.round(gutter*.2-fw*.62),h-fh+90,fw,fh);
  c.drawImage(far[1],Math.round(w-gutter*.2-fw*.38),h-fh+90,fw,fh);
  c.globalAlpha = 1;
  // both figures are whole: the outer side touches the edge of the screen, the inner side covers what it covers
  const k = v.size/100*cell/46, lean = cell*.2;
  const film = t.moves ? sharedImage(movesOf(id)) : undefined;
  const sides = pair.map(({art,x0,x1},i) => {
    if (!who[i].on) return { parts:[], art:sheet(1,1)[0], x:0, y:0, w:0, h:0, k, from:-1e4, to:-1e4 }; // nobody stands here
    const sw = Math.round(art.width*k*dpr)/dpr, sh = Math.round(art.height*k*dpr)/dpr, real = (x1-x0)*k;
    const gap = Math.max(1,gutter+lean-real);               // small figures step up to the board
    const x = (i ? w-gap-x1*k : gap-x0*k)+(i ? v.rx : v.lx)*cell/100, y = h-sh+(i ? v.ry : v.ly)*cell/100;
    const pad = Math.round(4*dpr), { whole, parts } = figure(id,art,film,i,who[i].half,who[i].flip,Math.round(sw*dpr),Math.round(sh*dpr),dpr);
    return { parts, art:whole, x:Math.round((x-pad/dpr)*dpr)/dpr, y:y-pad/dpr, w:whole.width/dpr, h:whole.height/dpr, k, from:x+x0*k, to:x+x1*k };
  }) as [Side,Side];
  // lamp glows are painted once: three flat rings each
  const lamps: Lamp[] = who.flatMap(({half,flip,on},side) => t.lamps.filter(l => on && l[0] === half).map(([,lx,ly,r0,color]) => {
    const r = Math.max(4,Math.round(r0*k)), [cv,g] = sheet(r*2,r*2);
    g.fillStyle = color;
    g.globalAlpha = .16;
    for (let n=1;n<=3;n++) {
      const R = Math.round(r*n/3);
      for (let yy=-R;yy<R;yy+=2) {
        const half = Math.round(Math.sqrt(R*R-yy*yy)/2)*2;
        g.fillRect(r-half,r+yy,half*2,2);
      }
    }
    return { art:cv, side, x:flip ? W-lx : lx, y:ly };
  }));
  return { back, sides, lamps };
}

/**
 * Classic Ice (PATCH 266): a wall of deep ice, calm in the middle so the blocks shine, with crystals and a buried lantern
 * at the edges. Picture and cells are painted once per board size; a frame copies them and lets the lantern breathe.
 */
let ice: { key:string; art:HTMLCanvasElement; glow:HTMLCanvasElement; x:number; y:number } | undefined;
const LANTERN = [175,272,26];
function paintIce(ctx:CanvasRenderingContext2D,w:number,h:number,gutter:number,cell:number,top:number,rows:number,cols:number,t:number) {
  const img = sharedImage(ICE);
  if (!img.naturalWidth) return false;
  const cv = ctx.canvas, key = [cv.width,cv.height,gutter,top,cell].join('/');
  if (ice?.key !== key) {
    const k = cv.width/w, [art,c] = sheet(cv.width,cv.height), s = Math.max(cv.width/img.naturalWidth,cv.height/img.naturalHeight);
    // whole pixels first, then one smooth step down: every size stays crisp
    const up = Math.ceil(s), [big,b] = sheet(img.naturalWidth*up,img.naturalHeight*up), dw = img.naturalWidth*s, dh = img.naturalHeight*s, dx = (cv.width-dw)/2, dy = cv.height-dh;
    b.drawImage(img,0,0,big.width,big.height);
    c.imageSmoothingEnabled = up !== s;
    c.imageSmoothingQuality = 'high';
    c.drawImage(big,dx,dy,dw,dh);
    c.scale(k,k);
    // cut into the ice: a darker panel, every second cell a breath lighter, a thin edge of light on the upper left
    for (let r=0;r<rows;r++) for (let q=0;q<cols;q++) {
      const x = gutter+q*cell, y = top+r*cell;
      c.fillStyle = (r+q)%2 ? '#081a34a0' : '#12304f94';
      c.fillRect(x,y,cell,cell);
      c.fillStyle = '#a8e4ff12';
      c.fillRect(x,y,cell,1); c.fillRect(x,y+1,1,cell-1);
    }
    c.fillStyle = '#9fdcff40';
    for (const x of [gutter-2,gutter+cols*cell]) c.fillRect(x,top,2,rows*cell);
    c.fillRect(gutter-2,top+rows*cell,cols*cell+4,2);
    const R = Math.round(LANTERN[2]*s/k), [glow,g] = sheet(R*2,R*2);
    g.fillStyle = '#ffb648';
    g.globalAlpha = .05;
    for (let n=1;n<=3;n++) for (let yy=-Math.round(R*n/3);yy<R*n/3;yy+=2) {
      const half = Math.round(Math.sqrt(Math.max(0,(R*n/3)**2-yy*yy))/2)*2;
      g.fillRect(R-half,R+yy,half*2,2);
    }
    ice = { key, art, glow, x:(dx+LANTERN[0]*s)/k-R, y:(dy+LANTERN[1]*s)/k-R };
  }
  ctx.drawImage(ice.art,0,0,w,h);
  if (!reduced.matches) {
    ctx.globalCompositeOperation = 'lighter'; // light adds to the ice, it never clouds it
    ctx.globalAlpha = .6+Math.round(Math.sin(t*1.7)*4)/4*.35;
    ctx.drawImage(ice.glow,Math.round(ice.x),Math.round(ice.y));
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  return true;
}
/** 'skin' = a themed board, 'ice' = Classic (its cells are already painted), false = the art is not here yet. */
export function paintBoard(ctx:CanvasRenderingContext2D,w:number,h:number,gutter:number,cell:number,right:number,top:number,rows:number,t:number): 'skin' | 'ice' | false {
  if (!themes[active.id]) return paintIce(ctx,w,h,gutter,cell,top,rows,Math.round((right-gutter)/cell),t) && 'ice';
  const img = sharedImage(sheetOf(active));
  if (!img.naturalWidth) return false;
  const key = [active.id,w,h,gutter,cell,right,JSON.stringify({ ...boardView(), alpha:0, glass:false })].join('/');
  if (!scene || key !== sceneKey) {
    const k = ctx.canvas.width/w;
    scene = compose(img,w,h,gutter,cell,right,active.id,k);
    place = { gutter, right, cell };
    try { localStorage.setItem(MARGIN_KEY,(gutter/cell).toFixed(2)); } catch { /* the preview uses its default */ }
    // stored opaque and at device size, so every frame is a plain copy
    const full = document.createElement('canvas');
    full.width = ctx.canvas.width; full.height = ctx.canvas.height;
    const b = full.getContext('2d',{alpha:false})!;
    b.imageSmoothingEnabled = false;
    b.scale(k,k); b.drawImage(scene.back,0,0);
    scene.back = full;
    sceneKey = key;
  }
  ctx.drawImage(scene.back,0,0,w,h);
  return 'skin';
}

let clear: [number,number] = [1,1];
/** Drawn over the blocks. `hover` = column being aimed at: with `glass` on (player's choice, off by default) a figure in front of it turns glassy. */
export function paintBoardEdges(c:CanvasRenderingContext2D,w:number,h:number,t:number,hover:number,cols:number) {
  if (!scene) return;
  const { sides, lamps } = scene, { gutter, right, cell } = place, solid = boardView().alpha/100;
  // a figure is in the way when it covers a good part of the column being aimed at
  const left = gutter+hover*cell, aimed = sides.map(s => boardView().glass && hover>=0 && hover<cols && s.from<left+cell*.85 && s.to>left+cell*.15);
  clear = clear.map((v,i) => v+((aimed[i] ? Math.min(.3,solid) : solid)-v)*.2) as [number,number];
  c.save();
  sides.forEach((s,i) => { c.globalAlpha = clear[i]; drawSide(c,s,t); });
  const theme = themes[active.id];
  // lamps, eyes and lava breathe in a few hard steps
  lamps.forEach(({ art:g, side, x, y },i) => {
    const s = sides[side];
    c.globalAlpha = clear[side]*(reduced.matches ? .7 : .65+Math.round(Math.sin(t*(2.1+i*.6)+i*2)*2)/2*.35);
    c.drawImage(g,Math.round(s.x+4+x*s.k-g.width/2),Math.round(s.y+4+y*s.k-g.height/2));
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
