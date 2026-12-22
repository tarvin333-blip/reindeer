// The preview, placement and resolution paths all read the same rule.
type ObstacleRule = { hp:number; timer?:number; clear:'adjacent'|'floor' };
export const rules = {
  ice: { hp:1, clear:'adjacent' },
  armor: { hp:2, clear:'adjacent' },
  bomb: { hp:1, timer:3, clear:'adjacent' },
  meteor: { hp:1, clear:'floor' }
} as const satisfies Record<string,ObstacleRule>;
export type Obstacle = keyof typeof rules;
export function obstacleStats(type:Obstacle) {
  const {hp,timer}:ObstacleRule=rules[type];
  return {hp,timer};
}
export function remainingHp(type:Obstacle,hp:number,heavy:boolean){
  if(rules[type].clear!=='adjacent') return hp;
  return Math.max(0,hp-(heavy?2:1));
}
export function clearsOnLanding(type:Obstacle,row:number,rows:number){
  return rules[type].clear==='floor' && row===rows-1;
}
