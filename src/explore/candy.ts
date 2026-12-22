import { sharedImage } from '../graphics/assetLoader';

type Point = { x:number; y:number };
type Context = CanvasRenderingContext2D;
export const SYRUP_SPEED = .55;
export const BONBON_HP = .1;
export type Candy = {
  syrup: Uint8Array;
  treats: (Point & { id:number; eaten:boolean })[];
  tiles: Point[];
};

// Overlay reachable ground only. An independent shuffle preserves expedition IDs.
export function makeCandy(dist:Int16Array,cols:number,seed:number,sites:Point[],trail:Uint8Array):Candy {
  const syrup=new Uint8Array(dist.length), tiles:Point[]=[], treats:Candy['treats']=[];
  const centers:Point[]=[];
  let state=seed>>>0;
  const random=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  const candidates:{i:number;order:number}[]=[];
  for(let i=0;i<dist.length;i++){
    const x=i%cols,y=Math.floor(i/cols);
    if(dist[i]<0 || y<29 || y>81 || x<3 || x>=cols-3) continue;
    if(sites.some(p=>Math.abs(x-(p.x>>4))<=2 && Math.abs(y-(p.y>>4)+1)<=3)) continue;
    syrup[i]=2;
    if([i-1,i+1,i-cols,i+cols].every(j=>dist[j]>=0))
      candidates.push({i,order:random()+(trail[i] ? .45 : 0)});
  }
  candidates.sort((a,b)=>b.order-a.order);
  for(const {i} of candidates){
    const x=i%cols,y=Math.floor(i/cols);
    if(centers.some(p=>Math.hypot(x-p.x,y-p.y)<(centers.length<6?11:7))) continue;
    centers.push({x,y});
    if(treats.length<6) treats.push({id:500+treats.length,x:x*16+8,y:y*16+8,eaten:false});
    const rx=2+random()*2.3,ry=1.5+random()*1.6;
    for(let dx=-4;dx<=4;dx++) for(let dy=-3;dy<=3;dy++){
      const j=i+dx+dy*cols;
      if(syrup[j]!==2 || (dx/rx)**2+(dy/ry)**2> .85+random()*.3) continue;
      syrup[j]=1;
      tiles.push({x:(x+dx)*16,y:(y+dy)*16});
    }
    if(centers.length===18) break;
  }
  for(let i=0;i<syrup.length;i++) if(syrup[i]===2) syrup[i]=0;
  return {syrup,treats,tiles};
}

export function candyArt(c:Context,index:number,x:number,feet:number,size:number) {
  const img=sharedImage(import.meta.env.BASE_URL+'assets/maps/candy.webp');
  if(!img.naturalWidth) return false;
  c.drawImage(img,index%3*96,Math.floor(index/3)*96,96,96,Math.round(x-size/2),Math.round(feet-size),size,size);
  return true;
}

// Bake caramel with rounded edges, a dark meniscus and ribbons of reflected light.
export function paintSyrup(c:Context,m:Candy,cols:number){
  for(const {x,y} of m.tiles){
    const i=y/16*cols+x/16;
    for(let u=0;u<16;u++) for(let v=0;v<16;v++){
      const a=Math.min(u,15-u), b=Math.min(v,15-v), h=u<8?-1:1,k=v<8?-cols:cols;
      const left=m.syrup[i+h],up=m.syrup[i+k];
      const d= !left&&!up ? 7-Math.hypot(7-a,7-b) : !left?a:!up?b:!m.syrup[i+h+k]?Math.hypot(a,b):10;
      if(d<0) continue;
      const wave=Math.sin((x+u)*.14+(y+v)*.24)+Math.cos((x+u)*.07-(y+v)*.43);
      c.fillStyle=d<1?'#8a351c':d<2?'#ffe088':d<3?'#ffb431':wave>1.75?'#fff1aa':wave>1.4?'#ffce59':wave>0?'#f89319':wave>-.9?'#e96b0b':'#c85015';
      c.fillRect(x+u,y+v,1,1);
    }
  }
}

export function drawCandy(c:Context,m:Candy,cx:number,cy:number,w:number,h:number,t:number){
  for(const {x,y} of m.tiles){
    if(x<cx-16||x>cx+w||y<cy-16||y>cy+h) continue;
    const phase=(t*.64+x*.17+y*.31)%1;
    if(phase>.68) continue;
    const px=x-cx+5+Math.floor(phase*6),py=y-cy+10-Math.floor(phase*7);
    c.fillStyle='#fff5bd';c.fillRect(px-2,py,5,1);
    if(phase<.28)c.fillRect(px,py-2,1,5);
  }
  for(const p of m.treats){
    const x=p.x-cx,y=p.y-cy;
    if(p.eaten||x< -20||x>w+20||y< -20||y>h+32) continue;
    c.fillStyle='#84263888';c.fillRect(x-8,y+2,16,3);
    const bob=Math.round(2*Math.sin(t*3+p.id));
    candyArt(c,6,x,y+9+bob,29);
    c.fillStyle='#185749';c.fillRect(x-4,y-22+bob,9,9);
    c.fillStyle='#81ffbd';c.fillRect(x-1,y-21+bob,3,7);c.fillRect(x-3,y-19+bob,7,3);
  }
}
