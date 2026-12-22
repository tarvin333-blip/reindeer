import { preloadSfxPack } from '../audio/sfx';
import { isSpriteCached, preloadSprite } from '../graphics/assetLoader';
import { drawHero24 } from '../graphics/heroRenderer';
import type { RaceId } from '../data/racesAndClasses';

const LOADING_TIPS: string[] = [
  'In the Wilds, drag the joystick to walk and press ATTACK with your other thumb.',
  'Fresh maps in Zones 1 to 5 have sparkling foes. They alternate two board moves. Watch NEXT before you stack.',
  'The Drift Yeti sprints from close range. The Rift Owl spots you from afar. Strike before they reach you!',
  'At RESCUE, tap gold-edged snow tiles to guide the fox to the key and cabin. Retracing your steps is free.',
  'Look for PUZZLE in a new Zone 1-5 trip. Solve the clue for an Enhance Stone. Retries are free.',
  'Some gold stars offer Guardian Trials. Read the pattern, then fight for Elite loot and a Star Fragment or go back for a safe reward.',
  'Watch NEXT. After a row, the General targets the middle and the Snowman King fills low columns.',
  'Shop > SKINS changes the puzzle board. Finish A Cozy Board for Cocoa Pals, or save gold for a mecha, a garage, a viking or an oni gate. Skin bonuses never apply in PvP.',
  'Defeat costs a share of your current XP. Your level, coins, gear and runes are safe.',
  'Clear Tower floors 1, 8 and 20 for rune slots. Equip free PvE bonuses in Cabin > RUNES.',
  'Smite gains extra beams at skill levels 3 and 5. Watch the halo for the incoming strike. Judgement lands three separate hits.',
  'ATTACK can miss. Look for a highlighted target. Mages and archers can strike from farther away. Normal monsters 3+ levels below you fall for full rewards.',
  'First Strike on strong enemies, Elites, bosses or Hard/Hell enemies: one free hit and 3 seconds of stun when the board is ready.',
  'Defeat Krampus in Normal and finish or skip the epilogue to unlock Hard at the Village Gate.',
  'Hell opens per zone after its Hard guardian and the previous Hell clear. Hell elites and bosses can drop exclusive Legendary gear.',
  'Hell rewards double Normal battle coins and EXP. Quick Kill is disabled in Hard and Hell; First Strike still works.',
  'Hard zones have faster enemy ATB and more elites. Clear their guardians in order for +50% coins and EXP; Normal and PvP stay unchanged.',
  'Tap ⚙️ (village top bar or title screen) for sound, 18+ mode, cloud save and a short MANUAL of every system.',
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
  'Shop items go into your 🎒 bag. Open it from the top bar (or the 🎒 in the Wilds) to eat soup and heal, or arm a buff for your next fight.',
  'Skill trees: unlock a skill to open the next one in its branch. The ★ capstone at the bottom is the strongest.',
  'Zone bosses drop Boss Cores. Spend them in Cabin > SKILLS to upgrade your ULT.',
  'Your hero name shows up in other players\' villages, so every hero needs a unique name (rename any time with the pencil in the Cabin).',
  'PvP avatars fight with their owner\'s real combo skill, and after 60 s OVERTIME makes their hits stronger. Finish fast!',
  'Archer tree: MARKSMAN ends in Barrage (6 arrows, double on a chilled enemy), TRAPPER makes a chilled enemy hit softer.',
  'Scythe tree: REAPER ends in Execute (double below half HP), WINTER SOUL adds Frostbite: a chilled enemy takes damage every second.',
  'Cleric tree: JUDGEMENT turns every heal into damage (Zeal), SANCTUARY ends in Miracle: once per fight a knockout hit leaves you at 1 HP.',
  'Vanguard tree: BREAKER ends in Earthsplitter (GOLD blocks, staggers the enemy), FORTRESS ends in Iron Counter: every hit your shield blocks is slammed back.',
  'Striker tree: BLADE ends in Thousand Cuts (GREEN blocks), TAILWIND adds a free wind slash while HASTE is up.',
  'A blue glow around your hero means a shield is up: it soaks enemy damage until it runs out.',
  'Blocks only break when a ROUND Crash Orb of the same color touches them. Then the whole connected group shatters!',
  'There is no minimum group size: 2 blocks or 12 both break. Bigger groups deal multiplied damage.',
  'Crash Orbs usually come in the color of your biggest pile, and a color that has waited too long is guaranteed one soon.',
  'Tap SWAP to flip a pair. Drag ATTACK or SWAP in Settings > EDIT. On PC: arrows / numpad aim, swap (up) and drop (down).',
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
  'Level up to earn Skill Points. Spend them in Cabin > SKILLS to unlock auto-casting skills!',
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
  'Nebula Owl aims at tall stacks. Clear underneath a Meteor to drop it to the bottom.',
  'Clear Hard Zone 1 for village LV.9 and Hell Zone 1 for LV.10. Upgrade the Forge to reach +12 and +15.',
  'Forge LV.10 + Tower Floor 20 unlocks three Epic blueprints and guaranteed +16 for any gear.',
  'Infinity 4 and 8 unlock guaranteed +17 and +18. Each Infinity floor gives Star Fragments.',
  'Elites and bosses in the Wilds drop RARE, EPIC and even LEGENDARY gear. Owned duplicates turn into Enhance Stones.',
  'At Hero LV.3, ask the Smith about A Matching Pair. Wear two pieces of the same set for a passive.',
  'Wear all 3 pieces of a gear SET, then break 6+ blocks of its colour at once to fire the set skill.',
  'Rare+ gear matches a block colour: break that colour to trigger its bonus (faster strike, chill, heal or shield).',
  'Long DOMINO chains multiply your damage and charge your skill faster!'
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

// Cute running/jumping pixel companions for the minimal loading track
interface Runner {
  raceId: RaceId;
  hairColor: string;
  trimColor: string;
  x: number;
  speed: number;
  phase: number;
  jumpPeriod: number;
  jumpOffset: number;
  canvA: HTMLCanvasElement;
  canvB: HTMLCanvasElement;
}

let runners: Runner[] | null = null;
let snowDots: { x: number; y: number; r: number; s: number }[] = [];
let animId = 0;

function ensureRunners(): Runner[] {
  if (runners) return runners;
  const specs: { raceId: RaceId; hair: string; trim: string; x: number; speed: number; jumpPeriod: number }[] = [
    { raceId: 'reindeer_m', hair: '#7d503a', trim: '#c94f56', x: 18, speed: 62, jumpPeriod: 1.55 },
    { raceId: 'reindeer_f', hair: '#dce8f5', trim: '#70b3d9', x: 78, speed: 56, jumpPeriod: 1.85 },
    { raceId: 'reindeer_f', hair: '#e8c47a', trim: '#7db88d', x: 142, speed: 59, jumpPeriod: 1.7 },
    { raceId: 'reindeer_m', hair: '#5a4134', trim: '#d9a44e', x: 205, speed: 52, jumpPeriod: 2.1 }
  ];
  runners = specs.map((sp, i) => {
    const cA = document.createElement('canvas');
    cA.width = 24;
    cA.height = 24;
    drawHero24(cA, { raceId: sp.raceId, hairColor: sp.hair, trimColor: sp.trim, bob: false, swing: false });
    const cB = document.createElement('canvas');
    cB.width = 24;
    cB.height = 24;
    drawHero24(cB, { raceId: sp.raceId, hairColor: sp.hair, trimColor: sp.trim, bob: true, swing: true });
    return {
      raceId: sp.raceId,
      hairColor: sp.hair,
      trimColor: sp.trim,
      x: sp.x,
      speed: sp.speed,
      phase: i * 0.9,
      jumpPeriod: sp.jumpPeriod,
      jumpOffset: i * 0.55,
      canvA: cA,
      canvB: cB
    };
  });
  snowDots = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 43) % 280,
    y: (i * 19) % 60,
    r: i % 3 === 0 ? 2 : 1,
    s: 12 + (i % 4) * 5
  }));
  return runners;
}

function startLoadingAnim(): void {
  const canvas = document.getElementById('loadingSpriteCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const list = ensureRunners();
  let lastT = performance.now();

  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;

    // Minimal snow ground line
    ctx.fillStyle = 'rgba(232, 240, 250, 0.25)';
    ctx.fillRect(10, 62, 260, 2);
    ctx.fillStyle = 'rgba(232, 240, 250, 0.12)';
    ctx.fillRect(24, 65, 232, 1);

    // Subtle falling snow
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (const d of snowDots) {
      d.y += d.s * dt;
      d.x -= 6 * dt;
      if (d.y > 60) d.y = 0;
      if (d.x < 0) d.x += 280;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.r, d.r);
    }

    // Running & jumping pixel characters
    const t = now / 1000;
    for (const r of list) {
      r.x += r.speed * dt;
      if (r.x > 292) r.x = -36;

      // Hop cycle: smooth parabolic jump every jumpPeriod seconds
      const cyc = ((t + r.jumpOffset) % r.jumpPeriod) / r.jumpPeriod;
      let jumpY = 0;
      if (cyc < 0.36) {
        const p = cyc / 0.36;
        jumpY = Math.sin(p * Math.PI) * 16;
      }

      // Shadow under runner
      const shW = Math.max(10, Math.round(20 - jumpY * 0.45));
      ctx.fillStyle = 'rgba(16, 11, 24, 0.48)';
      ctx.fillRect(Math.round(r.x + 18 - shW / 2), 61, shW, 3);

      const useAlt = jumpY > 2 || Math.floor(t * 7 + r.phase) % 2 === 1;
      const sprite = useAlt ? r.canvB : r.canvA;
      ctx.drawImage(sprite, Math.round(r.x), Math.round(62 - 36 - jumpY), 36, 36);
    }

    animId = requestAnimationFrame(frame);
  };

  if (animId) cancelAnimationFrame(animId);
  animId = requestAnimationFrame(frame);
}

function stopLoadingAnim(): void {
  if (animId) {
    cancelAnimationFrame(animId);
    animId = 0;
  }
}

export interface LoadingOptions {
  label?: string;
  images?: string[];
  audio?: string[];
  sfxPack?: boolean;
  minMs?: number;
  forceShow?: boolean;
}

/** Fetch music that is only needed later in a scene, one file at a time, without holding the player. */
export function warmAudio(paths: string[]): void {
  void paths.reduce((p, a) => p.then(() => preloadAudioFile(a)), Promise.resolve());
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

  void Promise.all(promises).then(() => {
    const elapsed = performance.now() - startedAt;
    const wait = Math.max(0, minMs - elapsed);
    window.setTimeout(() => {
      if (barFill) barFill.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      window.setTimeout(() => {
        stopLoadingAnim();
        screen.classList.remove('show');
        onDone();
      }, 140);
    }, wait);
  });
}
