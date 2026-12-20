import { makeEncounterStage, ZONE_MONSTERS } from './exploreData';
import type { StageDef } from './itemsAndStages';
import type { MonsterHazard } from './monsterHazards';

interface Trial {
  name: string;
  tell: string;
  color: string;
  hazards: MonsterHazard;
}
const trials: Trial[] = [
  {name:'Baker', color:'#ff9970', tell:'Ices the middle, then your tallest stack.',
    hazards:{regular:'ice', moves:[{op:'drop',kind:'ice',aim:'center',n:2},{op:'drop',kind:'ice',aim:'tall',n:1}]}},
  {name:'Howler', color:'#72dfff', tell:'Seals one edge for a turn, then fills low gaps.',
    hazards:{regular:'ice',moves:[{op:'squeeze',where:'edge',turns:1},{op:'drop',kind:'ice',aim:'short',n:2}]}},
  {name:'Winder', color:'#ffd648', tell:'Drops a bomb in the middle, then armor on low stacks.',
    hazards:{regular:'armor',moves:[{op:'drop',kind:'bomb',aim:'center',n:1},{op:'drop',kind:'armor',aim:'short',n:2}]}},
  {name:'Oracle', color:'#e4a5ff', tell:'Curses two blocks, then seals an inner column.',
    hazards:{regular:'ice',moves:[{op:'curse',n:2},{op:'squeeze',where:'random',turns:1}]}},
  {name:'Cinder', color:'#ff6252', tell:'Targets high stacks with bombs, then curses two blocks.',
    hazards:{regular:'bomb',moves:[{op:'drop',kind:'bomb',aim:'tall',n:2},{op:'curse',n:2}]}}
];
const sites:Record<string,[number,number,number]>={
  // Encounter family, local monster index, arena. Neither map RNG nor existing site IDs change.
  oven:[0,0,10], mailbox:[0,0,0], choir:[0,1,9],
  sled:[1,1,1], beacon:[1,0,1], tent:[1,1,10],
  clock:[2,0,8], mushroom:[2,1,18], harp:[2,0,2],
  prism:[3,0,3], winch:[3,1,17], mirror:[3,0,3],
  forge:[4,0,5], crown:[4,1,4], organ:[4,1,4]
};
export function siteTrial(zone:number,seed:number,site:number,kind:string):StageDef {
  const [family,index,scene]=sites[kind];
  const trial=trials[family];
  const stage=makeEncounterStage(zone,true,ZONE_MONSTERS[zone][index]);
  stage.boss=trial.name;
  stage.siteScene=zone<=5 ? scene : undefined;
  stage.trial={seed,site,color:trial.color,hazards:trial.hazards,tell:trial.tell};
  // One signature cast between attacks. Scale the values once at battle entry.
  stage.intents=[
    {type:'attack',label:'Guard Strike',value:stage.atk},
    {type:'hazard',label:'Trial Sigil',value:1},
    {type:'heavy',label:'Last Word',value:Math.round(stage.atk*1.3)}
  ];
  return stage;
}
