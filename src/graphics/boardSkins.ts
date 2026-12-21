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
export function swatch(b: Board) {
  if (!b.file) return 'repeating-conic-gradient(#96abbc 0 25%,#8fa5b6 0 50%) 0 0 / 18px 18px';
  // Crop the upper ornaments out of the small square shop buttons too.
  const zoom = b.id==='cocoa' ? 140 : 116;
  const left = b.id==='wyrm' ? 200*zoom/(4*zoom-100) : 0;
  return `url(${root}${b.file}.webp) ${left}% bottom / ${b.file==='row7'?4*zoom:2*zoom}% auto no-repeat`;
}
// The shop must never change the equipped skin or overwrite the battle cache.
export function previewBoard(canvas:HTMLCanvasElement, board:Board) {
  if (!board.file) {
    canvas.style.background = swatch(board);
    return;
  }
  const image = sharedImage(root+board.file+'.webp');
  const draw = () => {
    if (!canvas.isConnected || !image.naturalWidth) return;
    const w = canvas.width, h = canvas.height;
    renderPrint(canvas.getContext('2d')!,image,w,h,Math.round(w*.16),board.id);
  };
  if (image.complete) draw();
  else image.addEventListener('load',draw,{once:true});
}

let active = boards[0];
export function prepareBoard() {
  active = equippedBoard();
  document.getElementById('iceArena')?.classList.toggle('themed-board', !!active.file);
  if (active.file) sharedImage(root+active.file+'.webp');
  return active.id;
}

// The print stays behind the grid. Two small strips of the same print sit in
// front of the pieces, feathered inward and always below hazard telegraphs.
const themes: Record<string, [string,string,string]> = {
  cocoa: ['#241329','#742953','#ffe4bb'],
  wyrm: ['#160f22','#782531','#ff9941'],
  astral: ['#090d29','#233e84','#a4eaff'],
  velvet: ['#1d0a1a','#622038','#ffce87']
};
let cache: HTMLCanvasElement | undefined;
let cachedKey = '';
let front: HTMLCanvasElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function paintBoard(ctx:CanvasRenderingContext2D,w:number,h:number,gutter:number,cell:number,right:number) {
  if (!active.file) return false;
  const img = sharedImage(root+active.file+'.webp');
  if (!img.naturalWidth) return false;
  const key = [active.id,w,h,gutter,cell,right].join('/');
  if (!cache || key !== cachedKey) {
    cache = document.createElement('canvas');
    cache.width = w;
    cache.height = h;
    front = document.createElement('canvas');
    front.width = Math.min(8,Math.floor(cell/6),Math.floor(gutter/3))*2;
    front.height = h;
    renderPrint(cache.getContext('2d')!,img,w,h,gutter,active.id,front,cell,right);
    cachedKey = key;
  }
  ctx.drawImage(cache,0,0);
  return true;
}

function renderPrint(c:CanvasRenderingContext2D,img:HTMLImageElement,w:number,h:number,gutter:number,id:string,overlay?:HTMLCanvasElement,cell=0,right=0) {
  const [sky,glow,light] = themes[id];
  const x = id==='wyrm'?630:3;
  // Crop only the outer scenery as the margins narrow. Keep faces and props
  // aligned with the edge of the playfield and avoid scaling the axes separately.
  const scale = Math.min(h/307,Math.max(.56,gutter/102));
  const height = Math.round(307*scale);
  const top = h-height;
  const face = id==='astral' ? 174 : id==='cocoa' ? 98 : 138;
  const offset = Math.min(0,Math.round(gutter*.71+(id==='wyrm'?3:0)-face*scale));
  const side = Math.min(Math.round(286*scale),Math.floor(w/2)-offset);
  const sw = side/scale;
  c.drawImage(img,x,3,sw,307,offset,top,side,height);
  c.drawImage(img,x+621-sw,3,sw,307,w-offset-side,top,side,height);
  const inner=offset+side;
  if (2*inner<w) c.drawImage(img,x+sw,3,621-2*sw,307,inner,top,w-2*inner,height);
  // Mask the hanging trim more deeply than the faces. Stagger the transition
  // across columns so there is no horizontal seam on a tall display.
  c.globalCompositeOperation='destination-out';
  const start = id==='cocoa' ? .17 : id==='astral' ? .12 : .015;
  const end = id==='cocoa' ? .36 : id==='astral' ? .32 : .23;
  for (let col=0;col<w;col+=2) {
    const ripple = .027*Math.sin(col*.091)+.019*Math.cos(col*.19);
    const fade = c.createLinearGradient(0,top+height*Math.max(.02,start+ripple),0,top+height*(end+ripple));
    fade.addColorStop(0,'black');
    fade.addColorStop(.36,'rgba(0,0,0,.81)');
    fade.addColorStop(1,'transparent');
    c.fillStyle=fade;
    c.fillRect(col,0,2,h);
  }
  if(overlay?.width){
    const f=overlay.getContext('2d')!;
    const depth=overlay.width/2;
    f.drawImage(c.canvas,gutter,0,depth,h,0,0,depth,h);
    f.drawImage(c.canvas,right-depth,0,depth,h,depth,0,depth,h);
    f.globalCompositeOperation='destination-in';
    const feather=f.createLinearGradient(0,0,depth*2,0);
    feather.addColorStop(0,'#000'); feather.addColorStop(.5,'transparent'); feather.addColorStop(1,'#000');
    f.fillStyle=feather;f.fillRect(0,0,depth*2,h);
    f.clearRect(0,0,depth*2,cell*2.5);
  }
  c.globalCompositeOperation='destination-over';
  const skyFill = c.createLinearGradient(0,0,0,h);
  skyFill.addColorStop(0,sky);
  skyFill.addColorStop((top+height*.55)/h,glow);
  skyFill.addColorStop(1,sky);
  c.fillStyle = skyFill;
  c.fillRect(0,0,w,h);
  c.globalCompositeOperation='source-over';
  // Backlight tapers off into the sky from each bank. Draw once per resize.
  c.save();
  c.globalCompositeOperation='screen';
  const ember = id==='wyrm';
  for (const sign of [-1,1]) {
    const edge = sign===1 ? 0 : w;
    for (let i=0;i<5;i++) {
      const base = edge+sign*gutter*(.15+i*.21);
      const foot = top+height*.48;
      const beam = c.createLinearGradient(0,0,0,foot);
      beam.addColorStop(0,'transparent');
      beam.addColorStop(.72,light);
      beam.addColorStop(1,'transparent');
      c.fillStyle=beam;
      c.globalAlpha = ember ? .09 : .055;
      c.beginPath();
      c.moveTo(base,foot);
      c.lineTo(base+sign*(i-1)*gutter*.38,0);
      c.lineTo(base+sign*(i+.3)*gutter*.38,0);
      c.lineTo(base+sign*8,foot);
      c.fill();
    }
  }
  c.restore();
  c.fillStyle=light;
  for(let j=0;j<70;j++){
    const px=Math.floor(((j*137+j*j*31+5)%997)/997*w);
    const py=Math.floor(((j*83)%173)/173*(top+height*.36));
    c.globalAlpha=.3+(j%5)*.12;
    c.fillRect(px,py,2,id==='wyrm'?3:2);
    if(j%4===0 && id!=='wyrm'){
      c.fillRect(px-2,py,6,1);c.fillRect(px,py-2,1,6);
    }
  }
  c.globalAlpha=1;
}

export function paintBoardEdges(c:CanvasRenderingContext2D,left:number,right:number,t:number) {
  if (!cache) return;
  const depth = front.width/2;
  if(depth){
    c.drawImage(front,0,0,depth,front.height,left,0,depth,front.height);
    c.drawImage(front,depth,0,depth,front.height,right-depth,0,depth,front.height);
  }
  if (reduced.matches) return;
  const {width:w,height:h}=cache;
  const [,,light]=themes[active.id];
  const ember=active.id==='wyrm';
  c.save();
  for(const dir of [1,-1]){
    const edge=dir===1?left:right;
    const margin = dir===1 ? left : w-right;
    c.fillStyle=light;
    for(let i=0;i<18;i++){
      const f=(i*.618+t*(ember ? .12 : .046)*(1+i%3*.26))%1;
      const x=Math.round(edge-dir*margin*(.5+.38*Math.sin(i*7+t*.8)));
      const y=Math.round(h*(.88-f*.82));
      if(ember && i%3===0){
        c.globalAlpha=Math.sin(f*Math.PI)*.32;
        c.fillRect(x+1,y+3,1,5);
      }
      c.globalAlpha=Math.sin(f*Math.PI)*.92;
      c.fillRect(x,y,2,ember?4:2);
    }
  }
  c.restore();
}
