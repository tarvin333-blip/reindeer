import assert from 'node:assert/strict';
import { rescueTrail } from '../src/explore/rescue';

for (let zone=1; zone<=5; zone++) for (let rotation=0; rotation<4; rotation++) {
  const tiles=rescueTrail(zone,rotation);
  assert.deepEqual(tiles, rescueTrail(zone,rotation+4));
  for(const token of ['S','K','H']) assert.equal(tiles.filter(t=>t===token).length,1);
  const seen=new Set([tiles.indexOf('S')]);
  for(const i of seen) {
    for(let j=0;j<16;j++) {
      const adjacent=Math.abs(i%4-j%4)+Math.abs((i>>2)-(j>>2))===1;
      if(adjacent && tiles[j]!=='#' && tiles[j]!=='H')seen.add(j);
    }
  }
  assert.ok(seen.has(tiles.indexOf('K')));
  const h=tiles.indexOf('H');
  assert.ok([...seen].some(i=>Math.abs(i%4-h%4)+Math.abs((i>>2)-(h>>2))===1));
}
console.log('20 rescue routes reachable');
