import {sharedImage} from '../graphics/assetLoader';
import {box,oval,hash} from './meadow';
type C=CanvasRenderingContext2D;
type Piece=[number,number,number,number]; // atlas cell, width, horizontal offset, bottom offset
const focal:Record<number,Piece> = {
  1:[0,50,0,-3],2:[1,68,0,-3],3:[2,49,0,3],4:[3,68,0,4],5:[4,70,0,-2],
  7:[5,52,0,2],8:[6,74,0,3],9:[7,61,0,4],10:[8,62,0,4],
};
const hues=['','#ffaf49','#69cfff','#ffa538','#b982ff','#ff4516','','#69ffda','#77caff','#ffab2d','#6bffed'];
function glow(c:C,x:number,y:number,r:number,color:string,alpha:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+alpha);g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

// Atlas cells are single items. Groups share their existing solid cells.
export function relic(c:C,z:number,x:number,y:number,t:number){
  const img=sharedImage(import.meta.env.BASE_URL+'assets/maps/regalia.webp');
  if(!img.naturalWidth)return false;
  const [i,w,dx,dy]=focal[z];
  x+=dx;y+=dy;
  oval(c,'#09041c88',x,y-2,w*.43|0,5);
  glow(c,x,y-w*.55,w*.85,hues[z],'61');
  c.drawImage(img,i%3*80,Math.floor(i/3)*80,80,80,x-w/2|0,y-w,w,w);
  for(let n=0;n<8;n++){
    const f=(t*.38+n*.37)%1;
    const u=x+Math.round(Math.sin(n*19+f)*w*.48),v=y-5-Math.floor(f*w*.86);
    box(c,f>.6?'#fffbc8':hues[z],u,v,1,2);
  }
  if(z===7)glow(c,x,y-31,27,hues[z],'96');
  return true;
}

export function detailing(c:C,z:number,left:number,rows:string[],palette:string[]){
  const [dark,main,trim,light,floor]=palette;
  c.save();c.translate(left,0);
  const ink='#0e091e',gold='#e3a455',hue=hues[z];
  const r=(col:string,x:number,y:number,w=1,h=1)=>box(c,col,x,y,w,h);
  // Each plank, flagstone and cliff has its own light edge, wear and occlusion.
  rows.forEach((row,j)=>[...row].forEach((id,i)=>{
    const x=i*16,y=64+j*16,n=hash(i+j*17);
    if(id==='~'||id==='#')return;
    if(id==='.'||id==='@'){
      if(z===1||z===9){
        for(let k=0;k<4;k++){
          const a=hash(n+k);
          r('#32162e44',x,y+k*4,16,3);
          r('#432338aa',x+a%10,y+k*4+2,3+a%4);
          if(a%3===1)r('#412337',x+a%13,y+k*4,1,3);
        }
      }else{
        for(let k=0;k<3;k++){
          const u=hash(n+k)%12,v=hash(n-k)%13;
          r('#18112d3b',x+u,y+v,2+(n%3),2);r('#fff9de23',x+u,y+v+2,2);
        }
        r('#0806175c',x,y+7,16);r('#fff5ff24',x+1,y+8,14);
        if(z===7)r('#fff2c265',x+2,y+2,3,2);
      }
    }
    if(id===':'){
      for(const side of [1,14])for(let k=0;k<16;k+=4)r(gold,x+side,y+k,1,2);
      for(const s of [-1,1])for(let k=0;k<5;k++)r('#fff6bf8a',x+8+s*k,y+2+k);
    }
    if(id==='+'){
      for(const s of [0,15])if(row[i+(s?1:-1)]==='~'){
        r(dark,x+s,y,1,16);r(trim,x+s,y+2,1,4);r(trim,x+s,y+10,1,4);
      }
    }
    if(rows[j-1]?.[i]==='#'||j===1)for(let k=0;k<10;k++)r('#09041c16',x,y,16,11-k);
    if(rows[j+1]?.[i]==='~'){
      for(let k=0;k<16;k+=4){
        const h=8+hash(n+k)%13;
        r(ink,x+k,y+16,4,h);r(dark,x+k,y+16,3,h-2);r(floor,x+k,y+16,1,h-4);
      }
    }
  }));
  r('#0c09272e',0,0,272,240);
  // A structural bay ends at a pilaster. Hang the textile from its cornice.
  function bay(x:number,h:number){
    r(ink,x-6,0,13,h);r(dark,x-5,0,11,h);r(floor,x-3,0,6,h);
    r('#15112270',x,0,4,h);r(trim,x-4,0,1,h);
    for(const y of [7,14,h-14,h-7]){
      r(ink,x-7,y,15,6);r(main,x-6,y,13,4);r(trim,x-6,y,13);r(light,x-5,y,3);
    }
  }
  if(z<8){
    const center=z===4?88:136;
    const span=z===4?56:z===2?68:112;
    const fabric=z===2?'#213f94':z===4?'#71368b':z===7?'#bb3257':'#801d36';
    for(const side of [-1,1]){
      const end=center+span*side;
      bay(end,81);
      for(let k=0;k<span;k++){
        const x=center+k*side;
        const y=8+Math.round(Math.sin(k*Math.PI/span)*15);
        if(z===3||z===5){
          r(ink,x,y,2,4);r(k%4?gold:dark,x,y+1,1,2);
          if(k%16===4)r(trim,x,y+4,1,5);
        }else{
          r(fabric,x,0,1,y);r('#170b304e',x,0,1,y-5);
          if(k%7<3)r('#21072277',x,0,1,y-1);
          r(trim,x,y,1,2);if(k%6===0)r(light,x,y+2,1,3);
        }
      }
      const u=end-side*12;
      r(gold,u,9,1,39);r(ink,u-5,42,11,16);r(trim,u-4,43,9,13);
      r(hue,u-3,44,7,11);r('#fffada',u-1,45,3,9);r(ink,u-5,49,11);
      glow(c,u,49,44,hue,'a0');
    }
    if(z===1||z===3||z===7){bay(104,76);bay(168,76);}
  }
  if(z===4){
    // Two frozen cascades descend underneath the suspended gallery.
    for(const x of [155,171])for(let k=0;k<14;k++){
      const y=67+hash(k+x)%17;
      for(const [top,bottom] of [[y,128],[144,190]]){
        r(k%4?'#468cec4c':'#88fff888',x+k,top,1,bottom-top);
        r('#a5ffff77',x+k,top,1,hash(k)%18);
      }
    }
    glow(c,168,175,35,'#599eff','66');
    for(const x of [151,183]){
      r(gold,x,54,1,74);r(light,x-1,121,3,5);
    }
  }
  if(z===7){
    // A copper feed runs from the still to the cauldron.
    for(const x of [29,61]){
      r(ink,x,57,6,42);r('#ce7139',x+1,57,4,40);r('#ffe191',x+2,57,1,40);
      r(ink,x,94,39,6);r('#cf7243',x,95,39,4);r(gold,x,95,39);
    }
    for(const x of [86,92,98,104,110,116]){
      r('#64303a',x,110,5,5);r('#f55534',x,110,4,3);r('#ffc679',x+1,110,2,2);
    }
  }
  if(z===8||z===10){
    for(let k=0;k<250;k++){
      const x=hash(k)%272,y=hash(k+600)%64;
      r(k%6?floor:light,x,y,1,1);
    }
    for(let x=0;x<272;x++){
      const h=18+Math.round(10*Math.sin(x/35)+4*Math.sin(x/8));
      for(let k=0;k<30;k++)r(hue+(k<5?'17':'0c'),x,h+k-6,1,1+(x%3));
    }
    if(z===8){
      for(let orbit=0;orbit<3;orbit++)for(let k=0;k<460;k++){
        const x=Math.round((39+orbit*19)*Math.cos(k/73)),y=Math.round((26+orbit*11)*Math.sin(k/73));
        r(k%17===0?gold:'#d3a6ff55',136+x,151+y);
      }
      glow(c,136,151,47,'#6344ed','8c');
      for(let i=0;i<25;i++)r(light,110+hash(i)%52,136+hash(i+50)%30);
    }
  }
  if(z===9){
    for(const y of [16,28,47]){
      r(ink,0,y,272,10);r('#78442d',0,y,272,7);r(gold,0,y+1,272,2);
      for(let i=9;i<272;i+=32){r(ink,i,y-2,7,12);r(gold,i+1,y-1,4,8);}
    }
    for(const x of [40,104,184,232])bay(x,62);
    // Return belts connect axles below the service walkways.
    for(const [x,y,end] of [[56,60,124],[88,60,124],[200,78,180],[232,78,180]]){
      for(const side of [-1,1])for(let v=y;v<end;v++){
        const tile=rows[(v>>4)-4]?.[x>>4];
        if(tile && '.@=+'.includes(tile))continue;
        r(ink,x+side*9-1,v,4);r(v%5?gold:dark,x+side*9,v,2);
      }
    }
  }
  if(z===10){
    for(const side of [-1,1])for(let j=0;j<7;j++){
      const x=136+side*(28+j*9),y=62+j*6;
      for(let k=0;k<25-j;k++){
        const u=x+side*k;
        r('#5da8bc',u,y-k,1,6);r('#cef9ff',u,y-k,1,3);r('#fafffd',u,y-k);
      }
    }
    glow(c,136,45,64,'#95ffea','73');
  }
  for(const y of [0,1,3,5])r(y===3?trim:ink,0,y,272);
  c.restore();
}
