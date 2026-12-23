/**
 * LIVE FRIEND DUEL (PATCH 65): two real players, each on their own board, linked by a room code.
 * - Each player OWNS their HP. Damage I deal to the opponent's mirror (battle.bossHp) is measured
 *   every frame and sent as 'hit' packets; the opponent applies it with their own shield/armor.
 * - Every second each side reports 'st' {hp, max, got}; `got` = total damage received from me, so
 *   the mirror = their hp minus whatever I sent that they have not applied yet.
 * - Freezing the opponent sends 'frz' (their strikes are held up to 3 s). KO → 'dead', leaving → 'quit'.
 * - Friendly match: no ELO change. Overtime after 60 s (+8% damage taken per 10 s) so stalling never wins.
 */
import { clearQueueIfMine, createDuelRoom, findRandomDuel, joinDuelRoom, postToQueue, type DuelLink, type DuelMsg } from '../online/duelLink';
import { buildLocalPlayerProfile, pvpProfileToStageDef, type PvpHeroProfile } from '../online/pvpTypes';
import { battle, spawnFloat, spawnTurnEnemyObstacles, triggerAppShake } from './physics';
import { receiveDuelHit } from './combat';
import { cleanProfile } from '../online/pvpService';
import { showToast } from '../ui/screenManager';

export const duel = {
  active: false,
  link: null as DuelLink | null,
  opp: null as PvpHeroProfile | null,
  sentTotal: 0,
  pendingOut: 0,
  gotTotal: 0,
  lastBossHp: 0,
  outT: 0,
  stT: 0,
  lastRecv: 0,
  junkCD: 0,
  frozenSent: false,
  over: false
};

type Starter = (opp: PvpHeroProfile) => void;
type Ender = (won: boolean, reason: string) => void;
let starter: Starter | null = null;
let ender: Ender | null = null;
let lobbyListener: ((state: DuelLobbyState) => void) | null = null;

export interface DuelLobbyState {
  status: 'idle' | 'creating' | 'waiting' | 'searching' | 'joining' | 'starting' | 'error';
  code?: string;
  error?: string;
}
let lobbyState: DuelLobbyState = { status: 'idle' };
function setLobby(s: DuelLobbyState): void {
  lobbyState = s;
  lobbyListener?.(s);
}
export function getDuelLobbyState(): DuelLobbyState {
  return lobbyState;
}
export function onDuelLobbyChange(fn: (s: DuelLobbyState) => void): void {
  lobbyListener = fn;
}
/** battleController registers how a duel battle starts and ends (avoids an import cycle). */
export function registerDuelHooks(start: Starter, end: Ender): void {
  starter = start;
  ender = end;
}

/** HP pool both sides use in a live duel: the same formula as a PvP avatar (so strikes are tuned right). */
export function duelHpPool(p: PvpHeroProfile = buildLocalPlayerProfile()): number {
  return pvpProfileToStageDef(p).hp;
}

function resetCounters(): void {
  duel.sentTotal = 0;
  duel.pendingOut = 0;
  duel.gotTotal = 0;
  duel.lastBossHp = 0;
  duel.outT = 0;
  duel.stT = 0;
  duel.junkCD = 4;
  duel.frozenSent = false;
  duel.over = false;
  duel.lastRecv = performance.now();
}

const handlers = {
  onOpponent: (raw: PvpHeroProfile) => {
    const p = cleanProfile(raw, String(raw?.id));
    if (duel.active || !p) return;
    duel.opp = p;
    duel.active = true;
    stopQueueTimer();
    if (duel.link?.role === 'host') void clearQueueIfMine(duel.link.code);
    resetCounters();
    setLobby({ status: 'starting', code: duel.link?.code });
    showToast(`⚔️ ${p.name} is here! Duel starts!`);
    starter?.(p);
  },
  onMsg: (m: DuelMsg) => onDuelMsg(m),
  onError: (msg: string) => {
    if (duel.active && !duel.over) {
      showToast(`⚠️ ${msg}`);
    } else {
      setLobby({ status: 'error', code: lobbyState.code, error: msg });
    }
  }
};

export async function hostLiveDuel(): Promise<void> {
  cancelLiveDuel();
  setLobby({ status: 'creating' });
  try {
    duel.link = await createDuelRoom(buildLocalPlayerProfile(), handlers);
    setLobby({ status: 'waiting', code: duel.link.code });
  } catch (e) {
    setLobby({ status: 'error', error: (e as Error).message });
  }
}

/** PK in the Wilds (PATCH 212): the same live duel, but it starts and ends on the map. back(won) puts the hero there again. */
export const wildsDuel = { back: null as ((won: boolean | null) => void) | null, won: null as boolean | null };
export const duelStarted = (): boolean => duel.active;
export const waitingIn = (code: string): boolean => duel.link?.code === code;
export async function hostWildsDuel(back: (won: boolean | null) => void): Promise<string | null> {
  await hostLiveDuel();
  if (!duel.link) return null;
  wildsDuel.back = back; wildsDuel.won = null;
  return (duel.link as DuelLink).code;
}
export async function joinWildsDuel(code: string, back: (won: boolean | null) => void): Promise<boolean> {
  await joinLiveDuel(code);
  if (!duel.link) return false;
  if (!duel.active) { wildsDuel.back = back; wildsDuel.won = null; }
  return true;
}
/** Called when a duel's result screen closes. True = the hero went back to the map. */
export function returnToWilds(): boolean {
  const { back, won } = wildsDuel;
  wildsDuel.back = null; wildsDuel.won = null;
  back?.(won);
  return !!back;
}

/** Random match: join whoever is waiting in the queue, or wait there yourself (refreshing the slot). */
let queueTimer = 0;
function stopQueueTimer(): void {
  if (queueTimer) window.clearInterval(queueTimer);
  queueTimer = 0;
}
export async function randomLiveDuel(): Promise<void> {
  cancelLiveDuel();
  setLobby({ status: 'searching' });
  try {
    const me = buildLocalPlayerProfile();
    const { link, hosting } = await findRandomDuel(me, handlers);
    duel.link = link;
    if (hosting && !duel.active) {
      setLobby({ status: 'searching', code: link.code });
      queueTimer = window.setInterval(() => {
        if (duel.active || !duel.link) { stopQueueTimer(); return; }
        void postToQueue(link.code, me.id);
      }, 15000);
    }
  } catch (e) {
    setLobby({ status: 'error', error: (e as Error).message });
  }
}

export async function joinLiveDuel(code: string): Promise<void> {
  cancelLiveDuel();
  setLobby({ status: 'joining', code });
  try {
    duel.link = await joinDuelRoom(code, buildLocalPlayerProfile(), handlers);
    setLobby({ status: 'joining', code: duel.link.code });
  } catch (e) {
    setLobby({ status: 'error', error: (e as Error).message });
  }
}

/** Close the room (waiting screen cancel, or after a match). */
export function cancelLiveDuel(): void {
  stopQueueTimer();
  if (duel.link && duel.link.role === 'host') void clearQueueIfMine(duel.link.code);
  if (duel.link) duel.link.close(duel.link.role === 'host');
  if (!duel.active) wildsDuel.back = null; // called off before it began
  duel.link = null;
  duel.active = false;
  duel.opp = null;
  battle.liveDuel = false;
  setLobby({ status: 'idle' });
}

/** Called by battleController right after the battle state is initialised. */
export function onDuelBattleInit(): void {
  duel.lastBossHp = battle.bossHp;
  duel.lastRecv = performance.now();
}

function overtimeMult(): number {
  const secs = (performance.now() - battle.pvpStartT) / 1000;
  return secs > 60 ? 1 + Math.floor((secs - 60) / 10) * 0.08 : 1;
}

function onDuelMsg(m: DuelMsg): void {
  if (!duel.active || duel.over) return;
  duel.lastRecv = performance.now();
  const who = duel.opp?.name || 'Rival';
  if (m.k === 'hit') {
    const d = Math.max(0, Number(m.d) || 0);
    if (!d || !battle.active) return;
    duel.gotTotal += d;
    const ot = overtimeMult();
    void receiveDuelHit(d, ot, who);
    // their strikes push junk onto my board, at most once every 5 s
    if (duel.junkCD <= 0 && battle.phase === 'PUZZLE') {
      duel.junkCD = 5;
      spawnTurnEnemyObstacles(battle.stageId, false);
    }
  } else if (m.k === 'st') {
    const max = Number(m.max) || battle.bossMaxHp;
    const hp = Number(m.hp);
    const got = Number(m.got) || 0;
    if (!isFinite(hp)) return;
    battle.bossMaxHp = max;
    const inflight = Math.max(0, duel.sentTotal + duel.pendingOut - got);
    battle.bossHp = Math.max(1, Math.min(max, Math.round(hp - inflight)));
    duel.lastBossHp = battle.bossHp;
  } else if (m.k === 'frz') {
    const s = Math.min(3, Math.max(0, Number(m.s) || 0));
    if (s > 0) {
      battle.duelFrozenT = Math.max(battle.duelFrozenT, s);
      spawnFloat(`❄ FROZEN ${s.toFixed(1)}s`, false, 'dmg-shield');
      triggerAppShake(false);
    }
  } else if (m.k === 'dead') {
    finish(true, `${who} is knocked out!`);
  } else if (m.k === 'quit') {
    finish(true, `${who} left the duel.`);
  }
}

function finish(won: boolean, reason: string): void {
  if (duel.over) return;
  duel.over = true;
  battle.bossHp = won ? 0 : battle.bossHp;
  ender?.(won, reason);
}

/** I was knocked out (HP 0 or the blocks overflowed): tell the opponent. */
export function duelReportLose(): void {
  if (!duel.active || duel.over) return;
  duel.over = true;
  duel.link?.send({ k: 'dead' });
}

/** I left mid-fight. */
export function duelReportQuit(): void {
  if (duel.active && !duel.over) duel.link?.send({ k: 'quit' });
  duel.over = true;
}

/** Runs every frame from tickBattle while battle.liveDuel. */
export function tickDuel(dt: number): void {
  if (!duel.active || duel.over || !battle.active || !duel.link) return;
  if (duel.junkCD > 0) duel.junkCD -= dt;
  if (battle.duelFrozenT > 0) battle.duelFrozenT = Math.max(0, battle.duelFrozenT - dt);

  // damage dealt to the mirror since last frame (strikes, auto skills, ULT, thorns ...)
  const d = duel.lastBossHp - battle.bossHp;
  if (d > 0) duel.pendingOut += d;
  duel.lastBossHp = battle.bossHp;

  duel.outT -= dt;
  if (duel.pendingOut >= 1 && duel.outT <= 0) {
    const amt = Math.round(duel.pendingOut);
    duel.link.send({ k: 'hit', d: amt });
    duel.sentTotal += amt;
    duel.pendingOut = 0;
    duel.outT = 0.12;
  }

  // my freezes hold the opponent's strikes (half the time, max 3 s)
  if (battle.bossFreezeTimer > 0 && !duel.frozenSent) {
    duel.frozenSent = true;
    duel.link.send({ k: 'frz', s: Math.round(Math.min(3, battle.bossFreezeTimer * 0.5) * 10) / 10 });
  } else if (battle.bossFreezeTimer <= 0) {
    duel.frozenSent = false;
  }

  duel.stT -= dt;
  if (duel.stT <= 0) {
    duel.stT = 1;
    duel.link.send({ k: 'st', hp: Math.round(battle.playerHp), max: battle.playerMaxHp, got: duel.gotTotal });
  }

  if (performance.now() - duel.lastRecv > 15000) finish(true, `${duel.opp?.name || 'Rival'} lost connection.`);
}
