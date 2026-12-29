/**
 * The two high classes of the Ice Mage, first playable version (PATCH 333, user picked the ideas). DEV only for now.
 *  FROST WITCH  - CRACKS: while the enemy is frozen, every clear on your board cracks its ice. When it thaws, or as
 *                 soon as it is cracked all over, it shatters for damage per crack and sets the enemy free. New ULT "Glass Coffin": a long freeze whose cracks count double.
 *  AURORA SAGE  - LIGHT ROW: northern lights lie across one row of the board. Blocks broken in it charge skills 50% more,
 *                 then the light moves on. New ULT "Polar Dawn": the light covers the whole board for a while.
 * Both ULTs share gauge and ULT level with Frozen Time and can be switched back to it.
 * Pure numbers and rules; battle/highClass.ts plays them.
 */
export type HighClass = 'witch' | 'sage';
export interface HighUlt { name: string; short: string }
/** The Elder's quest that opens the two paths (quests.ts). */
export const FORM_QUEST = 'qe_form';
export const formOpen = (s: { classId: string; quests?: Record<string, { s: string }> }): boolean => s.classId === 'frost' && s.quests?.[FORM_QUEST]?.s === 'done';
/** The high class a hero fights as: DEV MODE's pick first, else the one chosen in the Cabin once the quest is done. */
export const activeForm = (s: { classId: string; quests?: Record<string, { s: string }>; form?: HighClass }, devForm?: HighClass): HighClass | undefined =>
  (s.classId !== 'frost' ? undefined : devForm ?? (formOpen(s) && (s.form === 'witch' || s.form === 'sage') ? s.form : undefined));
/** What the Cabin tells about each path: short lines, read before choosing. */
export const PATH_INFO: Record<HighClass | 'none', { name: string; how: string[]; ult: string }> = {
  none: { name: 'Ice Mage', how: ['Your class as it is: chill, freeze, Ice Blocks.'], ult: 'Frozen Time: stops time, then freezes the top of your board.' },
  witch: {
    name: 'Frost Witch',
    how: ['Freeze the enemy.', 'While it is frozen, break blocks: 1 crack per 2 blocks.', '10 cracks (or the thaw) shatter the ice for damage.'],
    ult: 'Glass Coffin: a long freeze. 1 crack per block, up to 20.'
  },
  sage: {
    name: 'Aurora Sage',
    how: ['One row of your board is lit by the aurora.', 'Blocks broken in it charge your skills 50% more.', 'The light then moves to another row.'],
    ult: 'Polar Dawn: the whole board is lit for a while.'
  }
};
export const HIGH_ULT: Record<HighClass, HighUlt> = {
  witch: { name: 'Glass Coffin', short: 'Long freeze, double cracks' },
  sage: { name: 'Polar Dawn', short: 'Light covers the whole board' }
};

/** Cracks: one for every two blocks of a clear, one for every block in the coffin. */
export const CRACK_MAX = 10, COFFIN_MAX = 20;
export const cracksFor = (blocks: number, coffin: boolean): number => (blocks <= 0 ? 0 : coffin ? blocks : Math.ceil(blocks / 2));
export const addCracks = (now: number, blocks: number, coffin: boolean): number => Math.min(coffin ? COFFIN_MAX : CRACK_MAX, now + cracksFor(blocks, coffin));
/** Power of the shattering ice, before armour. A single crack is worth little, a full set pays 20% on top. */
export const CRACK_POWER = 0.55;
export const crackBlow = (cracks: number, mag: number): number => cracks * CRACK_POWER * mag * (cracks >= CRACK_MAX ? 1.2 : 1);
/** Ice cracked all over holds this long (s), so the last crack is seen; then it bursts. A deck with Snow Princess keeps the enemy frozen
 *  nine tenths of a fight (measured), so waiting for a thaw alone would never pay. */
export const FULL_HOLD = 0.3;
export const coffinSecs = (ultLv: number): number => (ultLv >= 5 ? 11 : ultLv >= 2 ? 9.5 : 8);
/** Ice Blocks the coffin leaves on the board. */
export const coffinIce = (ultLv: number): number => (ultLv >= 4 ? 4 : 3);

export const dawnSecs = (ultLv: number): number => (ultLv >= 5 ? 10 : ultLv >= 2 ? 9 : 8);
export const dawnPower = (ultLv: number): number => (ultLv >= 5 ? 1.8 : 1.2);
/** The light moves on by itself when nobody reaches its row for this long. */
export const BAND_SECS = 16;
/** Next row for the light: one that holds at least two blocks, not the one it just left, the fuller the likelier. `filled` = blocks per row, top first. */
export function nextBand(filled: readonly number[], prev: number, luck: number): number {
  const rows = filled.map((n, r) => ({ r, n })).filter(k => k.r > 1 && k.r !== prev && k.n >= 2);
  if (!rows.length) return prev === filled.length - 1 ? prev - 1 : filled.length - 1;
  let at = luck * rows.reduce((s, k) => s + k.n, 0);
  for (const k of rows) if ((at -= k.n) < 0) return k.r;
  return rows[rows.length - 1].r;
}
/** How many of the broken blocks lay in the light. */
export const litBlocks = (rows: readonly number[], band: number, dawn: boolean): number => (dawn ? rows.length : rows.filter(r => r === band).length);
