import assert from 'node:assert/strict';
import { QUEST_MAP } from '../src/data/quests';
import { GEAR_SETS } from '../src/data/gearSets';
import { STAGES } from '../src/data/itemsAndStages';
import { stageForDifficulty } from '../src/data/difficulty';
import type { SaveState } from '../src/state/saveStore';

const pair = QUEST_MAP.qf_pair, trio = QUEST_MAP.qf_trio;
assert.equal(pair.chain, trio.chain);
assert.equal(pair.target, 2);
assert.equal(trio.target, 3);
assert.equal(pair.state!({} as SaveState), 0);
for (const id of Object.keys(GEAR_SETS)) {
  const head = 'set_'+id+'_head', outfit = 'set_'+id+'_outfit';
  const state = { classId:'striker', inventory:[head,outfit], equipped:{head,outfit,weapon:'wpn_sword'} } as SaveState;
  assert.equal(pair.state!(state), 2);
  state.equipped.weapon = 'set_'+id+'_wpn_archer';
  assert.equal(trio.state!(state), 2);
  state.equipped.weapon = 'set_'+id+'_wpn_striker';
  assert.equal(trio.state!(state), 3);
  state.equipped.outfit = head;
  assert.equal(trio.state!(state), 2);
}
const mixed = { equipped:{head:'set_queen_head',outfit:'set_snowking_outfit',weapon:'wpn_sword'} } as SaveState;
assert.equal(pair.state!(mixed), 1);

const original = JSON.stringify(STAGES);
for (const stage of STAGES) {
  const hard = stageForDifficulty(stage,'hard'), hell = stageForDifficulty(stage,'hell');
  for (const key of ['hp','atk','atbSpeed','coins','xp'] as const) {
    assert.ok(stage[key] < hard[key] && hard[key] < hell[key], stage.id+' '+key);
  }
  assert.equal(hell.iceDrops, hard.iceDrops + 1);
  assert.equal(hard.iceDrops, stage.iceDrops);
  if (stage.isBoss && [1,2,3,4,5,6,70,71,100].includes(stage.zone))
    console.log(stage.zone, hard.hp, hell.hp, hard.atk, hell.atk, hard.xp, hell.xp);
}
assert.equal(JSON.stringify(STAGES), original);
console.log('Verified', Object.keys(GEAR_SETS).length, 'sets and', STAGES.length, 'stages');
