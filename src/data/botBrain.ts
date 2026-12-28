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

export function choose<T extends BotOption>(list: T[], m: BotMemory, rnd: () => number = Math.random): T | undefined {
  const w = list.map(o => allowed(o) ? weigh(o, m) : 0);
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if (w[i] > 0 && (r -= w[i]) <= 0) return list[i];
  return undefined;
}

export interface BotSpot { key: string; kind: 'monster' | 'boss' | 'chest' | 'event' | 'landmark' | 'pool' | 'warp' | 'part' | 'explore' | 'gate'; x: number; y: number; d: number }
export function pickSpot(spots: BotSpot[], hp: number, strong: boolean, rnd: () => number = Math.random): BotSpot | undefined {
  const base: Record<BotSpot['kind'], number> = {
    monster: hp > 0.4 ? 5 : 0.6, boss: strong && hp > 0.7 ? 8 : hp > 0.5 ? 0.7 : 0.05, chest: 7, event: 6, landmark: 5, pool: 3, part: 6,
    warp: hp < 0.5 ? 6 : 0.5, explore: 2.5, gate: hp < 0.25 ? 10 : 0.05
  };
  const w = spots.map(s => base[s.kind] / (1 + s.d / 160));
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < spots.length; i++) if ((r -= w[i]) <= 0) return spots[i];
  return spots[0];
}
