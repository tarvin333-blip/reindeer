import assert from 'node:assert/strict';
import {makeCandy} from '../src/explore/candy';

const dist=new Int16Array(64*90);
const trail=new Uint8Array(dist.length);
const sites=[{x:504,y:1016},{x:392,y:696}];
for(let i=0;i<dist.length;i++){
  if(i%7===0 && i%5===0) dist[i]=-1;
  if(i%64===32) trail[i]=1;
}
for(let seed=0;seed<100;seed++){
  const candy=makeCandy(dist,64,seed,sites,trail);
  assert.deepEqual(candy,makeCandy(dist,64,seed,sites,trail));
  assert.equal(candy.treats.length,6);
  assert.deepEqual(candy.treats.map(p=>p.id),[500,501,502,503,504,505]);
  for(const p of [...candy.treats,...candy.tiles]){
    const i=(p.y>>4)*64+(p.x>>4);
    assert.equal(candy.syrup[i],1);
    assert.ok(dist[i]>=0 && p.y>=29*16 && p.y<82*16);
  }
  for(const p of sites) assert.equal(candy.syrup[(p.y>>4)*64+(p.x>>4)],0);
}
console.log('100 seeded syrup layouts and bonbon placements passed');
