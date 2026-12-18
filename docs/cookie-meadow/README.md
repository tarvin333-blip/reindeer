# Cookie Meadow · Zone 1 prototype

![Animated sample layout](preview.gif)

This sample uses a small arranged layout to show the kit. Actual maps are generated from the expedition seed. The game's source of truth is `src/explore/meadow.ts`. These PNG strips are exported from its canvases for reuse and art review. Editing the PNGs alone does not change the game.

Read tiles.json as name, frame width, frame height and frame count. All strips run left to right, with no margin or spacing. Use nearest-neighbor scaling.

- snow: 8 ground variations.
- trail and lake: 16 tiles each. Add 1 north, 2 east, 4 south, 8 west when the adjacent cell is outside that terrain. Index 0 is the interior. Deep-water colour and the steps are painted separately in code.
- pine: two four-frame loops (decorated, plain), anchor (12,22) at the blocked tile centre.
- hut: eight frames, anchor (32,70) at the bottom centre of the 3×3 footprint.
- gate: four frames, anchor (28,31) at the village exit.
- ripple: eight frames, top-left aligned to water cells.

Animated strips run at 4 fps. The game uses separate collision data and sorts tall props by ground position.
