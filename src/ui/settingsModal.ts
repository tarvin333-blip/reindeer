import { setExplorePaused } from '../explore/exploreScene';
import { CLASSES, type ClassId } from '../data/racesAndClasses';
import { SPECIALS } from '../data/classSpecials';
/**
 * ⚙️ SETTINGS (PATCH 67, user: "fewer buttons on screen"): one gear button on the title screen and
 * the village top bar opens this modal. SETTINGS tab = sound, 18+ mode, cloud save, replay intro /
 * village guide. MANUAL tab = 16 topic tiles + one reading page (keep it short; in-game text is English).
 * A new MANUAL section needs a tile in TOPICS.
 */
import { adjustAudio, audioPreference, type Channel, SFX } from '../audio/sfx';
import { openCloudModal } from '../online/cloudSave';
import { onlineOn, setOnline } from '../online/world';
import { openAccount, settingsAccountRow } from './accountUi';
import { openHeroSelect } from './heroSelect';
import { checkOwner, isOwner, openDev } from './devMode';
import { editBoardView } from './boardView';
import { editControl, setWalkMode, walkMode, type WalkMode } from './touchControls';
import { awakeAlways, setAwakeAlways } from './wakeLock';
import { isAdultMode, persistSave, save } from '../state/saveStore';
import { PATCH } from '../version';
import { startGuidedTutorial } from './guidedTutorial';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { toggleAdultMode, toggleMute } from './screenManager';
import { replayIntro } from './titleScreen';

type Tab = 'settings' | 'manual';
let tab: Tab = 'settings';

const MANUAL: { title: string; lines: string[] }[] = [
  {
    title: '📬 Mail & news',
    lines: [
      'The MAIL button in the village opens the post office. MAIL = letters and gifts, NEWS = events, schedules and updates, WRITE = send a letter.',
      'Write to friends, to anyone who wrote to you, or tap a hero in the village and choose SEND A LETTER. Up to 120 letters of text, 20 letters a day.',
      'A letter can carry a free gift once a day per friend (60 coins and 1 Enhance Stone). You can open 5 friend gifts a day; the others wait.',
      'Letters are not private, so never write passwords, addresses or phone numbers. BLOCK stops letters from someone for good.'
    ]
  },
  {
    title: '🤝 Boss raid (2 players)',
    lines: [
      'World Gate > BOSS RAID. RANDOM PARTNER finds anyone who is searching, or CREATE ROOM and send the 4-letter code to a friend.',
      'Each of you plays your own board, but the boss and its HP are shared. It attacks you both, each on its own clock.',
      'Break 6 or more blocks in one clear to send help. RED: partner hits 30% harder for a while. BLUE: the boss slows for both. GREEN: partner heals. GOLD: partner gets a shield. Bigger clears help more.',
      'TEAM LOCK: now and then the boss braces itself. Each of you gets a colour and a number to break within 16 seconds, and the next piece is the right Crash Orb. Both done: you strike together and the boss is stunned. If not, it hits you both.',
      'DUO FINISH: use your ULT within 12 seconds of your partner to land one more blow from both heroes. The second ULT gauge gets a small push.',
      'Invite a hero you meet in the village: tap them and choose INVITE TO A RAID.',
      'HP 0 or a full board knocks you DOWN. Your partner wakes you by breaking blocks (12, then 18, 24, up to 30). If you are both down, the raid is lost.',
      'Losing costs no XP, coins or loot, and your village HP stays as it was. The first 3 wins each day pay in full: coins and XP x1.5, elite loot, 3 Enhance Stones, 1 gem and 1 Boss Core.',
      'You may help a friend with a boss you have not reached. You are then paid for your own furthest zone.'
    ]
  },
  {
    title: '🌟 Class specials',
    lines: [
      'Clear Frost Tower Floor 10 to unlock a free automatic skill. Check Cabin > Skills > Special. Existing clears count.',
      'In PvE, every 12 blocks of your STRIKE color trigger it. Extra blocks carry over until battle ends. Other colors only help STRIKE. ULT is separate.',
      ...Object.entries(SPECIALS).map(([id, s]) => CLASSES[id as ClassId].en + ' · ' + s.name + ' — ' + s.effect)
    ]
  },
  {
    title: '💀 Defeat & runes',
    lines: [
      'Defeat removes a share of XP earned since your last level, rounded down. You keep your level, coins and gear. Retreat costs no XP. There is no home button in the Wilds: walk to a warp stone or back to the village gate. RETREAT in a fight only takes you back to the map.',
      'Live Duel 2%, ranked PvP 5%, Normal Zone 1 12.5%, other Normal zones 25%, Hard 30%, Hell 35%, Frost Tower 40%, Infinity 45%.',
      'Tower floors 1, 4, 8, 12 and 16 unlock six runes. Equip distinct runes for free in Cabin > RUNES. Slots open at floors 1, 8 and 20. PvP and live duels ignore rune bonuses.'
    ]
  },
  {
    title: '🏰 Frost Tower',
    lines: [
      'Clear Hell Zone 1 and open Frost Tower at the Gate. Each floor starts at full HP. Your saved expedition and village HP stay separate.',
      'Every third floor in a group of four adds an obstacle. Every fourth floor has a guardian and Boss Cores. Floor 20 opens Infinity.',
      'Earn fixed coins, XP and Enhance Stones once per floor. Wins save automatically. Defeat costs XP. Retry at full HP. Meals and buffs are consumed as usual.'
    ]
  },
  {
    title: '😈 Zones, Hard & Hell',
    lines: [
      'Defeat Demon Lord Krampus in Normal Zone 5. Finish or skip the epilogue to unlock Hard.',
      'The World Map has 10 zones. Move past walls and furniture to face the boss in clear sight. In Magma Hollow, lava rivers burn for 2% max HP every half second down to 1 HP. Tap the opposite bank at a narrow crossing. Cliffs and chasms block movement. Follow the rails and cross the bridge to the furnace.',
      'Zone 7: Amber syrup slows movement by 45%. Walk over a heart candy to restore 10% max HP. Each mint dot marks a candy you can use once per expedition. Full HP leaves it untouched.',
      'Candy Mould (Candy Slime): only a blast of its own colour next to it cracks it, or a NOVA.',
      'Frost Vine (Frost Wolf): the root swallows one neighbouring block every enemy turn, up to 4. Blast beside the root to wither it all; creepers can also be cut one by one.',
      'Growing Snowball (Snow Imp, Snowman King): one more hit to break after each enemy turn, up to 3. Pays shield by size.',
      'Linked Gears (Toy Soldier, Nutcracker, Clockwork Stag): a blast beside a gear loosens it. Loosen every gear before the enemy acts and they all burst for damage and slow the enemy.',
      'Hot Ingot (Coal Imp, Krampus, Forgesmith Ram): break it before the number ends to hit the enemy. Cooled iron takes 2 hits.',
      'Heart Lantern (Ice Wisp, Snow Queen, Aurora Seraph): heals the enemy 1.5% max HP every turn. Breaking it heals you 4%.',
      'Zone 8: Meteors resist adjacent blasts. Remove their support to land them on the bottom row, or hit them directly with NOVA.',
      'Zone 8 map: star rings come in pairs of one colour. Step into one and you leave the other, far away. The golden ring leads to an island with the TRIAL OF THREE STARS: every fight you win lights a star and opens a bridge to a chest. Lit stars stay lit, and you can leave between fights.',
      'Zone 9 map: belts carry you, and monsters too. Every 11 seconds the yard clock strikes and all belts turn round; red lamps warn you 2 seconds before. Golden arms sweep round some chests: step in behind the arm. A hit throws you off for 5% max HP, never below 1 HP. An open chest stops its arm.',
      'Zone 10 map: while the northern lights shine, the lakes freeze for 16 seconds. You glide fast and cannot stop at once. Chests wait on islands. When cracks appear, get to land: falling in costs 5% max HP and puts you back on the last shore.',
      'New floors only appear on new maps. A trip you saved before keeps its old map.',
      'Use NORMAL / HARD / HELL at the Village Gate. Hard guardians unlock the next Hard zone. Each Hell zone requires its own Hard clear and the previous Hell clear.',
      'Hard enemies have more HP, stronger attacks, faster ATB and more elites. Battle coins and EXP are +50%; rare and epic gear drops improve.',
      'Hell adds 50% HP, 30% attack and 15% ATB speed over Hard, one extra obstacle per enemy turn, more elites, double Normal battle coins/XP and exclusive Legendary gear from elites and bosses.',
      'Your saved expedition belongs to its selected mode. Starting a new map replaces the saved trip. New hidden class: Coming soon.',
      'Normal adventures and both PvP modes are unchanged.'
    ]
  },
  {
    title: '🧩 Battle board',
    lines: [
      'Tap a column to drop the next piece there. NEXT shows what comes after it.',
      'Shop > DOLLS: six helper dolls. One flies after you in the village and the Wilds and helps a little: more XP, more coins, a small shield, a bit of HP or ULT. PvE only. Buy them with gold; guardians rarely drop one you do not have yet (the twenty-fifth win at the latest). Owning any doll adds AUTO beside the board in fights with ordinary Wilds monsters (not bosses, elites, the tower or other players). AUTO waits a few seconds, drops slowly, never swaps the pair, never uses your ULT and stops when the pile is high.',
      'Shop > SKINS: select a board to see its unlock rule. Buy with gold or earn designs through quests and Hard Mode. Only your equipped skin grants a bonus, in PvE only. Classic Ice is always free. Every skin is alive: dragons breathe, neon flickers, petals fall. The figures stand in front of the blocks: drag them where you like, set size and opacity, switch LEFT or RIGHT off, or show one figure on both sides (x2), in Shop > SKINS or Settings > BOARD SKIN. RESET brings the first look back. FADE WHILE AIMING makes a figure see-through while you aim behind it (off at first). Kitten Christmas moves, and it is a free gift: open your MAIL.',
      'Pairs: tap ⇄ SWAP to flip the two blocks. It works with a second finger while you aim. Settings > TOUCH BUTTONS lets you drag each button and adjust size and opacity.',
      'PC keys: ← → (Numpad 4 6) aim, ↑ (Numpad 8) swap, ↓ (Numpad 2) / Space / Enter drop.',
      'Blocks ONLY break when a round Crash Orb touches blocks of the SAME colour: the whole connected group shatters. Bigger groups = bigger multiplier.',
      'More blocks on the board = Crash Orbs come more often (early zones a lot, later zones less).',
      'Blocks piled above the dashed line = instant defeat. Keep the top clear!',
      'Enemy junk: Ice blocks, Armor Slimes (2 hits), Bomb Imps (explode when the timer hits 0) and cursed chains.'
    ]
  },
  {
    title: '⚔️ Strike, skills & ULT',
    lines: [
      'Damage numbers are exact: red is the HP the enemy lost, a blue shield number is what its shield took. The ⚔ sum already counts its armor; a critical hit adds more. BRACED = at 30% HP only a normal strike breaks its last stand.',
      'Your hero strikes after you break enough blocks of your class colour (shown on the STRIKE bar). Other colours count 1/3.',
      'Chain clears in a row to raise COMBO = more damage.',
      'CHAIN: when one drop sets off several clears in a row, each extra clear boosts heal / shield / gold / ULT gauge +30%.',
      'PURE: a group made of ONE unit only (3+ blocks) hits x1.5 and its unit effect is x1.5. Same-colour groups from different units still break, without the bonus.',
      'Gingerbread General alternates a rising row with two ice drops near the middle. Snowman King alternates a falling row with three ice drops in the lowest columns.',
      'ENEMY BOARD MOVES: each monster has its own HAZARD (ice to your tallest columns, bombs, curses...). Bosses also drop a junk row from the top, push a row up from below, or seal columns for a few turns. The NEXT card and faded tiles / red arrows / bars on the board show the move before it lands.',
      'ICE MAGE PATHS: at LV.20, after Krampus, the Elder’s quest opens Frost Witch and Aurora Sage. Read and switch them in Cabin > PATH. PvE only, not in raids.',
      'PATH TREE: each path has 4 skills of its own, 3 levels each. PATH POINTS are not skill points: 2 at LV.20, then 1 every 2 levels. RESET is free.',
      'A Frost Witch’s enemy cannot be frozen again for 4s after its ice shatters.',
      'PRISM: break 3 colours before your strike = combo +0.5, all 4 colours = +1.0. Teams with more colours get more out of it.',
      'Cleric Smite: extra shafts of light appear at skill levels 3 and 5. The beams descend together for one hit. Judgement strikes three times.',
      'Auto skills fire by themselves when you break N blocks of their colour (side panel shows progress).',
      'A star on the weapon and a dark stage = a big move is coming out, yours or the enemy\'s. The picture hangs for a moment on hard hits, but your blocks never stop.',
      'ULT gauge: what is left after a fight stays for the next one. It empties when you go back to the village (the Cabin keeps a head start). PvP and Raid always start fresh.',
      'ULT button: fills over the fight. An attacking ULT takes the enemy’s HP the moment it lands (the Last Stand line still needs a strike; what it holds back rides your next one). Every ULT also reaches your board and shows what it does: snow freezes the top blocks, the Vanguard throws all enemy junk at the enemy (+30 damage each) and crushes the bottom rows, milk turns columns one colour.'
    ]
  },
  {
    title: '🎴 Deck & colours',
    lines: [
      'Cabin > DECK: pick 5 units. Each unit is one block colour (RED / BLUE / GREEN / GOLD). ⚔ marks your STRIKE colour.',
      'Unit level raises its damage (Forge). Recruit new units at the Tavern.'
    ]
  },
  {
    title: '🌿 Farm',
    lines: [
      'Use BUILD > FLIP to turn a building for free. Opens at hero LV.4: the FARM button on the village map. Nothing there runs on a clock, everything grows by playing.',
      'FIELD: a crop grows when blocks of its colour break in your fights (not in PvP). Crops of another colour next to it help: +25% each, up to +50%.',
      'Your hero does the work: tap as many places as you like, the jobs are done one after the other. A tap on open ground is just a walk. Your units live in the Farmhouse, or in the Unit Lodge once it is built: tap it or UNITS to call them out. A heart over the roof means that somebody wants a pat.',
      'The land starts as a wild forest: tap a tree or rock to clear it, or stroke over many with the hoe, then shape the farm your way. Buildings and decorations can be moved for free.',
      'The land is yours: with the HOE you till beds wherever you like, and drag the land to look around. COMPOST on a growing crop: +50% growth and a bigger harvest.',
      'SEASON ENGINE: the world stays frozen, but the engine (BUILD) turns your farm to SPRING (LV.1), AUTUMN (LV.2) or SUMMER (LV.3). Each season makes two colours grow 25% faster and wakes strange crops. They need a wild seed from Wilds monsters, sell well, and sleep while another season is on.',
      'DECOR: buy lamps, trees, statues and paths, place as many as you like and take them back for half the price. Guardians open more of them.',
      'BUILD: Farmhouse, Scarecrow, Pond, Unit Lodge and Windmill have 5 levels each, made from Wilds materials (level 2 needs Zone 2, and so on). MOVE them any time. Each level opens something and helps a little in fights (not in PvP). The farm is a bonus: you never need it to go on.',
      'Four ripe crops of one kind in a 2x2 square merge into a GIANT crop: 7 instead of 4. Sweep snow off a bed with a tap, or it stops growing.',
      'UNITS: radish teaches POWER, mint TALENT, cabbage SPIRIT: +3% each time, up to 5 times. Each heart of bond makes room for 2 lessons. ↺ gives all crops back. Lessons do not count in PvP.',
      'EVOLVE: a unit with bond ♥5 and 8 lessons can take its evolved form for 2 strange crops of its colour and a Dream Egg (about every third guardian has one, elites rarely). New look everywhere, its own burst when its blocks break, +8% damage and effect against monsters. In PvP only the look counts.',
      'Pat the units with a heart over their head: your deck wants one after every fight you win. Pumpkins and fish raise the bond too.',
      'MAGIC POOLS: three in every fresh map of the Wilds, two casts each. Hold to reel, let go when it RUNS, hold when it DIVES, tap the RUNES. Better rods and hooks are in the TACKLE BOX (at a pool or FARM > FISH). Feasts at the Tavern and special gear at the Forge are made of the catch.',
      'FISHING: each won fight brings 1 bait (up to 5). Pull when the float dips, then hold and let go to keep the fish in the net. Beat guardians for rarer fish.',
      'Tavern > COOK also makes soup and stew from your crops. SELL ALL never takes crops or fish.'
    ]
  },
  {
    title: '🏡 Village',
    lines: [
      'Cabin: gear, deck, skills, recovery bed (🛏). Tap gear to compare it with what you wear (▲ better, ▼ worse), then EQUIP. A green arrow = a plain upgrade. Tap a worn slot to list only that kind; ⇅ changes the order. 📖 shows your class skills. Upgrading the Cabin raises Max HP and DEF.',
      'Item Shop: buffs and food (go into your 🎒 Bag), sell Wilds loot (filter HUNT / FARM / FORGE, ⇅ to sort). A material shows what it can make and how many you have. x5 buys several. SELL ALL keeps Enhance Stones, Star Fragments and Golden Baubles.',
      'Item Shop > STALLS (when the market is open): trade with other heroes. Give your stall a name and put up to 3 things on it, for half to three times the usual price. The market keeps 5%. Trading needs the Google sign-in, looking round does not.',
      'Tavern > COOK: 3 + 3 of a zone\'s monster materials make its meal. Eat it from the Bag or in the Tavern: it helps in your next 5 fights (not in PvP). One meal at a time.',
      'Forge > CRAFT, further down: once a zone\'s guardian is beaten, its set gear can be made from that zone\'s materials. You choose the piece.',
      'Beat Normal Krampus to reveal Winter Market goods at Shop LV.6–10. Packs deliver supplies to the Bag or materials immediately; all bag slots must have room. Star Fragments remain earned rewards.',
      'Forge: craft and ENHANCE gear (+1 to +18), upgrade units. Tavern: recruit units, bonds, crit.',
      'Village Gate: World Map, explore the Wilds, boss challenges.',
      'A red mark on a building button means something is ready there: skill points to spend, a sure ENHANCE for gear you wear, or a meal you can cook.'
    ]
  },
  {
    title: '🔨 Gear & enhance',
    lines: [
      'Gear rarity: COMMON (grey), RARE (blue), EPIC (purple), LEGENDARY (orange). Rare gear drops from Wilds monsters: elites and bosses drop more, deeper zones drop better. Hell elites and bosses can drop exclusive Legendary gear from Zone 1.',
      'A drop you already own becomes 🪨 Enhance Stones.',
      'Forge > ENHANCE: +1 to +18, every + raises all the item\'s stats (+10 ≈ double). Costs coins + 🪨 stones; +7 and up also ⭐ Star Fragments.',
      'Your hat and weapon show on your hero, and other players see them too. Enhance the weapon and it glows: +3 green, +5 yellow, +7 orange, +9 red, +10 to +12 with sparkles, +13 whirlwind, +15 fire, +17 stars, +18 all of it. Settings > Show my hat hides the hat (its stats stay).',
      '+1 to +5 never fail. Only +6 to +15 can fail: you only lose the materials (the item never breaks), and every fail adds +8% to the next try.',
      'Forge LV.10 and Tower Floor 20 unlock Windrunner Hood (speed), Glacier Plate (defense), Solstice Staff (magic) and +16 for any gear. These Epic blueprints are craft-only.',
      'Infinity 4 unlocks +17 and Infinity 8 unlocks +18. Ranks +16 to +18 always succeed. Infinity awards 1 Star Fragment per floor or 4 on guardian floors.',
      'Hard Zone 1 unlocks village LV.9 (Forge +12). Hell Zone 1 unlocks LV.10 (Forge +15). Each rank above +10 adds 18% of base stats. PvP uses up to LV.8 buildings and +10 gear.',
      'Forge: filter by slot; ✓ CAN lists only what you can make now; faded = cannot pay yet; recipes compare with what you wear. Forge level caps the +: LV.1 = +4 … LV.7–8 = +10. SALVAGE unused gear for stones. SELL ALL in the Item Shop keeps stones and Star Fragments.'
    ]
  },
  {
    title: '🛡 Gear colours & sets',
    lines: [
      'Every piece has a block colour (RED / BLUE / GREEN / GOLD, shown on the item card). RARE and better pieces add a colour bonus whenever blocks of that colour break: RED charges your strike faster, BLUE can CHILL the enemy, GREEN heals a little per block, GOLD adds a small shield per block. Epic and Legendary give more.',
      'SETS: At Hero LV.3, see the Smith for A Matching Pair and The Final Piece. Keep the pieces equipped until you claim each reward.',
      'Match head + body + weapon of the same set. 2 pieces = a set passive. All 3 = a SET SKILL that fires when you break 6 or more blocks of the set colour in ONE clear (15 s cooldown).',
      'Sets: Gingerbread Guard and Holly Warden (zone 1), Snow King (zone 2), Marshal Nutcracker (zone 3), Star Festival and Frozen Queen (zone 4), Krampus\' Pact (zone 5, cursed: less HP, more damage).',
      'Beyond the story: Caldera Smith (zone 6, strikes set the enemy on fire), Sugar Rush (zone 7, green clears give HASTE), Starless Deep (zone 8, CHAINS call falling stars), Clockwork Hour (zone 9, strikes turn the enemy\'s clock back), Aurora Shrine (zone 10, a veil halves a hit every 15 s). From zone 6 on, every zone mostly drops its own set.',
      'Weapons belong to a class: swords to the Striker, shields to the Vanguard, staffs, bells, bows and scythes to theirs. Axes, the hammer, the Candy Greatsword, the lantern and the Solstice Staff fit every hero.',
      'Weapons for your own class drop most often. After 5 pieces of gear without one, the next RARE or better piece is a weapon for you, as long as one you do not own can drop there.'
    ]
  },
  {
    title: '❤️ HP',
    lines: [
      'Max HP: hero level, Cabin level, gear with HP, meal buff (+12% for one fight).',
      'Heal: Cabin bed, soup / stew from the Bag, Crystal Spring or Giant Tree in the Wilds.',
      'HP carries over between Wilds fights.'
    ]
  },
  {
    title: '📜 Quests',
    lines: [
      'New features open after the story, after Hard and Hell Zone 1, and in the Frost Tower. The Elder shows you each one in the village and pays you for the tour.',
      'Villagers with a <b>?</b> have a quest (pale ? = new, gold ? = done, come back to claim). <b>!</b> = a free gift or event.',
      'Quests arrive one or two at a time. Finish one, or win a few fights, and the next one shows up. Training can be left with SKIP.',
      'Each villager teaches one part of the game: Elder = blocks & combat (and later the Wilds), Smith = gear & forge, Shopkeeper = items & bag, Bartender = units, bonds & skills.',
      'Rewards you cannot get anywhere else: skill points, Boss Cores, quest-only gear and board perks (Opening Star, Chain Star, Orb Magnet).',
      'The 📜 bar at the top tracks one quest. Tap it for the Quest Log: ACTIVE / NEW / DAILY / BOUNTY / DONE, with GO to jump to the right place.',
      'DAILY (from hero LV.3): three small tasks a day, one on the board, one in the Wilds, one in the village. They count by themselves; claim all three for 2 Snow Gems and 3 Enhance Stones. Missing a day costs nothing.'
    ]
  },
  {
    title: '🌲 The Wilds',
    lines: [
      'Gold-star sites: choose a regular reward or preview GUARDIAN TRIAL. BACK costs nothing. Win the fight for Elite loot and one Star Fragment. The site closes after a win.',
      'Drag the joystick or tap the ground to walk. Settings > WALK WITH picks one of them or both. Settings > TOUCH BUTTONS moves and resizes the joystick and ATTACK. Touching an enemy starts a normal fight. Press ATTACK (Space on keyboard) to swing even without a target. A miss gives no rewards. A highlighted button means a target is in reach. Attack effects aim in 8 directions. Striker/Vanguard 2 tiles, Scythe 2.5, Cleric 4.5, Frost 5, Archer 5.5; large bosses extend reach.',
      'Sparkling foes appear on fresh maps in Zones 1 to 5. Thorn Pine ices the middle then curses a block. Drift Yeti seals one edge then targets high stacks. Hex Penguin curses two blocks then drops armor into gaps.',
      'Rift Owl seals an inner column then ices low stacks. Fork Imp bombs the middle then drops armor on tall stacks. Watch NEXT for their alternating moves.',
      'Zones 6 to 10 have monsters of their own. Magma Crab brings hot ingots, Forge Mole hides in the earth and pushes a row up, Crumb Cupcake and Gummy Bear bring candy moulds, Star Jelly and Eclipse Cat bring meteors, Cuckoo Clock and Brass Beetle bring gears, Shrine Fox and Lantern Ghost hang up healing lamps. Cats, beetles and foxes crouch, then leap: step aside while they crouch.',
      'DUST CLOUDS: up to eight avatars of real players walk each map and fight the monsters they meet. Press ATTACK, tap the cloud or walk into it to help: the monster is already hurt, you get the full reward and a thank-you in coins. Nobody can take a monster from you for good: a new one turns up somewhere else. Elites are too strong for them alone.',
      'Quick Kill: Normal monsters at least 3 levels below you die instantly with the usual coins, XP and loot. Elite, Boss, Hard and Hell enemies always require battle.',
      'First Strike: one free ATK-based hit, +20% ULT gauge and 3 seconds of enemy stun once the board is ready. Attacks cannot pass through walls.',
      'Follow the winding path north. Walk up to a sparkling chest for loot once. Tap a used chest nearby to open or close its lid. Melted tracks freeze over safely.',
      'New trips lead through Whiteout Pass, Glacier Cavern and Frost Rift to the Ice Citadel. Look for crossings in the rift. Blizzards do not damage you.',
      'RESCUE appears in a fourth courtyard on new trips in Zones 1–5. Move one tile at a time, collect the key and reach home for 30–70\u00a0G once per trip. Leaving resets only the route.',
      'Fresh trips in Zones 1-5 have a third courtyard marked PUZZLE. Follow the clue to earn one Enhance Stone per trip. Retry freely or leave and start over later.',
      'Tap the gold star in front of a local site to walk there and explore, or press E nearby. The star disappears after you collect a reward. MARK THE PASS reveals the approach on your mini-map.',
      '? = an encounter. There are 25 of them and eight per map. Each button shows its reward, its risk and the odds. The gold button belongs to your class only. Kind choices fill Kindness: at 5 you get 2 gems, 5 Enhance Stones and a Star Fragment.',
      'Gates: on every fresh trip a locked gate stands before the guardian, with a different lock in each zone. Walk up to it to read what it wants. What you need is then marked in pink on the mini-map, and the strip under the HUD keeps the count. A gate you opened stays open for the whole trip and pays coins and an Enhance Stone. Nothing there can knock you out, and you can try again as often as you like.',
      'Guardian rooms: the ? inside is the story of that boss. Choices there can take up to 16% of its HP, stun it for up to 6 seconds or pay you. It sees you only when you come close, so look around first. The chained hoard opens after the win: RARE or better gear, a Star Fragment, a gem and stones, once a day per zone and mode (a small chest after that).',
      'Also look for chests and 5 landmarks (ruins, hut, giant tree, spring, deep pit).',
      'Find the narrow crossing along the north bank. Some turns lead to dead ends. Tap only explored ground inside the pass. Beat the zone boss to unlock the next zone. Dying only costs XP.'
    ]
  },
  {
    title: '🧠 Skill points',
    lines: [
      'Your first LV.3 skill chooses your main path. The other path stops at LV.2. RESET refunds all SP. Skills surge at LV.3 and LV.5, and look bigger and fuller there too. Level up for SP. Only major victories and trials grant extra points.',
      'Vanguard: DEF adds to Thorns even on blocked hits. Iron Counter scales with ATK, DEF and the hit absorbed.',
      'Skill levels 1-3 cost 1 point, levels 4 and 5 cost 2.',
      'CLASS ART (Cabin > SKILLS > ART) is your class passive with five ranks: they cost 2, 3, 4 and 5 points and open at hero LV.6, 12, 20 and 28. Ranks 3 and 5 add a new move with its own effect.',
      '1 point per hero level. Cabin > SKILLS. Every class has a skill tree: 2 branches, each ending in a ★ capstone. ▲ = you can level it now; the little squares are its level.',
      'ULT ranks 2 to 5 cost 1, 2, 3 and 4 Boss Cores from zone bosses.',
      'IRON WEIGHT (Vanguard): his DEF and half of his shield are added to every strike. The shield is not used up. The IRON card beside the board shows the damage it adds.',
      'SAVED LIGHT (Cleric): every heal is also kept as light, even at full HP, up to 2.5 times her MAG. It bursts out after the next strike. In duels she holds less.',
      'SKILLS ON THE BOARD: some skills also do a small version of the ULT to your blocks. It works ONCE, then again after you use your ULT. The skill card beside the board shows it.',
      'CUT (Striker: Flurry Slash LV.3): cuts 2 to 4 lone blocks or junk in two and adds 40% ATK each to your next strike. Never a group you are building. LIGHT (Cleric: Smite LV.3): gives 2 to 4 lone blocks the colour of the group beside them.',
      'STONE BLOCKS (Vanguard: Shield Slam or Bulwark LV.3, Earthsplitter): match them by colour as always. Each gives shield, and its rock falls and crushes the block below. His ULT throws every one at the enemy (+60 damage each).',
      'ICE BLOCKS (Ice Mage: Ice Lance or Aurora Ward LV.3, Blizzard): junk beside one is frozen and does not count down, grow or heal the enemy. Broken, it hits with shards and chills. Her ULT shatters them all and freezes the enemy 0.4 s longer for each.',
      'MERGED: when a Stone or Ice Block merges, one shell closes round the whole block. The gems on the shell count the Stone or Ice Blocks inside: 1 gem pays once, 3 gems pay three times. The ULT takes only the shell, the merged block stays.'
    ]
  },
  {
    title: '🏆 PvP',
    lines: [
      'RANKS shows the top heroes, RIVALS picks three near your ELO. Tap a hero, check their deck and the stakes, then CHALLENGE. They fight as avatars with their owner\'s real combo skill. Changes ELO.',
      'TEAM is what others fight when they challenge you. Update it after you change gear or units.',
      '🔴 LIVE DUEL: 🎲 RANDOM MATCH finds anyone who is searching, or CREATE ROOM and send the 4-letter code to a friend. Both play your own boards at once; every hit lands for real. Friendly: no ELO. Duels have no cut-in scenes, so phones keep up.',
      'HP in PvP is shown in %: an avatar has a bigger HP pool than your own hero, but it hits softer, so only the % matters.',
      'The heroes walking in your village are real players who are there right now. Tap one to see their card or add them as a friend.',
      'Wilds: heroes on the same map see each other (blue dots on the minimap, seen through the fog). A new trip starts on the map of somebody who is already out there; JOIN on the World Map does the same. Monsters, chests and loot are your own.',
      'PK: the button under the minimap, off by default. Red names have PK on. Two heroes with PK on can ATTACK each other; the fight is a live duel. Winner: coins and XP (first 5 wins a day). Loser: -5% current XP, back to the last warp stone with half HP. Coins, loot and gear are never taken.',
      'AVATARS: while players are away, the last look of their heroes walks the Wilds (lilac names, lilac dots on the minimap). Stand beside one and press ATTACK, or tap it, to challenge it. With PK on they come for you. A win pays coins and XP and shares the 5 paid wins a day; losing costs the same as PK. Their owners lose nothing.',
      'Meeting others uses very little data. Switch it off in Settings > Meet online heroes.'
    ]
  },
  {
    title: '☁️ Save',
    lines: [
      'Switch to another app and the game goes silent and waits for you. The screen stays on while the game plays itself; Settings > Keep screen on holds it all the time. In a split screen or small window the game shrinks to fit.',
      '⚙️ is on every screen. Opening it holds a fight and the Wilds still (not a live duel or raid). Your account, cloud save and hero switch are offered at home only.',
      'All sound mutes everything. Nature is the wind and birds in the Wilds. Effects are blows and buttons. Your levels stay on this device.',
      'The game saves on this device automatically. Without signing in you play as a GUEST (this device only).',
      'Up to 4 heroes: PLAY on the title screen opens YOUR HEROES. Tap a slot to see that hero and press PLAY, or pick an empty slot for a NEW HERO. 🗑 deletes (asks again). BACKUPS on that screen keeps a copy of every hero for each day you play, and one from before a hero is deleted or replaced: tap a copy to bring it back. In the village: ⚙️ > SWITCH HERO.',
      'NEW VERSION: when an update is ready, one line runs under the game (never in a fight). Press REFRESH whenever you like: your hero is saved and you come straight back to the village.',
      'Settings > 👤 SIGN IN links all your heroes to your Google account: they save to the cloud and load on any device you sign in on. Heroes already on this device are linked the first time you sign in.',
      'Settings > CLOUD SAVE gives a recovery code to move your hero to another phone.'
    ]
  }
];

function onScreen(id: string): boolean {
  return !!document.getElementById(id)?.classList.contains('active');
}

/** Manual tiles in learning order: [first emoji of the section title, short tile name]. */
const TOPICS: [string, string][] = [
  ['🧩', 'Board'], ['⚔️', 'Skills'], ['🎴', 'Deck'], ['❤️', 'HP'],
  ['🏡', 'Village'], ['🌲', 'Wilds'], ['📜', 'Quests'], ['😈', 'Zones'],
  ['🌿', 'Farm'], ['🔨', 'Gear'], ['🛡', 'Sets'], ['🧠', 'Points'], ['🌟', 'Class'],
  ['📬', 'Mail'], ['🤝', 'Raid'], ['🏰', 'Tower'], ['💀', 'Runes'], ['🏆', 'PvP'], ['☁️', 'Save']
];
let topic = 0;

const sw = (on: boolean, act: string, name: string) =>
  `<button class="set-sw ${on ? 'on' : ''}" aria-label="${name}" aria-pressed="${on}" onclick="settingsAct('${act}')"><i></i><span>${on ? 'ON' : 'OFF'}</span></button>`;

function mixerRow(key: Channel, icon: string, label: string): string {
  const { level, off } = audioPreference(key);
  return `<div class="set-row set-mix">
    <label for="mix-${key}">${icon} ${label}</label>
    <input type="range" min="0" max="100" id="mix-${key}" value="${level}" style="--v:${level}%">
    <output for="mix-${key}">${level}</output>
    ${sw(!off && level > 0, key, label)}
  </div>`;
}

function settingsHtml(): string {
  const tile = (icon: string, label: string, act: string) =>
    `<button class="set-tile" onclick="settingsAct('${act}')"><span>${icon}</span><b>${label}</b></button>`;
  const home = onScreen('titleScreen') || onScreen('lobbyScreen'); // changing the hero or the account is for home only
  const fighting = onScreen('battleScreen');
  return `
    ${home ? settingsAccountRow() : ''}
    <div class="set-group">SOUND</div>
    <div class="set-row"><span>🔊 All sound</span>${sw(!save.muted, 'mute', 'All sound')}</div>
    <div class="set-mixes ${save.muted ? 'muted' : ''}">${mixerRow('bgm', '🎵', 'Music')}${mixerRow('amb', '🌲', 'Nature')}${mixerRow('sfx', '🔔', 'Effects')}</div>
    <div class="set-group">GAME</div>
    <div class="set-row"><span>🔞 18+ mode</span>${sw(isAdultMode(), 'adult', '18+ mode')}</div>
    <div class="set-row"><span>💡 Keep screen on</span>${sw(awakeAlways(), 'awake', 'Keep screen on')}</div>
    <div class="set-row"><span>🎩 Show my hat</span>${sw(!save.hideHat, 'hat', 'Show my hat')}</div>
    ${fighting ? '' : `<div class="set-row"><span>👥 Meet online heroes</span>${sw(onlineOn(), 'online', 'Meet online heroes')}</div>`}
    <div class="set-row set-walk"><span>🕹 Walk with</span><span class="set-seg">${([['tap', 'TAP'], ['stick', 'STICK'], ['both', 'BOTH']] as const).map(([k, n]) => `<button class="${walkMode() === k ? 'on' : ''}" aria-pressed="${walkMode() === k}" onclick="settingsAct('walk-${k}')">${n}</button>`).join('')}</span></div>
    <div class="set-tiles">
      ${tile('🕹', 'TOUCH BUTTONS', 'controls')}
      ${tile('🖼', 'BOARD SKIN', 'board')}
      ${isOwner() && !fighting ? tile('🔨', 'DEV MODE', 'dev') : ''}
      ${home ? tile('☁️', 'CLOUD SAVE', 'cloud') : ''}
      ${onScreen('titleScreen') ? tile('🎬', 'REPLAY INTRO', 'intro') : ''}
      ${onScreen('lobbyScreen') ? tile('👥', 'SWITCH HERO', 'heroes') + tile('📖', 'VILLAGE GUIDE', 'guide') : ''}
    </div>
    <div class="set-ver">PATCH ${PATCH}</div>`;
}

const sectionOf = (icon: string) => MANUAL.find(s => s.title.startsWith(icon)) ?? MANUAL[0];
/** "Pairs: tap SWAP" reads faster when the lead-in stands out. */
const lead = (l: string) => l.replace(/^([^:.<]{2,44}):/, '<b>$1:</b>');

function manualHtml(): string {
  const sec = sectionOf(TOPICS[topic][0]);
  return `<div class="man-grid">${TOPICS.map(([icon, name], i) =>
    `<button class="set-tile ${i === topic ? 'on' : ''}" onclick="setManualTopic(${i})"><span>${icon}</span><b>${name}</b></button>`).join('')}</div>
    <div class="man-page"><h3>${sec.title}</h3>${sec.lines.map(l => `<p>${lead(l)}</p>`).join('')}</div>`;
}

export function setManualTopic(i: number): void {
  SFX.click();
  topic = i;
  render();
}

function render(): void {
  const body = document.getElementById('settingsBody');
  if (!body) return;
  document.querySelectorAll('#settingsModal .set-tab').forEach(b => b.classList.toggle('on', (b as HTMLElement).dataset.tab === tab));
  body.classList.toggle('manual', tab === 'manual');
  body.innerHTML = tab === 'settings' ? settingsHtml() : manualHtml();
  for (const key of ['bgm', 'amb', 'sfx'] as const) {
    const input = body.querySelector<HTMLInputElement>('#mix-' + key);
    if (!input) continue;
    input.oninput = () => {
      adjustAudio(key, input.valueAsNumber);
      const row = input.parentElement!;
      input.style.setProperty('--v', input.value + '%');
      row.querySelector('output')!.value = input.value;
      const btn = row.querySelector('button')!;
      const on = input.valueAsNumber > 0;
      btn.querySelector('span')!.textContent = on ? 'ON' : 'OFF';
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', String(on));
    };
    if (key === 'sfx') input.onchange = () => SFX.click();
  }
  hydrateAllIcons();
}

export function openSettings(which: Tab = 'settings'): void {
  SFX.open();
  tab = which;
  if (!isOwner()) void checkOwner().then(ok => { if (ok && tab === 'settings') render(); });
  render();
  document.getElementById('settingsModal')?.classList.add('open');
  if (onScreen('exploreScreen')) setExplorePaused(true);
}
export function closeSettings(): void {
  SFX.close();
  document.getElementById('settingsModal')?.classList.remove('open');
  if (onScreen('exploreScreen')) setExplorePaused(false);
}
export function setSettingsTab(t: Tab): void {
  SFX.click();
  tab = t;
  render();
}
export function settingsAct(what: string): void {
  if (what.startsWith('walk-')) { SFX.click(); setWalkMode(what.slice(5) as WalkMode); render(); return; }
  if (what === 'mute') toggleMute();
  else if (what === 'bgm' || what === 'amb' || what === 'sfx') {
    adjustAudio(what);
    if (what === 'sfx') SFX.click();
  }
  else if (what === 'controls') {
    editControl(document.getElementById('settingsBody')!, 'attack');
    return;
  }
  else if (what === 'board') { SFX.click(); editBoardView(document.getElementById('settingsBody')!); return; }
  else if (what === 'adult') toggleAdultMode();
  else if (what === 'dev') { setExplorePaused(false); document.getElementById('settingsModal')?.classList.remove('open'); void openDev(); return; }
  else if (what === 'awake') { SFX.click(); setAwakeAlways(!awakeAlways()); }
  else if (what === 'hat') { SFX.click(); save.hideHat = !save.hideHat; persistSave(); }
  else if (what === 'online') { SFX.click(); setOnline(!onlineOn()); }
  else if (what === 'heroes') {
    document.getElementById('settingsModal')?.classList.remove('open');
    openHeroSelect();
    return;
  } else if (what === 'account') {
    document.getElementById('settingsModal')?.classList.remove('open');
    openAccount();
    return;
  } else if (what === 'cloud') {
    document.getElementById('settingsModal')?.classList.remove('open');
    openCloudModal();
    return;
  } else if (what === 'intro') {
    document.getElementById('settingsModal')?.classList.remove('open');
    replayIntro();
    return;
  } else if (what === 'guide') {
    document.getElementById('settingsModal')?.classList.remove('open');
    startGuidedTutorial('camp', true);
    return;
  }
  render();
}
