/**
 * Class blocks (PATCH 245, user design): the stone of the Vanguard's ULT and the ice of the Ice Mage's ULT, made by their
 * other skills. A skill turns ordinary blocks on your board into Stone or Ice Blocks. They keep their colour and are
 * matched as before; breaking one does a small version of the ULT, and the ULT itself uses every one still standing.
 *  STONE: breaking it gives shield and its rock falls on the next block below and crushes it. ULT: thrown at the enemy.
 *  ICE:   while it stands, junk touching it is frozen in time. Breaking it throws ice shards. ULT: all shatter, longer freeze.
 * PATCH 247 (user): when such a block MERGES, one shell closes round the whole merged block, but it is worth only as many
 * Stone or Ice Blocks as the skills made (one gem on the shell for each): merging never makes more of them for free.
 * PATCH 246 (user): the Striker's Flurry CUTS blocks and the Cleric's Smite LIGHTS them (they take the colour beside them).
 * All four are small versions of the ULT, so a hero's skills touch the board ONCE, and again only after the ULT was used.
 * Which blocks are cut or lit is decided in data/boardPicks.ts.
 */
import type { ClassId } from './racesAndClasses';

export type ClassBlock = 'stone' | 'ice';
/** What a skill does to the board. */
export type BoardMove = ClassBlock | 'cut' | 'light';
export const CLASS_BLOCK: Partial<Record<ClassId, ClassBlock>> = { vanguard: 'stone', frost: 'ice' };
const MOVE: Partial<Record<string, BoardMove>> = { va: 'stone', fr: 'ice', st: 'cut', cl: 'light' };
/** Classes whose skills reach the board (Archer and Winter Reaper: planned with their high classes). */
export const TOUCHES_BOARD: readonly ClassId[] = ['vanguard', 'frost', 'striker', 'cleric'];
/** How many blocks a skill touches at skill level 1..5. */
export const IMBUE: Record<string, readonly number[]> = {
  va_slam: [0, 0, 2, 2, 3], va_bulwark: [0, 0, 2, 2, 3], va_quake: [3, 3, 4, 4, 5],
  fr_lance: [0, 0, 2, 2, 3], fr_aurora: [0, 0, 2, 2, 3], fr_blizzard: [3, 3, 4, 4, 5],
  st_flurry: [0, 0, 2, 3, 4], cl_smite: [0, 0, 2, 3, 4]
};
/** No more than this many stand on a board. */
export const CLASS_BLOCK_MAX = 8;
/** Stone Block: shield in % of max HP, and what a block crushed by its rock deals (% ATK). */
export const STONE_SHIELD = 2.5, STONE_CRUSH = 40;
/** Ice Block: shards in % ATK, chill it adds (s), and how much longer the ULT freezes for each one standing (s). */
export const ICE_SHARDS = 30, ICE_CHILL = 1.5, ICE_CHILL_MAX = 10, ICE_ULT_FREEZE = 0.4;
/** Striker: what a block cut in two adds to the next strike (% ATK). It charges no skill and no ULT. */
export const CUT_POWER = 40;
/** In the Vanguard's ULT a thrown Stone Block hits like this many pieces of junk. */
export const STONE_THROW = 2;

export const imbueCount = (skill: string, lv: number): number => (lv > 0 ? IMBUE[skill]?.[Math.min(5, lv) - 1] ?? 0 : 0);
export const boardMove = (skill: string): BoardMove | null => (IMBUE[skill] ? MOVE[skill.slice(0, 2)] ?? null : null);
/** Label on the skill's card beside the board. */
export const MOVE_LABEL: Record<BoardMove, string> = { stone: 'ROCK', ice: 'ICE', cut: 'CUT', light: 'LIGHT' };
const WHAT: Record<BoardMove, (n: number) => string> = {
  stone: n => `turns ${n} blocks into Stone Blocks (shield, and the rock crushes the block below)`,
  ice: n => `turns ${n} blocks into Ice Blocks (freeze junk beside them, break into shards)`,
  cut: n => `cuts ${n} lone blocks or junk in two, never one of your big groups`,
  light: n => `turns ${n} lone blocks into the colour of the group beside them`
};
/** One line for the skill panel, '' for skills that leave the board alone. */
export function imbueText(skill: string, lv: number): string {
  const n = IMBUE[skill], move = boardMove(skill);
  if (!n || !move) return '';
  const now = imbueCount(skill, Math.max(1, lv)), first = n.findIndex(v => v > 0) + 1;
  const more = now && lv > 0 && lv < 5 ? n[lv] : 0; // the next level reaches further
  return now ? `Once per ULT: ${WHAT[move](now)}.${more > now ? ` Next level: ${more}.` : ''}` : `LV.${first}: once per ULT, ${WHAT[move](n[first - 1])}.`;
}

/** Junk that stands beside an Ice Block, or beside a merged block with ice round it, does not age. */
export function besideIce(grid: readonly (readonly ({ rim?: ClassBlock; shell?: ClassBlock } | null)[])[], r: number, c: number): boolean {
  return [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => { const k = grid[r + a]?.[c + b]; return k?.rim === 'ice' || k?.shell === 'ice'; });
}

/**
 * Where the rocks of broken Stone Blocks land: each falls through empty cells to the first thing under it. Two rocks in one
 * column take two different cells, the lower rock first. `to` = rows means it reached the floor.
 */
export function rockLandings(rocks: readonly { r: number; c: number }[], rows: number, filled: (r: number, c: number) => boolean): { r: number; c: number; to: number }[] {
  const taken = new Set<string>();
  return [...rocks].sort((a, b) => b.r - a.r).map(({ r, c }) => {
    let to = r + 1;
    while (to < rows && (!filled(to, c) || taken.has(`${to},${c}`))) to++;
    taken.add(`${to},${c}`);
    return { r, c, to };
  });
}
