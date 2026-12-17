---
name: pixel-game-juice
description: Rules for animation, VFX, particles, sprites and effect placement in pixel-art games (learned with this user). Use whenever adding or changing any character animation, combat effect, skill effect, status effect, particle, sprite sheet or game-feel polish in a 2D pixel game.
---

# Pixel game "juice" — the user's rules

These came from the user's feedback while building this game. Apply them to EVERY game, not just this one.
Check each new effect against the checklist at the end before showing it.

## 1. Motion (Animation Basic: linear → ease → details → exaggeration)
- Never linear, never snap-flip. Everything eases (sine / cubic in-out).
- Anticipation → action → follow-through. Wind-up before a hit, overshoot + settle after.
- Squash on contact, stretch in the air, keep the volume. Lean into the direction of motion.
- Turning around: squeeze thin, then flip, then expand (eased) — never an instant mirror.
- Idle breathing; shadows shrink when airborne; dust kicks on footsteps.
- Hit-stop (a few frames held) + white impact flash + decaying screen shake on big hits.

## 2. Drawn effects (when painting pixels in code)
- Pixel squares only. NO blur, NO black/ink outlines (a darker same-hue facet is fine).
- Readability from saturated colour + a hot white core, not from outlines.
- Shapes are tapered, never a stiff uniform line. A slash is a crescent: SHARP → FAT → SHARP,
  the head sweeps in (ease-out), the tail follows (ease-in) and wipes it from the start end.
- Soft ends via ordered (Bayer) dithering, not alpha blur.
- Columns of light start needle-thin in the sky and swell where they land.

## 3. Physics particles on top of every skill
- GATHER before the skill: motes spiral in to the caster/target, slow start then rush in (ease-in), wink out on arrival.
- BURST on impact/break: shards with drag + gravity, bounce on the ground line losing energy,
  colour cools hot white → light → body → dark, then blink out (pixel style, not a soft fade).
- Short 1-px trail only on fast particles. Cap the count (≈400) so phones stay smooth.

## 4. Placement — the two mistakes the user had to point out
- Anchor effects on the BODY, not the image centre: scan the sprite's opaque pixels and use the
  pixel CENTROID (a staff/weapon must not pull it sideways); use the bbox for size/top/feet.
- Ground effects (spikes, pillars, dust, crystals) stand ON the feet line — never floating.
  When mapping DOM rects into a canvas layer, convert x and y with SEPARATE scales (layers are
  often stretched non-uniformly; using one scale is what made effects float).
- Re-measure every frame (cache ~50 ms) so animated sprites and new art just work.
- Projectiles: spawn at the START of the wind-up, charge just ahead of the weapon/staff tip (not over the face),
  fly with ease-in (+ slight arc) and time the flight so the impact frame lands exactly on the hit.

## 5. Status effects must read at a glance
- Trapping effects (freeze, prison, petrify): the victim is visible INSIDE as a flat silhouette;
  the crystal/cage sits in front, semi-transparent (~60%). Form → hold → shatter (+ particles, SFX).
- Lasting buffs show for their whole duration: e.g. a shield = pulsing coloured pixel rim around
  the hero + a few rising motes until the shield is gone — not just a one-shot flash.
- Effects that cover a body (ward ring etc.) are centred on the body and sized to ~90% of it.

## 6. Sprites from the user's AI-generated sheets
- Their art sits on a clean grid (e.g. 2048/32 or 1024/16 per pixel → 64 px; 1024/32 → 32 px).
  Detect the period with autocorrelation of colour edges, sample ONE median colour per cell → true pixel art (tiny files).
- Green screen: key out strong green + kill greenish fringe cells.
- Face the right way for the scene (hero faces the enemy); the user's art often faces left — flip it.
- Align feet to the bottom row across frames; check frames are actually different
  (pixel-diff them — a "walk" sheet may only differ in the bottom 3 rows, or be a duplicate).
- Prefer one pixel density across the scene (chibi 32 px at 4× matched the 24 px bosses at 4×; the user chose it).
- Dialogue portraits are half-body (head to waist).
- The user's hand-made effect frames beat code-drawn ones when available: play them with held
  key frames (the hit frame holds longest) and add code particles on top.

## 6b. Casting & skills (user rules, learned on the Ice Mage)
- Every spell (auto skill, ultimate) plays the hero's CASTING pose from their sprite sheet:
  wind-up → staff/weapon raised (held) → release → recover. Never cast from the idle pose.
- While casting, a sparkling crystal (user's sheet, e.g. snowflake small → medium → big flash on
  the release frame → dust) sits exactly ON the weapon tip: store the tip pixel per cast frame and
  map it to screen each frame; add a few blinking single-pixel twinkles + motes gathering into it.
- Projectiles start at that same tip during the wind-up and land on the hit frame.
- An ultimate also changes the GAME BOARD, not just the enemy (puzzle games): e.g. ice flakes fall,
  encase blocks in ice (block still visible inside), then shatter top-down; a sword X-slash clears
  diagonals; a slam breaks the bottom rows; holy light recolours columns. The cleared blocks count
  as normal breaks (charge / combos).
- When the user hands over a 4-frame sheet, use ALL its frames for the matching phase (form, hold,
  burst, dissolve) and keep their navy outline (the no-outline rule is for code-drawn effects).
- Skill systems: tree with 2 branches per class, nodes unlock in order (req skill + level),
  ★ capstone at the bottom; ultimates upgrade with a rare boss drop.

## 6c. Smooth play (user rule: a slow loading screen is fine, lag during play is not)
- Preload AND decode every image an effect will draw (same element that gets drawn), and draw
  each once off-screen during loading (GPU upload). Audio decoded up front too.
- Never per frame: getImageData on a GPU canvas, getBoundingClientRect after DOM writes,
  innerHTML/textContent writes of unchanged values, animated CSS `filter` (drop-shadow) on
  something that redraws. Cache, compare-before-write, draw glows/rims inside the canvas.
- Redraw sprite canvases only when the frame actually changes.
- Profile with CPU throttling (CDP `Emulation.setCPUThrottlingRate` 4-6) and count >50 ms frames.

## 6d. Blocks / objects destroyed by a skill feel HARD (user rule)
- Never pop a whole set at once. Break ONE AT A TIME with a stutter: short hitch → 1-frame white impact → ~45 ms hit-stop + small shake + heavy clack whose pitch climbs → dark chunks + colour shards.
- Keep the whole sequence about 1 s: gap = clamp(1100 / count, 45, 90) ms. Order follows the attack (top-down for falling snow, outward from the hit point, along a ground crack).
- No crack overlay: the user found the code-drawn cracks ugly. The rhythm + hit-stop alone sell the hardness.
- Constant, frequent clears (the core puzzle match) stay fast; the stutter is for skills.

## 7. Workflow
- Don't make the user check effects one by one: render deterministic frames (fake clock) and
  send ONE contact sheet; capture real in-game screenshots for placement checks.
- Mid-chain build steps must stop on failure (`set -e` / `&&` all the way to the commit).

## Checklist before showing an effect
1. Eased, with anticipation / impact / follow-through?  2. Tapered shapes, pixel squares, no outlines, no blur?
3. Gather + burst particles?  4. Centred on the body centroid?  5. Standing on the feet line?
6. Lasting effects visible for their whole duration?  7. Trapped targets shown as a silhouette inside?
8. Contact sheet / in-game screenshot checked before sending?
9. Spells: casting pose + crystal on the weapon tip?  10. Ultimates: do they also touch the board?

## 6e. Placement mistakes I kept making (user called them out — check every effect against this)
1. **Ground pieces (dust, shockwave ring, splash, crack, pillar base):** they belong to the FLOOR, not the body.
   - Anchor = the target's feet line (`bodyBox().bottom`), never the body centre or the canvas middle.
   - The sheet's floor-contact row must be the BOTTOM row of the frame; empty padding rows below = it floats. Trim them.
   - A ring on the floor is a flat ellipse in perspective (height ≈ 1/3–1/4 of the width), never a round circle standing up.
   - Dust rolls sideways along the floor and only rises a little; it never puffs in mid-air at chest height.
2. **Auras / rings around a body (buffs, shields, heals, halos):** never one flat sticker pasted over the sprite.
   - Split into BACK (drawn behind the sprite) and FRONT (in front): a ring around the waist/feet passes behind the body at the top of the ellipse and in front at the bottom. PixelLab `/vfx` `game_pack` already delivers behind/in-front pieces.
   - Centre on the body centroid, size from the body bbox (~90%), rise from the feet up.
   - The face and most of the body stay visible: outlines, side rays and sparks only — no filled panel over the character.
3. **Attack effects:** land where the hit lands, when it lands.
   - Position = the target's body centroid / the edge facing the attacker, not the image centre or a fixed constant.
   - Timing = the strike's impact frame (anticipation before, burst on the hit, debris after); projectiles start at the weapon tip during the wind-up.
   - Direction follows the attack (left → right toward the enemy); any ground part of the impact goes on the TARGET's feet line.
4. **Prompts for generated VFX:** say "EFFECT ONLY asset, no characters / floor / background"; describe positions inside the frame (centre, bottom edge = floor contact, empty centre for auras), never "hero on the left, enemy on the right" — the generator will draw them.

- **Held-item effects (user correction, Shield Slam):** an effect described as "around the shield / at the blade / at the staff" is anchored on that ITEM's pixel in the frame being shown (store it per frame like `castTip`), and follows the sprite's live position during lunges (CSS transforms move the canvas). Body centre or bbox edge is wrong for these. Draw it at the hero's pixel size.
