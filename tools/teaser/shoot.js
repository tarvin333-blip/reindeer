// node shoot.js still t1,t2,... | node shoot.js range from to   (frames at 30 fps)
const {chromium}=require('playwright');const fs=require('fs');const [,,mode,a,b]=process.argv;
(async()=>{const br=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await br.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>/no rig|rror/.test(m.text())&&!/ERR_|Failed to load/.test(m.text())&&console.log(m.text()));
await p.route('**/tz/**',r=>{const f=__dirname+'/'+new URL(r.request().url()).pathname.split('/tz/')[1];fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('jpg')?'image/jpeg':f.endsWith('png')?'image/png':f.endsWith('ttf')?'font/ttf':'text/javascript'}):r.fulfill({status:404})});
await p.addInitScript(()=>{localStorage.setItem('xmas_merge_adult_mode_v1','0');Object.assign(window,{__B:.526,__O:.21,__end0:25.7,__ember:[.498,.838],__cta:1690})});
await p.goto('http://localhost:5199/reindeer/');await p.waitForTimeout(1500);
await p.addScriptTag({content:fs.readFileSync(__dirname+'/cut.js','utf8')});
await p.evaluate(async()=>{const m=await import('/tz/stage.mjs');await m.init()});
const cuts=await p.evaluate(()=>window.__S.map(s=>+s[0].toFixed(3)));
if(mode==='still'){fs.writeFileSync(__dirname+'/cuts.json',JSON.stringify(cuts));console.log(cuts.join(' '),await p.evaluate(()=>{window.__frame(2,.1);return [window.__cam]}));fs.mkdirSync('st',{recursive:true});for(const [i,t] of a.split(',').entries()){for(let k=6;k>0;k--)await p.evaluate(t=>{window.__frame(Math.max(0,t),.1)},+t-k/30);const u=await p.evaluate(t=>window.__frame(t,.9),+t);fs.writeFileSync(`st/${String(i).padStart(2,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64'))}}
else{fs.mkdirSync('out',{recursive:true});const c0=cuts.filter(x=>x<=a/30+1e-6).pop();for(let i=Math.max(0,Math.round(c0*30));i<a;i++)await p.evaluate(t=>{window.__frame(t,.05)},i/30);
for(let i=+a;i<+b;i++){const u=await p.evaluate(t=>window.__frame(t,.95),i/30);fs.writeFileSync(`out/${String(i).padStart(4,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64'))}console.log('done',a,b)}
await br.close()})().catch(e=>{console.log(e.message);process.exit(1)})
