import assert from 'node:assert/strict';
import {assemble} from '../src/explore/courts';
import {cutPass} from '../src/explore/bossPass';
for(const z of [1,2,3,4,5,7,8,9,10]) for(let seed=0;seed<1000;seed++){
 const k=new Uint8Array(64*90);
 const p=cutPass(k,k.slice(),64,z,seed);
 const old=k.slice(15*64);
 const {rows,boss:[dx,dy],story,hoard}=assemble(k,64,z,p.gate);
 assert.deepEqual(k.slice(15*64),old);
 assert.ok(rows.every(r=>r.length===17),String(z));
 assert.equal(rows.join('').split('@').length,2);
 const seen=new Set([24*64+p.mouth]);
 for(const i of seen) for(const j of [i+1,i-1,i+64,i-64]) if(j<25*64&&!k[j]) seen.add(j);
 assert.ok(seen.has((9+dy)*64+32+dx),'boss '+z);
 // The story can be reached without waking the guardian (it notices heroes within 52px).
 const far=(i:number)=>Math.hypot(i%64-32-dx,(i>>6)-9-dy)*16>=56;
 const quiet=new Set([24*64+p.mouth]);
 for(const i of quiet) for(const j of [i+1,i-1,i+64,i-64]) if(j<25*64&&!k[j]&&far(j)) quiet.add(j);
 assert.ok(quiet.has((10+story[1])*64+32+story[0]),'story '+z);
 assert.ok(seen.has((10+hoard[1])*64+32+hoard[0]),'hoard '+z);
 for(let y=4;y<=14;y++)for(let x=24;x<=40;x++){
   const i=y*64+x;
   assert.equal(seen.has(i),'.:=+@'.includes(rows[y-4][x-24]),[z,x,y].join(','));
 }
}
console.log('9000 court layouts connected');
