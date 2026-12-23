import type { ClassId } from './racesAndClasses';

/**
 * Wilds events as pure data: what stands on the map, what the hero can do, and what each choice pays.
 * The hint under every button is written from the same numbers (`describeChoice`), so it can never lie.
 * Coins and XP are per zone tier. `kind` choices fill the Kindness meter (KINDNESS_GOAL = a gift).
 */
export interface Edge { hp?: number; stun?: number }
export interface Gain {
  coins?: number; gems?: number; xp?: number;
  heal?: number; hurt?: number;             // part of max HP
  loot?: number; rare?: number;             // monster materials / rare finds
  stone?: number; star?: number;            // Enhance Stones / Star Fragments
  bag?: string; buff?: string;              // shop item into the bag / armed for the next fight
  gear?: true | 'rare';                     // 'rare' = rare or better
  map?: 'near' | 'chests';
  kind?: number;
  /** a head start against this trip's guardian: part of its HP gone, seconds of stun */
  edge?: Edge;
}
export interface Outcome extends Gain { p?: number; say: string; fight?: 'normal' | 'elite'; win?: Gain }
export interface Choice { label: string; cls?: ClassId; cost?: number; pay?: number; out: Outcome[] }
export interface WildEvent { id: string; name: string; text: string; /** people and animals leave when it is over */ leaves?: boolean; choices: Choice[] }

export const KINDNESS_GOAL = 5;
export const KINDNESS_GIFT: Gain = { gems: 2, star: 1, stone: 5 };

export const WILD_EVENTS: WildEvent[] = [
  { id: 'merchant', name: 'Wandering Merchant', text: 'A bundled-up trader stamps the snow from their boots. "Cocoa, curios, or a wild guess?"', choices: [
    { label: 'BUY COCOA', cost: 14, out: [{ say: 'Warm to the last drop.', heal: 0.35 }] },
    { label: 'BUY THE MYSTERY BOX', cost: 40, out: [
      { p: 50, say: 'A box inside a box inside a box... full of ore!', stone: 4 },
      { p: 30, say: 'Something golden rolls out.', rare: 1 },
      { p: 20, say: 'A real piece of gear, barely used!', gear: true }] },
    { label: 'CARRY THE CRATES', out: [{ say: '"You did not have to do that!" The trader waves until you are out of sight.', kind: 1, hurt: 0.05, xp: 20 }] },
    { label: 'PERFORM A SWORD DANCE', cls: 'striker', out: [{ say: 'A crowd gathers from nowhere. The hat fills up.', coins: 60 }] }] },
  { id: 'traveler', name: 'Frozen Traveler', leaves: true, text: 'A traveler sits half-buried in the snow, shivering beside a heavy pack.', choices: [
    { label: 'WARM THEM UP', out: [{ say: 'They press your hand. "I will tell everyone about you."', kind: 1, xp: 30 }] },
    { label: 'TRADE FOOD FOR DIRECTIONS', cost: 10, out: [{ say: 'They mark every chest they passed on your map.', map: 'chests' }] },
    { label: 'RUMMAGE THROUGH THE PACK', out: [
      { p: 70, say: 'They were too cold to stop you. The pack was full.', loot: 3 },
      { p: 30, say: 'A trap for thieves snaps shut on your fingers!', loot: 1, hurt: 0.12 }] },
    { label: 'HEAL THE FROSTBITE', cls: 'cleric', out: [{ say: 'Colour returns to their face. They leave you a keepsake.', kind: 1, rare: 1 }] }] },
  { id: 'campfire', name: 'Warm Campfire', text: 'A crackling fire in the snow. Whoever built it left in a hurry.', choices: [
    { label: 'REST', out: [{ say: 'You wake up with snow on your nose and new strength.', heal: 0.45 }] },
    { label: 'COOK A MEAL TO GO', out: [{ say: 'Smells wonderful. You pack it for later.', bag: 'heal_soup' }] },
    { label: 'SIFT THE ASHES', out: [
      { p: 60, say: 'Something hard under the coals.', stone: 3 },
      { p: 40, say: 'Ow! Still hot. You keep the coins, though.', coins: 40, hurt: 0.08 }] },
    { label: 'READ THE TRACKS', cls: 'archer', out: [{ say: 'Three people, one sled, and they hid something nearby.', map: 'chests', loot: 1 }] }] },
  { id: 'altar', name: 'Cursed Altar', text: 'A dark altar hums with Krampus magic. It wants something.', choices: [
    { label: 'OFFER YOUR STRENGTH', out: [{ say: 'The altar drinks, and pays in cold coins.', hurt: 0.15, coins: 75 }] },
    { label: 'PRAY FOR LUCK', out: [
      { p: 50, say: 'The crystal leans toward you.', rare: 1 },
      { p: 50, say: 'Something else heard the prayer!', fight: 'normal', win: { stone: 3 } }] },
    { label: 'BREAK THE CURSE', out: [{ say: 'The guardian of the altar rises!', fight: 'elite', win: { gear: true, kind: 1 } }] },
    { label: 'TALK TO THE SOULS', cls: 'scythe', out: [{ say: 'They only wanted to be heard. They leave their treasure to you.', kind: 1, star: 1 }] }] },
  { id: 'well', name: 'Frozen Well', text: 'An old well, iced over. People say a coin tossed in brings luck.', choices: [
    { label: 'TOSS A COIN', cost: 10, out: [
      { p: 45, say: 'A gem glimmers up!', gems: 1 },
      { p: 35, say: 'The well throws your coin back. And a few more.', coins: 35 },
      { p: 20, say: 'Splash. Nothing happens...' }] },
    { label: 'CLIMB DOWN', out: [
      { p: 55, say: 'The bottom glitters with old wishes.', coins: 55, stone: 1 },
      { p: 45, say: 'The rope is frozen. You fall the last bit.', coins: 25, hurt: 0.12 }] },
    { label: 'CLEAR THE ICE', out: [{ say: 'Fresh water for the next traveler.', kind: 1, heal: 0.15 }] },
    { label: 'RAISE THE WATER', cls: 'frost', out: [{ say: 'You lift the whole well out as one clean column of ice. Gems and all.', gems: 1, coins: 25 }] }] },
  // ───────── twenty new encounters ─────────
  { id: 'snowman', name: 'Lonely Snowman', text: 'A snowman with a crooked hat looks at you. It has no scarf, and its smile is a little sad.', choices: [
    { label: 'GIVE IT A SCARF', cost: 12, out: [{ say: 'The snowman winks. You are quite sure of it.', kind: 1, bag: 'buff_cocoa' }] },
    { label: 'STAY FOR A CHAT', out: [{ say: 'It is a very good listener. You feel rested.', heal: 0.2, xp: 15 }] },
    { label: 'STEAL THE HAT', out: [
      { p: 60, say: 'There were coins inside!', coins: 50 },
      { p: 40, say: 'The snowman stops smiling. It has friends.', fight: 'normal', win: { coins: 60 } }] },
    { label: 'BUILD IT A FRIEND', cls: 'frost', out: [{ say: 'Now there are two. They wave together, and a snowflake turns to crystal in your hand.', kind: 1, gems: 1 }] }] },
  { id: 'icechest', name: 'Chest in the Ice', text: 'A treasure chest, frozen inside a block of clear ice. You can see the lock. You cannot reach it.', choices: [
    { label: 'SMASH THE ICE', out: [
      { p: 65, say: 'Crack! The chest pops open.', coins: 40, loot: 2 },
      { p: 35, say: 'Crack! That was the ice AND the treasure.', loot: 1, hurt: 0.08 }] },
    { label: 'MELT IT SLOWLY', cost: 14, out: [{ say: 'It takes an hour and a bundle of firewood. Everything inside is perfect.', stone: 3, rare: 1 }] },
    { label: 'ONE CLEAN CUT', cls: 'striker', out: [{ say: 'The block slides apart in two halves. The lock too.', stone: 3, coins: 50 }] }] },
  { id: 'star', name: 'Fallen Star', text: 'A star lies in a smoking crater, humming softly. It is still warm.', choices: [
    { label: 'TAKE IT', out: [{ say: 'It burns! But it is yours.', hurt: 0.18, star: 1 }] },
    { label: 'MAKE A WISH', out: [
      { p: 34, say: 'You wished to be stronger.', xp: 60 },
      { p: 33, say: 'You wished to be richer.', coins: 60 },
      { p: 33, say: 'You wished for someone else. The star likes that.', kind: 2, heal: 0.3 }] },
    { label: 'THROW IT BACK UP', out: [{ say: 'It climbs home, and its light shows you the land.', kind: 1, map: 'near' }] },
    { label: 'HOLD UP THE SHIELD', cls: 'vanguard', out: [{ say: 'The star settles into your shield without a hiss.', star: 1, buff: 'buff_aegis' }] }] },
  { id: 'calf', name: 'Trapped Reindeer', leaves: true, text: 'A little reindeer is stuck up to its belly in a snowdrift. It blinks at you.', choices: [
    { label: 'DIG IT OUT', out: [{ say: 'It nuzzles your face and shows you where it found something shiny.', kind: 1, loot: 1, xp: 15 }] },
    { label: 'FEED IT FIRST', cost: 8, out: [{ say: 'Now it is strong enough to carry you for a while.', kind: 1, heal: 0.25, buff: 'buff_haste' }] },
    { label: 'FOLLOW ITS TRACKS', out: [
      { p: 60, say: 'The herd slept beside an old stash.', coins: 45, loot: 1 },
      { p: 40, say: 'Those were not only reindeer tracks...', fight: 'normal', win: { loot: 2, kind: 1 } }] },
    { label: 'LIFT IT WITH ONE ARM', cls: 'vanguard', out: [{ say: 'It has decided that you are its father now.', kind: 2, stone: 2 }] }] },
  { id: 'penguin', name: 'Dice Penguin', text: 'A penguin in a bow tie taps its little table. The dice are already rolling.', choices: [
    { label: 'SMALL BET', cost: 15, out: [
      { p: 55, say: 'You win! The penguin bows.', coins: 32 },
      { p: 45, say: 'The penguin wins. It is very polite about it.' }] },
    { label: 'BIG BET', cost: 45, out: [
      { p: 40, say: 'Triple sixes! The penguin faints.', coins: 90, gems: 1 },
      { p: 60, say: 'The penguin buys a second bow tie with your coins.' }] },
    { label: 'WATCH ITS FLIPPERS', out: [
      { p: 50, say: 'Aha! Loaded dice. It pays you to keep quiet.', coins: 40 },
      { p: 50, say: 'It pokes you with its beak for staring.', hurt: 0.06 }] },
    { label: 'NAME YOUR OWN ODDS', cls: 'archer', out: [{ say: 'You throw the dice without looking. Of course they land.', coins: 45, loot: 1 }] }] },
  { id: 'owl', name: 'Owl Nest', text: 'A snowy owl watches over a nest with one blue egg and a pile of glittering things.', choices: [
    { label: 'GRAB SOMETHING SHINY', out: [
      { p: 55, say: 'Quick fingers!', rare: 1 },
      { p: 45, say: 'Quick claws!', loot: 1, hurt: 0.14 }] },
    { label: 'LEAVE SOMETHING SHINY', cost: 10, out: [{ say: 'The owl hoots, takes off, and circles over every chest it knows.', kind: 1, map: 'chests' }] },
    { label: 'ASK A RIDDLE', out: [{ say: 'The owl thinks about it for a long time. So do you.', xp: 35 }] },
    { label: 'SING A LULLABY', cls: 'cleric', out: [{ say: 'The owl falls asleep, one wing open. Under it, a gem.', gems: 1, heal: 0.2 }] }] },
  { id: 'knight', name: 'Frozen Knight', text: 'A stone knight kneels in the ice, both hands on a glowing sword.', choices: [
    { label: 'KNEEL BESIDE HIM', out: [{ say: 'For a moment the cold does not touch you.', buff: 'buff_aegis', xp: 15 }] },
    { label: 'DRAW THE SWORD', out: [
      { p: 45, say: 'It slides out as if it had been waiting.', gear: true },
      { p: 55, say: 'The knight opens his eyes.', fight: 'elite', win: { gear: true } }] },
    { label: 'POLISH THE ARMOUR', out: [{ say: 'Under the ice, somebody has carved: "Thank you".', kind: 1, stone: 2 }] },
    { label: 'SPEAK HIS NAME', cls: 'scythe', out: [{ say: 'He nods, lets go of the sword, and turns to snow.', kind: 1, gear: true }] }] },
  { id: 'cart', name: 'Broken Toy Cart', text: 'A toy cart with one wheel off. Presents are all over the snow, and no driver in sight.', choices: [
    { label: 'REPAIR THE WHEEL', out: [{ say: 'The cart rolls off on its own. It leaves a tip.', kind: 1, coins: 25, xp: 15 }] },
    { label: 'TAKE A FEW TOYS', out: [{ say: 'Nobody saw. Except the toys.', loot: 2, coins: 15 }] },
    { label: 'WAIT FOR THE THIEVES', out: [{ say: 'They come back for the rest. Perfect.', fight: 'elite', win: { coins: 80, kind: 1 } }] },
    { label: 'BALANCE IT ON AN ARROW', cls: 'archer', out: [{ say: 'The new axle is a little pointy, but it holds.', kind: 1, stone: 3 }] }] },
  { id: 'musicbox', name: 'Giant Music Box', text: 'A golden music box as big as a cottage. The dancer is waiting for somebody to turn the key.', choices: [
    { label: 'WIND IT GENTLY', out: [{ say: 'A slow winter song. Your shoulders drop.', heal: 0.3, xp: 10 }] },
    { label: 'WIND IT ALL THE WAY', out: [
      { p: 50, say: 'It plays so fast that coins fly out!', coins: 65 },
      { p: 50, say: 'It plays so loudly that something wakes up!', fight: 'normal', win: { coins: 65, loot: 1 } }] },
    { label: 'TAKE A SPARE GEAR', out: [{ say: 'The song is one note shorter now.', stone: 3 }] },
    { label: 'DANCE ALONG', cls: 'striker', out: [{ say: 'The dancer bows to you first.', buff: 'buff_haste', gems: 1 }] }] },
  { id: 'fishing', name: 'Ice Fishing Hole', text: 'A stool, a rod, and a round hole in the ice. The float is moving.', choices: [
    { label: 'WAIT PATIENTLY', out: [
      { p: 60, say: 'A fat silver fish. Soup tonight!', bag: 'heal_soup' },
      { p: 40, say: 'A boot. With a coin purse inside.', coins: 45 }] },
    { label: 'PULL WITH ALL YOUR MIGHT', out: [
      { p: 40, say: 'A sunken strongbox!', rare: 1, coins: 25 },
      { p: 60, say: 'It pulled harder. You are very wet now.', hurt: 0.12, loot: 1 }] },
    { label: 'FEED THE FISH', cost: 6, out: [{ say: 'They spell out a shape with their bodies. It is a map!', kind: 1, map: 'near' }] },
    { label: 'FREEZE THE LAKE', cls: 'frost', out: [{ say: 'You pick up the whole catch like fruit.', bag: 'heal_stew', loot: 1 }] }] },
  { id: 'cauldron', name: 'Bubbling Cauldron', text: 'A green brew boils over a tiny fire. The label says: "Probably fine."', choices: [
    { label: 'DRINK IT', out: [
      { p: 40, say: 'You feel fantastic!', heal: 0.5 },
      { p: 30, say: 'Your hair glows. So does your weapon.', buff: 'buff_crit', heal: 0.1 },
      { p: 30, say: 'It was not fine.', hurt: 0.15, xp: 25 }] },
    { label: 'BOTTLE SOME', out: [{ say: 'You will let somebody else decide if it is fine.', coins: 45 }] },
    { label: 'ADD A MATERIAL', pay: 2, out: [{ say: 'It turns gold and spits out ore.', stone: 5 }] },
    { label: 'BLESS THE BREW', cls: 'cleric', out: [{ say: 'Now it really is fine. You take a big flask along.', bag: 'heal_stew', heal: 0.25 }] }] },
  { id: 'presents', name: 'Suspicious Presents', text: 'Three presents in the middle of nowhere. The biggest one has just blinked.', choices: [
    { label: 'OPEN THE SMALL ONE', out: [{ say: 'Socks. And coins in the socks.', coins: 35 }] },
    { label: 'OPEN THE MIDDLE ONE', out: [
      { p: 60, say: 'Somebody knew exactly what you needed.', stone: 3, loot: 1 },
      { p: 40, say: 'A spring with a boxing glove on it.', hurt: 0.1, coins: 30 }] },
    { label: 'OPEN THE BLINKING ONE', out: [{ say: 'TEETH!', fight: 'elite', win: { rare: 1, stone: 3 } }] },
    { label: 'KNOCK WITH THE SHIELD', cls: 'vanguard', out: [{ say: 'The thing inside surrenders at once.', stone: 4, coins: 30 }] }] },
  { id: 'shrine', name: 'Lantern Shrine', text: 'Paper lanterns, one for everyone who got lost in the snow. One of them has gone out.', choices: [
    { label: 'LIGHT IT AGAIN', out: [{ say: 'Far away, somebody finds the path home.', kind: 1, heal: 0.15 }] },
    { label: 'LEAVE AN OFFERING', cost: 20, out: [{ say: 'All the lanterns turn toward you.', kind: 1, buff: 'buff_starfury' }] },
    { label: 'TAKE THE OFFERINGS', out: [
      { p: 50, say: 'The coins are cold. Very cold.', coins: 80 },
      { p: 50, say: 'The lanterns go red.', coins: 40, fight: 'elite', win: { coins: 40 } }] },
    { label: 'GUIDE THEM ONWARD', cls: 'scythe', out: [{ say: 'One by one, the lanterns rise into the sky.', kind: 2, gems: 1 }] }] },
  { id: 'globe', name: 'Giant Snow Globe', text: 'Inside the glass is a tiny copy of this very land. A tiny you is looking up.', choices: [
    { label: 'LOOK CLOSELY', out: [{ say: 'You can see everything around you from above.', map: 'near', xp: 10 }] },
    { label: 'SHAKE IT', out: [
      { p: 50, say: 'The sky shakes too. Things fall out of it!', loot: 3 },
      { p: 50, say: 'The ground shakes too. Ouch.', hurt: 0.1, loot: 1 }] },
    { label: 'WAVE TO YOURSELF', out: [{ say: 'The tiny you waves back and points at the tiny chests.', map: 'chests' }] },
    { label: 'BREATHE ON THE GLASS', cls: 'frost', out: [{ say: 'Frost flowers draw the way to every chest, and to one more gem.', map: 'chests', gems: 1 }] }] },
  { id: 'dummy', name: 'Training Dummy', text: 'A straw soldier with a painted target. Somebody wrote "HIT ME" on it.', choices: [
    { label: 'LIGHT WARM-UP', out: [{ say: 'A good stretch.', xp: 30 }] },
    { label: 'TRAIN UNTIL YOU DROP', out: [{ say: 'You dropped. The dummy did not.', hurt: 0.2, xp: 80 }] },
    { label: 'FIX ITS STUFFING', out: [{ say: 'Fresh straw. The next student will be grateful.', kind: 1, coins: 15 }] },
    { label: 'STRIKE ONCE', cls: 'striker', out: [{ say: 'Straw everywhere. And a purse that somebody had hidden in it.', xp: 40, coins: 50 }] }] },
  { id: 'geode', name: 'Singing Geode', text: 'A cracked boulder full of crystals. It hums when you come near.', choices: [
    { label: 'TAP IT GENTLY', out: [{ say: 'Three clean stones fall into your hand.', stone: 3 }] },
    { label: 'HIT IT HARD', out: [
      { p: 45, say: 'The whole boulder bursts into ore!', stone: 7 },
      { p: 55, say: 'It bursts in the wrong direction.', stone: 2, hurt: 0.12 }] },
    { label: 'HUM ALONG', out: [{ say: 'The stone hums back in harmony.', heal: 0.25, kind: 1 }] },
    { label: 'RAM IT', cls: 'vanguard', out: [{ say: 'You find the exact spot where it wants to break.', stone: 6 }] }] },
  { id: 'signpost', name: 'Crooked Signpost', text: 'Three arrows: "TREASURE", "HOT SPRING" and "DO NOT". A torn map flaps in the wind.', choices: [
    { label: 'READ THE MAP', out: [{ say: 'Half of it is missing. The other half is right here.', map: 'near' }] },
    { label: 'GO TO THE HOT SPRING', out: [{ say: 'It is real! You come back an hour later, very pink.', heal: 0.4 }] },
    { label: 'GO TO "DO NOT"', out: [
      { p: 50, say: 'They wrote that because they wanted to keep it for themselves.', rare: 1, coins: 30 },
      { p: 50, say: 'They wrote that for a reason.', fight: 'elite', win: { gear: true } }] },
    { label: 'SCOUT FROM THE TOP', cls: 'archer', out: [{ say: 'One jump, one look, and you know it all.', map: 'chests', coins: 25 }] }] },
  { id: 'tinker', name: 'Elf Tinker', text: 'A tiny elf hammers on a tiny anvil. "Got scraps? I make scraps into not-scraps!"', choices: [
    { label: 'TRADE MATERIALS', pay: 3, out: [{ say: 'Clink, clink, clink. Done!', stone: 6 }] },
    { label: 'BUY HIS LATEST WORK', cost: 70, out: [{ say: '"Every piece is one of a kind. Mostly because I forget how I made it."', gear: true }] },
    { label: 'WORK THE BELLOWS', out: [{ say: 'He hums while you pump. A happy shift.', kind: 1, hurt: 0.05, stone: 2 }] },
    { label: 'LEND A HOLY FLAME', cls: 'cleric', out: [{ say: 'The furnace burns white. He makes his masterpiece and gives it to you.', gear: true, kind: 1 }] }] },
  { id: 'bear', name: 'Sleeping Bear', text: 'A huge bear snores in the snow, one paw around a pot of honey.', choices: [
    { label: 'TIPTOE TO THE HONEY', out: [
      { p: 60, say: 'It smacks its lips and turns over. Got it!', bag: 'heal_stew' },
      { p: 40, say: 'It opens one eye.', hurt: 0.18, coins: 25 }] },
    { label: 'TUCK IT IN', out: [{ say: 'It hugs you in its sleep. Warm. Very warm.', kind: 1, heal: 0.3 }] },
    { label: 'WAKE IT FOR A FIGHT', out: [{ say: 'The bear yawns, looks at you, and sends somebody else.', fight: 'elite', win: { rare: 1, coins: 50 } }] },
    { label: 'WALK WITHOUT A SOUND', cls: 'scythe', out: [{ say: 'Not even the snow notices you.', bag: 'heal_stew', coins: 40 }] }] },
  { id: 'hive', name: 'Winter Beehive', text: 'Golden bees in the middle of winter. Honey drips from an old hollow tree.', choices: [
    { label: 'TASTE A LITTLE', out: [{ say: 'Sweet, and strangely warm.', heal: 0.25 }] },
    { label: 'TAKE THE WHOLE COMB', out: [
      { p: 50, say: 'You run faster than bees. Barely.', bag: 'heal_stew', loot: 1 },
      { p: 50, say: 'You do not run faster than bees.', bag: 'heal_soup', hurt: 0.16 }] },
    { label: 'PLUG THE COLD WIND', out: [{ say: 'The bees dance the way to a hidden place.', kind: 1, map: 'near', xp: 10 }] },
    { label: 'WALK IN CALMLY', cls: 'vanguard', out: [{ say: 'They cannot find a gap in the armour. You bow, they bow.', kind: 1, bag: 'heal_stew' }] }] }
];

/**
 * One story per guardian, told by what stands in its room (PATCH 235). `edge` choices help in the fight that follows,
 * so it pays to look around before waking the boss. Ids: boss1 ... boss10 = zones.
 */
export const BOSS_EVENTS: WildEvent[] = [
  { id: 'boss1', name: 'The Locked Pantry', leaves: true, text: 'The General was once the best chef of the festival. His young apprentice sits behind the pantry bars. "He is not himself. He even burned the cookies!"', choices: [
    { label: 'LET THE APPRENTICE OUT', out: [{ say: 'He grins and pours a jug of water over the General\'s fresh icing. "Now he will crumble!"', kind: 1, edge: { hp: 0.12 } }] },
    { label: 'ASK FOR HIS OLD RECIPE', out: [{ say: '"This was his favourite, before the curse." You pack a pot to go.', bag: 'heal_stew', xp: 20 }] },
    { label: 'TAKE THE SUPPLIES BACK', out: [
      { p: 55, say: 'The whole depot goes home on one sled.', coins: 70, stone: 3 },
      { p: 45, say: 'A patrol was counting the sacks!', fight: 'elite', win: { coins: 90, stone: 5 } }] },
    { label: 'BLESS THE OVEN', cls: 'cleric', out: [{ say: 'The fire turns gold. Somewhere behind you the General stops and rubs his eyes.', kind: 1, edge: { hp: 0.1, stun: 4 } }] }] },
  { id: 'boss2', name: 'The Frozen Fisherman', leaves: true, text: 'When the Snowman King froze the lake, this old fisherman was still on it. He is inside the ice, rod in hand, and he looks more annoyed than afraid.', choices: [
    { label: 'THAW HIM SLOWLY', out: [{ say: '"Took you long enough! Now listen: his knees are only powder snow."', kind: 1, edge: { stun: 5 } }] },
    { label: 'FIRE UNDER THE THRONE', out: [
      { p: 60, say: 'Drip. Drip. The King has not noticed yet.', edge: { hp: 0.16 } },
      { p: 40, say: 'The ice floor cracks under you instead!', hurt: 0.14, coins: 60 }] },
    { label: 'CHIP OUT HIS CATCH', out: [{ say: 'Three frozen fish and a tin of hooks. He watches you the whole time.', loot: 3, coins: 30 }] },
    { label: 'CUT THE ICE IN ONE STROKE', cls: 'striker', out: [{ say: 'The block falls into two clean halves. Not a hair is missing from his beard.', kind: 1, edge: { hp: 0.1 }, xp: 30 }] }] },
  { id: 'boss3', name: 'The Toymaker\'s Cage', leaves: true, text: 'The old man who carved the Marshal sits in a golden birdcage. "He guards me from the reindeer, he says. Poor boy. He truly believes it."', choices: [
    { label: 'OPEN THE CAGE', out: [{ say: 'He gives you a small brass key. "One turn to the left, and he has to stand still."', kind: 1, edge: { stun: 5 } }] },
    { label: 'ASK HOW HE WAS BUILT', out: [{ say: 'He draws the weak joints for you on the back of a stamp.', edge: { hp: 0.12 } }] },
    { label: 'RAID THE TOY ARMOURY', out: [
      { p: 50, say: 'Small, but very well made.', gear: true },
      { p: 50, say: 'The toys in the box salute, and charge.', fight: 'elite', win: { gear: true, coins: 40 } }] },
    { label: 'WHISTLE THE OLD MARCH', cls: 'archer', out: [{ say: 'Every toy in the hall turns its head. For a moment, the Marshal remembers.', kind: 1, edge: { hp: 0.1, stun: 3 } }] }] },
  { id: 'boss4', name: 'The Mirror of Memory', text: 'The glass shows the Queen as she was: laughing, with a little reindeer in her arms. A black splinter sticks in the frame.', choices: [
    { label: 'TURN THE MIRROR TO HER', out: [{ say: 'She does not look away in time. Her hands begin to shake.', kind: 1, edge: { hp: 0.15 } }] },
    { label: 'PULL OUT THE SPLINTER', out: [
      { p: 55, say: 'It melts in your fist and leaves two clear gems.', gems: 2 },
      { p: 45, say: 'It bites like frost before it breaks.', hurt: 0.15, stone: 5 }] },
    { label: 'LOOK AT YOURSELF', out: [{ say: 'You look tired, and kinder than you thought.', heal: 0.4, xp: 25 }] },
    { label: 'WARM THE GLASS', cls: 'frost', out: [{ say: 'Cold answers cold. The picture moves, and she whispers your name.', kind: 1, edge: { hp: 0.12, stun: 3 } }] }] },
  { id: 'boss5', name: 'The Children\'s Cage', leaves: true, text: 'Three children from the village sit in the cage beside a sack of stolen toys. The smallest one waves. "Shh! He is right there."', choices: [
    { label: 'OPEN THE LOCK QUIETLY', out: [{ say: 'They run, and each one leaves a snowball in the Demon Lord\'s boots.', kind: 2, edge: { hp: 0.08 } }] },
    { label: 'MAKE A LOUD NOISE', out: [{ say: 'Krampus storms out to look for you, and slips on the toys. The children get away.', kind: 1, hurt: 0.1, edge: { stun: 6 } }] },
    { label: 'SEARCH THE SACK FIRST', out: [
      { p: 60, say: 'Under the toys lies something from an older hero.', gear: true },
      { p: 40, say: 'The sack bites! It was never only a sack.', fight: 'elite', win: { gear: true, stone: 3 } }] },
    { label: 'BEND THE BARS', cls: 'vanguard', out: [{ say: 'You hold them open like a curtain. "After you, little ones."', kind: 2, edge: { hp: 0.12 } }] }] },
  { id: 'boss6', name: 'The Unfinished Blade', text: 'A golden sword lies on the anvil, still humming. The Ram has hammered on it for a hundred years, and he has never once dared to say it is done.', choices: [
    { label: 'TAKE THE SWORD', out: [
      { p: 50, say: 'It comes along quietly, as if it was tired of waiting.', gear: true },
      { p: 50, say: 'It is still far too hot!', hurt: 0.18, stone: 6 }] },
    { label: 'FINISH IT FOR HIM', pay: 2, out: [{ say: 'One last blow. The note it sings makes the old smith lower his hammer.', star: 1, edge: { stun: 4 } }] },
    { label: 'COOL THE FORGE', out: [{ say: 'Snow, steam, silence. His fire is smaller now.', edge: { hp: 0.12 }, xp: 20 }] },
    { label: 'TEST THE EDGE', cls: 'striker', out: [{ say: 'One cut, and the anvil has two halves. You know exactly where to hit now.', edge: { hp: 0.14 }, coins: 40 }] }] },
  { id: 'boss7', name: 'The Sweet Trap', leaves: true, text: 'A table full of cakes, and a sign: "Please eat". A young traveller stands knee-deep in caramel beside it. "Do NOT eat," he says.', choices: [
    { label: 'PULL HIM OUT', out: [{ say: 'Plop! He tells you which cake the Witch eats herself. You swap the sugar for salt.', kind: 1, edge: { hp: 0.12 } }] },
    { label: 'EAT ANYWAY', out: [
      { p: 50, say: 'It is the best cake of your life. He looks hurt.', heal: 1, buff: 'buff_cocoa' },
      { p: 50, say: 'Your legs turn to jelly. He says nothing, very loudly.', hurt: 0.18, xp: 60 }] },
    { label: 'POUR CARAMEL ON HER BROOM', out: [{ say: 'She will notice when she tries to move.', edge: { stun: 5 } }] },
    { label: 'SHOOT A ROPE ACROSS', cls: 'archer', out: [{ say: 'He swings out over the table and saves one cupcake for you.', kind: 1, heal: 0.4, edge: { hp: 0.08 } }] }] },
  { id: 'boss8', name: 'The Caged Star', leaves: true, text: 'The Owl counts the stars every night, and this one kept moving. So it sits in a cage now, yawning, and glows a little less each day.', choices: [
    { label: 'OPEN THE DOOR', out: [{ say: 'It bumps against your nose, shoots up, and fills the hall with light. The Owl cannot see a thing.', kind: 1, edge: { stun: 6 } }] },
    { label: 'MAKE A WISH', out: [
      { p: 40, say: 'It winks. Something heavy lands in your bag.', star: 1, gems: 1 },
      { p: 60, say: 'It is too tired for big wishes. It tries its best.', gems: 1, xp: 20 }] },
    { label: 'READ THE STAR CHARTS', out: [{ say: 'Every chest in the valley is on them. So is the weak spot in his cloak.', map: 'chests', edge: { hp: 0.08 } }] },
    { label: 'SING IT AWAKE', cls: 'scythe', out: [{ say: 'A song from the other side. The star hums along and burns twice as bright.', kind: 1, gems: 1, edge: { hp: 0.1 } }] }] },
  { id: 'boss9', name: 'The Broken Fawn', leaves: true, text: 'A small clockwork fawn lies on the workbench, its spring hanging out. The great Stag has stood guard beside it since the day it stopped.', choices: [
    { label: 'REPAIR THE SPRING', pay: 2, out: [{ say: 'Tick. Tick. It stands up. Behind you, something huge forgets to be angry.', kind: 2, edge: { hp: 0.15 } }] },
    { label: 'WIND IT ONCE', out: [{ say: 'It lifts its head and calls. The Stag stops in the middle of a step.', edge: { stun: 5 } }] },
    { label: 'TAKE THE SPARE PARTS', out: [{ say: 'Good brass. The fawn watches you with one eye.', stone: 5, loot: 2 }] },
    { label: 'HAMMER OUT THE DENTS', cls: 'vanguard', out: [{ say: 'Small, careful taps. You have done this before, for someone.', kind: 2, stone: 3, edge: { hp: 0.08 } }] }] },
  { id: 'boss10', name: 'The Scales of Dawn', text: 'Golden scales on a marble stand. A feather lies on one side. The Seraph only fights those who are heavier than their excuses.', choices: [
    { label: 'LAY DOWN YOUR GOLD', cost: 40, out: [{ say: 'The scales do not move. But a warm hand rests on your shoulder.', heal: 1, buff: 'buff_aegis' }] },
    { label: 'LAY DOWN YOUR STRENGTH', out: [{ say: 'The scales tip toward you. The Seraph bows her head.', hurt: 0.2, star: 1, edge: { hp: 0.1 } }] },
    { label: 'LAY DOWN NOTHING', out: [
      { p: 50, say: 'Honest. She smiles, and lets you strike first.', edge: { stun: 6 } },
      { p: 50, say: 'The feather is heavier. It stings.', hurt: 0.12, gems: 2 }] },
    { label: 'LAY DOWN A PRAYER', cls: 'cleric', out: [{ say: 'Not for yourself. The scales ring like a bell.', kind: 1, heal: 0.5, edge: { hp: 0.1 } }] }] }
];

export const WILD_EVENT: Record<string, WildEvent> = Object.fromEntries([...WILD_EVENTS, ...BOSS_EVENTS].map(e => [e.id, e]));
export const CLASS_LABEL: Record<ClassId, string> = { striker: 'STRIKER', vanguard: 'VANGUARD', frost: 'ICE MAGE', cleric: 'CLERIC', archer: 'ARCHER', scythe: 'WINTER REAPER' };

/** Choices this hero can see: everybody's, plus the one only their class knows. */
export const choicesFor = (e: WildEvent, cls: ClassId): Choice[] => e.choices.filter(c => !c.cls || c.cls === cls);

export const describeEdge = (e: Edge): string => 'guardian ' + [e.hp ? `-${Math.round(e.hp * 100)}% HP` : '', e.stun ? `stunned ${e.stun}s` : ''].filter(Boolean).join(', ');
const pct = (n: number): string => `${Math.round(n * 100)}% HP`;
export function describeGain(g: Gain, tier: number, itemName: (id: string) => string): string[] {
  const s: string[] = [];
  if (g.hurt) s.push(`-${pct(g.hurt)}`);
  if (g.heal) s.push(`+${pct(g.heal)}`);
  if (g.coins) s.push(`+${g.coins * tier}\u00a0G`);
  if (g.xp) s.push(`+${g.xp * tier} XP`);
  if (g.gems) s.push(`+${g.gems} gem${g.gems > 1 ? 's' : ''}`);
  if (g.star) s.push(`+${g.star} Star Fragment`);
  if (g.stone) s.push(`+${g.stone} Enhance Stone${g.stone > 1 ? 's' : ''}`);
  if (g.rare) s.push('rare find');
  if (g.loot) s.push(`${g.loot} material${g.loot > 1 ? 's' : ''}`);
  if (g.gear) s.push('gear');
  if (g.bag) s.push(itemName(g.bag));
  if (g.buff) s.push(`${itemName(g.buff)} next fight`);
  if (g.map) s.push(g.map === 'chests' ? 'chests on the map' : 'map around you');
  if (g.edge) s.push(describeEdge(g.edge));
  if (g.kind) s.push(`+${g.kind} Kindness`);
  return s;
}
export function describeChoice(c: Choice, tier: number, itemName: (id: string) => string): string {
  const one = (o: Outcome): string => {
    const parts = describeGain(o, tier, itemName);
    if (o.fight) parts.push(`${o.fight === 'elite' ? 'ELITE fight' : 'fight'}${o.win ? ` for ${describeGain(o.win, tier, itemName).join(', ')}` : ''}`);
    return (o.p ? `${o.p}% ` : '') + (parts.join(', ') || 'nothing');
  };
  return c.out.map(one).join('  /  ');
}
export function rollOutcome(c: Choice, r = Math.random()): Outcome {
  let roll = r * c.out.reduce((n, o) => n + (o.p ?? 1), 0);
  for (const o of c.out) { roll -= o.p ?? 1; if (roll < 0) return o; }
  return c.out[c.out.length - 1];
}
/** Which events stand on a map: a seeded shuffle, so nothing repeats on one trip. */
export function dealEvents(seed: number, n: number): string[] {
  const ids = WILD_EVENTS.map(e => e.id);
  let s = (seed ^ 0x5bd1e995) >>> 0;
  for (let i = ids.length - 1; i > 0; i--) {
    s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0;
    const j = ((s ^ (s >>> 13)) >>> 0) % (i + 1);
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n);
}
