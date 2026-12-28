/**
 * The DEV bot's choices (owner request): nothing is scripted. Every button it can reach gets a weight, then one is drawn
 * by chance, so it prefers what moves the game on, is curious about what it has not tried, and still picks badly sometimes.
 */
export interface BotOption { key: string; label: string }
export interface BotMemory { tries: Record<string, number>; recent: string[]; stay: number; idle?: number }
/** what moves the game on: it never gets boring */
const reward = (t: string): boolean => /claim|winNext|winGoLobby|wake up|try again|awesome/i.test(t);
/** the way out to the Wilds (idle = how many things it has pressed since it was last out there) */
const goesOut = (t: string): boolean => /walkToFacility\('gate'|startExploration\((?!true)|\bexplore\b|\bcontinue\b/i.test(t);

/** buttons that leave the sandbox, touch other players, change the owner's settings or destroy the run */
const NEVER = /delete|sign ?(in|out)|account|cloud|reset|switch|sfw|18\+|\bdev\b|devBadge|raid|live ?duel|random match|create room|\bjoin|upload|publish|write|send|post|stall|marketAct|openMail|openSettings|settingsAct|openAccount|openPvpArena|startPvp|challenge|openRecustomize|customize|heroSelect|openHeroSelect|goClassSelect|enable|sound|music|\bname\b|togglePk|refresh|recover|server|claimNews|\btitle\b/i;
export const allowed = (o: BotOption): boolean => !NEVER.test(`${o.key} ${o.label}`);

export const isClose = (o: BotOption): boolean => /close|back to|✕|^x$|leave|not yet|not now|cancel|keep exploring|◀ ?back|go home|retreat/i.test(o.label) || /close[A-Z]|exploreHome/.test(o.key);

export function weigh(o: BotOption, m: BotMemory): number {
  const t = `${o.label} ${o.key}`;
  let w = 2;
  if (/retreat/i.test(t)) return 0.02;
  if (reward(t)) return 14;
  if (goesOut(t)) return 3 + (m.idle || 0) * 0.4;
  if (/openBag|openQuestLog/i.test(t)) w = 0.7; // only for looking
  else if (/accept|got it|^ok\b|next|fight/i.test(t)) w = 8;
  else if (/upgrade|unlock|lv up|learn|equip|craft|enhance|recruit|buy|cook|eat|rest|sell|harvest|plant/i.test(t)) w = 5;
  if (isClose(o)) w = 0.4 + m.stay * m.stay * 0.12; // the longer on one screen, the more it wants out
  else w /= 1 + (m.tries[o.key] || 0) * 0.35;       // the untried is tempting
  if (m.recent.includes(o.key)) w *= 0.3;
  return w;
}

/** buttons that spend or change something: the bot presses these only when it has decided to, never out of curiosity */
export const SPENDS = /^(upgrade\w*|unlockOrUpgradeFacility|unlockUnit|assignUnitToDeck|equipItem|enhanceGear|salvageGear|craftItem|craftSet|buyShopItem|sellLoot|sellAllLoot|respecSkillsClick|giveBondGift|eatTavernMeal|cookMeal|cookFarmDish|eatCooked|useBagItem|marketAct|openFarm|farmAct)\(/;

export function choose<T extends BotOption>(list: T[], m: BotMemory, rnd: () => number = Math.random): T | undefined {
  const w = list.map(o => allowed(o) && !SPENDS.test(o.key) ? weigh(o, m) : 0);
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if (w[i] > 0 && (r -= w[i]) <= 0) return list[i];
  return undefined;
}

/**
 * Errands: what the bot is out to do right now, taken from the hero's state. It presses only what leads there
 * (`want`, the deed first, the way in last), then leaves. It still slips now and then (see SLIP).
 */
export interface Errand { id: string; say: string; sign: string; want: RegExp[] }
export const SLIP = 0.05;
/** One thing it has decided to buy or raise: what to say, the button that does it, the tile to choose first. */
export interface Plan { say: string; sign: string; btn: string; sel: string }
export interface Needs {
  claim: number; skill?: Plan; gear: string; hp: number; fights: number; loot: number;
  enhance?: Plan; unit?: Plan; build: string; cook: string; visit: string; farm: boolean;
}
const into = (b: string): RegExp => new RegExp(`walkToFacility\\('${b}'`);
export function errands(n: Needs): Errand[] {
  const out: Errand[] = [];
  const add = (id: string, say: string, sign: string, ...want: RegExp[]) => out.push({ id, say, sign, want });
  if (n.claim) add('claim', 'collect quest rewards', `${n.claim}:${n.fights}`, /questAllClick|claim(Quest|Bounty|Daily|Tavern)/, /acceptQuestClick/, /openQuestLog|questTracker/);
  if (n.hp < 0.6) add('rest', 'rest, HP is low', `${n.fights}`, /restAtCabin/, /setCabinSubTab\('hero'/, into('cabin'));
  if (n.skill) add('skills', n.skill.say, n.skill.sign, new RegExp(n.skill.btn), new RegExp(n.skill.sel), /setCabinSubTab\('skills'/, into('cabin'));
  if (n.gear) add('gear', 'put on better gear', n.gear, /equipItem\(/, new RegExp(`selectInv\\('${n.gear}'`), /setInvFilter\('all'/, /setCabinSubTab\('hero'/, into('cabin'));
  if (n.enhance) add('enhance', n.enhance.say, n.enhance.sign, new RegExp(n.enhance.btn), new RegExp(n.enhance.sel), /setCraftSubTab\('enhance'/, into('forge'));
  if (n.unit) add('unit', n.unit.say, n.unit.sign, new RegExp(n.unit.btn), new RegExp(n.unit.sel), /setCraftSubTab\('units'/, into('forge'));
  if (n.build) add('build', `upgrade the ${n.build}`, `${n.build}:${n.fights >> 2}`, new RegExp(`unlockOrUpgradeFacility\\('${n.build}'`), into(n.build));
  if (n.cook) add('cook', 'cook a meal', n.cook, /cookMeal\(|eatCooked|cookFarmDish/, /selectGridItem\('meal'/, /setTavernSubTab\('cook'/, into('tavern'));
  if (n.loot >= 10) add('sell', 'sell monster materials', `${n.loot >> 3}`, /sellAllLoot/, /setShopTab\('sell'/, into('shop'));
  if (n.farm) add('farm', 'work the farm', `${n.fights}`, /openFarm/);
  if (n.visit) add('look', `have a look at the ${n.visit}`, `${n.fights}`, n.visit === 'bag' ? /openBag/ : into(n.visit));
  add('out', 'go out to the Wilds', `${n.fights}`, /startExploration\(false/, /startExploration\(true/, into('gate'));
  return out;
}
/** The next press of an errand. `done` = how often each button was pressed during it: a deed may repeat, a step may not. */
export function errandPick<T extends BotOption>(list: T[], e: Errand, done: Record<string, number>, rnd: () => number = Math.random): { button: T; deed: boolean } | undefined {
  for (let i = 0; i < e.want.length; i++) {
    const deed = i === 0 && e.want.length > 1;
    const hit = list.filter(o => allowed(o) && e.want[i].test(o.key) && (done[o.key] || 0) < (deed ? 3 : 1));
    if (hit.length) return { button: hit[e.id === 'out' && rnd() < 0.7 ? hit.length - 1 : Math.floor(rnd() * hit.length)], deed };
  }
  return undefined;
}

export interface BotSpot { key: string; kind: 'monster' | 'boss' | 'chest' | 'event' | 'landmark' | 'pool' | 'warp' | 'part' | 'explore' | 'gate'; x: number; y: number; d: number }
export function pickSpot(spots: BotSpot[], hp: number, strong: boolean, rnd: () => number = Math.random): BotSpot | undefined {
  const base: Record<BotSpot['kind'], number> = {
    monster: hp > 0.4 ? 5 : 0.6, boss: strong && hp > 0.7 ? 8 : hp > 0.5 ? 0.7 : 0.05, chest: 7, event: 6, landmark: 5, pool: 3, part: 6,
    warp: hp < 0.5 ? 6 : 0.5, explore: 2.5, gate: hp < 0.25 ? 10 : 0.05
  };
  const w = spots.map(s => (base[s.kind] / (1 + s.d / 160)) ** 2); // squared: it mostly takes the sensible one
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < spots.length; i++) if ((r -= w[i]) <= 0) return spots[i];
  return spots[0];
}
