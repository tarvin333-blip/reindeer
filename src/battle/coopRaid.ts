/**
 * TWO-PLAYER BOSS RAID (PATCH 231): both heroes play their own board against the SAME boss.
 * - Each side counts the net damage it dealt (`mine`) and repeats that total in every status message; the boss
 *   HP is max - mine - theirs on both phones. Totals instead of single hits: a lost or late message heals itself.
 * - One clear of HELP_MIN+ blocks sends help by colour (data/raid.ts). BLUE slows the boss for both.
 * - HP 0 or a full board = DOWN, not lost: the partner wakes you by breaking blocks. Both down = defeat.
 * - TEAM LOCK and DUO FINISH (PATCH 273): see below. The host keeps the clock of the lock and calls its result.
 * - The boss attacks each player on their own clock. Partner leaves: fight on alone, the boss is weakened once.
 * Rooms and transport are those of the live duel (duelLink.ts), marked `raid` so the two never mix.
 */
import { keepLight } from './classPower';
import { clearQueueIfMine, createDuelRoom, findRandomDuel, joinDuelRoom, postToQueue, type DuelLink, type DuelMsg, type RaidPick } from '../online/duelLink';
import { buildLocalPlayerProfile, type PvpHeroProfile } from '../online/pvpTypes';
import { cleanProfile } from '../online/pvpService';
import { normalizeDifficulty, type Difficulty } from '../data/difficulty';
import { DUO, HELP, HELP_MIN, LOCK, lockNeed, type HelpColor, helpAmount, isHelpColor, raidZone, RALLY_MULT, sharedHp, WAKE_HP, wakeNeed } from '../data/raid';
import { SFX } from '../audio/sfx';
import { spawnCombatVfx } from '../graphics/combatVfx';
import { drawBattleHero } from '../graphics/heroSprites';
import { anchorOf, burst, gather } from '../graphics/pixelParticles';
import { PAL } from '../graphics/pixelArtFx';
import { bumpQuest } from '../state/questState';
import { showToast } from '../ui/screenManager';
import { getUnitById, getUnitColorGroup } from '../data/units';
import { battle, COLS, getDeckUnitId, notifyHudUpdate, phys, ROWS, spawnFloat, triggerAppShake } from './physics';

export const raid = {
  active: false,
  link: null as DuelLink | null,
  mate: null as PvpHeroProfile | null,
  zone: 1,
  diff: 'normal' as Difficulty,
  mine: 0, theirs: 0, lastHp: 0,
  seq: 0, mateSeq: 0, sendT: 0, beatT: 0, dirty: false,
  lastRecv: 0, lastTick: 0,
  falls: 0, wakeGot: 0,
  mateDown: false, mateFalls: 0, wake: 0,
  mateHp: 1, mateMax: 1,
  gone: false, left: false,
  over: false, ending: '' as '' | 'win' | 'lose', why: '', endT: 0,
  rallyT: 0, helps: 0, rescues: 0,
  lock: null as Lock | null, lockIn: LOCK.first, lockId: 0, myUlt: 0, mateUlt: 0, locks: 0, duos: 0,
  /** seconds the boss is stunned by a broken lock; battleController moves them into its own stun clock */
  stun: 0
};
/** one TEAM LOCK: my colour and count, the partner's count as they report it */
interface Lock { id: number; color: HelpColor; need: number; got: number; mateNeed: number; mateGot: number; t: number }

/* ---------------- Lobby: rooms and partner search ---------------- */
export interface RaidLobbyState {
  status: 'idle' | 'creating' | 'waiting' | 'searching' | 'joining' | 'starting' | 'error';
  code?: string;
  error?: string;
}
let lobby: RaidLobbyState = { status: 'idle' };
let onLobby: (() => void) | null = null;
export const raidLobby = (): RaidLobbyState => lobby;
export const onRaidLobbyChange = (fn: () => void): void => { onLobby = fn; };
function setLobby(s: RaidLobbyState): void { lobby = s; onLobby?.(); }

let starter: (() => void) | null = null;
let ender: ((won: boolean, why: string) => void) | null = null;
/** battleController registers how a raid starts and ends (avoids an import cycle). */
export function registerRaidHooks(start: () => void, end: (won: boolean, why: string) => void): void { starter = start; ender = end; }

let queueTimer = 0, ticket = 0;
function stopQueue(): void { if (queueTimer) window.clearInterval(queueTimer); queueTimer = 0; }

const handlers = {
  onOpponent: (raw: PvpHeroProfile, pick?: RaidPick) => {
    const p = cleanProfile(raw, String(raw?.id));
    if (raid.active || !p) return;
    Object.assign(raid, {
      active: true, mate: p, zone: raidZone(pick?.zone), diff: normalizeDifficulty(pick?.diff),
      mine: 0, theirs: 0, lastHp: 0, seq: 0, mateSeq: 0, sendT: 0, beatT: 0, dirty: true,
      lastRecv: performance.now(), lastTick: 0, falls: 0, wakeGot: 0, mateDown: false, mateFalls: 0, wake: 0,
      mateHp: 1, mateMax: 1, gone: false, left: false, over: false, ending: '', why: '', endT: 0, rallyT: 0, helps: 0, rescues: 0,
      lock: null, lockIn: LOCK.first, lockId: 0, myUlt: 0, mateUlt: 0, locks: 0, duos: 0, stun: 0
    });
    stopQueue();
    if (raid.link?.role === 'host') void clearQueueIfMine(raid.link.code, true);
    setLobby({ status: 'starting' });
    showToast(`🤝 ${p.name} joined your raid!`);
    starter?.();
  },
  onMsg: (m: DuelMsg) => onMsg(m),
  onError: (msg: string) => {
    if (raid.active) { if (!raid.over) showToast(`⚠️ ${msg}`); }
    else setLobby({ status: 'error', error: msg });
  }
};

/** Runs one lobby action; a CANCEL (or a second tap) while the server answers closes the late room again. */
async function enter(first: RaidLobbyState, open: () => Promise<{ link: DuelLink; then: RaidLobbyState }>): Promise<void> {
  cancelRaid();
  const mine = ++ticket;
  setLobby(first);
  try {
    const { link, then } = await open();
    if (mine !== ticket) { link.close(link.role === 'host'); return; }
    raid.link = link;
    if (!raid.active) setLobby(then);
  } catch (e) {
    if (mine === ticket) setLobby({ status: 'error', error: (e as Error).message });
  }
}
export function hostRaid(zone: number, diff: Difficulty): Promise<void> {
  return enter({ status: 'creating' }, async () => {
    const link = await createDuelRoom(buildLocalPlayerProfile(), handlers, { zone, diff });
    return { link, then: { status: 'waiting', code: link.code } };
  });
}
export function joinRaid(code: string): Promise<void> {
  return enter({ status: 'joining', code }, async () => {
    const link = await joinDuelRoom(code, buildLocalPlayerProfile(), handlers, true);
    return { link, then: { status: 'joining', code: link.code } };
  });
}
export function randomRaid(zone: number, diff: Difficulty): Promise<void> {
  return enter({ status: 'searching' }, async () => {
    const me = buildLocalPlayerProfile(), { link, hosting } = await findRandomDuel(me, handlers, { zone, diff });
    if (hosting) {
      const mine = ticket;
      stopQueue();
      queueTimer = window.setInterval(() => {
        if (raid.active || mine !== ticket) stopQueue();
        else void postToQueue(link.code, me.id, true);
      }, 15000);
    }
    return { link, then: { status: hosting ? 'searching' : 'joining' } };
  });
}
/** Close the room: CANCEL while waiting, or the raid's result screen was closed. */
export function cancelRaid(): void {
  ticket++;
  stopQueue();
  const l = raid.link;
  if (l?.role === 'host') void clearQueueIfMine(l.code, true);
  l?.close(l.role === 'host');
  raid.link = null; raid.mate = null; raid.active = false;
  battle.raid = battle.raidDown = false;
  showParts(false);
  setLobby({ status: 'idle' });
}

/* ---------------- The fight ---------------- */
export const raidAtkMult = (): number => (battle.raid && raid.rallyT > 0 ? RALLY_MULT : 1);
const mateName = (): string => raid.mate?.name || 'Partner';

export function onRaidBattleInit(): void {
  battle.raidDown = false;
  battle.bossHp = raid.lastHp = sharedHp(battle.bossMaxHp, raid.mine, raid.theirs);
  raid.lastRecv = performance.now();
  raid.lastTick = 0;
  showParts(true);
  paintBar();
}

/** The hero cannot fight on (HP 0 or the board is full). */
export function raidFall(why: string): void {
  if (raid.over || battle.raidDown) return;
  battle.raidDown = true;
  battle.playerHp = 0;
  raid.falls++;
  raid.wakeGot = 0;
  raid.dirty = true;
  raid.why = why;
  // wake up to a board with room again
  for (let r = 0; r < ROWS - 3; r++) for (let c = 0; c < COLS; c++) phys.grid[r][c] = null;
  phys.lockedCols.fill(0);
  phys.isDown = false;
  SFX.hurtHeavy();
  triggerAppShake(true);
  if (raid.mateDown) end('lose', 'You both fell.');
  else if (raid.gone) end('lose', why);
  notifyHudUpdate();
}
function wakeUp(): void {
  battle.raidDown = false;
  battle.playerHp = Math.round(battle.playerMaxHp * WAKE_HP);
  battle.playerStage = 1;
  battle.playerShield = Math.max(battle.playerShield, Math.round(battle.playerMaxHp * 0.12));
  battle.bossAtb = 0; // one breath before the next blow
  raid.dirty = true;
  SFX.heal();
  spawnCombatVfx('hero', 'heal', 900);
  showToast(`🤝 ${mateName()} woke you up!`);
  notifyHudUpdate();
}

/** At 30% HP the boss braces itself, whoever brought it there. */
function brace(): void {
  if (battle.bossEnraged || battle.bossHp <= 0 || battle.bossHp > battle.bossMaxHp * 0.3) return;
  battle.bossEnraged = true;
  battle.bossShield += Math.round(battle.bossMaxHp * 0.1);
  battle.bossSpd = Math.min(32, Math.round(battle.bossSpd * 12.4) / 10);
  SFX.bossEnrage();
}

/** Called for every clear on my board. */
export function raidBlocks(group: string, count: number): void {
  if (!battle.raid || raid.over || battle.raidDown || !isHelpColor(group)) return;
  const lk = raid.lock;
  if (lk && lk.color === group && lk.got < lk.need) {
    lk.got = Math.min(lk.need, lk.got + count);
    raid.dirty = true;
    if (lk.got >= lk.need) { SFX.shield(); spawnFloat('YOUR SIDE IS OPEN!', false, 'dmg-heal skill-name'); }
  }
  if (raid.mateDown && !raid.gone) {
    const need = wakeNeed(raid.mateFalls);
    if (raid.wake < need) {
      raid.wake = Math.min(need, raid.wake + count);
      raid.dirty = true;
      if (raid.wake >= need) {
        raid.rescues++;
        bumpQuest('raid_wake');
        SFX.heal();
        spawnFloat(`${mateName()} IS UP!`, false, 'dmg-heal skill-name');
      }
    }
  }
  if (count < HELP_MIN) return;
  if (group === 'frost') slowBoss(count);
  if (raid.gone || (raid.mateDown && group !== 'frost')) return;
  raid.link?.send({ k: 'help', c: group, n: count });
  raid.helps++;
  bumpQuest('raid_help');
  const h = HELP[group];
  spawnFloat(`${h.icon} ${h.name} → ${mateName()}`, false, `skill-name ${group === 'crimson' ? 'dmg-crit' : group === 'emerald' ? 'dmg-heal' : 'dmg-shield'}`);
  const to = document.getElementById('bMateCanvas');
  if (to) { to.classList.remove('gift'); void to.offsetWidth; to.classList.add('gift'); }
}
/* ---------------- TEAM LOCK and DUO FINISH (PATCH 273) ---------------- */
let blow: ((mult: number, how: 'lock' | 'duo') => void) | null = null, smash: ((share: number) => void) | null = null;
/** combat.ts lends the blows (it imports this file, so this file must not import it). */
export function registerRaidBlows(b: typeof blow, s: typeof smash): void { blow = b; smash = s; }

/** The boss braces: my colour is the one I have most of, and the next piece is its Crash Orb. */
function startLock(id: number): void {
  if (id <= raid.lockId && raid.lockId) return;
  raid.lockId = id;
  if (battle.raidDown || !battle.active) return;
  const n = new Map<HelpColor, number>(), slot = new Map<HelpColor, number>();
  const count = (s: number, k: number): void => {
    const g = getUnitColorGroup(getUnitById(getDeckUnitId(s)));
    if (!isHelpColor(g)) return;
    n.set(g, (n.get(g) || 0) + k); slot.set(g, s);
  };
  for (let s = 0; s < 5; s++) count(s, 0);
  for (const row of phys.grid) for (const c of row) if (c && c.kind === 'unit' && c.slotIdx !== undefined && !c.cursed) count(c.slotIdx, 1);
  const [color, have] = [...n].sort((a, b) => b[1] - a[1])[0] ?? ['crimson', 0];
  raid.lock = { id, color, need: lockNeed(have), got: 0, mateNeed: 0, mateGot: 0, t: LOCK.time };
  phys.nxtPiece = { kind: 'crash', slotIdx: slot.get(color) ?? 0 };
  raid.dirty = true;
  SFX.windup();
  triggerAppShake(false);
  spawnFloat('TEAM LOCK!', true, 'dmg-crit skill-name');
  showToast(`🔒 Break ${raid.lock.need} ${HELP[color].color} blocks! ${mateName()} breaks theirs`);
  notifyHudUpdate();
}
function endLock(id: number, ok: boolean): void {
  if (raid.lock?.id !== id) return;
  raid.lock = null;
  if (battle.raidDown || !battle.active || battle.bossHp <= 0) return;
  if (ok) {
    raid.locks++;
    bumpQuest('raid_lock');
    showToast('🔓 Lock broken! The boss is stunned!');
    blow?.(LOCK.blow, 'lock');
  } else {
    showToast('🔒 The lock held. The boss strikes you both!');
    smash?.(LOCK.smash);
  }
}
/** The host's clock: a new lock now and then, never while somebody is down or gone. */
function tickLock(dt: number): void {
  const lk = raid.lock, quiet = battle.phase === 'CUTIN';
  if (raid.gone || raid.mateDown || battle.raidDown) { // nobody can win it now: it falls away without a blow
    raid.lock = null;
    raid.lockIn = Math.max(raid.lockIn, 12);
    return;
  }
  const host = raid.link?.role === 'host';
  if (!lk) {
    if (!host || quiet) return;
    raid.lockIn -= dt;
    if (raid.lockIn > 0 || battle.bossHp < battle.bossMaxHp * 0.06) return;
    raid.lockIn = LOCK.every;
    const id = raid.lockId + 1;
    raid.link?.send({ k: 'lock', id });
    startLock(id);
    return;
  }
  lk.t -= dt;
  const ok = lk.got >= lk.need && lk.mateNeed > 0 && lk.mateGot >= lk.mateNeed;
  if (host && (ok || lk.t < -1)) { // one second of grace for the partner's last message
    raid.link?.send({ k: 'open', id: lk.id, ok: ok ? 1 : 0 });
    endLock(lk.id, ok);
  } else if (lk.t < -6) raid.lock = null; // the host's word got lost: no harm done
}
/** My ULT is out (combat.ts). Two ULTs close together end in one more blow from both heroes, counted on each phone. */
export function raidUlt(): void {
  if (!battle.raid || raid.over || raid.gone) return;
  raid.link?.send({ k: 'ult' });
  if (raid.mateUlt > 0) duo();
  else { raid.myUlt = DUO.window; showToast(`🤝 If ${mateName()} answers with an ULT now: DUO FINISH!`); }
}
function duo(): void {
  raid.myUlt = raid.mateUlt = 0;
  raid.duos++;
  bumpQuest('raid_duo');
  const ctr = battle.skillCtr;
  window.setTimeout(() => {
    if (!battle.active || battle.skillCtr !== ctr || battle.raidDown || battle.bossHp <= 0) return;
    mateMove('strike');
    blow?.(DUO.blow, 'duo');
  }, 2600); // after the ULT's own picture
}
/** What the bar under the plates says while a lock or an ULT window is open. */
function news(): { name: string; txt: string; fill: number; cls: string } | null {
  const lk = raid.lock;
  if (lk) {
    const s = Math.max(0, Math.ceil(lk.t)), mate = lk.mateNeed ? `${lk.mateGot}/${lk.mateNeed}` : '...';
    return { name: `🔒 ${s}s`, txt: `${lk.got >= lk.need ? 'OPEN!' : `${HELP[lk.color].color} ${lk.got}/${lk.need}`} · ${mateName()} ${lk.mateNeed && lk.mateGot >= lk.mateNeed ? 'OPEN!' : mate}`, fill: lk.got / lk.need, cls: ` lock h-${lk.color}` };
  }
  if (raid.mateUlt > 0) return { name: `⚡ ${Math.ceil(raid.mateUlt)}s`, txt: battle.skillGauge >= 100 ? 'YOUR ULT NOW = DUO FINISH!' : `ULT ${Math.floor(battle.skillGauge)}% · CHARGE IT!`, fill: raid.mateUlt / DUO.window, cls: ' lock h-gold' };
  return null;
}

function slowBoss(count: number): void {
  battle.bossChillTimer = Math.max(battle.bossChillTimer, helpAmount('frost', count));
  spawnFloat('❄ SLOWED', true, 'dmg-shield skill-name');
}
function receiveHelp(g: unknown, n: number): void {
  if (!isHelpColor(g) || !battle.active) return;
  const count = Math.max(HELP_MIN, Math.min(30, Number(n) || 0)), v = helpAmount(g, count), who = mateName();
  if (g === 'frost') { slowBoss(count); showToast(`❄️ ${who} slowed the boss!`); return; }
  if (battle.raidDown) return;
  if (g === 'crimson') {
    raid.rallyT = Math.max(raid.rallyT, v);
    const a = anchorOf('hero'); // sparks round the hero, the face stays free
    gather(a.x, a.y, { pal: PAL.fire, radius: 34, ms: 260 });
    window.setTimeout(() => burst(a.x, a.y, { pal: PAL.fire, count: 22, speed: 95, ground: a.ground, life: 0.55 }), 280);
    SFX.shield();
    showToast(`⚔️ ${who} rallies you: +30% damage!`);
  } else if (g === 'emerald') {
    const heal = Math.min(battle.playerMaxHp - battle.playerHp, Math.round(battle.playerMaxHp * v));
    battle.playerHp += heal;
    keepLight(heal);
    if (heal > 0) spawnFloat(`♥ +${heal}`, false, 'dmg-heal');
    spawnCombatVfx('hero', 'heal', 900);
    SFX.heal();
    showToast(`❤️ ${who} healed you!`);
  } else {
    const sh = Math.round(battle.playerMaxHp * v);
    battle.playerShield += sh;
    spawnFloat(`🛡 +${sh}`, false, 'dmg-shield');
    SFX.shield();
    showToast(`🛡️ ${who} shields you!`);
  }
  notifyHudUpdate();
}

function onMsg(m: DuelMsg): void {
  if (!raid.active || raid.over) return;
  raid.lastRecv = performance.now();
  if (raid.gone && !raid.left) { raid.gone = false; showToast(`🤝 ${mateName()} is back!`); }
  if (m.k === 'st') {
    const n = Number(m.n) || 0;
    if (n <= raid.mateSeq) return; // overtaken by a newer status
    raid.mateSeq = n;
    const dealt = Number(m.d);
    if (isFinite(dealt)) takeShared(dealt);
    const max = Math.max(1, Number(m.max) || 1), hp = Math.max(0, Math.min(max, Number(m.hp) || 0));
    if (max === raid.mateMax && hp < raid.mateHp - max * 0.02) mateMove('hurt');
    raid.mateMax = max; raid.mateHp = hp;
    const f = Math.max(0, Math.floor(Number(m.f) || 0));
    if (m.dn && f > raid.mateFalls) {
      raid.mateFalls = f; raid.wake = 0; raid.mateDown = true;
      SFX.hurtHeavy();
      showToast(`💔 ${mateName()} is down! Break ${wakeNeed(f)} blocks!`);
      if (battle.raidDown) end('lose', 'You both fell.');
    } else if (!m.dn) raid.mateDown = false;
    if (raid.lock && Number(m.li) === raid.lock.id) {
      raid.lock.mateNeed = Math.max(0, Math.min(6, Number(m.ln) || 0));
      raid.lock.mateGot = Math.max(0, Number(m.lg) || 0);
    }
    if (battle.raidDown && Number(m.wf) === raid.falls) {
      raid.wakeGot = Math.max(0, Number(m.w) || 0);
      if (raid.wakeGot >= wakeNeed(raid.falls)) wakeUp();
    }
  } else if (m.k === 'help') receiveHelp(m.c, Number(m.n));
  else if (m.k === 'lock') startLock(Math.floor(Number(m.id) || 0));
  else if (m.k === 'open') endLock(Number(m.id), !!m.ok);
  else if (m.k === 'ult') {
    if (!battle.active) return;
    if (raid.myUlt > 0) { duo(); return; }
    raid.mateUlt = DUO.window;
    battle.skillGauge = Math.min(100, battle.skillGauge + DUO.gift);
    SFX.shield();
    showToast(`⚡ ${mateName()} used an ULT! Answer it: DUO FINISH!`);
    notifyHudUpdate();
  }
  else if (m.k === 'win') end('win', '');
  else if (m.k === 'quit') {
    raid.gone = raid.left = true;
    raid.mateDown = false;
    if (battle.raidDown || !battle.active) { end('lose', `${mateName()} left the raid.`); return; }
    // the boss was built for two: whoever stays gets a fair chance
    raid.mine += Math.round(battle.bossHp * 0.4);
    battle.bossHp = raid.lastHp = sharedHp(battle.bossMaxHp, raid.mine, raid.theirs);
    showToast(`${mateName()} left. The boss is weakened, finish it!`);
    brace();
    notifyHudUpdate();
  }
}

/** The partner's running total arrived: the same boss loses that HP here too. */
function takeShared(dealt: number): void {
  const add = dealt - raid.theirs;
  if (!add) return;
  raid.theirs = dealt;
  if (!battle.active || !battle.raid) return; // still loading: the fight starts from this total
  settle();
  battle.bossHp = raid.lastHp = sharedHp(battle.bossMaxHp, raid.mine, raid.theirs);
  if (add >= 1) mateMove('strike', Math.round(add));
  brace();
  notifyHudUpdate();
}
/** Count what my own strikes, skills and ULT did (or what the boss healed) since the last look. */
function settle(): void {
  const d = raid.lastHp - battle.bossHp;
  if (d) { raid.mine += d; raid.dirty = true; }
  raid.lastHp = battle.bossHp;
}

function end(how: 'win' | 'lose', why: string): void {
  if (raid.over || raid.ending) return;
  raid.ending = how;
  raid.why = why || raid.why;
  raid.endT = performance.now();
  if (how === 'win') battle.bossHp = raid.lastHp = 0;
}
/** The result is on screen (battleController calls it for wins that my own strike landed, too). */
export function raidOver(won: boolean): void {
  if (raid.over) return;
  if (won) raid.link?.send({ k: 'win' });
  raid.over = true;
  battle.raidDown = false;
  paintBar();
}
export function raidQuit(): void {
  if (raid.active && !raid.over) raid.link?.send({ k: 'quit' });
  raid.over = true;
}

/** Every frame from tickBattle, also during READY and cut-ins. */
export function tickRaid(dt: number): void {
  if (!raid.active || raid.over || !battle.active) return;
  const now = performance.now();
  // the phone slept or the tab was hidden: silence in that time was mine, not the partner's
  if (raid.lastTick && now - raid.lastTick > 4000) raid.lastRecv = now;
  raid.lastTick = now;
  settle();
  if (battle.raidDown) battle.playerHp = 0; // a late heal does not wake anyone
  else if (raid.rallyT > 0) raid.rallyT = Math.max(0, raid.rallyT - dt);
  if (battle.bossHp <= 0) end('win', '');
  raid.myUlt = Math.max(0, raid.myUlt - dt); raid.mateUlt = Math.max(0, raid.mateUlt - dt);
  if (!battle.tutorialPaused) tickLock(dt); // READY ... FIGHT is over

  raid.sendT -= dt; raid.beatT -= dt;
  if (raid.sendT <= 0 && (raid.dirty || raid.beatT <= 0)) {
    raid.dirty = false; raid.sendT = 0.25; raid.beatT = 1.5;
    raid.link?.send({
      k: 'st', n: ++raid.seq, d: Math.round(raid.mine), hp: Math.round(battle.playerHp), max: battle.playerMaxHp,
      dn: battle.raidDown ? 1 : 0, f: raid.falls, w: raid.wake, wf: raid.mateFalls,
      li: raid.lock?.id ?? 0, ln: raid.lock?.need ?? 0, lg: raid.lock?.got ?? 0
    });
  }
  if (!raid.gone && now - raid.lastRecv > 20000) {
    raid.gone = true;
    showToast(`${mateName()} lost connection. Keep fighting!`);
    if (battle.raidDown) end('lose', `${mateName()} lost connection.`);
  }
  tickMate();
  paintBar();
  // let a running strike or cut-in finish; my own killing blow ends the fight by itself
  if (raid.ending && (battle.phase === 'PUZZLE' || battle.raidDown || now - raid.endT > 9000)) ender?.(raid.ending === 'win', raid.why);
}

/* ---------------- What the player sees of the partner ---------------- */
let move: { kind: 'strike' | 'hurt'; t: number; dmg: number; hit: boolean } | null = null;
let owed = 0;
const MATE_PAL: Record<string, typeof PAL.gold> = { striker: PAL.gold, vanguard: PAL.earth, frost: PAL.ice, cleric: PAL.holy, archer: PAL.green, scythe: PAL.reaper };

function showParts(on: boolean): void {
  document.getElementById('battleStage')?.classList.toggle('raid-stage', on);
  document.getElementById('battleStage')?.classList.remove('me-down');
  document.getElementById('raidBar')?.classList.toggle('on', on);
  document.getElementById('raidDown')?.classList.remove('on');
  const cv = document.getElementById('bMateCanvas') as HTMLCanvasElement | null;
  if (cv) { delete cv.dataset.heroKey; cv.parentElement!.className = 'mate-slot'; }
  move = null; owed = 0;
}
function mateMove(kind: 'strike' | 'hurt', dmg = 0): void {
  if (move) { owed += dmg; return; }
  move = { kind, t: performance.now(), dmg, hit: false };
}
/** Hits that landed while the partner was still moving come as one more strike. */
function next(): void {
  move = owed ? { kind: 'strike', t: performance.now(), dmg: owed, hit: false } : null;
  owed = 0;
}
function tickMate(): void {
  const cv = document.getElementById('bMateCanvas') as HTMLCanvasElement | null, wrap = cv?.parentElement;
  if (!cv || !wrap || !raid.mate) return;
  const down = raid.mateDown, t = move ? performance.now() - move.t : 0;
  let cls = '', swing = false;
  if (move?.kind === 'strike') {
    // wind up, dash through my hero towards the boss, hold the hit, walk home
    cls = t < 200 ? 'windup-b' : t < 640 ? 'dash' : 'return-b';
    swing = t >= 200 && t < 640;
    if (t >= 320 && !move.hit) {
      move.hit = true;
      const a = anchorOf('boss');
      burst(a.x, a.y, { pal: MATE_PAL[raid.mate.classId] ?? PAL.gold, count: 10, speed: 80, ground: a.ground, life: 0.4 });
      if (move.dmg > 0) spawnFloat(`-${move.dmg}`, true, 'dmg-mate');
    }
    if (t > 1100) next();
  } else if (move) {
    cls = 'recoil-light';
    if (t > 720) next();
  }
  const want = `mate-slot${cls && !down ? ' ' + cls : ''}${down ? ' down' : ''}${raid.gone ? ' gone' : ''}`;
  if (wrap.className !== want) wrap.className = want;
  drawBattleHero(cv, { classId: raid.mate.classId, gear: raid.mate.look, abStage: 0, swing: swing && !down });
}

const seen = new Map<string, string>();
function put(id: string, k: 'text' | 'width' | 'cls', v: string): void {
  const el = document.getElementById(id);
  if (!el || (seen.get(id + k) === v && k !== 'cls')) return;
  seen.set(id + k, v);
  if (k === 'text') el.textContent = v;
  else if (k === 'width') el.style.width = v;
  else if (el.className !== v) el.className = v;
}
function paintBar(): void {
  if (!raid.mate) return;
  const waking = raid.mateDown && !raid.gone, need = wakeNeed(raid.mateFalls);
  const say = waking || raid.gone ? null : news();
  put('raidMateName', 'text', say ? say.name : mateName());
  put('raidMateFill', 'width', `${Math.round((say ? say.fill : waking ? raid.wake / need : raid.mateHp / raid.mateMax) * 100)}%`);
  put('raidMateTxt', 'text', say ? say.txt : raid.gone ? 'OFFLINE' : waking ? `BREAK BLOCKS TO WAKE ${raid.wake}/${need}` : `${Math.ceil(raid.mateHp / raid.mateMax * 100)}%`);
  put('raidBar', 'cls', `raid-bar${battle.raid ? ' on' : ''}${waking ? ' waking' : ''}${raid.gone ? ' gone' : ''}${say ? say.cls : ''}`);
  const me = battle.raidDown && !raid.over, myNeed = wakeNeed(raid.falls);
  document.getElementById('raidDown')?.classList.toggle('on', me);
  document.getElementById('battleStage')?.classList.toggle('me-down', me);
  if (me) {
    put('raidDownTxt', 'text', `${mateName()} is breaking blocks to wake you`);
    put('raidDownNum', 'text', `${Math.min(myNeed, raid.wakeGot)}/${myNeed}`);
    put('raidDownFill', 'width', `${Math.min(100, raid.wakeGot / myNeed * 100)}%`);
  }
}
