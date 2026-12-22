import { sharedImage } from '../graphics/assetLoader';

type Point = { x:number; y:number };
type Context = CanvasRenderingContext2D;
type River = { top:number[]; end:number[]; source:number; lip:number; radius:number };
export type Magma = { hot:Uint8Array; cliff:Uint8Array; rivers:River[]; exposure:number; lastHit:number; flash:number };

// Trace a continuous channel from wall to wall. Each column overlaps the
// previous one, even at one-tile fords. Reserve interactions before carving.
export function makeMagma(kind:Uint8Array, cols:number, seed:number, minRow:number, sites:Point[], actors:Point[]=[]):Magma {
  const rows=kind.length/cols, hot=new Uint8Array(kind.length), cliff=hot.slice();
  const penalty=new Int32Array(kind.length);
  for(const p of sites) {
    for(let dx=-2;dx<=2;dx++) for(let dy=-4;dy<=1;dy++) {
      const i=((p.y>>4)+dy)*cols+(p.x>>4)+dx;
      penalty[i]+=dx===0 && dy===0 ? 100000 : Math.abs(dx)<=1 && dy>=-1 ? 22 : 2;
    }
  }
  for(let i=0;i<kind.length;i++) if(kind[i]===3) penalty[i]+=100000;
  const rivers:River[]=[];
  for(let n=0;n<2;n++) {
    const phase=(seed%179)*.39+3*n, mid=minRow+12+n*24;
    const lo=mid-8, hi=mid+8;
    const prev=new Int16Array(kind.length);
    let cost=new Float64Array(rows);
    for(let x=1;x<cols-1;x++) {
      const target=mid+4.4*Math.sin(x*.17+phase)+1.8*Math.sin(x*.36-phase);
      const next=new Float64Array(rows).fill(Infinity);
      for(let y=lo;y<=hi;y++) {
        const i=y*cols+x;
        for(let z=Math.max(lo,y-1);z<=Math.min(hi,y+1);z++) {
          const v=cost[z]+Math.abs(y-target)+penalty[i]+(z===y?0:penalty[z*cols+x]+.35);
          if(v<next[y]) {next[y]=v;prev[i]=z;}
        }
      }
      cost=next;
    }
    const top:number[]=[],end:number[]=[];
    let y=cost.indexOf(Math.min(...cost));
    for(let x=cols-2;x>=1;x--) {
      const z=prev[y*cols+x];
      let a=Math.min(y,z), b=Math.max(y,z)+1;
      const width=1+Math.round((n?1:2)*(1+Math.sin(x*.29+phase)));
      for(let j=1;j<=width;j++) {
        if(b-a<width && penalty[(a-1)*cols+x]<20) a--;
        if(b-a<width && penalty[b*cols+x]<20) b++;
      }
      top[x]=a*16;end[x]=b*16;
      for(let k=a;k<b;k++) {hot[k*cols+x]=1;kind[k*cols+x]=0;}
      y=z;
    }
    rivers.push({top,end,source:0,lip:0,radius:0});
  }

  // Only accept a solid waterfall if every remaining walkable tile stays connected.
  const seen=new Uint8Array(kind.length), queue=new Int32Array(kind.length);
  function connected() {
    seen.fill(0);
    const first=kind.indexOf(0);
    queue[0]=first;seen[first]=1;
    let count=1;
    for(let k=0;k<count;k++) {
      const i=queue[k];
      for(const j of [i-1,i+1,i-cols,i+cols]) if(kind[j]===0 && !seen[j]) {
        seen[j]=1;queue[count++]=j;
      }
    }
    return !kind.some((v,i)=>!v&&!seen[i]);
  }
  for(const p of actors) penalty[(p.y>>4)*cols+(p.x>>4)]+=100000;
  for(const river of rivers) {
    const candidates=Array.from({length:cols-12},(_,k)=>k+6);
    const score=(x:number)=>Math.abs(x-cols/2)+Math.abs(river.top[x-2]-river.top[x+2])*.2;
    candidates.sort((a,b)=>score(a)-score(b));
    search: for(const radius of [4,3,2]) for(const x of candidates) {
      const lip=river.top[x]/16;
      const cells:number[]=[];
      for(let dx=-radius;dx<=radius;dx++) for(let j=lip-radius-1;j<river.top[x+dx]/16;j++) cells.push(j*cols+x+dx);
      if(cells.some(i=>penalty[i]>=20 || hot[i])) continue;
      const old=cells.map(i=>kind[i]);
      for(const i of cells) kind[i]=1;
      if(connected()) {
        for(const i of cells) cliff[i]=1;
        river.source=x*16+8;river.lip=lip*16;river.radius=radius;
        break search;
      }
      cells.forEach((i,j)=>kind[i]=old[j]);
    }
  }
  for(let i=minRow*cols;i<kind.length;i++) if(kind[i]===2) cliff[i]=1;
  return {hot,cliff,rivers,exposure:0,lastHit:0,flash:0};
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

// Round the steps at tile joins while keeping each hot tile's centre visible.
function edge(line:number[],x:number) {
  const col=x>>4, d=(x&15)-8, base=line[col];
  return base+Math.round(((line[col+Math.sign(d)]??base)-base)*Math.abs(d)/16);
}

export function inLava(m:Magma,x:number,y:number) {
  return m.rivers.some(r=>y>=edge(r.top,Math.floor(x)) && y<edge(r.end,Math.floor(x)));
}

export function riverBed(c:Context,m:Magma,cols:number) {
  for(let i=0;i<m.cliff.length;i++) if(m.cliff[i]) {
    const x=i%cols*16,y=Math.floor(i/cols)*16;
    c.fillStyle='#110c20';c.fillRect(x,y,16,16);
    for(const side of [-1,1]) if(!m.cliff[i+side]) {
      for(let k=0;k<16;k+=2) {
        const d=3+Math.floor(2*Math.sin((y+k)*.34)+2*Math.cos((y+k)*.17))+2;
        const px=side<0?x:x+16-d;
        c.fillStyle='#43263c';c.fillRect(px,y+k,d,2);
        c.fillStyle='#854146';c.fillRect(side<0?x:x+14,y+k,2,2);
        c.fillStyle='#24152f';c.fillRect(side<0?px+d:px-2,y+k,2,2);
      }
    }
    for(let j=0;j<16;j+=2) {
      const v=(i*71+j*31)%13;
      if(!m.cliff[i-cols]) {
        const depth=m.cliff[i+cols]?16:6+v;
        c.fillStyle='#37233a';c.fillRect(x+j,y,2,Math.min(depth,16));
        if(m.cliff[i+cols]) {c.fillStyle='#271931';c.fillRect(x+j,y+10,2,6);}
        c.fillStyle='#71404a';c.fillRect(x+j,y,2,2+v%4);
        c.fillStyle='#cc5940';c.fillRect(x+j,y,2,1);
      }
      if(m.cliff[i-cols] && !m.cliff[i-2*cols]) {
        c.fillStyle='#241830';c.fillRect(x+j,y,2,v);
      }
      if(!m.cliff[i+cols]) {
        c.fillStyle='#562139';c.fillRect(x+j,y+14-v%4,2,2+v%4);
        c.fillStyle='#e55629';c.fillRect(x+j,y+15,2,1);
      }
    }
  }
  for(const r of m.rivers) for(let x=16;x<(cols-1)*16;x++) {
    const a=edge(r.top,x),b=edge(r.end,x);
    for(let y=a-5;y<b+5;y++) {
      const rough=Math.sin(x*.47+y*.3)+Math.sin(y*.71-x*.15)+Math.cos(x*.16);
      const rim=Math.min(y-a,b-y-1)+rough*.89;
      if(rim < -3) continue;
      const wave=Math.sin(x*.095+y*.21)+Math.cos(y*.45-x*.06)+rough*.39;
      c.fillStyle=rim< -1.6?'#211527':rim<0?'#913134':rim<1?'#ff6923':rim<2?'#ffd447':
        wave>1.8?'#fff5a1':wave>1?'#ffcf39':wave>.15?'#ff8816':wave>-.65?'#f7470b':wave>-1.5?'#bd2012':'#811729';
      c.fillRect(x,y,1,1);
    }
  }
}

export function drawRivers(c:Context,m:Magma,base:HTMLCanvasElement,cx:number,cy:number,w:number,h:number,t:number) {
  for(const r of m.rivers) {
    // Let the molten surface glow through the cave lighting.
    c.globalAlpha=.72;
    for(let x=Math.max(16,cx);x<Math.min(r.top.length*16,cx+w);x+=2) {
      const a=edge(r.top,x),b=edge(r.end,x);
      if(b>cy && a<cy+h) c.drawImage(base,x,a,2,b-a,x-cx,a-cy,2,b-a);
    }
    c.globalAlpha=1;
    const sx=r.source-cx,sy=r.lip-cy;
    if(r.source && sx>-80 && sx<w+80 && sy>-14 && sy<h+86) {
      const img=sharedImage(import.meta.env.BASE_URL+'assets/maps/falls.webp');
      const size=r.radius*32+16, scale=size/144;
      if(img.naturalWidth) c.drawImage(img,sx-size/2,sy-Math.round(83*scale),size,Math.round(96*scale));
      for(let i=0;i<26;i++) {
        const p=(t*1.18+i*.373)%1;
        c.fillStyle=i%3?'#fff8a7aa':'#ff972288';
        c.fillRect(sx+Math.round(((i*17%43)-18-p*10)*scale),sy+Math.floor((p*70-68)*scale),1,3+i%7);
      }
    }
    for(let j=Math.floor(cx/6)-2;j<(cx+w)/6+2;j++) {
      const x=Math.floor(j*6)+Math.floor((t*22+j*23+1200)%12)*(j*6<r.source?-1:1);
      if(x<16 || x>=r.top.length*16) continue;
      const a=edge(r.top,x),b=edge(r.end,x);
      if(a>cy+h || b<cy) continue;
      const p=(t*.75+j*.618+12)%1;
      const y=Math.floor(a+3+(b-a-6)*(.5+.39*Math.sin(j*83)));
      c.fillStyle=p<.42?'#fffab2':'#ffb928';
      c.fillRect(x-cx,y-cy,2+j%3,1);
      if(j%3===0) c.fillRect(x-cx,y-cy-Math.floor(24*p),1,2);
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
