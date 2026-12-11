import { px, shadeHex } from './pixelPrimitives';

const unitSpriteCache: Record<string, HTMLCanvasElement> = {};

/**
 * 20 Distinct Hand-Crafted 16x16 Lineless Shaded Cozy Pastel Pixel Sprites.
 * Every unit has an unmistakable silhouette and color palette (no #FFFFFF / #000000).
 */
export function getUnitSprite16(unitId: string): HTMLCanvasElement {
  if (unitSpriteCache[unitId]) return unitSpriteCache[unitId];

  const off = document.createElement('canvas');
  off.width = 16;
  off.height = 16;
  const c = off.getContext('2d')!;
  c.imageSmoothingEnabled = false;

  const eye = '#43394f';
  const blush = '#e69ea6';
  const cream = '#efe6d8';
  const creamHi = '#f5eee0';
  const skin = '#f6decb';
  const gold = '#dfb96e';
  const goldHi = '#f5e1a8';
  const berry = '#cf7278';
  const berryD = '#9c4d54';
  const sage = '#7ea890';
  const sageD = '#537a64';
  const frost = '#83a8c2';
  const frostL = '#c2dff2';
  const frostD = '#50799c';
  const lav = '#a58fbc';
  const lavD = '#745e8c';

  switch (unitId) {
    case 'stag_knight': {
      // Beloved side-profile Reindeer Stag!
      const fur = '#b57445', furL = shadeHex(fur, 22), furD = shadeHex(fur, -26);
      const ant = '#6e472d', antL = '#8c5e3f', chest = '#edd2a6', hoof = '#e8cf9e';
      px(c, 6, 1, ant, 1, 4); px(c, 5, 2, antL, 1, 2); px(c, 7, 3, ant, 2, 2);
      px(c, 11, 1, ant, 1, 4); px(c, 12, 2, antL, 1, 2); px(c, 9, 3, ant, 2, 2);
      px(c, 8, 5, fur, 5, 4); px(c, 12, 6, furD, 2, 2);
      px(c, 10, 6, eye, 1, 1);
      px(c, 4, 8, fur, 8, 4); px(c, 5, 8, furL, 5, 1);
      px(c, 10, 9, chest, 2, 2); px(c, 3, 9, furD, 1, 2);
      px(c, 4, 12, fur, 2, 2); px(c, 4, 14, hoof, 2, 1);
      px(c, 7, 12, furD, 1, 2); px(c, 7, 14, hoof, 1, 1);
      px(c, 9, 12, fur, 2, 2); px(c, 9, 14, hoof, 2, 1);
      px(c, 11, 12, furD, 1, 2); px(c, 11, 14, hoof, 1, 1);
      break;
    }

    case 'ginger_scout': {
      // Gingerbread warrior with berry scarf & iced buttons
      const ck = '#c48654', ckL = '#dca272', ckD = '#915c34';
      px(c, 5, 2, ck, 6, 5); px(c, 6, 2, ckL, 4, 1);
      px(c, 6, 4, eye, 1, 1); px(c, 9, 4, eye, 1, 1);
      px(c, 5, 7, berry, 6, 2); px(c, 10, 8, berryD, 2, 2); // Scarf
      px(c, 3, 8, ck, 2, 2); px(c, 11, 8, ck, 2, 2); // Arms
      px(c, 5, 9, ck, 6, 4); px(c, 7, 9, cream, 2, 1); px(c, 7, 11, sage, 2, 1);
      px(c, 5, 13, ckD, 2, 2); px(c, 9, 13, ckD, 2, 2);
      break;
    }

    case 'elf_barista': {
      // Sage-hat barista girl holding warm cocoa mug
      px(c, 6, 1, sageD, 4, 2); px(c, 4, 3, sage, 8, 2); px(c, 3, 5, cream, 10, 1);
      px(c, 5, 6, skin, 6, 4); px(c, 4, 7, '#d99e6c', 1, 3); px(c, 11, 7, '#d99e6c', 1, 3);
      px(c, 6, 7, eye, 1, 2); px(c, 9, 7, eye, 1, 2); px(c, 5, 8, blush, 1, 1);
      px(c, 4, 10, sage, 8, 4); px(c, 6, 10, cream, 4, 4); // Apron
      px(c, 12, 10, '#8f5d42', 3, 3); px(c, 13, 9, creamHi, 1, 1); // Cocoa cup
      px(c, 5, 14, sageD, 2, 1); px(c, 9, 14, sageD, 2, 1);
      break;
    }

    case 'snow_princess': {
      // Ice tiara, silver-blue wavy hair & flared winter gown
      px(c, 6, 1, gold, 4, 2); px(c, 7, 1, frostL, 2, 1); // Tiara
      px(c, 4, 3, frostL, 8, 3); px(c, 3, 5, frost, 2, 6); px(c, 11, 5, frost, 2, 6);
      px(c, 5, 5, skin, 6, 4); px(c, 6, 6, eye, 1, 2); px(c, 9, 6, eye, 1, 2);
      px(c, 5, 8, blush, 1, 1); px(c, 10, 8, blush, 1, 1);
      px(c, 5, 9, frost, 6, 3); px(c, 3, 12, frost, 10, 3); // Flared gown
      px(c, 6, 10, creamHi, 4, 5); px(c, 7, 9, gold, 2, 1);
      break;
    }

    case 'polar_guardian': {
      // Broad Polar Bear with icy tower shield
      px(c, 4, 2, cream, 2, 2); px(c, 10, 2, cream, 2, 2); // Bear ears
      px(c, 4, 3, creamHi, 8, 5); px(c, 5, 7, '#d4cdc2', 6, 1);
      px(c, 6, 5, eye, 1, 1); px(c, 9, 5, eye, 1, 1); px(c, 7, 6, '#5c5066', 2, 1);
      px(c, 3, 8, cream, 10, 5); px(c, 4, 13, '#c7bfb2', 3, 2); px(c, 9, 13, '#c7bfb2', 3, 2);
      // Frost shield on right
      px(c, 10, 7, frostD, 5, 7); px(c, 11, 8, frost, 3, 5); px(c, 12, 9, frostL, 1, 3);
      break;
    }

    case 'penguin_mage': {
      // Cute penguin wearing pointed wizard hat
      px(c, 6, 1, lav, 4, 2); px(c, 4, 3, lavD, 8, 2); px(c, 5, 4, gold, 6, 1); // Wizard hat
      px(c, 4, 5, '#4b6582', 8, 8); px(c, 5, 7, creamHi, 6, 6); // Belly
      px(c, 6, 6, eye, 1, 2); px(c, 9, 6, eye, 1, 2);
      px(c, 7, 8, '#e09a4f', 2, 1); // Beak
      px(c, 2, 8, '#4b6582', 2, 3); px(c, 12, 8, '#4b6582', 2, 3); // Wings
      px(c, 5, 13, '#e09a4f', 2, 2); px(c, 9, 13, '#e09a4f', 2, 2);
      break;
    }

    case 'candy_rogue': {
      // Twin-tail rogue girl with striped candy-cane blade
      px(c, 2, 4, berryD, 2, 6); px(c, 12, 4, berryD, 2, 6); // Twin tails
      px(c, 5, 3, berry, 6, 3); px(c, 5, 6, skin, 6, 4);
      px(c, 6, 7, eye, 1, 2); px(c, 9, 7, eye, 1, 2);
      px(c, 5, 10, '#5a4d66', 6, 4); px(c, 7, 10, berry, 2, 4);
      // Striped candy blade on right
      px(c, 13, 3, berry, 2, 9); px(c, 13, 5, cream, 2, 2); px(c, 13, 9, cream, 2, 2);
      px(c, 5, 14, berryD, 2, 1); px(c, 9, 14, berryD, 2, 1);
      break;
    }

    case 'nutcracker': {
      // Tall plum shako hat, golden epaulets & mustache
      px(c, 5, 1, '#584866', 6, 4); px(c, 6, 1, gold, 4, 1); px(c, 4, 4, gold, 8, 1);
      px(c, 5, 5, skin, 6, 4); px(c, 6, 6, eye, 1, 1); px(c, 9, 6, eye, 1, 1);
      px(c, 5, 8, creamHi, 6, 1); // Mustache
      px(c, 3, 9, gold, 2, 2); px(c, 11, 9, gold, 2, 2); // Epaulets
      px(c, 5, 9, berry, 6, 5); px(c, 6, 10, gold, 4, 1); px(c, 6, 12, gold, 4, 1);
      px(c, 5, 14, '#584866', 2, 1); px(c, 9, 14, '#584866', 2, 1);
      break;
    }

    case 'ice_fox': {
      // Graceful pastel winter fox with big fluffy tail
      const f = '#d5e4ed', fL = '#ebf2f7', fD = '#95b2c7';
      px(c, 9, 3, f, 2, 3); px(c, 12, 3, f, 2, 3); // Pointed fox ears
      px(c, 10, 4, blush, 1, 1); px(c, 12, 4, blush, 1, 1);
      px(c, 8, 5, fL, 6, 4); px(c, 13, 7, f, 2, 2); px(c, 14, 7, eye, 1, 1); // Nose
      px(c, 10, 6, eye, 1, 2);
      // Big fluffy curved tail on left
      px(c, 1, 6, fL, 4, 5); px(c, 2, 5, frostL, 3, 2); px(c, 2, 10, fD, 3, 2);
      // Slim body & paws
      px(c, 5, 9, f, 7, 3); px(c, 6, 12, fD, 2, 3); px(c, 10, 12, fD, 2, 3);
      break;
    }

    case 'bell_fairy': {
      // Winged golden bell fairy
      px(c, 2, 5, frostL, 3, 5); px(c, 11, 5, frostL, 3, 5); // Translucent wings
      px(c, 6, 1, goldHi, 4, 1); // Halo
      px(c, 5, 3, gold, 6, 3); px(c, 5, 6, skin, 6, 3);
      px(c, 6, 7, eye, 1, 1); px(c, 9, 7, eye, 1, 1);
      px(c, 5, 9, gold, 6, 4); px(c, 4, 12, goldHi, 8, 2); // Bell skirt
      px(c, 7, 14, '#a37b36', 2, 1); // Bell clapper
      break;
    }

    case 'yeti_cub': {
      // Fluffy sky-blue yeti with gold horns & berry scarf
      px(c, 4, 2, gold, 2, 3); px(c, 10, 2, gold, 2, 3); // Horns
      px(c, 4, 4, '#dce7ed', 8, 6); px(c, 5, 4, '#edf4f7', 6, 2);
      px(c, 5, 6, frost, 6, 3); px(c, 6, 7, eye, 1, 1); px(c, 9, 7, eye, 1, 1);
      px(c, 4, 9, berry, 8, 2); // Scarf
      px(c, 3, 10, '#dce7ed', 10, 4); px(c, 4, 14, '#9eb2c0', 3, 1); px(c, 9, 14, '#9eb2c0', 3, 1);
      break;
    }

    case 'cocoa_slime': {
      // Glossy cocoa slime with marshmallow & cinnamon stick
      const ch = '#8a5d47', chL = '#b38268', chD = '#5e3c2d';
      px(c, 10, 2, '#c48654', 2, 4); // Cinnamon stick
      px(c, 6, 3, creamHi, 4, 3); px(c, 6, 5, '#d6ccb8', 4, 1); // Marshmallow
      px(c, 4, 6, ch, 8, 2); px(c, 3, 8, ch, 10, 5); px(c, 2, 11, chD, 12, 3);
      px(c, 4, 8, chL, 3, 2); // Glossy highlight
      px(c, 6, 10, eye, 1, 2); px(c, 10, 10, eye, 1, 2);
      px(c, 5, 11, blush, 1, 1); px(c, 11, 11, blush, 1, 1);
      break;
    }

    case 'winter_owl': {
      // Snowy owl with ear tufts & gold spectacles
      px(c, 4, 2, '#b0a69c', 2, 2); px(c, 10, 2, '#b0a69c', 2, 2); // Ear tufts
      px(c, 4, 3, creamHi, 8, 10); px(c, 3, 6, '#c7bfb5', 2, 5); px(c, 11, 6, '#c7bfb5', 2, 5);
      px(c, 5, 5, gold, 3, 3); px(c, 8, 5, gold, 3, 3); // Spectacles
      px(c, 6, 6, eye, 1, 1); px(c, 9, 6, eye, 1, 1);
      px(c, 7, 8, '#e09a4f', 2, 1); // Beak
      px(c, 6, 10, '#c7bfb5', 4, 2);
      px(c, 5, 13, '#e09a4f', 2, 2); px(c, 9, 13, '#e09a4f', 2, 2);
      break;
    }

    case 'pine_spirit': {
      // Living decorated Christmas tree spirit with golden star
      px(c, 7, 1, goldHi, 2, 2); px(c, 6, 2, gold, 4, 1); // Star top
      px(c, 6, 3, sage, 4, 2); px(c, 4, 5, sage, 8, 3); px(c, 3, 8, sageD, 10, 4);
      px(c, 5, 6, creamHi, 2, 1); px(c, 9, 9, berry, 2, 1); px(c, 5, 10, gold, 2, 1); // Ornaments
      px(c, 6, 7, eye, 1, 2); px(c, 9, 7, eye, 1, 2);
      px(c, 6, 12, '#8a5d47', 4, 3); // Trunk feet
      break;
    }

    case 'star_angel': {
      // Pastel lavender angel with feathered wings & star wand
      px(c, 1, 6, creamHi, 3, 6); px(c, 12, 6, creamHi, 3, 6); // Feathered wings
      px(c, 6, 1, goldHi, 4, 1); // Halo
      px(c, 5, 3, lav, 6, 3); px(c, 5, 6, skin, 6, 3);
      px(c, 6, 7, eye, 1, 1); px(c, 9, 7, eye, 1, 1);
      px(c, 5, 9, cream, 6, 5); px(c, 6, 9, lav, 4, 4); px(c, 7, 10, gold, 2, 3);
      px(c, 13, 2, goldHi, 2, 2); px(c, 13, 4, gold, 1, 4); // Star wand
      break;
    }

    case 'krampus_imp': {
      // Mischievous plum horned imp with ice fork
      px(c, 4, 1, frostL, 2, 4); px(c, 10, 1, frostL, 2, 4); // Horns
      px(c, 5, 4, lav, 6, 5); px(c, 6, 6, goldHi, 1, 2); px(c, 9, 6, goldHi, 1, 2); // Glowing eyes
      px(c, 5, 9, lavD, 6, 4); px(c, 6, 9, berry, 4, 3);
      px(c, 12, 3, frost, 3, 2); px(c, 13, 5, frostD, 1, 9); // Ice trident
      px(c, 5, 13, '#4e3c63', 2, 2); px(c, 9, 13, '#4e3c63', 2, 2);
      break;
    }

    case 'snowman_king': {
      // Top-hat snowman with carrot nose & royal berry cape
      px(c, 5, 1, '#584c66', 6, 3); px(c, 4, 3, berry, 8, 1);
      px(c, 5, 4, creamHi, 6, 4); px(c, 6, 5, eye, 1, 1); px(c, 9, 5, eye, 1, 1);
      px(c, 7, 6, '#e08b4f', 3, 1); // Carrot nose
      px(c, 3, 8, berry, 10, 2); // Royal scarf/cape
      px(c, 4, 9, cream, 8, 6); px(c, 7, 11, eye, 2, 1); px(c, 7, 13, eye, 2, 1);
      break;
    }

    case 'crystal_golem': {
      // Faceted crystalline ice golem with glowing gold core
      px(c, 5, 2, frostL, 6, 3); px(c, 3, 4, frost, 10, 6);
      px(c, 2, 6, frostD, 3, 6); px(c, 11, 6, frostD, 3, 6); // Heavy arms
      px(c, 6, 5, goldHi, 4, 3); px(c, 7, 6, '#f5eee0', 2, 1); // Glowing core
      px(c, 5, 10, frostD, 6, 3); px(c, 4, 13, '#42617a', 3, 2); px(c, 9, 13, '#42617a', 3, 2);
      break;
    }

    case 'mrs_claus': {
      // Elegant berry-velvet dress, silver bun hair & warm lantern
      px(c, 6, 1, '#dcd6cf', 4, 2); px(c, 5, 3, '#e8e2db', 6, 3); // Silver bun
      px(c, 5, 6, skin, 6, 3); px(c, 6, 7, eye, 1, 1); px(c, 9, 7, eye, 1, 1);
      px(c, 5, 8, blush, 1, 1); px(c, 10, 8, blush, 1, 1);
      px(c, 4, 9, berry, 8, 5); px(c, 3, 13, creamHi, 10, 2); px(c, 7, 9, cream, 2, 4);
      px(c, 12, 8, goldHi, 3, 4); px(c, 13, 9, creamHi, 1, 2); // Warm lantern
      break;
    }

    case 'santa_brawler':
    default: {
      // Mighty bearded Santa with golden belt & big fists
      px(c, 4, 1, berry, 8, 3); px(c, 3, 3, creamHi, 10, 2); px(c, 11, 1, creamHi, 2, 2);
      px(c, 5, 5, skin, 6, 3); px(c, 6, 6, eye, 1, 1); px(c, 9, 6, eye, 1, 1);
      px(c, 4, 7, creamHi, 8, 3); // Mighty beard
      px(c, 2, 9, berry, 12, 5); px(c, 2, 11, '#584c66', 12, 2); px(c, 7, 11, goldHi, 2, 2);
      px(c, 4, 14, '#584c66', 3, 1); px(c, 9, 14, '#584c66', 3, 1);
      break;
    }
  }

  unitSpriteCache[unitId] = off;
  return off;
}
