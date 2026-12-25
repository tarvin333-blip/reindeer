# House style (give this to the AI that draws new things)

**Look:** cosy winter-Christmas fantasy in crisp pixel art. Reindeer people with antlers, snow, holly, lanterns, warm light against cold blue nights.

**Sizes (true pixels):** heroes 32 px, bosses and monsters in 64 px frames (a monster's body is about 32 px, a boss's 45), blocks 32, items 40, map props 64 and 32, landmarks and encounters 96, effects 24-64.

**Rules**
1. Hard pixels only: no blur, no soft alpha, no half-transparent edges. Transparent background.
2. Characters and items have ONE dark navy outline (`#272d42`), never pure black. Effects have no outline at all.
3. Light comes from the upper left; 3-5 tones per colour, shadows lean to blue or violet.
4. Heroes are chibi: head a little more than half the height, big eyes with a highlight, tiny body. Heroes look RIGHT, enemies look LEFT.
5. Feet stand on one line in every frame: row 30 of 32, row 59 of 64, row 94 of 96.
6. Never resize pixel art to another pixel size. Draw it again at the size that is needed.
7. Idle: the body sinks one pixel, hair and arms follow a frame later, feet stay put. Attacks: wind-up, two quick frames, hold on the hit, slow return.
8. Effects: two white frames, the big frame held longest, then it tears into holes. Loose pixels must read as something (leaf, spark, ice shard, feather).
9. Illustrations and cut-ins: the same pixel look, stored at 2x, whole figure, clothed, nothing cropped.

**Block colours (body, rim):** crimson `#ebb3b8` `#b54c58`, frost `#a8d0eb` `#47789e`, emerald `#a9d9bc` `#467d5e`, gold `#f0d899` `#b38432`.

**Classes:** Striker 35, serious swordsman in berry red. Vanguard 45, broad shield knight in lavender and gold. Ice Mage 30, teasing, sky blue, snowflake staff. Cleric, pure-hearted young adult, cream and gold, star staff. Archer 25, cheeky, forest green. Winter Reaper, moody, black and ice violet, scythe.

**Prompt that works well for new sprites:** "32x32 pixel art chibi, <subject>, dark navy outline, light from the upper left, flat clean shading, plain transparent background, full body, facing right", with 2-3 files from this library as style reference.
