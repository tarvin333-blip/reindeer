import assert from 'node:assert/strict';
import {save} from '../src/state/saveStore';
import {activeValue,availableSkillPoints,fixSkillTreeSave,mainBranch,SKILLS,skillLimit,upgradeSkill,upgradeUlt,ULT_UPGRADABLE,respecSkills} from '../src/data/skills';
import {counterPower,passiveRanks,thornPower} from '../src/data/skillTiers';
import {fixFarm,newFarm} from '../src/data/farm';
import {QUESTS} from '../src/data/quests';
for(const cls of Object.keys(SKILLS) as (keyof typeof SKILLS)[]){
 const defs=SKILLS[cls];
 Object.assign(save,{level:80,questSp:3,classId:cls,skills:{},bossCores:10,ultLv:{}});
 for(const b of [0,1]){
  respecSkills();
  const first=defs.find(d=>d.branch===b)!;
  for(let i=0;i<3;i++)assert.ok(upgradeSkill(first.id));
  assert.equal(mainBranch(),b);
  const side=defs.find(d=>d.branch!==b)!;
  assert.ok(upgradeSkill(side.id)&&upgradeSkill(side.id));
  assert.ok(!upgradeSkill(side.id));
  assert.equal(skillLimit(side),2);
 }
 for(const d of defs){
  const v=(lv:number)=>d.kind==='active'?activeValue(d,lv):passiveRanks(lv);
  assert.ok(v(3)-v(2)>v(2)-v(1) && v(5)-v(4)>v(4)-v(3),d.id);
 }
 save.skills=Object.fromEntries(defs.map(d=>[d.id,5]));
 assert.ok(fixSkillTreeSave());
 assert.equal(availableSkillPoints(),83-28-6);
 assert.ok(!fixSkillTreeSave());
 assert.equal(save.questSp,3);
 assert.equal(ULT_UPGRADABLE[cls].length,5);
 for(let i=0;i<4;i++)assert.ok(upgradeUlt());
 assert.equal(save.bossCores,0);
 assert.ok(!upgradeUlt());
}
assert.equal(QUESTS.filter(q=>q.reward.sp).length,8);
assert.equal(counterPower(100,60,0,230),0);
assert.ok(counterPower(100,60,40,230)>counterPower(100,60,10,230));
assert.equal(counterPower(100,60,60,230),counterPower(100,60,999,230));
assert.ok(thornPower(80,60,46)>thornPower(80,0,46));
const f=newFarm(); f.build.house!.flipped=true;
assert.deepEqual(fixFarm(JSON.parse(JSON.stringify(f))).build,f.build);
console.log('6 classes, 48 skills, legacy refunds, cores, farm and Vanguard OK');
