#!/usr/bin/env bash
# Rebuild from the original transparent standing poses, never from the cut-ins.
# Requires ImageMagick 6. Run from the repository root.
set -eu
dir=public/assets/bosses
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
tiles=()
for id in {6..70}; do
  tile="$tmp/$id.png"
  # Keep room for the 1px ink outline, recoil and the idle step. Quantize
  # individually so pale bosses don't lose their highlights to darker sprites.
  convert "$dir/boss_${id}_stand.webp" -channel A -threshold 49% +channel -background none -bordercolor none -border 1 -trim +repage -filter Lanczos -resize 58x58 \
    -unsharp 0x0.7+0.95+0.025 -channel A -threshold 49% +channel \
    +dither -colors 24 -background none -gravity south -extent 64x62 \
    -gravity north -extent 64x64 \
    \( +clone -channel A -morphology Dilate Diamond:1 +channel \
       -fill '#32223f' -colorize 100 \) +swap -compose Over -composite "$tile"
  tiles+=("$tile")
done
montage "${tiles[@]}" -background none -tile 13x5 -geometry 64x64+0+0 \
  -define webp:lossless=true -quality 100 "$dir/realm-64.webp"
