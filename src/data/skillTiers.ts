// Keep the first two ranks affordable. Mastery is a choice, never a second currency.
export function tier(lv:number){ return lv>=5 ? 2 : lv>=3 ? 1 : 0; }
export function passiveRanks(lv:number){return [0,1,2,3.25,4.25,5.75][lv] ?? 0;}
export function thornPower(hit:number,def:number,pct:number){
  return hit>0 ? (hit+def)*pct/100 : 0;
}
export function counterPower(atk:number,def:number,absorbed:number,pct:number){
  return absorbed>0 ? (atk+def*.6+Math.min(absorbed,def)*.5)*pct/100 : 0;
}
