# Cookie Meadow · Zone 1 prototype

PATCH 127 uses the [five-zone kit](../wilds/) for terrain and trees. The original prototype is archived below.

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

## Landmark strips · PATCH 125

![Four animated landmarks, arranged for review](landmarks.gif)

Eight frames per strip at 4 fps. Anchors measured from the top left to the landmark centre tile's centre in pixels. The game draws the spring water and ruins floor separately.

| Strip | Frame | Anchor |
| --- | --- | --- |
| tree | 96 × 96 | 56, 96 |
| ruins | 120 × 72 | 60, 94 |
| spring | 96 × 68 | 48, 67 |
| pit | 64 × 64 | 32, 48 |

## Wilds events · PATCH 126

![Shared and zone-specific events](events.gif)

events.png has four 24×24 frames per row at 4 fps, anchor (12,18).
Rows in order: merchant, traveler, campfire, altar, well, oven, sled, clockwork robin, prism, forge.
The preview pairs shared events (left) with local attractions (right).
The game draws ? and the gold star separately. Source: src/explore/eventArt.ts.
