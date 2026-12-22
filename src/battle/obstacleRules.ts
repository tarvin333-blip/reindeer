// The preview, placement and resolution paths all read the same rule.
type ObstacleRule = { hp:number; timer?:number; clear:'adjacent'|'floor'|'color' };
export const rules = {
  ice: { hp:1, clear:'adjacent' },
  armor: { hp:2, clear:'adjacent' },
  bomb: { hp:1, timer:3, clear:'adjacent' },
  meteor: { hp:1, clear:'floor' },
  // PATCH 178: a mould only cracks from a blast of its own colour (or a NOVA); a vine root creeps every enemy turn
  mould: { hp:1, clear:'color' },
  vineroot: { hp:1, timer:1, clear:'adjacent' },
  vine: { hp:1, clear:'adjacent' },
  // PATCH 189, one trick per boss: a snowball gains a hit point every enemy turn; gears only break once every
  // gear on the board is loose; an ingot is soft until its timer ends, then cools to 2 hits; a lantern heals the enemy
  snowball: { hp:1, timer:1, clear:'adjacent' },
  gear: { hp:2, clear:'adjacent' },
  ingot: { hp:1, timer:3, clear:'adjacent' },
  lantern: { hp:1, timer:1, clear:'adjacent' }
} as const satisfies Record<string,ObstacleRule>;
export type Obstacle = keyof typeof rules;
export const SNOWBALL_MAX = 3;
/** Share of max HP a lantern gives its owner each enemy turn. */
export const LANTERN_HEAL = 0.015;
/** Junk a cleanse removes (armour, gears and cooled ingots are too solid). */
export function cleansable(type?:Obstacle){
  return type!==undefined && type!=='armor' && type!=='gear' && type!=='ingot' && type!=='meteor';
}
/** What one enemy turn does to a block (bombs, vines and lantern healing are handled on the board). */
export function age(cell:{enemyType?:Obstacle;hp?:number;timer?:number}){
  const {enemyType:t,timer=0,hp=1}=cell;
  if(t==='snowball'){ if(timer>0) cell.timer=timer-1; else cell.hp=Math.min(SNOWBALL_MAX,hp+1); }
  if(t==='gear') cell.hp=2;
  if(t==='ingot' && timer>0){ cell.timer=timer-1; if(cell.timer===0) cell.hp=2; }
}
export function obstacleStats(type:Obstacle) {
  const {hp,timer}:ObstacleRule=rules[type];
  return {hp,timer};
}
/** blast = colour of the detonating cluster (undefined for a NOVA); own = the mould's colour. */
export function remainingHp(type:Obstacle,hp:number,heavy:boolean,blast?:string,own?:string){
  if(rules[type].clear==='color') return blast===undefined || blast===own ? 0 : hp;
  if(rules[type].clear!=='adjacent') return hp;
  if(type==='gear') return Math.min(hp,1);
  return Math.max(0,hp-(heavy?2:1));
}
export function clearsOnLanding(type:Obstacle,row:number,rows:number){
  return rules[type].clear==='floor' && row===rows-1;
}
