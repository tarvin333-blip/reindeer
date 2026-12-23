import { politeEnd, type ClassId } from './racesAndClasses';
import type { GuidedStep } from '../ui/guidedTutorial';
import type { SaveState } from '../state/saveStore';

export type VillageNpcId = 'elder' | 'forge' | 'shop' | 'tavern';

export interface VillageNpcMeta {
  id: VillageNpcId;
  name: string;
  shortName: string;
  art: string;
  coat: string;
  hair: string;
  skin: string;
  homeX: number;
  homeY: number;
  roamRadius: number;
  /** Idle cozy banter lines when no special ! event is currently active */
  chatLines: string[];
}

export interface CampNpcEvent {
  id: string;
  npcId: VillageNpcId;
  title: string;
  minWins?: number;
  buildSteps: (heroName: string, classId: ClassId) => GuidedStep[];
  rewardLabel: string;
  applyReward: (save: SaveState) => void;
}

export const VILLAGE_NPCS: VillageNpcMeta[] = [
  {
    id: 'elder',
    name: 'Reindeer Elder',
    shortName: 'Elder',
    art: './assets/npcs/cabin.png',
    coat: '#9c3f4a',
    hair: '#e6e2dc',
    skin: '#e5c1a3',
    homeX: 108,
    homeY: 182,
    roamRadius: 28,
    chatLines: [
      'The night is bitterly cold... remember to rest in the cabin for free whenever your HP runs low!',
      'Fuse same-colored blocks into a 2×2 first, then drop a Crash Orb (!) — the damage is enormous!',
      'Seen the heroes from faraway lands strolling our village? Tap them to chat, or add them as friends to challenge later!'
    ]
  },
  {
    id: 'forge',
    name: 'Winter Blacksmith',
    shortName: 'Smith',
    art: './assets/npcs/forge.png',
    coat: '#7d5b45',
    hair: '#b85c38',
    skin: '#d49d76',
    homeX: 162,
    homeY: 146,
    roamRadius: 26,
    chatLines: [
      'The hammer and the cold wind go so well together! Drop by often to level up your units and hit bosses harder!',
      'When a unit reaches LV.3 / LV.5 / LV.7, its special skill grows stronger step by step!'
    ]
  },
  {
    id: 'shop',
    name: 'Shopkeeper',
    shortName: 'Shopkeeper',
    art: './assets/npcs/shop.png',
    coat: '#7ea890',
    hair: '#b5845a',
    skin: '#f2d3be',
    homeX: 82,
    homeY: 236,
    roamRadius: 26,
    chatLines: [
      'Fresh, fragrant warm cocoa, just brewed~ Take it into a boss fight for a shield from the very start!',
      'The higher you upgrade the shop, the bigger the discounts — and you unlock super rare secret items too!'
    ]
  },
  {
    id: 'tavern',
    name: 'Reindeer Bartender',
    shortName: 'Bartender',
    art: './assets/npcs/tavern.png',
    coat: '#6b3a54',
    hair: '#51416b',
    skin: '#f0d4c2',
    homeX: 158,
    homeY: 234,
    roamRadius: 28,
    chatLines: [
      'How about a bowl of warm winter stew tonight? Restores HP to 100% plus a +12% Max HP & ATK buff for the next stage!',
      'Don\'t forget to give gifts to your favorite units at the tavern. The more hearts, the stronger your permanent attack ♥'
    ]
  }
];

export const VILLAGE_NPC_MAP: Record<VillageNpcId, VillageNpcMeta> = Object.fromEntries(
  VILLAGE_NPCS.map(n => [n.id, n])
) as Record<VillageNpcId, VillageNpcMeta>;

export const CAMP_NPC_EVENTS: CampNpcEvent[] = [
  {
    id: 'ev_elder_welcome',
    npcId: 'elder',
    title: 'The Elder\'s Blessing Gift',
    minWins: 0,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🦌 Reindeer Elder',
        pointer: '❗ Special village event (1/2)',
        title: 'Pouch of Starlight',
        body: `<i>"Ah, ${heroName}! Just in time — I was patrolling the village. I saved a pouch of gold coins and a snow gem for you. Use them to upgrade camp or buy boss-fight buffs!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '🎁 Claim your special gift (2/2)',
        title: `Thank you, Elder!`,
        body: `<i>"Thank you so much, Elder! I will use this strength to protect the Reindeer Village with everything I have!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: '+80\u00a0G • +1 Snow Gem',
    applyReward: s => {
      s.coins += 80;
      s.gems += 1;
    }
  },
  {
    id: 'ev_shop_cocoa',
    npcId: 'shop',
    title: 'Taste the Secret Cocoa!',
    minWins: 0,
    buildSteps: (heroName, classId) => [
      {
        speaker: '☕ Shopkeeper',
        pointer: '❗ Special village event (1/2)',
        title: 'Free taste of the new cocoa recipe~',
        body: `<i>"Hey, ${heroName}! I just finished a brand-new pastel marshmallow cocoa recipe, piping hot. Try a free cup — and I'll pack a warm cocoa buff for your next stage too!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/shop.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '🎁 Free buff! (2/2)',
        title: 'Sweet and warm all over!',
        body: `<i>"Absolutely delicious! I feel energized and ready to take on the demon army!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/shop.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: 'FREE! Warm Cocoa buff for next stage + full HP',
    applyReward: s => {
      if (!s.activeBuffs.includes('buff_cocoa')) s.activeBuffs.push('buff_cocoa');
      else s.coins += 65;
      s.currentHp = null;
    }
  },
  {
    id: 'ev_tavern_stew',
    npcId: 'tavern',
    title: 'Late-Night Winter Stew & Rumors',
    minWins: 1,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🍷 Reindeer Bartender',
        pointer: '❗ Special tavern event (1/2)',
        title: 'Winter stew on the house + stronger bonds!',
        body: `<i>"Back safe and sound, ${heroName}~ Tonight's hot winter stew is on me, one bowl free. And your team of units seems to adore you even more now ♥"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/tavern.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '♥ Friendship power up! (2/2)',
        title: 'So heartwarming!',
        body: `<i>"Thank you so much! With everyone cheering me on, I can't possibly lose the next fight!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/tavern.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: 'FREE! Stew buff +12% HP/ATK • +35 Bond XP to every unit in your deck',
    applyReward: s => {
      s.mealBuff = true;
      s.currentHp = null;
      for (const uid of s.deck) {
        s.unitBonds[uid] = (s.unitBonds[uid] || 0) + 35;
      }
    }
  },
  {
    id: 'ev_forge_gift',
    npcId: 'forge',
    title: 'Weapon Sharpening & Gold Ore Scraps',
    minWins: 2,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🔨 Winter Blacksmith',
        pointer: '❗ Special forge event (1/2)',
        title: 'Meteor Ore and a Special Aegis Shield!',
        body: `<i>"Hey, ${heroName}! I just dug up some meteor ore scraps behind the furnace — sell them for a fat sum. I also forged you a reinforced Aegis shield for the next stage!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/forge.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '🎁 Claim the blacksmith\'s reward! (2/2)',
        title: `Superb craftsmanship!`,
        body: `<i>"The armor is gleaming and so sturdy! Thank you so much, blacksmith!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/forge.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: '+110\u00a0G • FREE! Aegis Shield buff (next stage)',
    applyReward: s => {
      s.coins += 110;
      if (!s.activeBuffs.includes('buff_aegis')) s.activeBuffs.push('buff_aegis');
    }
  },
  {
    id: 'ev_elder_relic',
    npcId: 'elder',
    title: 'Prophecy of Krampus Peak',
    minWins: 4,
    buildSteps: (heroName, classId) => [
      {
        speaker: '🦌 Reindeer Elder',
        pointer: '❗ Secret story event (1/2)',
        title: 'The starlight is answering you',
        body: `<i>"${heroName}... you have defeated foes across many stages. Take these two ancient snow gems of my family, along with supporting coins, to prepare for the great boss!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'right'
      },
      {
        speaker: `🦌 ${heroName}`,
        pointer: '💎 Claim the ancient snow gems! (2/2)',
        title: 'I will bring the starlight back!',
        body: `<i>"I promise, Elder! No matter how mighty Demon Lord Krampus is, I will bring him down!"</i>`,
        leftArt: `./assets/portraits/${classId}.png`,
        rightArt: './assets/npcs/cabin.png',
        activeSide: 'left'
      }
    ],
    rewardLabel: '+150\u00a0G • +2 Snow Gems',
    applyReward: s => {
      s.coins += 150;
      s.gems += 2;
    }
  }
];

export function getActiveEventForNpc(npcId: VillageNpcId, save: SaveState): CampNpcEvent | null {
  const claimed = save.claimedNpcEvents || [];
  const wins = save.questStats?.wins || 0;
  return (
    CAMP_NPC_EVENTS.find(
      ev => ev.npcId === npcId && !claimed.includes(ev.id) && wins >= (ev.minWins || 0)
    ) || null
  );
}
