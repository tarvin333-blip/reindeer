// Which star site belongs to which zone, and what it is called.
export const localEvents: Record<number, string> = { 1: 'oven', 2: 'sled', 3: 'clock', 4: 'prism', 5: 'forge' };
export const sitePairs: Record<number, [string, string]> = {
  1: ['mailbox', 'choir'],
  2: ['beacon', 'tent'],
  3: ['mushroom', 'harp'],
  4: ['winch', 'mirror'],
  5: ['crown', 'organ'],
};
export const eventNames: Record<string, string> = {
  oven: 'Gingerbread Oven',
  sled: 'Lost Sled',
  clock: 'Clockwork Robin',
  prism: 'Echo Prism',
  forge: 'Ember Forge',
  mailbox: 'Holly Post',
  choir: 'Bell Choir',
  beacon: 'Storm Beacon',
  tent: 'Scout Tent',
  mushroom: 'Glowcap Garden',
  harp: 'Crystal Harp',
  winch: 'Lost Hoist',
  mirror: 'Rift Mirror',
  crown: 'Royal Reliquary',
  organ: 'Frost Organ',
  parcels: 'Ribbon Workshop', windmill: 'Rescue Mill', chimes: 'Echo Grotto',
  rescue: 'Fox Rescue',
  gondola: 'Rift Cableway', observatory: 'Royal Observatory',
};
