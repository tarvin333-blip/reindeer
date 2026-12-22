import { sharedImage } from '../graphics/assetLoader';
import { candyArt } from './candy';
import { forgeArt } from './magma';
import { box, oval } from './meadow';

type C=CanvasRenderingContext2D;
// Ten cross-sections from the rear dais to the landing. The last row
// connects to the seeded bridge, without changing any expedition RNG.
type Room={boss:[number,number]; left:number[]; right:number[]};
const rooms:Record<number,Room>={
  1:{boss:[-2,0], left:[4,5,6,6,6,6,5,4,3,2],right:[2,2,3,4,7,7,7,6,4,2]},
  2:{boss:[0,-2],left:[2,3,4,5,6,7,7,6,4,2],right:[2,3,4,5,6,7,7,6,4,2]},
  3:{boss:[2,0],left:[6,6,6,6,1,1,1,5,5,5],right:[4,4,4,4,4,4,4,3,2,1]},
  4:{boss:[-2,-1],left:[4,5,5,5,4,3,2,2,1,1],right:[1,2,2,2,2,4,6,6,5,3]},
  5:{boss:[0,-2],left:[3,4,5,5,5,7,7,3,2,2],right:[3,4,5,5,5,7,7,3,2,2]},
  6:{boss:[2,0],left:[6,7,7,7,6,5,3,1,1,1],right:[1,2,3,4,6,7,7,7,6,1]},
  7:{boss:[-1,-1],left:[3,4,5,6,6,6,6,5,3,1],right:[3,4,5,5,5,5,5,6,6,5]},
  8:{boss:[2,-1],left:[2,4,5,6,7,7,6,5,4,2],right:[2,4,5,6,7,7,6,5,4,2]},
  9:{boss:[-3,0],left:[2,3,5,6,6,6,5,3,1,1],right:[2,3,4,4,6,7,7,7,3,1]},
  10:{boss:[0,-1],left:[2,3,4,6,8,6,3,2,1,1],right:[2,3,4,6,8,6,3,2,1,1]},
};

export function shapeRoom(kind:Uint8Array,cols:number,z:number,gate:number){
  const room=rooms[z], mid=cols>>1;
  // Keep canopy sprites off the skyline behind the throne.
  for(let j=0;j<3;j++) kind.fill(3,j*cols+mid-8,j*cols+mid+9);
  for(let j=0;j<=10;j++) for(let x=-8;x<=8;x++){
    const open=j===10 ? Math.abs(x)<=1 || (x*(gate-mid)>0 && Math.abs(x)<=Math.abs(gate-mid))
      : x>=-room.left[j] && x<=room.right[j];
    kind[(j+4)*cols+mid+x]=open?0:3;
  }
  return room.boss;
}

export function stageFloor(c:C,z:number,x:number,y:number,kind:Uint8Array,cols:number,p:string[]){
  const [edge,main,trim,light,floor]=p;
  c.save();c.translate(x,y);
  // Clip inlays and stair treads to the actual footprint.
  c.beginPath();
  for(let j=-5;j<=5;j++) for(let i=-8;i<=8;i++){
    const n=(9+j)*cols+(cols>>1)+i;
    if(kind[n]) continue;
    const u=i*16-8,v=j*16-8;
    c.rect(u,v,16,16);
    box(c,edge,u,v,16,16);box(c,floor,u,v,15,15);
    if((i+j)%2) box(c,'#24103221',u,v,15,15);
    if(kind[n+cols]) box(c,trim,u,v+13,16,2);
    if(kind[n-1]) box(c,trim,u,v,2,16);
    if(kind[n+1]) box(c,trim,u+14,v,2,16);
  }
  c.clip();
  if(z===2||z===4||z===5||z===10){
    const axis=z===4?-32:0;
    for(let i=0;i<7;i++){
      const w=39+6*i, top=-68+10*i;
      box(c,edge,axis-w,top,w*2,10);box(c,floor,axis-w,top,w*2,7);
      box(c,trim,axis-w,top+6,w*2,1);
    }
    for(let j=-57;j<88;j++){
      const center=z===4 ? Math.round(-32+58*Math.max(0,1-Math.abs(j-36)/60)) : 0;
      const w=z===10?12:19;
      box(c,trim,center-w,j,w*2,1);box(c,main,center-w+2,j,w*2-4,1);
      if(j%12===0) box(c,light,center-2,j,4,2);
    }
  } else if(z===1 || z===3){
    // Muster lanes turn at the barricade.
    for(let j=-24;j<88;j+=8){
      const u=z===3?Math.min(32,64-j):-28;
      for(const s of [-1,1]) box(c,trim,u+s*18,j,3,5);
      if(j%24===0) for(let k=0;k<7;k++) box(c,light,u-k,j+k,2*k+1,1);
    }
  } else if(z===6){
    for(let j=-70;j<56;j+=6){
      const u=Math.floor(j*.78);
      box(c,edge,u-25,j,50,6);box(c,'#f35919',u-21,j,42,5);
      box(c,'#ffcb51',u-14,j,28,3);box(c,'#5a3741',u-25,j+4,50,2);
    }
  } else if(z===8){
    // Stars on inclined orbits across the observatory floor.
    for(let j=-88;j<88;j++) for(let i=-136;i<136;i++){
      const d=Math.hypot(i*.72,j);
      const fleck=((i+139)*157+(j+97)*83+i*j)%271;
      box(c,fleck===1?'#94faff':d<26?'#563371':d<50?'#302354':'#171334',i,j);
    }
    for(let r=1;r<=3;r++) for(let n=0;n<600;n++){
      const a=n*Math.PI/300,u=Math.round((22+r*22)*Math.cos(a));
      box(c,['','#e090ff','#5bcce2','#f6c672'][r],u,Math.round((14+12*r)*Math.sin(a)+u*(r-2)*.42),2,1);
    }
    oval(c,'#ffdf89',0,0,11,11);oval(c,'#ff8c49',1,1,8,8);
  } else {
    const u=z===9?-29:0;
    for(let r=68;r>0;r-=7){
      oval(c,edge,u,0,r,Math.ceil(r*.78));
      oval(c,z===7?(r%2?'#ffecce':'#cf663b'):main,u,0,r-1,Math.ceil(r*.78)-1);
    }
    if(z===9){
      for(let k=0;k<24;k++){
        const a=k*Math.PI/12;
        box(c,'#cf8944',u+Math.round(Math.cos(a)*68)-5,Math.round(Math.sin(a)*53)-4,10,8);
      }
      for(let r=1;r<=54;r++) for(let k=0;k<6;k++){
        const a=k*Math.PI/3;
        box(c,'#ac6842',u+Math.round(Math.cos(a)*r)-2,Math.round(Math.sin(a)*r*.78)-1,5,3);
      }
    }
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      oval(c,light,u+Math.round(Math.cos(a)*57),Math.round(Math.sin(a)*44),3,3);
    }
  }
  c.restore();
}

export function stageSet(c:C,z:number,x:number,y:number,t:number){
  const img=sharedImage(import.meta.env.BASE_URL+'assets/maps/court.webp');
  function prop(i:number,dx:number,dy:number,size:number){
    if(img.naturalWidth) c.drawImage(img,i%3*128,Math.floor(i/3)*128,128,128,x+dx-size/2,y+dy-size,size,size);
  }
  switch(z){
    case 1: prop(0,-40,-35,90);prop(2,54,0,64);break;
    case 2: prop(1,0,-52,92);break;
    case 3:
      prop(2,-48,-14,110);
      for(let i=0;i<6;i++){
        const u=x-87+i*11,v=y+42-i*3;
        box(c,'#402543',u,v,10,14);box(c,'#a64f35',u+1,v+1,8,10);
        box(c,'#ffb764',u+1,v+1,8,2);box(c,'#704031',u+4,v+3,2,9);
        if(i%2===0){
          box(c,'#443254',u+4,v-21,3,23);
          for(let j=0;j<5;j++) box(c,'#d3e9ff',u+5-Math.floor(j/2),v-25+j,j+1,1);
        }
      }
      break;
    case 4: prop(3,-32,-44,100);break;
    case 5:
      for(const side of [-1,1]){
        for(let i=0;i<34;i++){
          const u=x+side*(36+2*i),v=y-108+Math.round(28*Math.sin(i/13));
          box(c,'#29182c',u-2,v-2,5,5);box(c,i%2?'#b28151':'#f5cc86',u-1,v-1,3,2);
        }
        for(let i=0;i<3;i++){
          const u=x+side*(54+12*i),v=y-21+11*i;
          box(c,'#532039',u-3,v,7,12);box(c,'#faaf52',u-2,v,5,2);
          oval(c,'#ff573a',u,v-4,3,5);oval(c,'#ffe485',u,v-2,1,3);
        }
      }
      prop(4,0,-48,98);break;
    case 6: prop(5,-43,-34,106);forgeArt(c,4,x+79,y+39,55);break;
    case 7: candyArt(c,2,x-16,y-42,104);candyArt(c,7,x+72,y+55,45);break;
    case 8: prop(6,-34,-25,110);break;
    case 9: prop(7,26,-24,120);break;
    case 10: prop(8,0,-40,110);break;
  }
  if(z===8||z===9){
    const a=z===8?t*.45:-t*.25;
    for(let i=1;i<=52;i++){
      const u=x+(z===9?-29:0)+Math.round(i*Math.cos(a)),v=y+Math.round(i*(z===8 ? .58 : .78)*Math.sin(a));
      if(z===9||i>=49)box(c,'#ffe688',u,v,2,2);
    }
  }
}
