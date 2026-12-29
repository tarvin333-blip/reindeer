import { preloadSfxPack, coverSound } from '../audio/sfx';
import { isSpriteCached, preloadSprite } from '../graphics/assetLoader';
import { drawLoadingScene } from '../graphics/loadingScene';

const LOADING_TIPS: string[] = [
  'Playing hands-free? Settings > Keep screen on stops the phone from sleeping.',
  'A magic pool in the Wilds? Hold to reel, let go when the creature runs, and tap the runes.',
  'Guardians sleep on Dream Eggs. A unit you raised well can evolve with one.',
  'Monsters carry wild seeds. The Season Engine on your farm makes them grow.',
  'Farm > BUILD turns monster materials into buildings. Every level helps a little in fights.',
  'Farm crops grow when blocks of their colour break in your fights.',
  'A ripe 2x2 of one crop turns GIANT, just like a Power Block.',
  'Tavern > COOK turns monster materials into meals. One meal helps you for 5 fights.',
  'Beat a guardian and the Forge can make that zone\'s set gear from its materials.',
  'Your ULT gauge stays between fights until you return to the village. Charge up before the guardian!',
  'Weapons for your own class drop most often. Axes and the hammer fit every hero.',
  'Enhance your weapon and it glows: green at +3, then yellow, orange, red... and fire at +15.',
  'A ? in the Wilds is an encounter. Every button shows what it can pay and what it can cost.',
  'A locked gate stands before every guardian. Walk up to it and it tells you what it wants.',
  'The yeti at the Toll Bridge takes coins, but a hot bowl of soup is free.',
  'Look around a guardian room before the fight. The ? there can weaken the boss!',
  'Beat a guardian and its chained hoard opens: RARE or better gear inside.',
  'Kind choices in the Wilds fill your Kindness. At 5 you get gems, stones and a Star Fragment.',
  'Each class has its own gold choice in every encounter. Try another hero and see what changes.',
  'In the Wilds, drag the joystick to walk and press ATTACK with your other thumb.',
  'Fresh maps in Zones 1 to 5 have sparkling foes. They alternate two board moves. Watch NEXT before you stack.',
  'The Drift Yeti sprints from close range. The Rift Owl spots you from afar. Strike before they reach you!',
  'At RESCUE, tap gold-edged snow tiles to guide the fox to the key and cabin. Retracing your steps is free.',
  'Look for PUZZLE in a new Zone 1-5 trip. Solve the clue for an Enhance Stone. Retries are free.',
  'Some gold stars offer Guardian Trials. Read the pattern, then fight for Elite loot and a Star Fragment or go back for a safe reward.',
  'Watch NEXT. After a row, the General targets the middle and the Snowman King fills low columns.',
  'Shop > SKINS changes the puzzle board. Finish A Cozy Board for Cocoa Pals, or save gold for a mecha, a garage, a viking or an oni gate. Skin bonuses never apply in PvP.',
  'Beta heroes get a free board skin with 14 living kittens. Open your MAIL in the village and tap PUT IT ON.',
  'Board skin too big or too small? Settings > BOARD SKIN: drag the figures, set their size and how see-through they are, or mirror one to both sides. FADE WHILE AIMING makes them see-through when you aim behind them.',
  'Defeat costs a share of your current XP. Your level, coins, gear and runes are safe.',
  'Clear Tower floors 1, 8 and 20 for rune slots. Equip free PvE bonuses in Cabin > RUNES.',
  'Smite gains extra beams at skill levels 3 and 5. Watch the halo for the incoming strike. Judgement lands three separate hits.',
  'ATTACK can miss. Look for a highlighted target. Mages and archers can strike from farther away. Normal monsters 3+ levels below you fall for full rewards.',
  'First Strike on strong enemies, Elites, bosses or Hard/Hell enemies: one free hit, +20% ULT and 3 seconds of stun.',
  'Defeat Krampus in Normal and finish or skip the epilogue to unlock Hard at the Village Gate.',
  'Hell opens per zone after its Hard guardian and the previous Hell clear. Hell elites and bosses can drop exclusive Legendary gear.',
  'Hell rewards double Normal battle coins and EXP. Quick Kill is disabled in Hard and Hell; First Strike still works.',
  'Hard zones have faster enemy ATB and more elites. Clear their guardians in order for +50% coins and EXP; Normal and PvP stay unchanged.',
  'Skills grow with you: LV.3 and LV.5 make them bigger, and you can see it.',
  'A helper doll helps a little, and can AUTO play ordinary monsters. Item Shop > DOLLS.',
  'Lost a hero? YOUR HEROES > BACKUPS keeps a daily copy of each one, and one from before you deleted it.',
  'Tap ⚙️ (village top bar or title screen) for sound, 18+ mode, cloud save and a short MANUAL of every system.',
  'Boss raid: answer your partner\'s ULT with yours within 12 seconds for a DUO FINISH.',
  'Boss raid: during a TEAM LOCK the bar shows your colour and your partner\'s. Break both in time!',
  'BOSS RAID: at the World Gate, team up with a friend. Break 6+ blocks at once: RED rallies them, BLUE slows the boss, GREEN heals, GOLD shields.',
  'LIVE DUEL: in the PvP Arena, CREATE ROOM and send the 4-letter code to a friend. You both play your own board and every hit lands on the other for real!',
  'In Cabin > DECK each unit tile shows its block colour in battle. Units marked ⚔ share your class STRIKE colour.',
  'Tap the star in a courtyard to explore. Trade a reward for a clue with MARK THE PASS.',
  'The boss has one narrow entrance. Search both sides of the north bank and explore before tapping ahead.',
  'Sparkling chests still hold treasure. Tap a looted chest nearby to move its lid.',
  'Crystal light marks the caverns. Ice melts under your feet, then freezes again.',
  'Follow the cave trail north. In Frost Rift, cross the chasms on narrow stone bridges.',
  'Each Wilds map hides 5 landmarks. Beat the guardians of the Ancient Ruins to open their relic chest, or climb down the Deep Pit for a hard fight and a big hoard.',
  'Low on HP in the Wilds? Look for the Crystal Spring (full heal) or rest under the Giant Tree.',
  'Other players\' heroes stroll through your village even when they are offline. Tap one to add a friend or challenge them!',
  'Every ULT also reshapes the board: Ice Mage snow shatters the top blocks, Striker slashes an X, Vanguard smashes the bottom rows, Cleric turns 3 columns one colour.',
  'Beat Normal Krampus to unlock Winter Market goods at Shop LV.6–10. Supply packs deliver items immediately; Star Fragments are not sold.',
  'Shop items go into your 🎒 bag. Open it from the top bar (or the gold BAG button in the Wilds) to eat soup and heal, or arm a buff for your next fight.',
  'Skill trees: unlock a skill to open the next one in its branch. The ★ capstone at the bottom is the strongest.',
  'Attack ULTs hit the moment they land. At the Last Stand line, the rest rides your next strike.',
  'Going home from the Wilds: walk to a warp stone or back to the village gate.',
  'Zone bosses drop Boss Cores. Spend them in Cabin > SKILLS to upgrade your ULT.',
  'Every hero walking in your village is a real player who is there right now. Tap one to say hello with a friend request.',
  'Your class passive has five ranks in Cabin, SKILLS, ART. Ranks 3 and 5 add new moves.',
  'A cloud of dust in the Wilds is a hero in a fight. Help them: the monster is already hurt, and you get the full reward.',
  'Lilac names in the Wilds are avatars of absent players. Stand beside one and press ATTACK to challenge it.',
  'Three DAILY tasks wait in the Quest Log every day. They count by themselves: just play, then claim.',
  'PK in the Wilds only works between two heroes who both switched it on. A red name means PK on.',
  'Your hero name shows up in other players\' villages, so every hero needs a unique name (rename any time with the pencil in the Cabin).',
  'PvP avatars fight with their owner\'s real combo skill, and after 60 s OVERTIME makes their hits stronger. Finish fast!',
  'Archer tree: MARKSMAN ends in Barrage (6 arrows, double on a chilled enemy), TRAPPER makes a chilled enemy hit softer.',
  'Scythe tree: REAPER ends in Execute (double below half HP), WINTER SOUL adds Frostbite: a chilled enemy takes damage every second.',
  'Cleric tree: JUDGEMENT turns every heal into damage (Zeal), SANCTUARY ends in Miracle: once per fight a knockout hit leaves you at 1 HP.',
  'Vanguard: Stone Blocks (Shield Slam or Bulwark LV.3) drop their rock on the block below. Break them above junk, or keep them for the ULT.',
  'Ice Mage: Ice Blocks (Ice Lance or Aurora Ward LV.3) freeze the junk beside them. A frozen bomb does not count down.',
  'Stone or ice round a merged block? The gems on its shell count how many Stone or Ice Blocks are inside.',
  'Striker: from LV.3 Flurry Slash also cuts lone blocks and junk in two. It never touches a group you are building.',
  'Cleric: from LV.3 Smite also gives lone blocks the colour of the group beside them, so your next clear is bigger.',
  'Skills reach your board once, then again after each ULT. A ULT you save too long holds them back.',
  'Vanguard: DEF and half of your shield are added to every strike. A high shield is a heavy fist.',
  'Cleric: healing at full HP is never wasted. It is kept as light and hits with your next strike.',
  'Vanguard tree: BREAKER ends in Earthsplitter (GOLD blocks, staggers the enemy), FORTRESS ends in Iron Counter: every hit your shield blocks is slammed back.',
  'Striker tree: BLADE ends in Thousand Cuts (GREEN blocks), TAILWIND adds a free wind slash while HASTE is up.',
  'A blue glow around your hero means a shield is up: it soaks enemy damage until it runs out.',
  'Blocks only break when a ROUND Crash Orb of the same color touches them. Then the whole connected group shatters!',
  'There is no minimum group size: 2 blocks or 12 both break. Bigger groups deal multiplied damage.',
  'Crash Orbs usually come in the color of your biggest pile, and a color that has waited too long is guaranteed one soon.',
  'Tap SWAP to flip a pair. Drag ATTACK or SWAP in Settings > TOUCH BUTTONS. On PC: arrows / numpad aim, swap (up) and drop (down).',
  'The more blocks on your board, the more often Crash Orbs come. Early zones are generous; later zones much less.',
  'Keep the board below the red dashed line: a block resting above it ends the fight. Clear tall columns first!',
  'Merge same-colored blocks into 2×2 to spark combos and charge your attack!',
  'PURE! A group of blocks from ONE unit only hits x1.5 and doubles down on that unit\'s effect.',
  'Villagers with a ? have quests that teach a system. Rewards include skill points and gear you cannot find anywhere else.',
  'Tap the 📜 bar at the top of the village to open the Quest Log. GO takes you to where the quest is done.',
  'Every enemy has its own board move. Watch the NEXT card and the faded tiles on the board: they show where junk will land before it does.',
  'Bosses can drop a junk row from the top, push one up from below, or seal a column with iron bars. Rows always leave a gap, so keep your stack low.',
  'PRISM: break 3 or 4 different colours before your hero strikes for a big combo bonus.',
  'CHAIN: stack an orb behind another colour so it falls onto its own colour after the first clear. Every chain step boosts heal, shield, gold and ULT gauge.',
  'Monsters attack the moment their gauge fills: the board never pauses, so keep dropping!',
  'Your hero strikes when you break enough blocks of your class color. Watch the STRIKE counter!',
  'Earn SP by levelling up. First LV.3 chooses a main path. RESET to change it. Skills and ULT surge at 3 and 5.',
  'A Crash Orb [!] on the board blasts every same-colored block around it!',
  'Your HP carries over between stages. Rest at the cabin (free!) or eat at the tavern.',
  'Talk to villagers marked [!] for special events and gifts!',
  'Watch the boss gauge. When it fills, the boss attacks, so use your ultimate or raise a shield!',
  'Upgrading units and weapons at the Forge & Tavern greatly boosts your starting power.',
  'Clear Frost Tower Floor 10 to unlock your free class special. Find it in Cabin > Skills.',
  'Break 12 blocks of your STRIKE color in PvE to trigger SPECIAL. Extra blocks carry over within the fight.',
  'Beat Hell Zone 1 to enter the Frost Tower at the Gate. Each floor starts at full HP.',
  'Frost Tower guardians guard every fourth floor. Clear Floor 20 to climb into Infinity.',
  'After Krampus, select Zones 6-10 at the Gate to enter Magma Hollow.',
  'Zones 6 to 10 have their own monsters, materials and Legendary gear sets. Each guardian is stronger than the last.',
  'Cats, beetles and foxes crouch before they leap. Step aside, then hit them first.',
  'A helmet sticking out of the ground in Zone 6? That is a Forge Mole, waiting for you.',
  "Inside a boss room, move around furniture until you have a clear line of sight.",
  "In Magma Hollow, follow the rails and cross the bridge to the furnace.",
  'Cross Zone 6 rivers at narrow bends. Tap the far bank and keep moving to avoid a burn.',
  'Amber syrup slows walking by 45%. Follow mint dots to find heart candies in Candy Cottage.',
  'Candy Mould: blast blocks of the same colour beside it.',
  'Frost Vine: cut the root and every creeper withers.',
  'Snowballs get tougher every enemy turn. Break them while they are small.',
  'Linked gears: loosen all of them before the enemy acts and they burst together.',
  'Blast a hot ingot before its number runs out to throw the fire back.',
  'A heart lantern heals the enemy every turn. Put it out first.',
  'Zone 8: star rings of the same colour belong together. The golden one leads to three fights and three chests.',
  'Zone 9: red lamps on a belt mean it is about to turn round. Use it to outrun monsters.',
  'Zone 9: step in right behind a golden arm to reach its chest. Opening the chest stops the arm.',
  'Zone 10: lakes freeze while the northern lights shine. Cracks in the ice? Head for the shore!',
  'Nebula Owl aims at tall stacks. Clear underneath a Meteor to drop it to the bottom.',
  'Clear Hard Zone 1 for village LV.9 and Hell Zone 1 for LV.10. Upgrade the Forge to reach +12 and +15.',
  'Forge LV.10 + Tower Floor 20 unlocks three Epic blueprints and guaranteed +16 for any gear.',
  'Infinity 4 and 8 unlock guaranteed +17 and +18. Each Infinity floor gives Star Fragments.',
  'Elites and bosses in the Wilds drop RARE, EPIC and even LEGENDARY gear. Owned duplicates turn into Enhance Stones.',
  'At Hero LV.3, ask the Smith about A Matching Pair. Wear two pieces of the same set for a passive.',
  'Wear all 3 pieces of a gear SET, then break 6+ blocks of its colour at once to fire the set skill.',
  'Rare+ gear matches a block colour: break that colour to trigger its bonus (faster strike, chill, heal or shield).',
  'Long DOMINO chains multiply your damage and charge your skill faster!',
  'Open MAIL in the village: news, gifts, and letters from other heroes wait there.',
  'A letter to a friend can carry a free gift once a day.'
];

const preloadedAudio = new Set<string>();
let sfxPreloadedOnce = false;

function preloadAudioFile(relPath: string): Promise<void> {
  const full = `${import.meta.env.BASE_URL}${relPath}`;
  if (preloadedAudio.has(full)) return Promise.resolve();
  return new Promise(resolve => {
    const a = new Audio();
    a.preload = 'auto';
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      preloadedAudio.add(full);
      resolve();
    };
    const timer = window.setTimeout(finish, 2800);
    a.addEventListener('canplaythrough', () => { clearTimeout(timer); finish(); }, { once: true });
    a.addEventListener('loadeddata', () => { clearTimeout(timer); finish(); }, { once: true });
    a.addEventListener('error', () => { clearTimeout(timer); finish(); }, { once: true });
    a.src = full;
    a.load();
  });
}

let animId = 0;

function startLoadingAnim(): void {
  const canvas = document.getElementById('loadingSpriteCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  let last = 0;
  const frame = (now: number): void => {
    animId = requestAnimationFrame(frame);
    if (now - last < 30) return; // ~30 fps: decoding the art comes first
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    drawLoadingScene(canvas, dt, now / 1000);
  };
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(frame);
}

function stopLoadingAnim(): void {
  cancelAnimationFrame(animId);
  animId = 0;
}

export interface LoadingOptions {
  label?: string;
  images?: string[];
  audio?: string[];
  sfxPack?: boolean;
  minMs?: number;
  forceShow?: boolean;
  /** set-up work that needs the loaded files (GPU uploads, shaders): the screen stays up until it is done */
  warm?: () => void | Promise<void>;
  /** work that needs the scene itself: `onDone` opens the scene UNDER this screen, which leaves once this is done and the scene runs smoothly */
  settle?: () => void | Promise<void>;
}

/** Fetch music that is only needed later in a scene, one file at a time, without holding the player. */
export function warmAudio(paths: string[]): void {
  void paths.reduce((p, a) => p.then(() => preloadAudioFile(a)), Promise.resolve());
}

let gone: Promise<void> = Promise.resolve();
/** Resolves when no loading screen covers the scene any more. */
export const curtainUp = (): Promise<void> => gone;
const nextFrame = (): Promise<number> => new Promise(r => requestAnimationFrame(r));
/** Resolves once what was just changed is really on the screen (two frames; a hidden tab gets 250 ms). */
export const painted = (): Promise<unknown> => Promise.race([nextFrame().then(nextFrame), new Promise(r => setTimeout(r, 250))]);
/** A new scene stutters while it draws everything for the first time. Wait until three frames in a row are on time (at most 1.5 s). */
async function steady(): Promise<void> {
  const from = performance.now();
  let last = await nextFrame();
  for (let good = 0; good < 3 && performance.now() - from < 1500;) {
    const now = await nextFrame();
    good = now - last < 40 ? good + 1 : 0;
    last = now;
  }
}

export function runLoading(opts: LoadingOptions, onDone: () => void): void {
  const images = Array.from(new Set(opts.images || [])).filter(Boolean);
  const audio = Array.from(new Set(opts.audio || [])).filter(Boolean);
  const needSfx = !!opts.sfxPack && !sfxPreloadedOnce;

  const uncachedImages = images.filter(p => !isSpriteCached(p));
  const uncachedAudio = audio.filter(a => !preloadedAudio.has(`${import.meta.env.BASE_URL}${a}`));
  const totalWork = uncachedImages.length + uncachedAudio.length + (needSfx ? 1 : 0);

  if (totalWork === 0 && !opts.forceShow) {
    onDone();
    return;
  }

  const screen = document.getElementById('loadingScreen');
  const barFill = document.getElementById('loadingBarFill');
  const pctEl = document.getElementById('loadingPct');
  const labelEl = document.getElementById('loadingLabel');
  const tipEl = document.getElementById('loadingTipText');

  if (!screen) {
    onDone();
    return;
  }

  if (labelEl) labelEl.textContent = opts.label || 'LOADING ASSETS...';
  if (tipEl) tipEl.textContent = LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)];
  if (barFill) barFill.style.width = '8%';
  if (pctEl) pctEl.textContent = '8%';

  screen.classList.add('show');
  startLoadingAnim();

  const minMs = opts.minMs ?? 700;
  const startedAt = performance.now();
  const totalTasks = Math.max(1, totalWork);
  let completed = 0;

  const updateProgress = (): void => {
    const ratio = totalWork === 0 ? 1 : completed / totalTasks;
    const pct = Math.min(99, Math.max(8, Math.round(8 + ratio * 91)));
    if (barFill) barFill.style.width = `${pct}%`;
    if (pctEl) pctEl.textContent = `${pct}%`;
  };

  const promises: Promise<void>[] = [];

  for (const imgPath of uncachedImages) {
    promises.push(
      Promise.race([
        preloadSprite(imgPath).then(() => undefined),
        new Promise<void>(r => window.setTimeout(r, 4000))
      ]).then(() => {
        completed++;
        updateProgress();
      })
    );
  }

  for (const audPath of uncachedAudio) {
    promises.push(
      preloadAudioFile(audPath).then(() => {
        completed++;
        updateProgress();
      })
    );
  }

  if (needSfx) {
    promises.push(
      Promise.race([
        preloadSfxPack().then(() => { sfxPreloadedOnce = true; }),
        new Promise<void>(r => window.setTimeout(r, 3500))
      ]).then(() => {
        completed++;
        updateProgress();
      })
    );
  }

  void Promise.all(promises).then(async () => {
    if (opts.warm) {
      // two frames first, so the bar is painted before the heavy work starts
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      try { await Promise.race([opts.warm(), new Promise<void>(r => window.setTimeout(r, 6000))]); } catch (e) { console.warn(e); }
    }
    const elapsed = performance.now() - startedAt;
    const wait = Math.max(0, minMs - elapsed);
    window.setTimeout(() => {
      if (barFill) barFill.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      window.setTimeout(async () => {
        if (opts.settle) {
          const { settle } = opts;
          let lift = (): void => { /* set below */ };
          gone = new Promise(r => { lift = r; }); // set before the scene starts: it may ask at once
          coverSound(true);
          try {
            onDone();
            const work = async (): Promise<void> => { await nextFrame(); await settle(); await steady(); };
            await Promise.race([work(), new Promise<void>(r => window.setTimeout(r, 5000))]);
          } catch (e) { console.warn(e); }
          stopLoadingAnim();
          screen.classList.remove('show');
          await painted(); // the picture first, then everything that sounds
          coverSound(false);
          lift();
          return;
        }
        stopLoadingAnim();
        screen.classList.remove('show');
        onDone();
      }, 140);
    }, wait);
  });
}
