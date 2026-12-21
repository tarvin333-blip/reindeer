// The first five zones remain the story campaign. Each expedition beyond it
// combines a terrain family, its own guardian and a new board sequence.
export const ZONE_COUNT = 10;
// Retain all stage IDs for older saves and the tower roster.
export const CATALOG_SIZE = 100;
const regions = [
  ['Magma Hollow','Cinder','Caldera','Molten Quake','5b3944 452a3b c86a48 96604c 663941 e84b21 982329 ff992d fff394 251e32 49354a b6483a ffc54d'],
  ['Candy Cottage','Sugar','Gardens','Sugar Rush','f4c4ae dfa19e fff7df f5dfa6 cd8a67 d85586 983764 ff98ae fffbee 682c58 bc3951 ef7480 fff9dc'],
  ['Starless Deep','Astral','Nebula','Nova Burst','292654 191932 997fde 59478d 473679 141138 0a0826 5965ce 7dfaff 141033 583a9e ad75fa b3ffff'],
  ['Clockwork Yard','Brass','Foundry','Midnight Chime','507577 385861 a4b996 ca9661 8b5945 1c454d 112634 53b592 a8ffcf 382938 914d35 e49d4b fff2a1'],
  ['Aurora Shrine','Polar','Sanctum','Northern Gale','a2cddd 87a8d0 e2ffff c4bdf0 877abd 355897 193766 56dddf e4ffff 22315b 346891 5bdfc7 f3ffff'],
];
const paths = ['First','Hidden','Lost','Hollow','Silent','Royal','Twilight','Gilded','Midnight','Ancient','Sunken','Secret','Haunted','Endless','Echo','Riven','Shattered','Eternal','Final'];
const bosses = ['Forgesmith Ram', ...'Peppermint Witch|Nebula Owl|Clockwork Stag|Aurora Seraph|Crimson Yeti|Lantern Fox|Frost Admiral|Holly Dragon'.split('|'),
  ...'Magma Tortoise|Marzipan King|Moon Hare|Brass Gorilla|Polar Valkyrie|Coal Cyclops|Macaron Cat|Void Kraken'.split('|'),
  ...'Tin Musketeer|Crystal Griffin|Inferno Boar|Nougat Golem|Comet Falcon|Copper Spider|Glacier Monk|Ash Phoenix'.split('|'),
  ...'Cookie Countess|Star Manta|Music Box Fairy|Frost Centaur|Cinder Wolf|Candy Corsair|Solar Lion|Steam Rhino'.split('|'),
  ...'Snow Banshee|Lava Salamander|Honey Bear|Galaxy Cobra|Windup Jester|Winter Mammoth|Ember Oni|Taffy Bat'.split('|'),
  ...'Eclipse Knight|Iron Scorpion|Ice Peacock|Flame Wyrm|Waffle Duke|Astral Jellyfish|Bronze Bull|Tundra Druid'.split('|'),
  ...'Volcano Imp|Sugar Plum Pixie|Saturn Shark|Cuckoo Wizard|Rime Walrus|Blazing Djinn|Pudding Slug|Meteor Raven'.split('|'),
  ...'Gear Paladin|Northwind Swan|Ruby Minotaur|Mint Moth|Stardust Lynx|Doll Empress|Boreal Hydra|Solstice Titan'.split('|')];
// Group artwork by habitat without renumbering the shipped asset files.
const order = [6,7,8,9,10,14,12,70,13,11, ...Array.from({length:55},(_,j)=>j+15)];
export const REALMS = Array.from({length: CATALOG_SIZE - 5}, (_, i) => {
  const zone = i + 6;
  const encore = i >= bosses.length;
  const index = encore ? 35 + (i - bosses.length) : i;
  const artId = zone === CATALOG_SIZE ? 70 : order[index];
  const theme = index % 5;
  const [first, material, land, skill, colors] = regions[theme];
  const name = i < 5 ? first : paths[Math.floor(i/5)] + ' ' + land;
  return { zone, name, theme, material, skill, palette:colors.split(' ').map(hex=>'#'+hex),
    boss:(encore ? 'Echo ' : '') + bosses[artId-6], artId, type:`realm${zone}` as const,
    layout:[4,1,3,5,2][theme], family:[5,1,4,3,2][theme], encore };
});
