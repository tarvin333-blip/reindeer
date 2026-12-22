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
  vine: { hp:1, clear:'adjacent' }
} as const satisfies Record<string,ObstacleRule>;
export type Obstacle = keyof typeof rules;
export function obstacleStats(type:Obstacle) {
  const {hp,timer}:ObstacleRule=rules[type];
  return {hp,timer};
}
/** blast = colour of the detonating cluster (undefined for a NOVA); own = the mould's colour. */
export function remainingHp(type:Obstacle,hp:number,heavy:boolean,blast?:string,own?:string){
  if(rules[type].clear==='color') return blast===undefined || blast===own ? 0 : hp;
  if(rules[type].clear!=='adjacent') return hp;
  return Math.max(0,hp-(heavy?2:1));
}
export function clearsOnLanding(type:Obstacle,row:number,rows:number){
  return rules[type].clear==='floor' && row===rows-1;
}
