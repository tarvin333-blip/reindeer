import assert from 'node:assert/strict';
import {buildFoundry,Tile,walkable} from '../src/explore/foundry';
import {cutPass,bank} from '../src/explore/bossPass';

const cols=64;
const mouths=new Set<number>();
for(let seed=0;seed<1000;seed++){
  const kind=new Uint8Array(cols*90);
  const pass=cutPass(kind,kind.slice(),cols,6,seed);
  mouths.add(pass.mouth);
  const south=kind.slice(bank*cols);
  const f=buildFoundry(kind,cols,pass.mouth,seed);
  assert.deepEqual(kind.slice(bank*cols),south);
  const start=pass.mouth+(bank-1)*cols;
  assert.equal(kind[start],0);
  const seen=new Set([start]);
  for(const i of seen) for(const j of [i-1,i+1,i-cols,i+cols])
    if(j<bank*cols && !kind[j])seen.add(j);
  assert.ok(seen.has((9+f.boss[1])*cols+32+f.boss[0]));
  for(const [x,y] of [f.story,f.hoard]) assert.ok(seen.has((10+y)*cols+32+x) && kind[(9+y)*cols+32+x]);
  for(let i=0;i<f.tiles.length;i++){
    assert.equal(walkable(f.tiles[i]),seen.has(i),seed+' at '+i);
    if(f.tiles[i]===Tile.Lava||f.tiles[i]===Tile.Barrier) assert.ok(kind[i]);
  }
}
console.log('1000 foundries, '+mouths.size+' approaches, no isolated floor or blocked boss');
