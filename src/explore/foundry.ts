import { sharedImage } from '../graphics/assetLoader';
import { box, hash, oval, strip, stamp } from './meadow';
import { forgeArt } from './magma';
import { bank } from './bossPass';

type C=CanvasRenderingContext2D;
export enum Tile { Void, Rock, Wall, Pier, Cliff, Lava, Paver, Stair, Plank, Track, Yard, Grate, Barrier }
export type Prop = 'furnace'|'anvil'|'adit'|'cart'|'supply'|'beam'|'boulder'|'lift'|'barrels'|'rack';
type Piece={type:Prop;x:number;y:number;size:number};
export type Foundry={tiles:Uint8Array;pieces:Piece[];cols:number;boss:[number,number];story:[number,number];hoard:[number,number];seed:number};
export const walkable=(tile:Tile)=>tile>=Tile.Paver && tile<Tile.Barrier;

// Coordinates are relative to the centre of the northern pass. Build from
// the lowest layer up. Only the final tile and object footprint define collision.
export function buildFoundry(kind:Uint8Array,cols:number,mouth:number,seed:number):Foundry {
  const mid=cols>>1, tiles=new Uint8Array(bank*cols), pieces:Piece[]=[];
  function rect(tile:Tile,x:number,y:number,w:number,h:number){
    for(let row=y;row<y+h;row++) tiles.fill(tile,row*cols+mid+x,row*cols+mid+x+w);
  }
  function place(type:Prop,x:number,y:number,size:number,width=1,depth=1){
    pieces.push({type,x:(mid+x)*16+8,y:y*16+16,size});
    if(width) rect(Tile.Barrier,x-(width>>1),y-depth+1,width,depth);
  }
  // Smelter and tool recess, bounded by stepped rock and buttresses.
  rect(Tile.Rock,-12,0,25,10);
  rect(Tile.Wall,-6,1,13,4);
  rect(Tile.Wall,-7,3,15,3);
  for(const x of [-7,-1,6]) rect(Tile.Pier,x,1,1,5);
  rect(Tile.Paver,-5,5,11,6);
  rect(Tile.Paver,-6,6,13,4);
  rect(Tile.Grate,-5,7,4,1);
  place('furnace',-4,6,92,3,2);
  place('rack',4,5,52,3);
  place('anvil',-3,8,41);
  rect(Tile.Barrier,4,9,3,1); // the guardian's hoard
  place('supply',-5,9,34);
  // A single flight leads to a loading platform. The track disappears into
  // a mine entrance on one flank. Swap the two work bays on alternate seeds.
  const side=seed%2 ? -1 : 1;
  rect(Tile.Cliff,-8,10,3,6);rect(Tile.Cliff,6,10,3,6);
  rect(Tile.Cliff,-6,11,13,2);
  rect(Tile.Stair,-1,11,3,2);
  rect(Tile.Paver,-6,13,13,2);
  rect(Tile.Paver,-4,15,9,1);
  rect(Tile.Track,side<0?-5:-1,14,7,1);
  place('adit',5*side,12,55,3);
  place('cart',3*side,14,32);
  rect(Tile.Barrier,-4*side-1,13,3,1); // the blade on the anvil
  // Bridge, abutments and lower apron.
  rect(Tile.Lava,-14,16,29,6);
  rect(Tile.Cliff,-6,16,13,2);
  rect(Tile.Cliff,-4,17,9,2);
  rect(Tile.Plank,-1,16,3,6);
  for(const x of [-2,2]) rect(Tile.Pier,x,16,1,2);
  rect(Tile.Rock,-5,21,11,3);
  rect(Tile.Yard,-2,21,5,2);
  // Continue into the world along the original randomly chosen approach.
  const end=mouth-mid, left=Math.min(0,end), length=Math.abs(end)+1;
  rect(Tile.Rock,left-3,20,length+6,5);
  rect(Tile.Plank,-1,20,3,1);
  rect(Tile.Yard,-2,21,5,2);
  rect(Tile.Yard,left-1,22,length+2,2);
  rect(Tile.Track,left,23,length,1);
  rect(Tile.Yard,end-1,24,3,1);
  place('lift',end,21,62,3,2);
  place('beam',end,24,54,0);
  place('cart',Math.trunc(end*.55),23,33);
  place('supply',Math.trunc(end*.55)+Math.sign(end),21,40);
  place('boulder',-Math.sign(end)*3,22,37);
  for(let x=left+2;x<left+length-2;x+=4) place('boulder',x,24,24+hash(seed+x)%12);
  for(let i=0;i<tiles.length;i++) kind[i]=walkable(tiles[i])?0:3;
  return {tiles,cols,pieces,seed,boss:[1,-1],story:[-4*side,4],hoard:[5,0]};
}

const ink='#170f22';
function makeKit(){
  return strip(16,16,13*4,(c,i)=>{
    const tile=i>>2,v=i%4;
    box(c,ink,0,0,16,16);
    if(tile===Tile.Void) return;
    if(tile===Tile.Rock || tile===Tile.Cliff){
      const rock=tile===Tile.Rock;
      for(let x=0;x<16;x+=4){
        const n=hash(i*64+x),dy=rock?n%5:0;
        box(c,['#54344b','#452f48','#33263f','#58304a'][n%4],x,dy,4,16);
        box(c,'#21172e',x,dy,1,16);
        box(c,rock?'#855469':'#664356',x+1,dy,3,rock?3:1);
        box(c,'#25172d',x+2,dy+5+n%7,2,8);
        if(n%5===0) box(c,'#d45933',x+1,12,1,4);
      }
    } else if(tile===Tile.Wall){
      for(let y=0;y<16;y+=4) for(let x=y%8?-5:0;x<16;x+=10){
        box(c,['#483042','#553643','#67414b','#472c3b'][hash(i*31+x+y)%4],x,y,9,3);
        box(c,'#85505b',x,y,8,1);
      }
    } else if(tile===Tile.Pier){
      box(c,'#4e3640',2,0,12,16);box(c,'#aa6751',3,0,2,16);
      box(c,'#291e2c',9,0,4,16);
      for(const y of [0,12]){
        box(c,'#211825',0,y,16,4);box(c,'#93513e',1,y,14,2);
        for(const x of [2,12])box(c,'#ffb05e',x,y,2,1);
      }
    } else if(tile===Tile.Lava){
      box(c,'#ec4512',0,0,16,16);
    } else if(tile===Tile.Stair || tile===Tile.Plank){
      for(let y=0;y<16;y+=4){
        box(c,tile===Tile.Stair?'#8b5555':'#91523b',0,y,16,3);
        box(c,tile===Tile.Stair?'#e09a71':'#c9814d',0,y,16,1);
        box(c,'#512533',hash(y+i)%8,y+2,6,1);
      }
    } else if(tile===Tile.Track){
      for(let x=1;x<16;x+=6) box(c,'#794532',x,0,4,16);
      for(const y of [2,12]){
        box(c,'#935047',0,y,16,3);box(c,'#ebad76',0,y,16);
        box(c,'#332031',3,y,2,2);
      }
    } else if(tile===Tile.Grate){
      box(c,'#ce3b1d',0,1,16,14);
      for(let x=0;x<16;x+=3) box(c,ink,x,0,2,16);
      for(const y of [1,7,13]) box(c,'#73434a',0,y,16,2);
    } else {
      box(c,tile===Tile.Yard?'#543543':['#75464a','#714349','#774847','#663e48'][v],0,0,16,16);
      for(let y=0;y<16;y+=8){
        const x=(v*3+y)%16;
        box(c,'#492a38',0,y,16);box(c,'#492a38',x,y,1,8);
        box(c,'#a26557',x+1,y+1,8);
      }
      for(let j=0;j<6;j++) box(c,j%2?'#583541':'#a46251',hash(j+i)%15,hash(i*4-j)%16,2,1);
    }
  });
}
let kit:ReturnType<typeof makeKit>|undefined;
export function bakeFoundry(c:C,f:Foundry){
  const {tiles,cols}=f;
  kit??=makeKit();
  for(let i=0;i<tiles.length;i++){
    const x=i%cols*16,y=Math.floor(i/cols)*16,k=tiles[i],v=hash(i^f.seed)%4;
    stamp(c,kit,4*(k===Tile.Barrier?Tile.Paver:k)+v,x,y);
    if(k===Tile.Lava){
      // Sample in map coordinates so currents run across tile seams.
      for(let u=x;u<x+16;u++) for(let b=y;b<y+16;b++){
        const wave=Math.cos(b*.44+u*.13)+Math.sin(u*.081-b*.24)+.52*Math.sin(b*.71+u*.42);
        box(c,wave>1.8?'#fff293':wave>.95?'#ffab26':wave>.1?'#ff5411':wave>-.8?'#d92d10':'#9e1a25',u,b);
      }
      if(tiles[i-cols]!==k){
        for(let j=0;j<16;j+=2) box(c,'#ffde5a',x+j,y,2,1+hash(i+j)%3);
      }
    }
    if(k===Tile.Cliff && tiles[i+cols]===Tile.Lava){
      for(let j=0;j<16;j+=2){
        const h=hash(i+j)%9;
        box(c,'#8e3233',x+j,y+13-h,2,h+3);
        box(c,'#ef5423',x+j,y+14-h%3,2,2+h%3);
      }
    }
    if(k===Tile.Wall && tiles[i+cols]!==k){
      box(c,'#291723',x,y+10,16,6);box(c,'#b46c49',x,y+10,16);
    }
    if(k===Tile.Plank || k===Tile.Stair){
      for(const side of [-1,1]) if(tiles[i+side]!==k){
        const u=x+(side===1?13:0);
        box(c,ink,u,y,3,16);box(c,'#e29655',u+1,y,1,16);
        box(c,'#704137',u-1,y,5,5);box(c,'#ffb955',u,y,3,2);
      }
    }
    if(walkable(k) && k!==Tile.Plank){
      if(!walkable(tiles[i-cols])) box(c,'#200e275e',x,y,16,4);
      if(tiles[i+cols]===Tile.Cliff || tiles[i+cols]===Tile.Lava){
        box(c,ink,x,y+13,16,3);box(c,'#d48050',x,y+13,16,1);
      }
    }
  }
  const mid=(cols>>1)*16+8;
  // Chains hang between pilasters. Anchor the lights to the wall.
  for(const [l,r] of [[-112,-16],[-16,96]]){
    for(let k=l;k<=r;k+=3){
      const y=24+Math.round(19*Math.sin((k-l)/(r-l)*Math.PI));
      box(c,ink,mid+k-2,y-2,5,5);
      box(c,k%2?'#b37958':'#87574e',mid+k-1,y-1,3,2);
    }
  }
  for(const x of [-7,-1,6]){
    const u=mid+x*16;
    box(c,ink,u-5,49,11,15);box(c,'#b7632a',u-4,51,9,10);
    box(c,'#ffac31',u-3,52,7,8);box(c,'#fff7ae',u-1,53,3,6);
  }
}

const ore=['cart','supply','beam','boulder','lift','barrels'];
// Outlying workshops use the same rail, paving, equipment and ore sprites.
// Their two blocked rows are reserved by siteLots before loot is placed.
export function drawDepot(c:C,x:number,y:number,kind:string){
  const img=sharedImage(import.meta.env.BASE_URL+'assets/maps/ore.webp');
  if(!img.naturalWidth) return false;
  kit??=makeKit();
  const u=Math.round(x), v=Math.round(y);
  for(let i=-2;i<=2;i++){
    stamp(c,kit,Tile.Paver*4+(i+2)%4,u+i*16-8,v-56);
    stamp(c,kit,Tile.Track*4,u+i*16-8,v-40);
  }
  const left=kind==='organ';
  const index=left?0:1;
  c.drawImage(img,index*80,0,80,80,u+(left?7:-43),v-57,36,36);
  forgeArt(c,kind==='crown'?4:left?3:5,u+(left?-16:16),v-24,55);
  return true;
}

export function drawFoundry(c:C,f:Foundry,cx:number,cy:number,w:number,h:number,t:number){
  if(cy>=bank*16) return;
  const img=sharedImage(import.meta.env.BASE_URL+'assets/maps/ore.webp');
  for(const piece of f.pieces){
    const {type,size}=piece,x=piece.x-cx,y=piece.y-cy;
    if(x< -size||x>w+size||y<0||y>h+size) continue;
    const id=ore.indexOf(type);
    oval(c,'#13082080',x,y-2,size*.38,4);
    if(id>=0 && img.naturalWidth) c.drawImage(img,id%3*80,Math.floor(id/3)*80,80,80,x-Math.floor(size/2),y-size,size,size);
    else if(type==='rack'){
      box(c,ink,x-23,y-29,46,29);box(c,'#78432f',x-22,y-25,44,4);
      for(let j=-16;j<=16;j+=8){
        box(c,'#d5934f',x+j,y-24,2,20);
        box(c,'#aea1a1',x+j-2,y-24,7,5);box(c,'#fee3bc',x+j-2,y-24,6,1);
      }
      box(c,'#ac6340',x-24,y-8,48,3);
    } else if(id<0) forgeArt(c,type==='furnace'?3:type==='adit'?5:4,x,y,size);
  }
  const mid=(f.cols>>1)*16+8-cx;
  for(const dx of [-112,-16,96]){
    const x=mid+dx,y=55-cy;
    const g=c.createRadialGradient(x,y,1,x,y,34);
    g.addColorStop(0,'#ffb13377');g.addColorStop(1,'#ff663300');
    c.fillStyle=g;c.fillRect(x-34,y-34,68,68);
  }
  for(const [dx,dy,r] of [[-64,92,62],[-47,126,22],[0,292,78]]){
    const x=mid+dx,y=dy-cy;
    if(y< -r||y>h+r)continue;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#ff8a223d');g.addColorStop(1,'#ff4a0000');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    for(let j=0;j<14;j++){
      const phase=(j*.71+t*.72)%1;
      const px=Math.round(x+Math.sin(j*17+phase)*r*.65),py=Math.round(y+12-phase*32);
      if(dy===292 && Math.abs(px-mid)<25)continue;
      box(c,phase<.5?'#fff59c':'#ff8d32',px,py,1,2);
    }
  }
}
