// node rec.js <clip> : frame-exact capture of the real game (fake clock), 1080x1920
const {chromium}=require('playwright');const fs=require('fs');
const C={ // cls, boss index, real action, frames before/after
 g_frost:['frost',3,'ult',3.0],g_striker:['striker',4,'ult',2.8],g_archer:['archer',2,'ult',3.2],g_scythe:['scythe',4,'ult',3.4],g_vanguard:['vanguard',0,'ult',3.4],g_cleric:['cleric',1,'ult',3.0],
 g_bliz:['frost',4,'skill:Blizzard',1.8],g_cuts:['striker',3,'skill:Thousand Cuts',1.4],g_judge:['cleric',2,'skill:Judgement',1.8],
};
const n=process.argv[2],[cls,boss,act,len]=C[n],test=process.argv[3]==='test',FPS=test?5:30;
(async()=>{const b=await chromium.launch();const x=await b.newContext({viewport:{width:360,height:640},deviceScaleFactor:3});const p=await x.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
const SK={frost:'astral',striker:'ronin',archer:'viking',scythe:'wyrm',vanguard:'viking',cleric:'astral'}[cls];await p.addInitScript(`window.__skin='${SK}'`);await p.addInitScript(()=>{if(sessionStorage.k)return;sessionStorage.k=1;sessionStorage.setItem('xmas_autoplay_v1','1');localStorage.setItem('xmas_swap_btn_v1',JSON.stringify({on:false}));localStorage.setItem('xmas_merge_adult_mode_v1','0');localStorage.setItem('xmas_news_seen_v1',JSON.stringify({ids:['raid-231','patch-233'],day:'',quiet:true}));localStorage.setItem('xmas_merge_rpg_cozy_v4',JSON.stringify({name:'Noelle',hasSave:true,seenTutorial:true,seenClassTut:true,seenCampTut:true,campQuestStep:9,coins:500,classId:'striker',raceId:'reindeer_f',level:30,hardUnlocked:true,endingSeen:true,clearedCampaign:true,tour:{hard:9,hard1:9,hell1:9,summit:9},boardSkin:window.__skin,ownedBoards:[window.__skin],stars:{1:3,3:3,6:3,9:3,12:3,15:3},facilities:{cabin:1,gate:1},seenHints:['explore_tut','obstacle_bomb','obstacle_armor','obstacle_curse','obstacle_ice','hazard_row','hazard_seal']}))});
await p.goto('http://localhost:5199/reindeer/');await p.waitForTimeout(3500);
await p.evaluate(async([c,i])=>{const d=await import('/reindeer/src/ui/devMode.ts');d.trainForTest(c,i)},[cls,boss]);
await p.waitForFunction(()=>{const b=window.__battleDbg();return b.active&&b.phase==='PUZZLE'},null,{timeout:25000});await p.waitForTimeout(2600);
await p.addStyleTag({content:'#battleFxLayer,#sideL,#sideR,.swap-fab,#swapFab,#devMoves,.dev-badge,#devBadge,#toast,#patchLabel,.patch-label,[id*=patch i]{display:none!important}'});
await p.evaluate(async()=>{const P=window.__physDbg(),B=window.__battleDbg();B.bossSpd=0;B.bossMaxHp=3200+Math.floor(Math.random()*900);B.bossHp=Math.round(B.bossMaxHp*.62);clearInterval;const top=[4,5,3,4,6,4];let id=9e5;const src=P.grid.flat().find(c=>c&&c.kind==='unit')||{id:1,kind:'unit',slotIdx:0,power:1,animY:0,animVy:0,impactT:0,tiltDir:1};
 let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;for(let r=0;r<P.grid.length;r++)for(let c=0;c<6;c++)P.grid[r][c]=r>=top[c]?{...src,id:id++,slotIdx:Math.floor(R()*4)}:null});
await p.waitForTimeout(500);
await p.evaluate(()=>{const B=window.__battleDbg(),h=B.bossHp;for(let i=1;i<9999;i++)clearInterval(i);B.bossHp=h});await p.clock.install();await p.clock.pauseAt(Date.now()+1500);
await p.evaluate(()=>{const seen=new Map();window.__anim=dt=>{for(const a of document.getAnimations()){let t=seen.get(a);if(t===undefined){try{a.pause()}catch{};t=0}else t+=dt;seen.set(a,t);const e=a.effect?.getComputedTiming().endTime;if(e!=null&&isFinite(e)&&t>=e){try{a.finish()}catch{}}else a.currentTime=t}}});
const step=async ms=>{await p.clock.runFor(ms);await p.evaluate(ms=>window.__anim(ms),ms)};
for(let i=0;i<6;i++)await step(33);
await p.evaluate(async([act,cls])=>{const c=await import('/reindeer/src/battle/combat.ts'),B=window.__battleDbg();if(act==='ult'){B.skillGauge=100;void c.useClassSkill()}else{const s=(await import('/reindeer/src/data/skills.ts')).SKILLS[cls].find(k=>k.name===act.slice(6));void c.fireAutoSkill(s,5)}},[act,cls]);
fs.rmSync(n,{recursive:true,force:true});fs.mkdirSync(n);
// the cut-in plays first (2.3 s): skip it, the teaser has its own
if(act==='ult')for(let i=0;i<72;i++)await step(1000/30);
const N=Math.round(len*FPS);for(let i=0;i<N;i++){const sub=Math.round(30/FPS);for(let k=0;k<sub;k++)await step(1000/30);await p.screenshot({path:`${n}/${String(i).padStart(3,'0')}.jpg`,type:'jpeg',quality:93})}
console.log(n,N,'frames');await b.close()})().catch(e=>{console.log(n,e.message);process.exit(1)})
