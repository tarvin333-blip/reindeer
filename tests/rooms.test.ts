import assert from 'node:assert/strict';
import {shapeRoom} from '../src/explore/bossRooms';
import {cutPass} from '../src/explore/bossPass';
import {obstacleStats,remainingHp,clearsOnLanding} from '../src/battle/obstacleRules';

for(let z=1;z<=10;z++) for(let seed=0;seed<100;seed++){
  const tiles=new Uint8Array(64*90);
  const pass=cutPass(tiles,tiles.slice(),64,z,seed);
  const [dx,dy]=shapeRoom(tiles,64,z,pass.gate);
  const entry=15*64+pass.gate,seen=new Set([entry]);
  assert.equal(tiles[entry],0);
  for(const i of seen) for(const j of [i-1,i+1,i-64,i+64])
    if(!tiles[j] && j<15*64) seen.add(j);
  assert.ok(seen.has((9+dy)*64+32+dx));
  for(let y=4;y<=14;y++) for(let x=24;x<=40;x++)
    assert.ok(tiles[y*64+x] || seen.has(y*64+x));
}
assert.equal(obstacleStats('bomb').timer,3);
assert.equal(remainingHp('armor',2,false),1);
assert.equal(remainingHp('armor',2,true),0);
assert.equal(remainingHp('meteor',1,true),1);
assert.equal(remainingHp('ice',1,false),0);
assert.ok(!clearsOnLanding('meteor',8,10));
assert.ok(clearsOnLanding('meteor',9,10));
assert.ok(!clearsOnLanding('bomb',9,10));
console.log('1000 boss approaches and obstacle rules passed');
