/**
 * "NEW THINGS UNLOCKED" chapters (PATCH 232): what opens at each milestone after the story, in order.
 * A chapter = one scene in the village + a guided look at every feature + one tour quest (`qt_<id>`).
 * New postgame feature? Add it to the chapter that opens it, with the place to show (ui/unlockTour.ts opens it).
 */
import type { SaveState } from '../state/saveStore';

export interface Feature {
  icon: string;
  name: string;
  /** One line on the unlock scene. */
  line: string;
  /** Shown beside the real button during the guided look. */
  teach: string;
  /** Where the look goes: facility, tab, then the element to light up (first match). */
  at: { fac: 'cabin' | 'tavern' | 'forge' | 'shop' | 'gate'; sub?: string; tap?: string; sel: string };
  /** Heroes who already use it skip the look. */
  known: (s: SaveState) => boolean;
}
export interface Chapter {
  id: string;
  title: string;
  lead: string;
  open: (s: SaveState) => boolean;
  features: Feature[];
  /** Quests put into the log afterwards; the last one is tracked. */
  quests: string[];
}

const any = (r?: Record<number, boolean>) => Object.values(r || {}).some(Boolean);
const plus = (s: SaveState) => Math.max(0, ...Object.values(s.gearPlus || {}));
const level = (s: SaveState) => Math.max(0, ...Object.values(s.facilities || {}));
const did = (s: SaveState, key: string) => (s.qc?.[key] || 0) > 0;

export const CHAPTERS: Chapter[] = [
  {
    id: 'hard', title: 'A NEW WINTER', lead: 'Krampus is beaten, and the world just got bigger.',
    open: s => !!s.endingSeen && !!s.hardUnlocked,
    quests: ['qs_winter_market', 'qe_final_guardian', 'qe_new_winter'],
    features: [
      { icon: '⚔️', name: 'HARD MODE', line: 'Every zone again: stronger guardians, +50% coins and XP.',
        teach: 'Each zone now has a <b>HARD</b> switch. Guardians hit harder, drops are better, and you earn 50% more coins and XP. Hard zones open one by one, starting here.',
        at: { fac: 'gate', tap: '[data-page="-1"]', sel: '[data-gate-zone="1"][data-gate-mode="hard"]' }, known: s => any(s.hardCleared) },
      { icon: '🧭', name: 'ZONES 6-10', line: 'Five new lands past the peak, each with its own guardian.',
        teach: 'Turn the page of the World Map: <b>five new zones</b> wait beyond the peak, with new terrain, new monsters and five new guardians.',
        at: { fac: 'gate', tap: '[data-page="1"]', sel: '.gate-zone-card' }, known: s => (s.stars?.[18] || 0) > 0 },
      { icon: '📦', name: 'WINTER MARKET', line: 'Supply packs, feasts and stones at the Item Shop.',
        teach: 'The Item Shop now has a <b>WINTER MARKET</b> shelf. Upgrade the shop to LV.6-10 to open its goods one after another.',
        at: { fac: 'shop', sub: 'buy', sel: '.fit-scroll .icon-grid' }, known: s => did(s, 'endgame_buy') },
      { icon: '🧩', name: 'STARWARD BOARD', line: 'A free look for your puzzle board: +1 DEF in PvE.',
        teach: 'Tap <b>SKINS</b> to change the scenery around your board. <b>Starward</b> is yours for finishing the story: tap it, then EQUIP.',
        at: { fac: 'shop', sub: 'skins', sel: '[data-board="astral"]' }, known: s => s.boardSkin === 'astral' }
    ]
  },
  {
    id: 'hard1', title: 'THE FIRE BELOW', lead: 'You beat a Hard guardian. Something hotter noticed you.',
    open: s => !!s.hardCleared?.[1],
    quests: ['qf_hell_forge', 'qe_hell_first'],
    features: [
      { icon: '🔥', name: 'HELL MODE', line: 'The fiercest guardians, x2 coins and XP, exclusive Legendary gear.',
        teach: 'Beat a zone on Hard to open its <b>HELL</b> switch. Enemies are fiercer, but coins and XP are doubled, and three Legendary items drop only here.',
        at: { fac: 'gate', tap: '[data-page="-1"]', sel: '[data-gate-zone="1"][data-gate-mode="hell"]' }, known: s => any(s.hellCleared) },
      { icon: '🏡', name: 'VILLAGE LV.9', line: 'Every building can grow one level further.',
        teach: 'Your buildings stopped at LV.8. Now <b>LV.9</b> is open for all of them, and this bar shows what the next level gives you.',
        at: { fac: 'forge', sub: 'enhance', sel: '#campDrawerUpgradeBar' }, known: s => level(s) >= 9 },
      { icon: '🔨', name: 'GEAR UP TO +12', line: 'The Forge breaks the +10 limit.',
        teach: 'With the Forge at LV.9, gear goes past +10 up to <b>+12</b>. Each rank adds 18% of the base stats. A failed try never breaks the item.',
        at: { fac: 'forge', sub: 'enhance', sel: '.smith-stage' }, known: s => plus(s) > 10 }
    ]
  },
  {
    id: 'hell1', title: 'ABOVE THE CLOUDS', lead: 'A Hell guardian fell. An old tower lights its windows.',
    open: s => !!s.hellCleared?.[1],
    quests: ['qe_tower'],
    features: [
      { icon: '🏰', name: 'FROST TOWER', line: '20 floors, first-clear rewards, then Infinity.',
        teach: 'The <b>FROST TOWER</b> is open. Every floor starts at full HP, every fourth floor has a guardian, and winning opens runes and your class special.',
        at: { fac: 'gate', sel: '.tower-entry' }, known: s => (s.towerBest || 0) > 0 },
      { icon: '🏡', name: 'VILLAGE LV.10', line: 'The highest level of every building.',
        teach: 'Every building can now reach <b>LV.10</b>, its highest level.',
        at: { fac: 'forge', sub: 'enhance', sel: '#campDrawerUpgradeBar' }, known: s => level(s) >= 10 },
      { icon: '🔨', name: 'GEAR UP TO +15', line: 'With the Forge at LV.10.',
        teach: 'A LV.10 Forge takes gear up to <b>+15</b>. Save your Enhance Stones and Star Fragments for it.',
        at: { fac: 'forge', sub: 'enhance', sel: '.smith-stage' }, known: s => plus(s) > 12 }
    ]
  },
  {
    id: 'rune', title: 'MARKS OF WINTER', lead: 'The first floor of the tower gave you a glyph.',
    open: s => (s.towerBest || 0) >= 1,
    quests: ['qe_rune'],
    features: [
      { icon: '💠', name: 'RUNES', line: 'Glyphs that strengthen your hero. Swap them for free.',
        teach: 'Runes live in <b>Cabin > RUNES</b>. Tap a glyph and equip it. Higher floors open more glyphs and a second and third slot. They work in PvE only.',
        at: { fac: 'cabin', sub: 'runes', sel: '.rune-grid' }, known: s => !!s.runes?.length }
    ]
  },
  {
    id: 'special', title: 'A GIFT OF WINTER', lead: 'Floor 10 is yours, and your class learned one more move.',
    open: s => (s.towerBest || 0) >= 10,
    quests: ['qe_special'],
    features: [
      { icon: '🌟', name: 'CLASS SPECIAL', line: 'A free extra move after 12 blocks of your STRIKE color.',
        teach: 'Break <b>12 blocks of your STRIKE color</b> in PvE and the special fires by itself. This card says what yours does.',
        at: { fac: 'cabin', sub: 'skills', tap: '.ult-node:last-of-type', sel: '.info-panel' }, known: s => did(s, 'class_special') }
    ]
  },
  {
    id: 'summit', title: 'BEYOND THE SUMMIT', lead: 'You stand on top of the Frost Tower. The stairs go on.',
    open: s => (s.towerBest || 0) >= 20,
    quests: ['qf_peak', 'qf_summit'],
    features: [
      { icon: '🏰', name: 'INFINITY FLOORS', line: 'The tower never ends. Every win pays Star Fragments.',
        teach: 'Past Floor 20 the tower goes on as <b>INFINITY</b>. Each clear pays Star Fragments, and your best floor is saved.',
        at: { fac: 'gate', sel: '.tower-entry' }, known: s => (s.towerBest || 0) > 20 },
      { icon: '📜', name: 'SUMMIT BLUEPRINTS', line: 'Three Epic items only the Forge can make.',
        teach: 'The Forge can now <b>craft</b> Windrunner Hood, Glacier Plate and Solstice Staff at LV.10.',
        at: { fac: 'forge', sub: 'gear', sel: '.fit-tabs' }, known: s => s.inventory.some(i => i.endsWith('_summit')) },
      { icon: '🔨', name: 'GEAR +16 AND UP', line: 'Guaranteed upgrades. No luck needed.',
        teach: 'A +15 item can become <b>+16</b>, and Infinity 4 and 8 open +17 and +18. These upgrades never fail.',
        at: { fac: 'forge', sub: 'enhance', sel: '.smith-stage' }, known: s => plus(s) > 15 }
    ]
  }
];
export const CHAPTER_MAP: Record<string, Chapter> = Object.fromEntries(CHAPTERS.map(c => [c.id, c]));

/** Features of a chapter this hero has looked at (saved) or already uses. */
export const looked = (s: SaveState, c: Chapter): number => {
  let n = Math.max(0, Math.floor(Number(s.tour?.[c.id]) || 0));
  while (n < c.features.length && c.features[n].known(s)) n++;
  return Math.min(n, c.features.length);
};
export const pendingChapter = (s: SaveState): Chapter | undefined =>
  CHAPTERS.find(c => c.open(s) && s.quests?.['qt_' + c.id]?.s !== 'done');
