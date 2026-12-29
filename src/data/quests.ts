/**
 * Village quests (PATCH 122, user design): "?" over a villager = a real quest with a clear goal and a
 * reward shown up front ("!" stays for free gifts / events). Each villager has a CHAIN that teaches one
 * area of the game: Elder = blocks & combat, Smith = gear / forge / units, Shopkeeper = items & bag,
 * Innkeeper = units, bonds, skills, Scout (Elder's 2nd chain via the Gate) = Wilds, bosses, PvP.
 * Rewards are things you cannot farm: skill points, Boss Cores, quest-only gear and board perks.
 */
import { TOUCHES_BOARD } from './classBlocks';
import { CHAPTER_MAP, looked } from './unlocks';
import { ITEMS, type EquipSlot } from './itemsAndStages';
import { countGearSets, GEAR_SETS, SET_MIN_CLEAR, SET_COOLDOWN } from './gearSets';
import type { SaveState } from '../state/saveStore';
import type { VillageNpcId } from './campEvents';
import type { FacilityId } from './campFacilities';
import { getBondLevel } from './tavernData';

/** Lifetime action counters (save.qc), bumped from the game code with bumpQuest(). */
export type QKey =
  | 'stall_put' | 'stall_sold' | 'stall_buy' | 'till' | 'compost' | 'farm_build' | 'season' | 'wild_crop' | 'clear_land' | 'deep_fish' | 'deep_new' | 'deep_rare' | 'tackle' | 'decor' | 'harvest' | 'giant_crop' | 'raise' | 'evolve' | 'fish'
  | 'auto_win' | 'class_power' | 'art_up' | 'class_special' | 'win' | 'elite' | 'power' | 'chain' | 'pure' | 'prism' | 'swap' | 'ult' | 'junk'
  | 'equip' | 'craft' | 'enhance_ok' | 'unit_up' | 'buy' | 'bag' | 'sell' | 'rest'
  | 'recruit' | 'gift' | 'skill' | 'ult_up' | 'chest' | 'local_site' | 'landmark' | 'pvp' | 'facility' | 'meal' | 'wild_attack' | 'quick_kill' | 'skin_preview' | 'boss_door' | 'trial_win' | 'wild_spark' | 'winter_puzzle' | 'endgame_buy' | 'fox_rescue' | 'new_block' | 'meet_hero' | 'avatar_win' | 'avatar_help' | 'raid_win' | 'raid_help' | 'raid_wake' | 'raid_lock' | 'raid_duo' | 'mail_send' | 'wild_event' | 'kindness' | 'boss_room' | 'class_block' | 'realm_foe' | 'star_gate' | 'star_trial' | 'belt_ride' | 'ice_glide' | 'cook' | 'set_craft';

/** Quest-only perks ("special blocks" that never drop). */
export type QuestPerk = 'opening_star' | 'chain_star' | 'orb_magnet';
export const PERK_TEXT: Record<QuestPerk, { name: string; desc: string }> = {
  opening_star: { name: 'Opening Star', desc: 'Every battle starts with a ★ Star Bomb on the board.' },
  chain_star: { name: 'Chain Star', desc: 'CHAIN x2 already spawns a ★ Star Bomb (normally CHAIN x3 or 5+ blocks).' },
  orb_magnet: { name: 'Orb Magnet', desc: 'Crash Orbs come 15% more often.' }
};

export interface QuestReward {
  board?: string;
  coins?: number;
  gems?: number;
  sp?: number; // bonus skill points
  cores?: number; // Boss Cores (ULT upgrades)
  item?: string; // quest-only gear id
  loot?: Record<string, number>; // e.g. enh_stone
  perk?: QuestPerk;
}

export interface QuestDef {
  id: string;
  npc: VillageNpcId;
  /** Quests of one chain unlock one after another (default: the npc id). */
  chain?: string;
  title: string;
  /** What the villager teaches (dialogue + info panel). */
  teach: string;
  /** One-line goal shown in the HUD tracker. */
  goal: string;
  target: number;
  /** Count actions done AFTER accepting (save.qc[key] - base)... */
  key?: QKey;
  /** ...or read a state of the save (gear +N, bond level, boss beaten). */
  state?: (s: SaveState) => number;
  /** Hidden until this is true. */
  when?: (s: SaveState) => boolean;
  minLevel?: number;
  needStar?: number; // stage id that must be beaten first
  reward: QuestReward;
  /** Where the GO button sends the player. */
  go?: { fac: FacilityId; sub?: string } | 'wilds' | 'pvp' | 'raid' | 'farm';
}

// Count only currently worn, compatible pieces, even when loading a legacy save.
function matchingPieces(s: SaveState, fromZone = 1): number {
  const slots: EquipSlot[] = ['head','outfit','weapon'];
  const items = slots.map(slot => ITEMS[s.equipped?.[slot]])
    .filter((it,i) => it?.slot === slots[i] && (!it.classes || it.classes.includes(s.classId)));
  return Math.max(0, ...Object.entries(countGearSets(items)).filter(([id]) => GEAR_SETS[id].zone >= fromZone).map(([, n]) => n));
}

const maxPlus = (s: SaveState) => Math.max(0, ...Object.values(s.gearPlus || {}));
const beat = (id: number) => (s: SaveState) => ((s.stars?.[id] || 0) > 0 ? 1 : 0);

function tourQuest(id: string, title: string, goal: string, reward: QuestReward): QuestDef {
  const c = CHAPTER_MAP[id];
  return { id: 'qt_' + id, chain: 'tour_' + id, npc: 'elder', title, goal, reward, target: c.features.length,
    when: c.open, state: s => looked(s, c), teach: `${c.lead} The Elder shows you around: ${c.features.map(f => f.name).join(', ')}.` };
}

/** The player stalls exist only once the database rules are published (online/market.ts remembers it on this device). */
const stallsLive = (): boolean => { try { return localStorage.getItem('reindeer_market_open_v1') === '1'; } catch { return false; } };

export const QUESTS: QuestDef[] = [
  // ── Tours of newly unlocked features (PATCH 232): started and claimed by ui/unlockTour.ts ──
  tourQuest('hard', 'A New Winter: the Tour', 'Look at everything that opened after Krampus', { gems: 3, loot: { enh_stone: 10 } }),
  tourQuest('hard1', 'The Fire Below: the Tour', 'Look at everything a Hard win opened', { gems: 3, loot: { enh_stone: 12 } }),
  tourQuest('hell1', 'Above the Clouds: the Tour', 'Look at everything a Hell win opened', { gems: 5, loot: { enh_stone: 15, star_frag: 2 } }),
  tourQuest('rune', 'Marks of Winter: the Tour', 'Look at the runes', { loot: { enh_stone: 8 } }),
  tourQuest('special', 'A Gift of Winter: the Tour', 'Look at your class special', { loot: { enh_stone: 8 } }),
  tourQuest('summit', 'Beyond the Summit: the Tour', 'Look at everything the summit opened', { gems: 5, loot: { star_frag: 5 } }),
  // ── Reindeer Elder: blocks & combat ──
  { id: 'qe_win', npc: 'elder', title: 'First Snowfall', target: 1, key: 'win',
    teach: 'Blocks only break when a round <b>Crash Orb</b> of the SAME colour touches them. The whole connected group shatters, and bigger groups hit harder. Win one battle to show me!',
    goal: 'Win 1 battle', reward: { coins: 60 }, go: 'wilds' },
  { id: 'qe_power', npc: 'elder', title: 'Bigger Is Better', target: 1, key: 'power',
    teach: 'Stack 4 blocks of the same unit into a <b>2×2 square</b> and they fuse into a beating <b>Power Block</b>. Break it with an orb for a huge hit.',
    goal: 'Make 1 Power Block (2×2)', reward: { coins: 100 }, go: 'wilds' },
  { id: 'qe_chain', npc: 'elder', title: 'Chain Reaction', target: 2, key: 'chain',
    teach: 'Hide an orb behind another colour. When the first group breaks, the orb falls onto its own colour and breaks it too: a <b>CHAIN</b>. Every chain step boosts heal, shield, gold and ULT gauge.',
    goal: 'Get CHAIN x2 or more, 2 times', reward: { coins: 90, gems: 1 }, go: 'wilds' },
  { id: 'qe_swap', npc: 'elder', title: 'Quick Hands', target: 8, key: 'swap',
    teach: 'A falling PAIR can be flipped with the <b>SWAP</b> button (or flick up / ↑ key). Put the right colour on the right side!',
    goal: 'SWAP a pair 8 times', reward: { coins: 70 }, go: 'wilds' },
  { id: 'qe_pure', npc: 'elder', title: 'Pure Heart', target: 3, key: 'pure', minLevel: 3,
    teach: 'A group made of ONE unit only (3+ blocks) is <b>PURE</b>: damage and the unit effect x1.5. Two units of the same colour still break together, but pure groups pay more.',
    goal: 'Break 3 PURE groups', reward: { coins: 100 }, go: 'wilds' },
  { id: 'qe_prism', npc: 'elder', title: 'Prism Hunter', target: 2, key: 'prism', minLevel: 4,
    teach: 'Break <b>3 or 4 different colours</b> before your hero strikes and you get a <b>PRISM</b> combo bonus. Colourful teams love this.',
    goal: 'Trigger PRISM (3+ colours) 2 times', reward: { perk: 'chain_star' }, go: 'wilds' },
  { id: 'qe_junk', npc: 'elder', title: 'Clean the Board', target: 10, key: 'junk', minLevel: 5,
    teach: 'Every enemy throws its own junk: ice, bombs, armor, curses, whole rows... Break the blocks NEXT to junk to destroy it. The NEXT card and faded tiles warn you before it lands.',
    goal: 'Destroy 10 enemy junk blocks', reward: { coins: 100 }, go: 'wilds' },
  { id: 'qe_ult', npc: 'elder', title: 'Unleash It', target: 3, key: 'ult', minLevel: 5,
    teach: 'When the purple gauge fills, press <b>ULT</b>. Every class ULT also hits the board!',
    goal: 'Use your ULT 3 times', reward: { cores: 1 }, go: 'wilds' },

  { id: 'qe_form', chain: 'form', npc: 'elder', title: 'The Second Winter', target: 5, key: 'ult', minLevel: 20, needStar: 15, when: s => s.classId === 'frost',
    teach: 'Winter offers an Ice Mage a second path. Show me Frozen Time five times, then choose <b>Frost Witch</b> or <b>Aurora Sage</b> in Cabin > PATH. Change back whenever you like.',
    goal: 'Use your ULT 5 times', reward: { cores: 2 }, go: { fac: 'cabin', sub: 'path' } },

  { id: 'qe_tricks', chain: 'tricks', npc: 'elder', title: 'Sweet Traps', target: 3, key: 'new_block', minLevel: 3,
    teach: 'Candy Slimes drop <b>moulds</b> (blast the same colour beside one). Frost Wolves plant <b>vines</b> (cut the root).',
    goal: 'Crack moulds or cut vine roots 3 times', reward: { coins: 100 }, go: 'wilds' },
  { id: 'qe_guardians', chain: 'tricks', npc: 'elder', title: 'Know Their Tricks', target: 8, key: 'new_block', minLevel: 6,
    teach: 'Bosses bring their own blocks. <b>Snowballs</b> grow, <b>gears</b> must all be loosened, <b>hot ingots</b> burn back, <b>lanterns</b> heal the enemy. Read NEXT and break them in time.',
    goal: 'Beat 8 trick blocks', reward: { coins: 100, loot: { enh_stone: 3 } }, go: 'wilds' },

  { id: 'qe_art', chain: 'classart', npc: 'elder', title: 'The Way of Your Class', target: 1, key: 'art_up', minLevel: 6,
    teach: 'Your class passive has five ranks. Open <b>Cabin &gt; SKILLS &gt; ART</b> and spend points on it. Ranks 3 and 5 add new moves.',
    goal: 'Raise your class art once', reward: { coins: 300, gems: 2 }, go: { fac: 'cabin', sub: 'skills' } },

  { id: 'qe_class_power', chain: 'classpower', npc: 'elder', title: 'Armour and Light', target: 6, key: 'class_power', minLevel: 2, when: s => s.classId === 'vanguard' || s.classId === 'cleric',
    teach: 'Vanguard: your <b>DEF</b> and <b>half of your shield</b> go into every strike. Cleric: your heals are kept as <b>light</b> and burst out with the next strike.',
    goal: 'Strike 6 times with a shield up (Vanguard) or light saved (Cleric)', reward: { coins: 100 }, go: 'wilds' },

  { id: 'qe_class_block', chain: 'classblock', npc: 'elder', title: 'Skills on the Board', target: 6, key: 'class_block', minLevel: 4, when: s => TOUCHES_BOARD.includes(s.classId),
    teach: 'At <b>LV.3</b> some skills reach your board. Vanguard: <b>Stone Blocks</b>. Ice Mage: <b>Ice Blocks</b>. Striker: Flurry Slash <b>cuts</b> lone blocks. Cleric: Smite gives them the <b>colour</b> beside them. It works once, then again after your <b>ULT</b>.',
    goal: 'Break Stone or Ice Blocks, or cut or light up blocks', reward: { coins: 100, cores: 1 }, go: 'wilds' },

  { id: 'qe_meet', chain: 'online', npc: 'elder', title: 'Footprints in the Snow', target: 1, key: 'meet_hero',
    teach: 'Other heroes explore the same Wilds as you. The World Map shows who is out there: <b>JOIN</b> puts you on their map. While players are away, their <b>avatars</b> walk the Wilds for them. Go and say hello!',
    goal: 'Walk up to another hero or an avatar in the Wilds', reward: { gems: 2, coins: 150 }, go: 'wilds' },

  { id: 'qe_brawl', chain: 'brawl', npc: 'elder', title: 'Into the Dust', target: 2, key: 'avatar_help', minLevel: 3,
    teach: 'See a cloud of <b>dust</b> in the Wilds? A hero is fighting a monster in there. Walk in or press <b>ATTACK</b> to help: the monster is already hurt, you get the full reward, and the hero pays a thank-you.',
    goal: 'Help 2 heroes in the Wilds', reward: { gems: 2, coins: 200 }, go: 'wilds' },

  { id: 'qe_rival', chain: 'online', npc: 'elder', title: 'Rivals on the Road', target: 2, key: 'avatar_win', minLevel: 4,
    teach: 'Stand beside an avatar and press <b>ATTACK</b> to challenge it. With <b>PK on</b> the avatars come for you! Their owners lose nothing, and you keep your coins and gear even if you fall.',
    goal: 'Beat 2 avatars in the Wilds', reward: { gems: 3, coins: 300 }, go: 'wilds' },

  { id: 'qe_raid', chain: 'raid', npc: 'elder', title: 'Two Pairs of Antlers', target: 1, key: 'raid_win', minLevel: 4,
    teach: 'Some guardians are better met by <b>two</b>. At the World Gate choose <b>BOSS RAID</b>, open a room for a friend or look for a random partner. You both play your own board, but the boss is the same!',
    goal: 'Win 1 boss raid', reward: { cores: 1, gems: 3 }, go: 'raid' },
  { id: 'qe_raid_help', chain: 'raid', npc: 'elder', title: 'Never Fight Alone', target: 5, key: 'raid_help', minLevel: 4,
    teach: 'In a raid, <b>6 or more blocks</b> in one clear send help: RED rallies your partner, BLUE slows the boss, GREEN heals, GOLD shields. If your partner falls, break blocks to wake them.',
    goal: 'Send help 5 times in boss raids', reward: { coins: 100, cores: 1 }, go: 'raid' },
  { id: 'qe_raid_lock', chain: 'raid', npc: 'elder', title: 'As One', target: 2, key: 'raid_lock', minLevel: 4,
    teach: 'Now and then a raid boss calls a <b>TEAM LOCK</b>. You each get a colour and a number: break them in time and both of you strike at once. Fail, and it hits you both. The next piece is always the right Crash Orb.',
    goal: 'Break 2 team locks', reward: { cores: 1, gems: 3 }, go: 'raid' },
  { id: 'qe_raid_duo', chain: 'raid', npc: 'elder', title: 'Two Stars, One Sky', target: 1, key: 'raid_duo', minLevel: 4,
    teach: 'When your partner uses an <b>ULT</b>, answer with yours within 12 seconds. That is a <b>DUO FINISH</b>: one more blow from both heroes. Agree on it before the fight!',
    goal: 'Land 1 DUO FINISH', reward: { cores: 2, gems: 3 }, go: 'raid' },
  { id: 'qe_mail', chain: 'mail', npc: 'elder', title: 'The Owl Post', target: 1, key: 'mail_send', minLevel: 3,
    teach: 'The post office is open. Tap a hero in the village and choose <b>SEND A LETTER</b>, or write to a friend from <b>MAIL</b>. A gift can fly along once a day and costs you nothing.',
    goal: 'Send 1 letter', reward: { coins: 150, gems: 1 } },
  { id: 'qf_hell_forge', chain: 'hellforge', npc: 'forge', title: 'Beyond the Anvil', target: 9, needStar: 15,
    state: s => s.facilities.forge || 0,
    teach: 'Beat Hard Zone 1 to unlock village LV.9. Upgrade the Forge for gear up to +12. Hell Zone 1 unlocks LV.10 and +15 at the Forge.',
    goal: 'Upgrade the Forge to LV.9', reward: { loot: { enh_stone: 25, star_frag: 5 } }, go: { fac: 'forge', sub: 'enhance' } },
  { id: 'qf_hell_edge', chain: 'hellforge', npc: 'forge', title: 'Tempered in Hell', target: 11, state: maxPlus, needStar: 15,
    teach: 'Beyond +10, each rank adds 18% of base stats. Failures keep your rank and raise the next chance by 8 percentage points.',
    goal: 'Own a +11 item', reward: { coins: 100, cores: 2 }, go: { fac: 'forge', sub: 'enhance' } },
  // ── Winter Blacksmith: gear, forge, units ──
  { id: 'qf_summit', chain: 'summit', npc: 'forge', title: 'Above the Snowline', target: 1, needStar: 15,
    state: s => s.inventory.some(id => id === 'head_summit' || id === 'outfit_summit' || id === 'wpn_summit') ? 1 : 0,
    teach: 'Clear Tower Floor 20 and reach Forge LV.10. Craft Windrunner Hood, Glacier Plate or Solstice Staff. Each favors a different build.',
    goal: 'Own a Summit blueprint item', reward: { loot: { enh_stone: 30, star_frag: 10 } }, go: { fac: 'forge', sub: 'gear' } },
  { id: 'qf_peak', chain: 'summit', npc: 'forge', title: 'A Sure Strike', target: 16, state: maxPlus, needStar: 15,
    teach: 'Any +15 gear can reach +16 at the summit. Clear Infinity 4 and 8 for +17 and +18. Each of these upgrades is guaranteed.',
    goal: 'Own a +16 item', reward: { cores: 3, loot: { star_frag: 12 } }, go: { fac: 'forge', sub: 'enhance' } },
  { id: 'qf_equip', npc: 'forge', title: 'Suit Up', target: 1, key: 'equip',
    teach: 'Gear is worn in the <b>Cabin → HERO & GEAR</b>. Tap an item to see it, then EQUIP. Each item also has a block colour bonus.',
    goal: 'Equip 1 item', reward: { coins: 60 }, go: { fac: 'cabin', sub: 'hero' } },
  { id: 'qf_unit', npc: 'forge', title: 'Train the Team', target: 3, key: 'unit_up',
    teach: 'In the <b>Forge → UNITS</b> you level up your units: more damage, and their skills grow at LV.3 / 5 / 7.',
    goal: 'Level up units 3 times', reward: { coins: 100, loot: { enh_stone: 2 } }, go: { fac: 'forge', sub: 'units' } },
  { id: 'qf_craft', npc: 'forge', title: 'Light the Forge', target: 1, key: 'craft',
    teach: 'The <b>Forge → CRAFT</b> tab makes new gear from coins and gems.',
    goal: 'Craft 1 item', reward: { loot: { enh_stone: 3 } }, go: { fac: 'forge', sub: 'gear' } },
  { id: 'qf_enh', npc: 'forge', title: 'Strike the Anvil', target: 3, key: 'enhance_ok',
    teach: '<b>Forge → ENHANCE</b> raises gear to +18. Only +6 through +15 can fail. Each failure raises the next chance. Nothing ever breaks.',
    goal: 'Enhance gear successfully 3 times', reward: { item: 'head_elderwreath' }, go: { fac: 'forge', sub: 'enhance' } },
  { id: 'qf_plus5', npc: 'forge', title: 'A Fine Edge', target: 5, state: maxPlus, minLevel: 6,
    teach: 'Bring one piece of gear to <b>+5</b>. Higher Forge levels raise the + cap.',
    goal: 'Own a +5 item', reward: { coins: 100, loot: { star_frag: 1 } }, go: { fac: 'forge', sub: 'enhance' } },
  { id: 'qf_plus8', npc: 'forge', title: 'Master Smith', target: 8, state: maxPlus, minLevel: 12,
    teach: '+7 and up need Star Fragments and luck. Show me a <b>+8</b> and I will give you my own apron.',
    goal: 'Own a +8 item', reward: { item: 'outfit_smithapron' }, go: { fac: 'forge', sub: 'enhance' } },

  { id: 'qf_pair', chain: 'gear_sets', npc: 'forge', title: 'A Matching Pair', minLevel: 3, target: 2, state: s => matchingPieces(s),
    teach: 'Hunt elites in the Wilds. In <b>Cabin → Hero & Gear</b>, wear two pieces with the same set name to activate a passive. Colour alone does not count.',
    goal: 'Wear 2 pieces of one set', reward: { loot: { enh_stone: 5 } }, go: { fac: 'cabin', sub: 'hero' } },
  { id: 'qf_trio', chain: 'gear_sets', npc: 'forge', title: 'The Final Piece', target: 3, state: s => matchingPieces(s),
    teach: `Match head, outfit and a weapon for your class. Once equipped, clear ${SET_MIN_CLEAR}+ blocks of the set colour at once to fire its skill (${SET_COOLDOWN}s cooldown).`,
    goal: 'Wear all 3 pieces of one set', reward: { coins: 100, loot: { star_frag: 2 } }, go: { fac: 'cabin', sub: 'hero' } },

  // ── Shopkeeper: items & bag ──
  { id: 'qs_stall', chain: 'stalls', npc: 'shop', title: 'Open for Business', target: 1, key: 'stall_put', minLevel: 5, when: stallsLive,
    teach: 'Item Shop > <b>STALLS</b> is where heroes trade with each other. Your stall has a name and three places. A weapon of another class is worth nothing to you, but a lot to somebody else!',
    goal: 'Put something on your stall', reward: { coins: 80 }, go: { fac: 'shop', sub: 'stalls' } },
  { id: 'qs_stall_sold', chain: 'stalls', npc: 'shop', title: 'A Good Merchant', target: 3, key: 'stall_sold', when: stallsLive,
    teach: 'Goods near or under the usual price go fast. The market keeps 5%, the rest is yours the next time you are in the village.',
    goal: 'Sell 3 times on your stall', reward: { gems: 3, loot: { enh_stone: 5 } }, go: { fac: 'shop', sub: 'stalls' } },
  { id: 'qs_winter_market', chain: 'winter_market', npc: 'shop', title: 'The Winter Market', needStar: 15, target: 1, key: 'endgame_buy',
    teach: 'After Krampus, Shop LV.6–10 reveals new goods. Packs deliver every item at once. Keep enough Bag space; Star Fragments are never sold.',
    goal: 'Buy one Winter Market item', reward: { coins: 100, loot: { enh_stone: 2 } }, go: { fac: 'shop' } },
  { id: 'qs_board', chain:'boards', npc:'shop', title:'A Cozy Board', target:1, key:'skin_preview',
    teach:'Open Shop > SKINS and tap a design to preview it. Come back to unlock Cocoa Pals for free. Choose EQUIP to wear it.',
    goal:'Preview a board skin', reward:{coins:30,board:'Cocoa Pals'}, go:{fac:'shop',sub:'skins'} },
  { id: 'qs_doll', chain: 'dolls', npc: 'shop', title: 'A Little Company', target: 1, minLevel: 5, state: s => s.doll && s.dolls?.includes(s.doll) ? 1 : 0,
    teach: 'Shop > <b>DOLLS</b>: a helper doll flies after you and helps a little in PvE. Save up for one, or wait until a guardian drops one.',
    goal: 'Take a helper doll along', reward: { coins: 200 }, go: { fac: 'shop', sub: 'dolls' } },
  { id: 'qs_auto', chain: 'dolls', npc: 'shop', title: 'Let Them Try', target: 1, key: 'auto_win', minLevel: 5, when: s => !!s.dolls?.length,
    teach: 'A helper doll can play an ordinary Wilds fight for you: press <b>AUTO</b> beside the board. It is slow and not very clever.',
    goal: 'Win a fight with AUTO on', reward: { coins: 150 }, go: 'wilds' },
  { id: 'qs_buy', npc: 'shop', title: 'Pack Your Bag', target: 1, key: 'buy',
    teach: 'Buffs and food from the <b>Item Shop</b> go into your <b>🎒 Bag</b>. Nothing is used automatically.',
    goal: 'Buy 1 item', reward: { coins: 50 }, go: { fac: 'shop' } },
  { id: 'qs_bag', npc: 'shop', title: 'Use It Wisely', target: 1, key: 'bag',
    teach: 'Open the <b>🎒 Bag</b> (top bar or the Wilds HUD) and USE an item: buffs fire at the start of your next fight, food heals now.',
    goal: 'Use 1 item from the Bag', reward: { coins: 60, gems: 1 } },
  { id: 'qs_sell', npc: 'shop', title: 'Trader', target: 8, key: 'sell',
    teach: 'Monster materials from the Wilds sell in the <b>Item Shop → SELL</b>. Keep Enhance Stones and Star Fragments for the Forge!',
    goal: 'Sell 8 materials', reward: { coins: 100 }, go: { fac: 'shop', sub: 'sell' } },
  { id: 'qs_rest', npc: 'shop', title: 'Rest Is Power', target: 2, key: 'rest',
    teach: 'Your HP carries between fights. Rest in the <b>Cabin 🛏</b> or eat a meal at the <b>Tavern</b> before a boss. Walk around barricades to get a clear view.',
    goal: 'Rest or eat a meal 2 times', reward: { perk: 'orb_magnet' }, go: { fac: 'cabin', sub: 'hero' } },

  // ── Innkeeper: units, bonds, skills ──
  { id: 'qt_recruit', npc: 'tavern', title: 'New Friend', target: 1, key: 'recruit',
    teach: 'The <b>Tavern → RECRUIT</b> tab has new units. Each unit has a colour and a special effect when its blocks break.',
    goal: 'Recruit 1 unit', reward: { coins: 80 }, go: { fac: 'tavern', sub: 'recruit' } },
  { id: 'qt_skill', npc: 'tavern', title: 'Hero Training', target: 2, key: 'skill',
    teach: 'Every hero level gives a <b>skill point</b>. Spend them in <b>Cabin → SKILLS</b>: first LV.3 picks a main path. The other path stops at LV.2. RESET to change paths.',
    goal: 'Spend 2 skill points', reward: { coins: 100 }, go: { fac: 'cabin', sub: 'skills' } },
  { id: 'qs_farm', chain: 'farm', npc: 'shop', title: 'Green Thumbs in the Snow', target: 4, key: 'harvest', minLevel: 4,
    teach: 'Your <b>FARM</b> lies behind the village. A crop grows when blocks of <b>its colour</b> break in your fights, so your deck is the best gardener.',
    goal: 'Harvest 4 crops', reward: { coins: 60, loot: { crop_red: 2, crop_green: 2 } }, go: 'farm' },
  { id: 'qs_raise', chain: 'farm', npc: 'shop', title: 'Raised with Care', target: 3, key: 'raise',
    teach: 'Crops teach your units: radish = <b>POWER</b>, mint = <b>TALENT</b>, cabbage = <b>SPIRIT</b>. Each heart of bond makes room for 2 lessons, so choose what each unit should be good at.',
    goal: 'Teach your units 3 lessons', reward: { coins: 100 }, go: 'farm' },
  { id: 'qs_fish', chain: 'farm', npc: 'shop', title: 'Patience on Ice', target: 3, key: 'fish',
    teach: 'Every fight you win brings bait. Cast at the ice hole, pull when the float dips, then <b>hold</b> to keep the fish inside the net.',
    goal: 'Catch 3 fish', reward: { gems: 2, loot: { fish_carp: 1 } }, go: 'farm' },
  { id: 'qs_clear', chain: 'farm', npc: 'shop', title: 'Into the Thicket', target: 20, key: 'clear_land',
    teach: 'Your land is still a forest. On the FARM, tap trees and rocks to clear them, or pick the HOE and stroke over many. Shape the farm the way you want. The forest sometimes hides compost and wild seeds.',
    goal: 'Clear 20 trees and rocks', reward: { coins: 100, loot: { compost: 2 } }, go: 'farm' },
  { id: 'qs_build', chain: 'farm', npc: 'shop', title: 'From the Wilds, for the Farm', target: 2, key: 'farm_build',
    teach: 'FARM > <b>BUILD</b>: monster materials become a scarecrow, a lodge for your units or a windmill. Put them where you like. Every level opens something on the farm and lends you a little help in fights.',
    goal: 'Build or upgrade 2 times on the farm', reward: { coins: 150, loot: { compost: 3 } }, go: 'farm' },
  { id: 'qs_decor', chain: 'farm', npc: 'shop', title: 'A Place to Stay', target: 5, key: 'decor',
    teach: 'FARM > <b>DECOR</b>: lamps, trees, statues and stone paths. Place them where you like; you get half the price back when you take one away.',
    goal: 'Place 5 decorations on the farm', reward: { coins: 120 }, go: 'farm' },
  { id: 'qw_pool', chain: 'wilds', npc: 'elder', title: 'What Lives Below', target: 1, key: 'deep_fish', minLevel: 4,
    teach: 'Three magic pools lie in every fresh map of the Wilds. Tap one to fish. <b>Hold</b> to reel, <b>let go</b> when it runs, hold when it dives, and tap the runes. Keep the line in the gold.',
    goal: 'Land a catch from a magic pool', reward: { coins: 150 }, go: 'wilds' },
  { id: 'qw_tackle', chain: 'wilds', npc: 'elder', title: 'A Better Rod', target: 1, key: 'tackle', minLevel: 4,
    teach: 'Deeper zones hold stronger creatures. The TACKLE BOX (at any pool, or FARM > FISH) sells rods and hooks for good: POWER tires them, LINE bears more, GRIP widens the gold.',
    goal: 'Buy a rod or a hook', reward: { coins: 200, loot: { enh_stone: 3 } }, go: 'farm' },
  { id: 'qw_deep', chain: 'wilds', npc: 'elder', title: 'Tales from the Deep', target: 8, key: 'deep_new', minLevel: 4,
    teach: 'Every zone hides a common fish, a rare one and a relic. Feasts from the Tavern and gear from the Forge are made of them.',
    goal: 'Land 8 different catches', reward: { coins: 500, gems: 3, loot: { star_frag: 1 } }, go: 'wilds' },
  { id: 'qs_season', chain: 'farm', npc: 'shop', title: 'Spring in a Glass Dome', target: 1, key: 'season',
    teach: 'The world is frozen, your farm need not be! FARM > BUILD > <b>Season Engine</b>: LV.1 opens SPRING, LV.2 AUTUMN, LV.3 SUMMER. Every season wakes strange crops. Monsters carry the wild seeds.',
    goal: 'Build the Season Engine and change the season', reward: { coins: 150, loot: { seed_spring: 2 } }, go: 'farm' },
  { id: 'qs_evolve', chain: 'raise', npc: 'shop', title: 'Growing Up', target: 1, key: 'evolve', minLevel: 8,
    teach: 'A unit that is loved can <b>EVOLVE</b>: bond ♥5, 8 lessons, 2 strange crops of its colour and a <b>Dream Egg</b>. Guardians in the Wilds sleep on those eggs. See FARM > UNITS.',
    goal: 'Evolve 1 unit', reward: { coins: 100, loot: { enh_stone: 3 } }, go: 'farm' },
  { id: 'qs_wild', chain: 'farm', npc: 'shop', title: 'It Bites Back', target: 2, key: 'wild_crop',
    teach: 'Strange crops need 40 blocks of their colour and only grow in their own season; in another season they sleep, they never die. They sell well and units love them.',
    goal: 'Harvest 2 strange crops', reward: { coins: 200, loot: { compost: 4 } }, go: 'farm' },
  { id: 'qs_giant', chain: 'farm', npc: 'shop', title: 'Four Become One', target: 1, key: 'giant_crop',
    teach: 'It is the Power Block all over again: four ripe crops of one kind in a <b>2x2</b> square turn into a <b>GIANT</b> one. It gives 7 instead of 4.',
    goal: 'Harvest a giant crop', reward: { coins: 100, loot: { enh_stone: 5 } }, go: 'farm' },
  { id: 'qt_cook', chain: 'kitchen', npc: 'tavern', title: 'Something Warm', target: 1, key: 'cook', minLevel: 3,
    teach: 'Monster materials make good meals. <b>Tavern → COOK</b> turns 3 + 3 of a zone\'s materials into a meal. Eat it, and it helps you in your next <b>5 fights</b>.',
    goal: 'Cook 1 meal', reward: { coins: 80, loot: { crumb: 3, jelly: 3 } }, go: { fac: 'tavern', sub: 'cook' } },
  { id: 'qt_cook5', chain: 'kitchen', npc: 'tavern', title: 'Five Pots Later', target: 5, key: 'cook',
    teach: 'Every zone has its own recipe, and the next one opens with the next zone. One meal works at a time, so pick the one that fits your deck.',
    goal: 'Cook 5 meals', reward: { coins: 100 }, go: { fac: 'tavern', sub: 'cook' } },
  { id: 'qf_setcraft', chain: 'set_craft', npc: 'forge', title: 'Made, Not Found', needStar: 3, target: 1, key: 'set_craft',
    teach: 'Beat a zone\'s guardian and I can make its <b>set gear</b> from that zone\'s materials: <b>Forge → CRAFT</b>, further down. You choose the piece, no luck needed.',
    goal: 'Craft 1 piece of set gear', reward: { loot: { enh_stone: 5 } }, go: { fac: 'forge', sub: 'gear' } },
  { id: 'qt_gift', npc: 'tavern', title: 'Bonds of Winter', target: 3, key: 'gift',
    teach: 'Give gifts in <b>Tavern → BOND</b>. Hearts make units stronger in battle.',
    goal: 'Give 3 gifts', reward: { coins: 90, gems: 1 }, go: { fac: 'tavern', sub: 'bond' } },
  { id: 'qt_bond3', npc: 'tavern', title: 'Best Friends', target: 1, minLevel: 6,
    state: s => (Object.values(s.unitBonds || {}).some(xp => getBondLevel(xp) >= 3) ? 1 : 0),
    teach: 'Raise one unit to <b>Heart LV.3</b>.', goal: 'Any unit at Heart LV.3', reward: { coins: 100 }, go: { fac: 'tavern', sub: 'bond' } },
  { id: 'qt_ultup', npc: 'tavern', title: 'Boss Cores', target: 1, key: 'ult_up', minLevel: 6,
    teach: 'Zone bosses drop <b>💠 Boss Cores</b>. Spend them in <b>Cabin → SKILLS → ⚡ ULT</b> to upgrade your ultimate.',
    goal: 'Upgrade your ULT once', reward: { coins: 100 }, go: { fac: 'cabin', sub: 'skills' } },
  { id: 'qt_facility', npc: 'tavern', title: 'Grow the Village', target: 3, key: 'facility', minLevel: 4,
    teach: 'Every building can be upgraded (the ⬆ button in its header): better prices, more slots, higher caps.',
    goal: 'Unlock or upgrade buildings 3 times', reward: { coins: 150, gems: 2 } },

  // ── Elder's second chain: the Wilds, bosses, PvP (shown on the Elder after his first chain) ──
  { chain: 'wild_attack', id: 'qw_attack', npc: 'elder', title: 'Strike First', target: 2, key: 'wild_attack', minLevel: 2,
    teach: 'Use ATTACK near a monster. Misses do not count. Weak Normal monsters (3+ levels below you) fall at once; other enemies are stunned for 3 seconds when battle begins, and you start with +20% ULT.',
    goal: 'Attack 2 enemies in the Wilds', reward: { coins: 180 }, go: 'wilds' },
  { chain: 'wild_attack', id: 'qw_spark', npc: 'elder', title: 'Follow the Sparks', target: 3, key: 'wild_spark',
    teach: 'Look for sparks around roaming enemies on fresh maps in Zones 1 to 5. Their two tricks alternate. Check NEXT before you drop. Quick Kills count too!',
    goal: 'Defeat 3 sparkling foes', reward: { coins: 200 }, go: 'wilds' },
  { chain: 'local_sites', id: 'qw_local', npc: 'elder', title: 'A Local Secret', target: 1, key: 'local_site',
    teach: 'Tap the star at the entrance of a local site. Solve a puzzle, choose a reward or use MARK THE PASS to find the hidden approach to the boss.',
    goal: 'Complete a gold-star event', reward: { gems: 1, coins: 60 }, go: 'wilds' },
  { chain: 'encounters', id: 'qw_events', npc: 'elder', title: 'Strange Meetings', target: 3, key: 'wild_event',
    teach: 'A <b>?</b> in the Wilds is an encounter. Every button says what it can pay and what it can cost. A gold button is a choice only your class has!',
    goal: 'Finish 3 encounters', reward: { coins: 90, gems: 1 }, go: 'wilds' },
  { chain: 'encounters', id: 'qw_kind', npc: 'elder', title: 'A Warm Heart', target: 5, key: 'kindness',
    teach: 'Kind choices pay less today, but each one fills your <b>Kindness</b>. At 5 the Wilds send you a gift.',
    goal: 'Earn 5 Kindness', reward: { coins: 100, loot: { star_frag: 1 } }, go: 'wilds' },
  { chain: 'bossroom', id: 'qw_room', npc: 'elder', title: 'Look Around First', target: 1, key: 'boss_room',
    teach: 'Every guardian room holds a <b>story</b> (the ? by the wall). Your choice there can cost the guardian HP or stun it. After the win, the chained <b>hoard</b> opens too!',
    goal: 'Finish a story or open a hoard in a guardian room', reward: { coins: 80, gems: 1 }, go: 'wilds' },
  { chain: 'bossroom', id: 'qw_hoard', npc: 'elder', title: 'Tales of Ten Guardians', target: 6, key: 'boss_room',
    teach: 'The first hoard of a day in each zone and mode always holds <b>RARE or better gear</b>. Visit different guardians to fill your bag.',
    goal: 'Finish 6 stories or hoards', reward: { coins: 100, loot: { star_frag: 2 } }, go: 'wilds' },
  // PATCH 254: the locked gates
  { chain: 'gates', id: 'qw_gate', npc: 'elder', title: 'Who Locked This?', target: 1, key: 'boss_door',
    teach: 'A gate stands before every guardian now, and each zone has its own lock. <b>Walk up to it</b> and it tells you what it wants. Pink marks on the mini-map show the way.',
    goal: 'Open the gate to a guardian on a fresh trip', reward: { coins: 100, loot: { enh_stone: 2 } }, go: 'wilds' },
  { chain: 'gates', id: 'qw_gates', npc: 'elder', title: 'Master of Locks', target: 6, key: 'boss_door',
    teach: 'Levers, torches, gems, a hungry yeti, a jailer, hot iron, riddles, star signs, a lost clock and sleeping lanterns: no two locks are alike.',
    goal: 'Open 6 gates', reward: { coins: 100, loot: { star_frag: 2 } }, go: 'wilds' },
  { chain:'rescue', id:'qw_rescue', npc:'elder', title:'Paws in the Snow', target:1, key:'fox_rescue',
    teach:'Find RESCUE in a fresh Zone 1–5 trip. Guide the fox across snow to the key, then its cabin. You can backtrack freely.',
    goal:'Bring a lost fox home', reward:{gems:1,coins:50}, go:'wilds' },
  { chain: 'puzzles', id: 'qw_puzzle', npc: 'elder', title: 'Winter Riddles', target: 1, key: 'winter_puzzle',
    teach: 'Start a fresh trip in Zones 1-5. Find the courtyard marked PUZZLE and tap its gold star. Retries are free!',
    goal: 'Solve a winter puzzle', reward: { coins: 100 }, go: 'wilds' },
  { chain: 'local_sites', id: 'qw_trial', npc: 'elder', title: 'A Worthy Rival', target: 1, key: 'trial_win',
    teach: 'Tap a gold star and preview GUARDIAN TRIAL. Read the attack pattern before you commit. Winning replaces the normal site reward.',
    goal: 'Win a Guardian Trial', reward: { coins: 100 }, go: 'wilds' },
  { chain: 'wilds', id: 'qw_chest', npc: 'elder', title: 'Into the Wilds', target: 3, key: 'chest',
    teach: 'The <b>Village Gate</b> leads to the Wilds. Monsters chase you; chests hide loot. Dying only costs XP.',
    goal: 'Open 3 chests in the Wilds', reward: { coins: 90 }, go: 'wilds' },
  { chain: 'wilds', id: 'qw_landmark', npc: 'elder', title: 'Places of Power', target: 3, key: 'landmark',
    teach: 'Every map has 5 landmarks (purple dots on the minimap): ruins, a hut, a big tree, a spring and a pit.',
    goal: 'Complete 3 landmarks', reward: { coins: 100 }, go: 'wilds' },
  { chain: 'wilds', id: 'qw_elite', npc: 'elder', title: 'Elite Hunter', target: 3, key: 'elite', minLevel: 5,
    teach: 'Glowing <b>elite</b> monsters hit harder but drop better gear.',
    goal: 'Defeat 3 elite monsters', reward: { item: 'head_hunterhorns' }, go: 'wilds' },
  { chain: 'wilds', id: 'qw_boss2', npc: 'elder', title: 'The Snowman King', target: 1, state: beat(6), minLevel: 5,
    teach: 'Each zone boss waits at the far north of its map. Beat the Zone 2 boss!',
    goal: 'Beat the Zone 2 boss', reward: { cores: 1, gems: 2 }, go: 'wilds' },
  { chain: 'wilds', id: 'qw_pvp', npc: 'elder', title: 'Arena Debut', target: 1, key: 'pvp', minLevel: 6,
    teach: 'The <b>PvP Arena</b> (top bar) lets you fight other players\' heroes, or a friend live.',
    goal: 'Win 1 PvP battle', reward: { gems: 2, coins: 120 }, go: 'pvp' },
  { chain: 'wilds', id: 'qw_boss4', npc: 'elder', title: 'The Frozen Queen', target: 1, state: beat(12), minLevel: 10,
    teach: 'Beat the Zone 4 boss and I will give you my old lantern.',
    goal: 'Beat the Zone 4 boss', reward: { item: 'wpn_elderlantern', perk: 'opening_star' }, go: 'wilds' },

  { chain: "wilds", id: "qw_magma", npc: "elder", title: "Beyond the Peak", target: 1, state: beat(18), needStar: 15,
    teach: "Choose Zones 6-10 at the Gate and cross Magma Hollow. Cross lava rivers where they narrow. Follow the rails to the bridge. Watch the seals before the hammer falls.",
    goal: "Beat the Normal Zone 6 guardian", reward: { sp: 1, cores: 2 }, go: "wilds" },
  { chain: "wilds", id: "qw_candy", npc: "elder", title: "A Sticky Shortcut", target: 1, state: beat(21), needStar: 18,
    teach: "In Candy Cottage, amber syrup slows you. Seek the mint dots and collect heart candies when hurt. Save a few for the Peppermint Witch.",
    goal: "Beat the Normal Zone 7 guardian", reward: { cores: 2 }, go: "wilds" },
  { chain: "wilds", id: "qw_meteor", npc: "elder", title: "Falling Stars", target: 1, state: beat(24), needStar: 21,
    teach: "Nebula Owl aims at tall stacks. Clear underneath the arrow blocks to land them at the bottom, or hit them directly with NOVA.",
    goal: "Beat the Normal Zone 8 guardian", reward: { cores: 2 }, go: "wilds" },
  { chain: 'wilds', id: 'qw_clock', npc: 'elder', title: 'Out of Time', target: 1, state: beat(27), needStar: 24,
    teach: 'Gears jam only together. Hit every gear on the board with a blast before Clockwork Stag moves, and they all fall out at once.',
    goal: 'Beat the Normal Zone 9 guardian', reward: { cores: 2 }, go: 'wilds' },
  { chain: 'wilds', id: 'qw_aurora', npc: 'elder', title: 'The Light at the End', target: 1, state: beat(30), needStar: 27,
    teach: 'Aurora Seraph hangs up lanterns that heal it every turn. Break the lamps first, then cut the root of the vine.',
    goal: 'Beat the Normal Zone 10 guardian', reward: { sp: 2, cores: 3 }, go: 'wilds' },
  // PATCH 252: Zones 6-10 have monsters, materials and gear sets of their own
  { chain: 'realms', id: 'qr_natives', npc: 'elder', title: 'Strangers Beyond the Peak', target: 5, key: 'realm_foe', needStar: 15,
    teach: 'Ten new monsters live in Zones 6 to 10 and each walks its own way. Moles wait under the earth. Cats, beetles and foxes crouch before they leap: step aside, then strike.',
    goal: 'Defeat 5 monsters in Zones 6 to 10', reward: { coins: 100, loot: { enh_stone: 8 } }, go: 'wilds' },
  { chain: 'realms', id: 'qr_kit', npc: 'forge', title: 'Made Beyond the Peak', target: 2, needStar: 15, state: s => matchingPieces(s, 6),
    teach: 'Each zone from 6 to 10 drops its own Legendary set from elites and guardians. Two pieces switch on the set passive.',
    goal: 'Wear 2 pieces of one Zone 6 to 10 set', reward: { cores: 2, loot: { star_frag: 2 } }, go: { fac: 'cabin', sub: 'hero' } },
  // PATCH 253: the floors of Zones 8-10
  { chain: 'realms', id: 'qr_gates', npc: 'elder', title: 'Two Doors, One Step', target: 3, key: 'star_gate', needStar: 21,
    teach: 'In Zone 8 the star rings stand in pairs of one colour. Step into one and you step out of the other, far away. Monsters cannot follow.',
    goal: 'Travel through 3 star rings in Zone 8', reward: { coins: 600, loot: { enh_stone: 6 } }, go: 'wilds' },
  { chain: 'realms', id: 'qr_trial', npc: 'elder', title: 'Three Sleeping Stars', target: 3, key: 'star_trial', needStar: 21,
    teach: 'The golden ring leads to an island in the void. Every fight you win there wakes a star, and the star throws a bridge of light to a chest.',
    goal: 'Win 3 waves of the Trial of Three Stars', reward: { sp: 1, loot: { star_frag: 2 } }, go: 'wilds' },
  { chain: 'realms', id: 'qr_belts', npc: 'forge', title: 'On the Move', target: 60, key: 'belt_ride', needStar: 24,
    teach: 'Belts in Zone 9 carry you and your enemies. Red lamps blink before the clock strikes, then every belt turns round.',
    goal: 'Ride the belts of Zone 9 for 60 steps', reward: { coins: 800, loot: { enh_stone: 8 } }, go: 'wilds' },
  { chain: 'realms', id: 'qr_ice', npc: 'elder', title: 'Under the Lights', target: 60, key: 'ice_glide', needStar: 27,
    teach: 'Northern lights freeze every lake in Zone 10. Glide across, monsters stay ashore. When cracks show, get off the ice.',
    goal: 'Glide 60 steps over the frozen lakes of Zone 10', reward: { coins: 100, loot: { star_frag: 2 } }, go: 'wilds' },
  // Post-story quests use permanent state, so existing heroes get credit and repeats cannot inflate progress.
  { chain: 'postgame', id: 'qe_final_guardian', npc: 'elder', title: 'The Last Guardian', target: 1, state: beat(15), needStar: 12,
    teach: 'Defeat Demon Lord Krampus in Normal to restore the Star of Warmth and unlock Hard Mode after the epilogue.',
    goal: 'Defeat the Zone 5 boss in Normal', reward: { sp: 2, cores: 1 }, go: 'wilds' },
  { chain: 'postgame', id: 'qe_new_winter', npc: 'elder', title: 'A New Winter', target: 1,
    state: s => Object.values(s.hardCleared || {}).filter(Boolean).length, needStar: 15,
    teach: 'Select HARD at the Village Gate. Guardians are stronger and give better rewards. Win your first Hard boss fight.',
    goal: 'Clear 1 Hard zone', reward: { cores: 2 }, go: 'wilds' },
  { chain: 'postgame', id: 'qe_beyond_blizzard', npc: 'elder', title: 'Beyond the Blizzard', target: 3,
    state: s => Object.values(s.hardCleared || {}).filter(Boolean).length, needStar: 15,
    teach: 'Hard zones open in order. Defeat three different guardians to prove your strength.',
    goal: 'Clear 3 different Hard zones', reward: { sp: 2, cores: 2 }, go: 'wilds' },
  { chain: 'special', id: 'qe_special', npc: 'elder', title: 'A Gift of Winter', target: 3, needStar: 15,
    key: 'class_special', teach: 'Clear Frost Tower Floor 10. Break 12 blocks of your STRIKE color in PvE to fire your class special. Watch SPECIAL beside the board.',
    goal: 'Trigger 3 class specials', reward: { coins: 200, cores: 2 }, go: { fac: 'cabin', sub: 'skills' } },
  { chain: 'runes', id: 'qe_rune', npc: 'elder', title: 'A Mark of Winter', target: 1, needStar: 15,
    state: s => s.runes?.length || 0, teach: 'Clear Frost Tower Floor 1, then equip a rune in Cabin > RUNES. Swap for free. Runes only affect PvE.',
    goal: 'Equip a rune', reward: { coins: 100, cores: 1 }, go: { fac: 'cabin', sub: 'runes' } },
  { chain: 'tower', id: 'qe_tower', npc: 'elder', title: 'Above the Clouds', target: 1, needStar: 15,
    state: s => s.towerBest || 0, teach: 'Clear Hell Zone 1, then choose FROST TOWER at the Gate. Every floor starts at full HP. Defeat costs 40% of current XP. Wins unlock runes.',
    goal: 'Clear Tower Floor 1', reward: { loot: { enh_stone: 15 } }, go: { fac: 'gate' } },
  { chain: 'tower', id: 'qe_summit', npc: 'elder', title: 'Beyond the Summit', target: 20, needStar: 15,
    state: s => s.towerBest || 0, teach: 'Every fourth floor has a guardian. Clear Floor 20 to open Infinity. Your best floor is saved after each victory.',
    goal: 'Clear Tower Floor 20', reward: { sp: 3, cores: 3 }, go: { fac: 'gate' } },
  { chain: 'hell', id: 'qe_hell_first', npc: 'elder', title: 'A Flame in the Frost', target: 1, needStar: 15,
    state: s => Object.values(s.hellCleared || {}).filter(Boolean).length,
    teach: 'Clear Hard Zone 1, then select HELL at the Village Gate. The guardians are fiercer and their elite followers carry exclusive Legendary gear.',
    goal: 'Clear 1 Hell zone', reward: { sp: 2, cores: 2 }, go: 'wilds' },
  { chain: 'hell', id: 'qe_hell_three', npc: 'elder', title: 'Winter Without Mercy', target: 3, needStar: 15,
    state: s => Object.values(s.hellCleared || {}).filter(Boolean).length,
    teach: 'Each Hell zone requires its Hard guardian and the previous Hell clear. Conquer three distinct Hell guardians.',
    goal: 'Clear 3 different Hell zones', reward: { sp: 3, cores: 3 }, go: 'wilds' }
];

export const QUEST_MAP: Record<string, QuestDef> = Object.fromEntries(QUESTS.map(q => [q.id, q]));

export function rewardText(r: QuestReward, itemName?: (id: string) => string, lootName?: (id: string) => string): string[] {
  const out: string[] = [];
  if (r.board) out.push(r.board + ' board skin');
  if (r.sp) out.push(`🌟 +${r.sp} Skill Point`);
  if (r.cores) out.push(`💠 +${r.cores} Boss Core`);
  if (r.item) out.push(`🎁 ${itemName ? itemName(r.item) : r.item} (quest only)`);
  if (r.perk) out.push(`★ ${PERK_TEXT[r.perk].name}: ${PERK_TEXT[r.perk].desc}`);
  if (r.coins) out.push(`💰 ${r.coins}\u00a0G`);
  if (r.gems) out.push(`💎 ${r.gems}`);
  for (const [id, n] of Object.entries(r.loot || {})) out.push(`${lootName ? lootName(id) : id} x${n}`);
  return out;
}
