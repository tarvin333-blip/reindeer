const R='/reindeer/src/graphics/';
const {LayerRigView,layerRigPath}=await import(R+'layerRig.ts');
const {sharedImage,preloadSprite}=await import(R+'assetLoader.ts');
const title=await import(R+'panoramaIntro.ts');
window.__flake=(await import('/reindeer/src/battle/boardFlow.ts')).flake;
const W=1080,H=1920,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d',{willReadFrequently:true});
const load=u=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error(u));i.src=u});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)},out=v=>1-(1-clamp(v))**3,inn=v=>clamp(v)**3;
const canvas=(w,h)=>{const k=document.createElement('canvas');k.width=w;k.height=h;return k};
// ---- timing: the beat of the track ----
export const B=window.__B, bt=k=>window.__O+k*B;
// ---- paintings: nearest x8 once, then smooth sampling = crisp pixels that glide ----
const big={};
const paint=async(n,u)=>{const i=await load(u),k=canvas(i.width*8,i.height*8),x=k.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(i,0,0,k.width,k.height);big[n]={k,w:i.width,h:i.height}};
/** fx,fy = point of the painting (0-1) that stays put; z = zoom over "fills the screen" */
function pic(n,z,fx=.5,fy=.5,dx=0,dy=0){const {k,w,h}=big[n],s=Math.max(W/w,H/h)*z,dw=w*s,dh=h*s;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 const x=clamp((W-dw)*fx+dx,W-dw,0),y=clamp((H-dh)*fy+dy,H-dh,0);c.drawImage(k,x,y,dw,dh);return (u,v)=>[x+u*dw,y+v*dh,s]}
function glow(x,y,r,rgb,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.35,`rgba(${rgb},${a*.4})`);g.addColorStop(1,`rgba(${rgb},0)`);c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalCompositeOperation='source-over'}
const vig=(()=>{const k=canvas(W,H),x=k.getContext('2d'),g=x.createRadialGradient(W/2,H*.48,H*.28,W/2,H*.48,H*.62);g.addColorStop(0,'rgba(4,4,16,0)');g.addColorStop(1,'rgba(4,4,16,.72)');x.fillStyle=g;x.fillRect(0,0,W,H);return k})();
let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const snow=Array.from({length:150},()=>({x:rnd(),y:rnd(),d:rnd()**2,p:rnd()*6.3}));
/** wind: how hard it slants; every flake swings on its own */
function flakes(t,wind=.25,n=150,fall=1){c.fillStyle='#eef4ff';for(const f of snow.slice(0,n)){const s=4+Math.round(f.d*2)*4,v=(.05+.13*f.d)*fall;
 const y=((f.y+t*v)%1+1)%1,x=((f.x+t*v*wind*2+Math.sin(t*1.1+f.p)*.014*(1+f.d))%1+1)%1;c.globalAlpha=.35+.5*f.d;c.fillRect(Math.round(x*(W+40)-20),Math.round(y*(H+40)-20),s,s)}c.globalAlpha=1}
const fade=(rgb,a)=>{if(a>0){c.fillStyle=`rgba(${rgb},${clamp(a)})`;c.fillRect(0,0,W,H)}};
// ---- lettering: Cinzel set in real pixels (x4), appears grain by grain ----
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];const words={};
function word(txt,size,sp){const id=txt+size;if(words[id])return words[id];const k=canvas(270,size*2),x=k.getContext('2d',{willReadFrequently:true});x.font=`400 ${size}px Cinzel`;x.letterSpacing=sp+'px';x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText(txt,135+sp/2,size);const d=x.getImageData(0,0,270,size*2);return words[id]={d,h:size*2}}
function text(txt,y,a,{size=17,sp=1.5,rgb=[240,236,255]}={}){if(a<=0)return;const {d,h}=word(txt,size,sp),k=canvas(270,h),x=k.getContext('2d'),o=x.createImageData(270,h);
 for(let j=0;j<h;j++)for(let i=0;i<270;i++){const q=j*270+i,on=d.data[q*4+3]>104;if(!on)continue;const th=(BAY[(j&3)*4+(i&3)]+.5)/16*.6+Math.abs(i-135)/135*.4;if(a<th)continue;o.data[q*4]=rgb[0];o.data[q*4+1]=rgb[1];o.data[q*4+2]=rgb[2];o.data[q*4+3]=255}
 x.putImageData(o,0,0);c.imageSmoothingEnabled=false;c.globalAlpha=.75;c.filter='brightness(0)';c.drawImage(k,4,y+4,W,h*4);c.filter='none';c.globalAlpha=1;c.drawImage(k,0,y,W,h*4)}
const say=(t,a,b,txt,y,o)=>text(txt,y,Math.min(clamp((t-a)/.7),clamp((b-t)/.45)),o);
// ---- heroes ----
const view=new LayerRigView();view.canvas.width=W;view.canvas.height=H;
const HERO={frost:['#16305c','#5fb4e8','191,232,255'],vanguard:['#33204e','#c79ae6','255,214,140'],archer:['#0f3a30','#69c98a','180,255,190'],cleric:['#5a3a1c','#ffd98a','255,232,170'],scythe:['#22124a','#9a6cf0','190,150,255'],striker:['#4e1018','#ff7a4a','255,190,110']};
export const KEYS=[...Object.keys(HERO),...Object.keys(HERO).map(h=>h+'_atk_a'),...Object.keys(HERO).map(h=>h+'_atk_b'),'boss5_atk_a','boss5_atk_b','boss4_atk_a','boss2_atk_a','boss3_atk_a','boss8_atk_a','boss10_atk_a'];
/** full-length portrait, slow and proud: the camera climbs from the hands to the face */
function portrait(id,t,len){const [dk,lt,gl]=HERO[id],k=t/len;const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#070612');g.addColorStop(.5,dk);g.addColorStop(1,'#05040c');c.fillStyle=g;c.fillRect(0,0,W,H);
 for(let i=0;i<5;i++){c.globalAlpha=.10+.05*Math.sin(t*2+i);c.fillStyle=lt;c.beginPath();const x=(i-1)*330+k*60;c.moveTo(x,0);c.lineTo(x+120,0);c.lineTo(x-280,H);c.lineTo(x-520,H);c.fill()}c.globalAlpha=1;
 glow(W*.5,H*.42,900,gl,.28);flakes(t+3,.6,60,1.4);
 view.pick(id);const s=view.rig.size,z=W/s[0]*(1.62+.14*(1-out(k*1.3)));view.jolt=()=>[0,0];view.draw(2+t*1.35,{cam:[W*.5-s[0]*.5*z+(1-out(t/.45))*-160,H*.5-s[1]*(.33-.03*ease(k))*z,z],wind:1.1,sweep:t*620-60});
 c.drawImage(view.canvas,0,0);flakes(t,1.1,34,3)}
/** a blow: dash in, stop, everything follows through */
function blow(key,t,{flip=false,zoom=1,base,bright,dx=0}={}){const h=key.split('_')[0],[dk,lt,gl]=HERO[h]||[base||'#0c1636','#4aa0ff',bright||'90,170,255'];c.fillStyle=dk;c.fillRect(0,0,W,H);
 c.save();c.translate(W/2,H/2);c.rotate(-.32);for(let i=0;i<34;i++){const y=(i-17)*78+((i*37)%50),l=500+(i*193)%900,x=(((i*331+t*(2600+(i%5)*700))%3400)-1700)*(flip?-1:1);c.globalAlpha=.16+(i%4)*.09;c.fillStyle=i%5?lt:'#fff6da';c.fillRect(x,y,l,8+(i%3)*8)}c.restore();c.globalAlpha=1;glow(W*.5,H*.5,820,gl,.4);
 view.pick(key);const f=view.rig.frame,sz=view.rig.size,z=(1240/f.tall)*zoom*(1.06+.2*(1-out(t/.4))),e=1-out(t/.3);const o=out((t-.05)/.35);
 view.jolt=u=>{const s=u-1.15;return s<0?[0,0]:[8*Math.exp(-3.6*s)*Math.sin(8.5*s),3*Math.exp(-4*s)*Math.sin(9*s)]};if(t<.02)view.reset(1,[18,26]);
 view.draw(1+t,{cam:[W*.5-(f.focus[0]+dx)*z-e*600,Math.max(H*.46-(f.focus[1])*z,H-(sz[1]-10)*z),z],wind:1.6*Math.exp(-t*1.9),burst:[.5+.5*o,-.6*(1-o),1],sweep:t*900});
 c.save();if(flip){c.translate(W,0);c.scale(-1,1)}c.drawImage(view.canvas,0,0);c.restore()}
// ---- recorded play ----
const clips={};
async function clip(n,a,b){clips[n]??=[];await Promise.all(Array.from({length:b-a},(_,i)=>i+a).map(async i=>clips[n][i]=await load(`/tz/${n}/${String(i).padStart(3,'0')}.jpg`).catch(()=>null)))}
function play(n,f,z=1,fy=.4){let i=Math.max(0,Math.floor(f));while(!clips[n][i]&&i>0)i--;const im=clips[n][i];c.imageSmoothingEnabled=true;c.drawImage(im,(W-W*z)/2,(H-H*z)*fy,W*z,H*z)}
// ---- title ----
const tcv=document.getElementById('titleBgCanvas');
let lastT=0;
function village(t,cam){Object.defineProperty(tcv,'clientWidth',{value:272,configurable:true});Object.defineProperty(tcv,'clientHeight',{value:484,configurable:true});const dt=1/30;title.introState.done=true;title.introState.cam=cam/Math.exp(-dt*2.4);title.renderCinematicTitle(dt,t,()=>{});window.__cam=title.introState.cam;c.imageSmoothingEnabled=false;c.drawImage(tcv,-4,-8,1088,1936)}
export async function init(){const f=new FontFace('Cinzel','url(/tz/cinzel.ttf)');await f.load();document.fonts.add(f);
 await Promise.all([paint('star','/tz/star_0.png'),paint('demon','/tz/demon_0.png'),paint('six','/tz/six_0.png'),paint('clash','/tz/clash_0.png')]);
 for(const k of KEYS)if(await preloadSprite(layerRigPath(k)))view.add(k,sharedImage(layerRigPath(k)));else console.log('no rig',k);
 for(const p of title.titleArtPaths())await preloadSprite(p);window.logo=await load('/reindeer/assets/title/logo.png');village(0,1);await new Promise(r=>setTimeout(r,500));
 for(const [n,a,b] of window.__clips)await clip(n,a,b);document.body.innerHTML='';document.body.style.cssText='margin:0;background:#000';cv.style.cssText='position:fixed;left:0;top:0';tcv.style.cssText='position:fixed;left:-3000px;top:0;width:272px;height:484px';document.body.append(cv,tcv)}
// ---- the cut ----
const SHOTS=window.__shots({pic,glow,flakes,fade,say,text,portrait,blow,play,village,vig,c,W,H,ease,out,inn,clamp,bt,B});
export function frame(t){c.globalAlpha=1;c.globalCompositeOperation='source-over';c.fillStyle='#000';c.fillRect(0,0,W,H);const s=SHOTS.find(s=>t>=s[0]-1e-4&&t<s[1]-1e-4);if(s)s[2](t-s[0],s[1]-s[0],t);return cv}
window.__frame=(t,q)=>frame(t).toDataURL('image/jpeg',q);
