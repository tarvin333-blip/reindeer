# 30 s vertical teaser (1080x1920)
Run inside this folder, with `npx vite --port 5199 --strictPort` running in the repo root:
1. `node rec.js g_frost` (also g_striker, g_archer, g_scythe, g_vanguard, g_cuts): records the real game frame by frame with a fake clock.
2. `node shoot.js still 3,10,20`: test pictures in `st/` + `cuts.json` (cut times, needed by the sound mix).
3. `node shoot.js range 0 300` (and 300 600, 600 900, side by side): final frames in `out/`.
4. `python3 mix.py`: `mix.wav`.
5. `ffmpeg -framerate 30 -i out/%04d.jpg -i mix.wav -c:v libx264 -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -t 30 teaser.mp4`
`cut.js` = the shot list, on the beat of `m1_2.mp3` (0.526 s per beat). `stage.mjs` = camera, light, snow, lettering, rigs.
