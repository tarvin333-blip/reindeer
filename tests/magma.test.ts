import assert from 'node:assert/strict';
import { makeMagma, heatTick } from '../src/explore/magma';
import { ZONE_COUNT, REALMS } from '../src/data/realms';

assert.equal(ZONE_COUNT,10);
assert.equal(REALMS.length,95);
assert.equal(REALMS[94].boss,'Echo Solstice Titan');
const dry = new Uint8Array(64*90);
const site = {x:504,y:1024};
for(let seed=0;seed<100;seed++) {
  const m=makeMagma(dry,64,seed,28,[site]);
  assert.deepEqual(m.hot,makeMagma(dry,64,seed,28,[site]).hot);
  assert.equal(m.hot[64*(site.y>>4)+(site.x>>4)],0);
  assert.ok(m.pools.length);
  for(const p of m.pools) {
    const x=p.x/16, y=p.y/16, w=p.width/16, h=p.height/16;
    for(let j=-1;j<=h;j++) for(let i=-1;i<=w;i++)
      assert.equal(m.hot[(y+j)*64+x+i],i>=0 && i<w && j>=0 && j<h ? 1 : 0);
  }
  assert.equal(heatTick(m,true,.4,100,100),0);
  assert.equal(heatTick(m,false,.1,100,100),0);
  assert.equal(heatTick(m,true,.1,100,100),0);
  assert.equal(heatTick(m,true,.4,100,100),2);
  assert.equal(heatTick(m,true,.5,2,100),1);
  assert.equal(heatTick(m,true,.5,1,100),0);
}
console.log('100 lava layouts, dry edges, damage and HP floor passed');
