import assert from 'node:assert/strict';
import { makeMagma, heatTick, inLava } from '../src/explore/magma';
import { ZONE_COUNT, REALMS } from '../src/data/realms';

assert.equal(ZONE_COUNT,10);
assert.equal(REALMS.length,95);
assert.equal(REALMS[94].boss,'Echo Solstice Titan');
const dry = new Uint8Array(64*90);
const site = {x:504,y:1024};
for(let seed=0;seed<100;seed++) {
  const m=makeMagma(dry.slice(),64,seed,28,[site]);
  assert.deepEqual(m.hot,makeMagma(dry.slice(),64,seed,28,[site]).hot);
  assert.equal(m.hot[64*(site.y>>4)+(site.x>>4)],0);
  assert.equal(m.rivers.length,2);
  for(const r of m.rivers) {
    assert.ok(r.source && r.lip);
    let narrow=100, wide=0;
    for(let x=1;x<63;x++){
      const h=r.end[x]-r.top[x];
      narrow=Math.min(narrow,h); wide=Math.max(wide,h);
      if(x>1) assert.ok(Math.max(r.top[x],r.top[x-1])<Math.min(r.end[x],r.end[x-1]));
      for(let y=r.top[x];y<r.end[x];y+=16) {
        assert.ok(m.hot[y/16*64+x]);
        assert.ok(inLava(m,x*16+8,y+8));
        assert.ok(!m.cliff[y/16*64+x]);
      }
    }
    assert.equal(narrow,16);
    assert.ok(wide>=48);
  }
  assert.equal(heatTick(m,true,.4,100,100),0);
  assert.equal(heatTick(m,false,.1,100,100),0);
  assert.equal(heatTick(m,true,.1,100,100),0);
  assert.equal(heatTick(m,true,.4,100,100),2);
  assert.equal(heatTick(m,true,.5,2,100),1);
  assert.equal(heatTick(m,true,.5,1,100),0);
}
console.log('100 lava layouts, continuous crossings, cliffs, damage and HP floor passed');
