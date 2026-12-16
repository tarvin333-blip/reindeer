# CLAUDE.md — Project Handoff & Engineering Guide

> **Repo:** `tarvin333-blip/reindeer`
> **Live URL:** https://tarvin333-blip.github.io/reindeer/ (auto-deployed via `.github/workflows/deploy.yml` on every push to `main`)
> **Stack:** Vite 6 + TypeScript + Vanilla HTML/CSS + HTML5 Pixel-Art Canvas (zero framework overhead)

---

## 1. User Preferences & Working Rules (IMPORTANT)
- **Language:** Always respond to the user in **Thai** (friendly, concise, practical).
- **Honest Pushback:** The user explicitly requested NOT to blindly agree with everything — if an idea hurts pacing, performance, or UX, push back honestly and propose a better alternative before implementing.
- **Always Verify & Deploy:** After code changes, always run `npx tsc --noEmit && npm run build`, commit, and `git push origin main` so GitHub Pages updates automatically.
- **No Secrets in Git:** Never commit API keys (e.g. PixelLab keys) into the repo.
- **Respect Locked Design Decisions:**
  - **No block rotation:** Replaced with rhythmic 2-block left/right auto-swap (`tickPairAutoSwap` in `src/battle/physics.ts`). Do NOT re-add rotation.
  - **18+ / SFW Mode:** Pre-game gate (`#ageGateModal`) + toggle buttons (`#titleAdultBtn`, `#lobbyAdultBtn`) stored in `localStorage` via `isAdultMode()`. When OFF (SFW), hide Armor-Break cut-ins, clamp hero sprite `abStage` to `0`, and disable blood splatters & flying skull/bone/meat debris.

---

## 2. Project Architecture (`src/`)
- `index.html` — All screens (`titleScreen`, `charCreateScreen`, `classSelectScreen`, `lobbyScreen`, `worldMapScreen`, `pvpScreen`, `battleScreen`), modals (`#guidedTutModal`, `#ageGateModal`, `#winModal`, `#loseModal`, `#visitorModal`), and `#loadingScreen`.
- `src/main.ts` — App bootstrap, `requestAnimationFrame` loop, `window` bindings for inline `onclick` handlers, and `startTutorialLayerWatcher()`.
- `src/styles/theme.css` — Cozy pastel pixel-art styling, z-index layer arbitration (`body.guided-open`, `body.overlay-modal-open`), `.cs-car-slide` portrait visual normalization.
- `src/state/saveStore.ts` — `SaveState`, `localStorage` persistence (`xmas_merge_rpg_cozy_v4`), `isAdultMode()` / `setAdultMode()`, `getPlayerStats()`, persistent `currentHp` across World Map stages.
- `src/audio/sfx.ts` — WebAudio synthesized SFX + `preloadSfxPack()` + MP3 BGM playback (`bgm_intro.mp3`, `bgm_story.mp3`, `bgm_town.mp3`, `bgm_victory.mp3`, `battle_1.mp3`, `boss_1.mp3`, `boss_2.mp3`, `magic_1.mp3`).
- `src/battle/`:
  - `physics.ts` — 6×10 puzzle grid (was 6×8 until PATCH 27), 2-block pair rhythmic swap (`PAIR_SWAP_INTERVAL = 0.9`), gravity, 2×2+ Power Block fusion, Crash Orb & Star Bomb detonation, `spawnGoreDebrisBurst` trigger on shatter.
  - `combat.ts` — Real-time ATB combat, Armor-Break cut-in gating (`isAdultMode()`), class ultimates (`striker_skill`, `vanguard_skill`, `frost_skill`, `cleric_skill`).
  - `battleController.ts` — `preloadAndLaunchBattle` (preloads & decodes assets + SFX + `GORE_SPRITE_PATHS` + `bgm_intro.mp3`), ~3s `READY...` -> `FIGHT!!` intro, battle tutorial coach, `handleWin`, `handleLose` (plays `bgm_intro.mp3` + shows `YOU LOSE` recovery tips).
- `src/graphics/`:
  - `assetLoader.ts` — `preloadSprite` with `img.decode()` to prevent mid-fight decode stutter.
  - `combatVfx.ts` — Full-stage `240×120` pixel-art VFX on `#stageVfxCanvas` (Frost rising ice crystal wave, Cleric rising emerald beams + unfurling pixel angel wings + `+` crosses, Striker dash flurry, Vanguard hammer slam).
  - `splatterFx.ts` — Viscous pixel blood splatters (`spawnPixelSplatter`, `spawnStageSplatter`) + flying/spinning/camera-zooming debris (`spawnGoreDebrisBurst` using `public/assets/gore/{skull,bone,meat_1,meat_2,meat_3}.png`), all gated by `isAdultMode()`.
  - `heroRenderer.ts`, `bossAndUnitRenderer.ts`, `gridTileRenderer.ts`, `minionSprites.ts`, `panoramaIntro.ts`, `pixelPrimitives.ts`.
- `src/camp/campScene.ts` — Interactive 240×320 Camp Village canvas, throttled to ~30fps, paused when drawers/modals cover it, offscreen-cached 24×24 hero/visitor sprites, strolling NPCs with `!` quest events.
- `src/ui/`:
  - `loadingScreen.ts` — Minimal preload screen with Thai gameplay tips (`LOADING_TIPS`) and 4 running/jumping pixel reindeer.
  - `tutorialSpotlight.ts` — Uses 4 lightweight `.tut-shade-strip` divs (never `9999px` box-shadow) + `startTutorialLayerWatcher()` for strict z-index arbitration.
  - `guidedTutorial.ts`, `lobbyScreen.ts`, `charCreateScreen.ts`, `prologueScreen.ts`, `pvpScreen.ts`, `screenManager.ts`, `titleScreen.ts`.
- `src/online/pvpService.ts` & `pvpTypes.ts` — Connected automatically to the main Firebase Realtime Database (`https://reindeer-7a802-default-rtdb.asia-southeast1.firebasedatabase.app`) via REST API (`/pvp_profiles.json`).
- `public/assets/icon.png`, `icon-192.png`, `favicon.ico` — Cute transparent-background pixel reindeer game icon.

---

## 2b. Systems added after the handoff (read before changing gameplay)
- **All in-game text is English** (no language toggle). UI font = Jersey 15 (clear digits), headings Press Start 2P. Emoji in the DOM are auto-swapped for pixel icons by `src/ui/pixelIcons.ts`.
- **Combat (no ATB wait):** the hero's normal strike fires when the player breaks `atkNeed` blocks of the class color (`ClassDef.atkColor/atkNeed` in `racesAndClasses.ts`; other colors count 1/3). Pair blocks no longer auto-swap: the **SWAP** button (`swapCurrentPair`) flips them instantly. Enemies still use timed ATB.
- **Skills (`src/data/skills.ts`):** skill points = hero level - spent. Per class 3 ACTIVE auto skills (fire when N blocks of a color are broken, `onBlocksBroken` in `combat.ts`) + 3 PASSIVE (applied in `getPlayerStats` / physics). The class ultimate (SKILL button) is separate. UI: Cabin > SKILLS.
- **Wilds exploration (`src/explore/exploreScene.ts`):** free-roam procedural maps, visible chasing monsters, chests, events, warp checkpoints (resume from Village Gate), loot sold in the Item Shop. Battles launch via `startEncounterBattle` (`encounter` state in `battleController.ts`). Death = lose XP only; coins/loot/gear are kept.
- **Cloud save:** recovery code stored at Firebase `/saves/{code}` (`src/online/cloudSave.ts`). Requires matching Firebase rules.
- **Rule:** whenever gameplay changes, update the tutorial/hint text (`TUTORIAL_STEPS`, `CONTEXT_HINTS`, loading tips) in the same change.
- Merging to `main` is allowed after each finished piece of work (user instruction).

## 3. Useful Commands
```bash
npm install
npm run dev          # Local Vite dev server
npx tsc --noEmit     # TypeScript check
npm run build        # Production build (dist/)
```

---

## 4. Suggested Next Ideas / Pending Items
- Confirm Firebase Realtime Database Rules are published in Firebase Console (`reindeer-7a802`) for `/pvp_profiles`.
- Potential online expansions: Firebase Anonymous Auth + stricter rules, Cloud Save sync, or Co-op World Boss raid.
- Optional UI polish: enemy unit damage/heal numbers or additional village NPC events.

- **Passives are behavioural** (drop-rate of a color, Star Bomb/Crash Orb odds, thorns, heal amp, sanctuary shield, cold snap, momentum, longer freeze) via `passiveValue(kind)` in `src/data/skills.ts` — never plain stat boosts.
- **Patch number:** `src/version.ts` `PATCH` is shown bottom-right in-game with the git hash. Bump `PATCH` on every merge to `main`.
- **Death art:** `public/assets/death_hands.webp` (bloody hands on a ledge) is the YOU DIED background, 18+ mode only (`.death-overlay.has-art`).
- **Hidden classes:** `CLASS_UNLOCKS` in `saveStore.ts` (global localStorage key, survives new games). Locked classes show as a black silhouette in class select. Archer ("Wandering Archer", art in `public/assets/archer/*.webp`, cut-ins `cutins/archer*.png`) unlocks by holding 10,000 coins (`save.peakCoins`). Frost Scythe ("Winter Reaper", art in `public/assets/scythe/`) unlocks when Cabin+Forge+Tavern levels sum to 20.

- **Sprite VFX:** `src/graphics/spriteFx.ts` plays sprite-sheet effects (`public/assets/vfx/*.png`, from the user's loy-krathong repo) on `#stageSpriteFxCanvas` (480×240). `SPRITE_FX` maps a `CombatVfxType` to sprites; `replace:true` skips the old procedural drawing in `combatVfx.ts`.
- **Enemy attacks never pause the board:** `runBossAction` uses `battle.bossActing` (not `phase`), the ATB ticks in every phase except `CUTIN`. Only cut-ins pause the puzzle.
- **Pair swap:** tap the pair strip above the grid, flick up on the board, or the SWAP button.
- **Cabin header** shows the player's own hero art (portrait / armor-break cut-in), not the Elder. **Village Gate** opens the drawer (EXPLORE THE WILDS first; world map second).
- **Swap & world map removed (PATCH 14):** no pair swap (button/tap/flick gone; pairs drop as dealt). The node World Map is no longer reachable — the Village Gate drawer has EXPLORE THE WILDS + a Boss challenges list. `src/world/worldMapScene.ts` and `#worldMapScreen` are dead code kept for now.
- **Wilds v2 (PATCH 16):** maps are 64×90 tiles with fog of war (`explored`, saved as hex in `save.expedition.fog`), a minimap (`#exMini`), a boss room at the far north (always reachable via a carved trail) holding the zone boss (`zoneBossStage(zone)` = STAGES boss of that zone). Beating it sets `save.stars[bossId]`, which unlocks the next zone (`isZoneUnlocked`). The Village Gate drawer is the WORLD MAP: one card per zone (explore / continue / new map). `startExploration(fresh, zone?)`.
- **Overflow = instant defeat:** any block resting in row 0 (above the dashed line) while phase is PUZZLE → `handleLose` (check in `tickBattle`).
- **Ideas not built yet:** story NPCs inside Wilds maps, other players' heroes wandering the map (needs online presence). (Per-zone themes done in PATCH 25.)
- **Battle side panels:** `updateSidePanels` (battleController.ts) fills `#sideL` (combo, haste/slow, shield, boss frozen/chilled) and `#sideR` (next enemy move, auto-skill progress) in the margins beside the grid; hidden when margins < 24px.
- **Zone audio (PATCH 19):** `src/audio/zoneAudio.ts` synthesises exploration music + ambience per Wilds zone (WebAudio, no files). `startZoneAudio(zone)` on entering/returning to the explore screen; `showScreen` stops it elsewhere. Optional override: put `public/audio/explore_zoneN.mp3` and it replaces the synth music (ambience stays).
- **PixelLab makes AUDIO too (don't forget!):** API v2 (`https://api.pixellab.ai/v2`, key is proxy-injected, never in git) has `POST /music` (2 takes, 10 gens, max 3 songs in progress), `POST /music/{id}/loop` (seamless loop takes with `loop_start_s/loop_end_s`, 4 gens), `POST /sound-effects` (0.5–30 s clip, ~0.6 gens/s). Poll `GET /v2/music/{id}` / `GET /v2/sound-effects/{id}` for `audio_url`. Spec: `GET /v2/openapi.json`. Used for zone exploration music + ambience (PATCH 20).
- **Zone audio files (PATCH 20):** `public/audio/explore_zoneN.mp3` (PixelLab music loop takes, trimmed after loopEnd, -18 LUFS) loop via WebAudio between `LOOP_POINTS[N]` in `zoneAudio.ts` (intro plays once); `public/audio/amb_zoneN.mp3` (PixelLab 30 s sound effect, 3 s tail→head crossfade, -24 LUFS) replaces the synth ambience. Synth layers remain as fallback.
- **Animation principles (from the user's reference: linear → ease → details → exaggeration):** Wilds hero & monsters use `hopPose`/`drawSquash`/`easeToward` in `exploreScene.ts`: sine-eased hops, squash on contact / stretch in air (volume kept), lean into motion, eased turn-around (sprite squeezes thin then flips), idle breathing, shadow shrinks in the air, footstep dust, "!" pops in when a monster starts chasing. Apply the same rules to new animations — never linear, snap-flip motion.
- **Combat motion & SFX (PATCH 21):** battle fighters (`.fighter-slot` in theme.css) follow the animation rules: idle breathing, eased anticipation (`windup-*`), smear strike held as hit-stop (`strike-*`), impact frame with white flash + overshoot settle (`recoil-*`), eased return (`return-p/return-b`), decaying screen shake, and strike afterimages (`spawnAfterimages` in combat.ts). Combat SFX in `public/audio/sfx/` are PixelLab clips (atk/skill per class incl. archer & scythe, fx_crit, boss_hit, fx_boom, fx_clear, fx_shatter, fx_armor_break, fx_hurt_heavy, fx_windup, ui_click), leading silence trimmed, 22 kHz mono. Attack samples start at the wind-up (their whoosh peaks ~0.25–0.4 s, on the hit); impact samples skip their lead-in via `SAMPLE_LEAD` in sfx.ts. Synth tones stay as fallbacks.
- **Boss pose sets (PATCH 22):** bosses with full art use `BOSS_POSE_SETS[artId]` (assetLoader.ts) → webp files in `public/assets/bosses/b{artId}/` (`idle_0..2`, `atk_0..2`, `hurt_0..2`, `bonus_1..3`). Cut-ins: skill/attack → `atk[stage]`, armor break → `hurt[stage]` (stage 3 = `bonus_1`), stage 0 idle → `idle_0`. Win modal (`showWinPose(sObj)`): 18+ = random `bonus`, SFW = `hurt_0`. Only boss 1 (Gingerbread General) has a set so far; bosses 2–5 still use the old `boss_N{_s1}{_atk}.png` files. Boss art faces LEFT (boss stands on the right), so it is never flipped.
- **Dialogue portraits are half-body (PATCH 23, user rule):** every talking portrait shows head-to-waist only. VN dialogue (`#guidedTutModal`): each `#gtLeftArt/#gtRightArt` sits in a `.vn-frame` (overflow hidden, art drawn 430px tall anchored top, bottom + inner-edge mask fade). Facility drawer header NPCs (`.shop-rpg-npc-col`) crop the same way. New dialogue UIs must follow this.
- **Shared motion helpers + more SFX (PATCH 24):** `src/graphics/motion.ts` (`easeToward`, `hopPose`, `drawSquash`) is used by both the Wilds (`exploreScene.ts`) and the Camp village (`campScene.ts`: hero, visitors and strolling NPCs hop/squash/lean/eased-flip). Block-land, unit-cry, boss-move and buff SFX in `public/audio/sfx/` were regenerated with PixelLab (land clips cut to ≤0.28 s since they fire constantly). New `fx_win`/`fx_lose` play via `SFX.victory()` / `SFX.defeat()` at battle end only; `SFX.win()`/`SFX.lose()` stay short synth chimes for UI. `fx_burst` is still the old file (PixelLab returned silence).
- **Per-zone Wilds themes (PATCH 25):** `src/explore/biomeArt.ts` draws obstacles/ponds/ground decor per `Biome.style` (meadow: pines + candy canes + cookie rocks; frost: snow bushes + ice boulders + cracked-ice ponds; toy: bare trees with lights + toy blocks + gift boxes; crystal: crystal spires + glowing pools; ash: ember rocks + charred trees + lava) into the static base canvas, plus screen-space `drawWeather` per `Biome.weather` (snow, blizzard gusts, confetti, twinkles, rising embers) that shifts with the camera. Obstacle choice is hashed from tile coords, so resumed maps look identical.
- **Cut-in motion v2 (PATCH 26):** skill/armor-break cut-ins (`playCutIn` in splatterFx.ts, keyframes at the end of theme.css override the older ones by name) follow the animation rules: strip whooshes in skewed (smear) with overshoot, white impact flash (`.cutin-strip::after`), portrait lands with squash → overshoot → slow eased push-in, caption slams in after the landing, then anticipation lean-back and a smeared exit. Speed lines rush in fast, ease to a readable drift, and whip up again on exit. Keep the 2.25 s total (combat waits 2.3 s).
- **PATCH 27 (user feedback: too many overflow deaths, unreadable effects):** board is now 6×10 (`ROWS = 10` in physics.ts; cells shrink to ~46px on a 390×844 phone). Gore debris (18+) only flies on clears of 6+ blocks, max 3 small pieces fanning up and away from the board; blood drops stay on the UI edges unless intensity 4. VFX that looked wrong (mesh shields, floating slam rings, crosshair circles from `barrier*`, `groundslam`, `crystalbreak`, `frost`, `impact` sheets) were replaced by simple pixel effects in `src/graphics/simpleFx.ts` (bara-duel style: square sparks, impact star, dust on the ground line, plain dome outline, rising + crosses, ice shards). Review tool: `scratchpad/vfxcap.js` + `vsheet.py` capture every VFX into 3 contact sheets.
- **No outlines on VFX (PATCH 28, user rule):** the user dislikes ink/black outlines around effect pixels. `simpleFx.ts` draws plain squares; readability comes from saturated colours (shield #4fb0e8, heal #3fc860, ice #4fa8e0, dust #b8a088) instead of outlines.
- **Hand-crafted pixel VFX (PATCH 29, user art rules):** `src/graphics/pixelArtFx.ts` rasterises effects pixel-by-pixel: `crescent` (slash = SHARP→FAT→SHARP crescent whose head sweeps in with ease-out while the tail follows with ease-in and wipes it from the start end; hot white edge/tip, body colour, dark inner rim; soft ends via Bayer dithering, never blur or outlines; sparks peel off the head), `rayBurst` (tapered rays whose base lifts off after the tip), `streak` (thrust spear). Used by slash, boss_hit (3 claw rakes), pierce, skill_slash (X), smash, striker_skill (dash streaks + 4 crescents + finisher); their sprite-sheet entries were removed. Never draw an effect as a uniform stiff line. Close-up review: `scratchpad/fxframes.js` (fake clock, renders N exact frames) + `ffsheet.py`.
- **Orb colour + tutorial clarity (PATCH 30, friend playtest):** testers did not understand that blocks ONLY break when a round Crash Orb of the same colour touches them (whole connected group shatters, no minimum, bigger = multiplied), and complained the orb never came in the colour of their big pile. `generateNextPiece` now picks the orb colour weighted by (biggest connected group of that colour)², and battle tutorial steps 1–2 + loading tips spell the rule out.
- **All VFX hand-drawn (PATCH 31):** every combat effect is now procedural pixel art from `pixelArtFx.ts` (+ `pillar` light columns that start needle-thin in the sky and swell where they land, `motes`, `rayImplode` for charge/freeze, `domeArcs` = two tapered arcs that sweep up into a shield). `SPRITE_FX` is empty (no sprite sheets are preloaded any more); the old frost ultimate crystals lost their navy outline (darker facet instead).
- **Hero battle sprites (PATCH 32):** `src/graphics/heroSprites.ts` `drawBattleHero` draws a 64×64 pixel-art sheet (`public/assets/sprites/{class}.png`, frames facing RIGHT: idle ×4, stand, atk, hurt) on `#bPlayerCanvas` (shown 128px, class `.hero-sprite`) for classes in `SETS` (only `frost` so far); others fall back to `drawHero24`. Idle animates from `tickBattle`; atk = `battle.swing`, hurt = wrapper has `recoil-p`. User-made AI art is on a 64-px grid (2048/32 or 1024/16 per pixel): sample one median colour per cell, key out green, flip to face right, feet on the bottom row. Sprite sets have no armor-break stages yet.
- **Map hero sprites (PATCH 33):** 32×32 chibi sheets `public/assets/sprites/{class}_map.png` (frames 0-1 idle rest/bob, 2-5 walk cycle; `mapHeroFrame(walking, phase, t)` picks the frame, null = fall back to the 24px hero) drawn via `drawMapHero` / `mapHeroReady` (heroSprites.ts) for the Wilds hero (`exploreScene.ts`) and the village hero (`campScene.ts`); `drawSquash` gets `sp.width` so 24px and 32px heroes both work. Only `frost` has one. Battle keeps the 64px set — 32px is too small for the stage.
- **User-drawn VFX + chibi battle option (PATCH 35):** `public/assets/vfx/ice_spike.png` (4×32px frames: sprout, rise, burst, shatter; user art, keeps its navy outline) drawn by `iceSpike()` in combatVfx.ts for `skill_ice` and the frost ultimate wave. heroSprites.ts now has two battle styles (`heroBattleStyle()`, localStorage `xmas_hero_battle_style_v1`): `chibi` (DEFAULT since PATCH 36, user's pick) and `full` (64px) (`frost_chibi.png`, 32px at 4× = same pixel size as bosses; idle 2, windup, attack 2, hurt 4 frames — the closed-eye frame is the user's intended 'ouch' face, keep it; played once per swing/recoil). New classes: ask for the 32px chibi set (idle, walk, attack, hurt) as the main sprite.
