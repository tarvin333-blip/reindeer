window.__clips=[['g_frost',0,90],['g_striker',0,84],['g_archer',0,96],['g_scythe',0,102],['g_vanguard',0,102],['g_cuts',0,42]];
window.__shots=k=>{const {pic,glow,flakes,fade,say,portrait,blow,play,village,vig,c,W,H,ease,out,inn,clamp,bt,B}=k;
const v=()=>c.drawImage(vig,0,0);
const shake=(t,a,d=7)=>{c.translate(Math.round(Math.sin(t*71)*a*Math.exp(-t*d)/4)*4,Math.round(Math.cos(t*57)*a*Math.exp(-t*d)/4)*4)};
const wrap=(fn,a=0,fl=.45)=>(t,len,T)=>{c.save();if(a)shake(t,a);fn(t,len,T);c.restore();fade('255,250,235',a?fl*Math.exp(-t*18):0)};
const S=[];let at=0;const add=(end,fn)=>{S.push([at,end,fn]);at=end};
// 1 QUIET: a village, a fire, snow
add(bt(8),(t,len)=>{village(t,1-.12*ease(t/len*.9));fade('3,3,12',1-ease((t-.35)/1.9));fade('3,3,12',ease((t-len+.5)/.5));say(t,1.7,len-.25,'In a land of',210,{size:16});say(t,2.0,len-.25,'endless winter',330,{size:16})});
// 2 LOSS: the light is gone
add(bt(16),(t,len)=>{const p=pic('star',1.02+.10*ease(t/len),.5,.92);const [x,y]=p(window.__ember[0],window.__ember[1]);glow(x,y,150+20*Math.sin(t*3),'255,190,90',.5+.18*Math.sin(t*2.3));flakes(t,.2,150);v();fade('3,3,12',1-ease(t/.8));fade('3,3,12',ease((t-len+.35)/.35));say(t,.55,len-.2,'the last light',210,{size:16});say(t,.85,len-.2,'was stolen',330,{size:16})});
// 3 DREAD: he holds it
add(bt(24),(t,len)=>{const z=1.0+.55*inn(t/len*.75)+.05*t/len;const p=pic('demon',z,.5,.36);const beat=Math.exp(-((t%(2*B))*3.2));const [ex,ey]=p(.5,.424),[sx,sy]=p(.663,.41);glow(ex-20*z,ey,120*z,'110,200,255',.25+.6*beat*(t>2*B?1:.4));glow(ex+22*z,ey,120*z,'110,200,255',.25+.6*beat*(t>2*B?1:.4));glow(sx,sy,190*z,'255,200,100',.42+.14*Math.sin(t*4));
 for(const [u,w] of [[.035,.725],[.965,.725],[.222,.69],[.785,.69]]){const [fx,fy]=p(u,w);glow(fx,fy,150*z,'80,130,255',.3+.12*Math.sin(t*9+u*40))}flakes(t,.1,60,.5);v();fade('3,3,12',1-ease(t/.5));fade('3,3,12',ease((t-len+.12)/.12))});
// 4 RISE: six of them
add(bt(28),wrap((t,len)=>{const p=pic('six',1.32-.28*out(t/len),.5,.93-.3*out(t/len));const [x,y]=p(.555,.92);glow(x,y,240,'255,170,80',.35+.08*Math.sin(t*11));const [ax,ay]=p(.5,.12);glow(ax,ay,760,'60,255,170',.13+.06*Math.sin(t*2.4));flakes(t,1.2,150,2);v()},14));
[['frost',2],['vanguard',2]].forEach(([h,n])=>add(at+1.5*B,wrap((t,l)=>{portrait(h,t,l);v()},16)));
[['archer_atk_a',{}],['cleric_atk_a',{}],['scythe_atk_a',{}],['striker_atk_b',{}]].forEach(([h,o])=>add(at+B,wrap((t,l)=>{blow(h,t,o);v()},26)));
// 5 WAR: real play
const g=(n,beats,from,sp=1,z=1.06)=>add(at+beats*B,wrap((t,l)=>{play(n,from+t*30*sp,z-.05*out(t/l))},24));
g('g_frost',2,30,1.7);g('g_striker',2,8,1.6);
g('g_archer',1,38,2);g('g_vanguard',1,24,1.6);
const q=[['frost_atk_a'],['boss4_atk_a',{flip:true}],['striker_atk_b'],['boss3_atk_a',{flip:true,base:'#40210c',bright:'255,170,80'}]];
g('g_scythe',.5,40,2);add(at+B/2,wrap(t=>blow('frost_atk_a',t,{}),30,.16));g('g_cuts',.5,8,2);add(at+B/2,wrap(t=>blow('boss5_atk_a',t,{flip:true}),30,.16));
add(at+B/4,wrap(t=>blow('vanguard_atk_a',t+.12,{}),20,.001));add(at+B/4,wrap(t=>blow('boss3_atk_a',t+.12,{flip:true,base:'#40210c',bright:'255,170,80',zoom:.72,dx:-50}),20,.001));add(at+B/4,wrap(t=>blow('archer_atk_b',t+.12,{}),20,.001));add(at+B/4,wrap(t=>blow('boss4_atk_a',t+.12,{flip:true}),20,.001));
add(at+B/4,wrap(t=>blow('scythe_atk_b',t+.12,{}),20,.001));add(at+B/4,wrap(t=>blow('striker_atk_a',t+.12,{zoom:.8,dx:26}),20,.001));
// 6 THE BLOW
add(bt(47),wrap((t,len)=>{const p=pic('clash',1.5-.42*out(t/.5)+.10*t,.52,.5);const [x,y]=p(.54,.515);glow(x,y,520+900*inn(t/len),'255,230,170',.45+.55*inn(t/len));flakes(t,2.2,150,4);v();fade('255,250,238',inn((t-len*.55)/(len*.45)))},40));
// 7 THE BREAK: black, one deep THUMMM, a hair of light, three snow crystals; the logo grows out of that line
const THUM=.52,LINE=790,LG=2.05; // seconds after the cut; y of the ornament line inside the logo
const line=t=>{const u=t-THUM;if(u<0)return;const w=W*.5*(out(u/.42)-.42*ease((u-.9)/1.2)),a=Math.exp(-Math.max(0,u-.25)*1.05)*(1-ease((u-1.75)/.6));
 const g=c.createLinearGradient(W/2-w,0,W/2+w,0);for(const [p,q] of [[0,0],[.3,.75],[.5,1],[.7,.75],[1,0]])g.addColorStop(p,`rgba(214,236,255,${q*a})`);c.fillStyle=g;c.fillRect(W/2-w,LINE,w*2,4);
 c.save();c.translate(W/2,LINE+2);c.scale(1,.16);c.translate(-W/2,-LINE-2);glow(W/2,LINE+2,w*1.05+1,'120,180,255',.62*a);c.restore()};
// [start x, start y, speed x, speed y, radius, swing phase, spin, delay]
const FL=[[830,250,-150,330,15,0,3.2,.30],[330,-60,-40,420,9,2.1,-4.5,.75],[1010,560,-215,270,21,4.0,2.1,.95]];
const flakes3=t=>{for(const [x0,y0,vx,vy,R,p,sp,d] of FL){const u=t-THUM-d+.35;if(u<0)continue;const x=x0+vx*u+Math.sin(u*2.1+p)*46,y=y0+vy*u+Math.sin(u*4.2+p)*14,tb=Math.sin(u*1.5+p)*.95;
 const lit=Math.exp(-(((y-LINE)/230)**2))*Math.exp(-Math.max(0,t-THUM-.3)*.6),a=ease(u/.5)*(1-ease((t-2.75)/.75))*(.5+.5*lit);
 const im=window.__flake(R,((Math.floor(u*sp+p)%10)+10)%10),n=(R*2+3)*4,w=n*Math.max(.12,Math.abs(Math.cos(tb)));glow(x,y,n*.9,'130,190,255',.16*a+.2*lit*a);c.globalAlpha=a;c.imageSmoothingEnabled=false;c.drawImage(im,x-w/2,y-n/2,w,n);c.globalAlpha=1}};
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];let LD;
/** the logo opens up and down from its own ornament line, grain by grain */
const logo=k=>{if(k<=0)return;const L=window.logo,x=Math.round((W-L.width*4)/8)*4;const q=document.createElement('canvas');q.width=L.width;q.height=L.height;const g=q.getContext('2d',{willReadFrequently:true});g.drawImage(L,0,0);
 if(k<1){const d=g.getImageData(0,0,L.width,L.height);for(let j=0;j<L.height;j++)for(let i=0;i<L.width;i++){const th=Math.abs(j-140)/140*.62+(BAY[(j&3)*4+(i&3)]+.5)/16*.36;if(k<th)d.data[(j*L.width+i)*4+3]=0}g.putImageData(d,0,0)}
 c.imageSmoothingEnabled=false;c.drawImage(q,x,230,L.width*4,L.height*4)};
const END=32,T7=at;
add(T7+2.75,(t)=>{fade('255,250,238',.8*Math.exp(-t*13));c.save();if(t>THUM)shake(t-THUM,14,4);line(t);flakes3(t);logo(ease((t-LG)/1.25));c.restore()});
// 8 the world comes back behind it: castle at dusk, the name of the game
add(END,(t,len,T)=>{const u=T-T7;village(T,.10*(1-ease(t/len*1.1)));fade('3,3,12',1-ease(t/1.5));flakes3(u);{const g=c.createLinearGradient(0,1380,0,H);g.addColorStop(0,'rgba(10,10,34,0)');g.addColorStop(.45,'rgba(10,10,34,.62)');g.addColorStop(1,'rgba(10,10,34,.8)');c.globalAlpha=ease((t-.5)/.9);c.fillStyle=g;c.fillRect(0,1380,W,540);c.globalAlpha=1}logo(ease((u-LG)/1.25));say(t,.95,len+.6,'Play free',1560,{size:20,rgb:[255,226,150]});say(t,1.15,len+.6,'in your browser',1670,{size:16});fade('0,0,0',ease((t-len+.35)/.33))});
window.__S=S;return S};
