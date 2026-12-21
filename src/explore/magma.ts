import { sharedImage } from '../graphics/assetLoader';

type Point = { x:number; y:number };
type Context = CanvasRenderingContext2D;
export type Pool = Point & { width:number; height:number };
export type Magma = { hot:Uint8Array; pools:Pool[]; exposure:number; lastHit:number; flash:number };

// Only place molten patches inside open rectangles. A dry, connected ring
// around every patch lets walkers bypass it without losing any reachable area.
export function makeMagma(kind:Uint8Array, cols:number, seed:number, minRow:number, sites:Point[]):Magma {
  const rows = kind.length/cols;
  const hot = new Uint8Array(kind.length);
  const pools:Pool[] = [];
  let state = seed >>> 0;
  const random = (n:number) => {
    state = (Math.imul(1664525,state)+1013904223) >>> 0;
    return Math.floor(state/4294967296*n);
  };
  attempts: for(let k=0;k<1800 && pools.length<44;k++){
    const w = 1+random(k<900?4:2), h = 1+random(w>2?2:3);
    const x = 2+random(cols-w-4), y = minRow+random(rows-h-minRow-3);
    if (sites.some(s=>Math.abs(s.x/16-x-w/2)<w/2+2 && Math.abs(s.y/16-y-h/2)<h/2+2)) continue;
    for(let j=y-1;j<=y+h;j++) for(let i=x-1;i<=x+w;i++){
      if(kind[j*cols+i] || hot[j*cols+i]) continue attempts;
    }
    for(let j=y;j<y+h;j++) hot.fill(1,j*cols+x,j*cols+x+w);
    pools.push({x:x*16,y:y*16,width:w*16,height:h*16});
  }
  return {hot,pools,exposure:0,lastHit:0,flash:0};
}

export function heatTick(m:Magma, onLava:boolean, dt:number, hp:number, max:number) {
  m.flash=Math.max(0,m.flash-dt);
  if(!onLava){ m.exposure=0; return 0; }
  m.exposure+=dt;
  if(m.exposure<.5) return 0;
  m.exposure-=.5;
  m.flash=.45;
  m.lastHit=Math.max(0,Math.min(hp-1,Math.ceil(max*.02)));
  return m.lastHit;
}

export function forgeArt(c:Context, index:number, x:number, feet:number, size:number) {
  const image=sharedImage(import.meta.env.BASE_URL+'assets/maps/magma.webp');
  if(!image.naturalWidth) return false;
  c.drawImage(image,(index%3)*96,Math.floor(index/3)*96,96,96,Math.round(x-size/2),Math.round(feet-size),size,size);
  return true;
}

export function drawPools(c:Context,m:Magma,cx:number,cy:number,w:number,h:number,t:number) {
  for(const pool of m.pools){
    const x=pool.x-cx,y=pool.y-cy,a=pool.width,b=pool.height;
    if(x+a < -12 || y+b < -12 || x>w+12 || y>h+12) continue;
    // A chipped basalt lip extends beyond the hot cells. Keep the hot
    // footprint visible even at the corners where the bank curves inward.
    const seed=pool.x+pool.y*17;
    for(let j=-4;j<b+4;j++){
      for(let i=-4;i<a+4;i++){
        const dx=Math.min(i,a-i-1), dy=Math.min(j,b-j-1);
        const rough=Math.sin(i*.53+seed)+Math.sin(j*.78+i*.32)+Math.cos(j*.31-seed);
        const rim=Math.min(dx,dy,(dx+dy-3)*.65)+rough*.82;
        if(rim < -2.7) continue;
        if(rim < 0) c.fillStyle=rim < -1.5?'#241524':rough>0?'#ad4228':'#67313a';
        else {
          const wave=Math.sin(i*.23+j*.19+t*1.6+seed)+Math.cos(j*.51-i*.13+t)+rough*.25;
          c.fillStyle=rim<1?'#ff6325':rim<2?'#ffad2b':
            wave>1.65?'#fffab4':wave>1?'#ffdf53':wave>.2?'#ff941b':
            wave>-.55?'#f94b0b':wave>-1.4?'#b62112':'#79182a';
        }
        c.fillRect(x+i,y+j,1,1);
      }
    }
    for(let j=0;j<4;j++){
      const phase=(t*.8+j*.23)%1;
      c.fillStyle=phase<.5?'#ffeda2':'#ff962f';
      c.fillRect(x+Math.floor((j*13+pool.y)%a),y+Math.floor(b*.5-phase*18),1,2);
    }
  }
}

// Circular brass inlay and four radial walkways around a black iron dais.
export function foundryFloor(c:Context,x:number,y:number) {
  for(let j=-78;j<=78;j++) for(let i=-114;i<=114;i++){
    const r=Math.hypot(i,j*1.35);
    if(r>103) continue;
    const cross=Math.abs(i)<13 || Math.abs(j)<10;
    const seam=(Math.floor((Math.atan2(j*1.35,i)+Math.PI)*32/Math.PI)%4===0);
    c.fillStyle=r>100||Math.abs(r-68)<2||Math.abs(r-50)<1.6?'#e09248':
      r>72&&r<95&&!cross ? (seam?'#a72a19':r>88?'#ffce3d':'#ff641b'):
      seam && r>52 ? '#261729':(Math.floor(r/8)%2?'#442b36':'#352332');
    c.fillRect(x+i,y+j,1,1);
  }
}
