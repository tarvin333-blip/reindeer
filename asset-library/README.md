# Asset library (Reindeer / XMAS Merge RPG)

**ไทย:** โฟลเดอร์นี้รวมภาพและเสียงทั้งหมดของเกม แยกตามหมวด พร้อมใช้กับ AI หรือโปรแกรมอื่น เปิด `_preview.png` ในแต่ละโฟลเดอร์เพื่อดูภาพรวม
ให้ AI ตัวอื่นอ่านไฟล์นี้กับ `STYLE.md` ก่อน แล้วค่อยหยิบไฟล์จาก `index.json`

**For an AI:** read this file, then `STYLE.md`, then look things up in `index.json` (every file: what it shows, size, frame size, meaning of each frame, loop points, the file the game itself loads).
Direct link to any file: `https://raw.githubusercontent.com/tarvin333-blip/reindeer/main/asset-library/` + its path. Spaces never occur in names.

| Folder | What is inside |
|---|---|
| `01-heroes/` | One folder per class: portrait, battle / walk / action sprite sheets, illustrated poses |
| `02-bosses/` | Animated sprites of bosses 1-10, illustrations (standing, attacking) of bosses 1-70 |
| `03-monsters/` | 25 monsters: one still picture and one 14-frame sheet each |
| `04-villagers/` | Shop, forge, tavern and cabin characters, the rescue fox |
| `05-puzzle-blocks/` | 20 units and 16 trick blocks, 32 px |
| `06-items/` | Hats, outfits, weapons, food and materials, one 40 px file each |
| `07-maps/` | Props of 10 zones, encounters, chests, gates, boss-room furniture |
| `08-effects/` | Attack, buff and ultimate animations, each a strip of equal frames |
| `09-interface/` | Icons, frames, buttons, painted rooms, logo |
| `10-board-skins/` | Puzzle board decorations |
| `11-backgrounds/` | Battle scenes, title layers, story and news pictures |
| `12-music/` | Music and ambience (`loop_seconds` in the index) |
| `13-sounds/` | Sound effects, wav |

## Using a sprite sheet
Frames lie left to right in cells of `frames.cell`; frame *n* starts at x = n x cell width. Always scale with nearest neighbour and whole numbers (2x, 3x, 4x). `frames.anchor` in effects = the point that belongs on the target.
Files ending in `.webp` are lossless or high quality; convert them to PNG if a tool cannot read them.

## Good to know
- The game loads `public/assets` and `public/audio`, **not** this folder. Change art there, then run `python3 tools/assets/build.py`; edits made here are overwritten. `--zip some/folder` also writes one zip per folder.
- Layered cut-in rigs are left out: they only make sense with their code (`public/assets/rigs`, `docs/rig`). Old cut-ins stay in `public/assets`.
- Rights: there is no open licence. Use this only with the permission of the owner of this repository. Most art and sound was made with PixelLab, part of it was drawn by the owner; the origin of `battle-climax`, `boss`, `near-death`, `unused-main` and `unused-battle` in the music folder is not recorded, so check it before publishing them elsewhere.
