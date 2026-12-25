import { OPENING_ID } from './itemsAndStages';
import type { ClassId } from '../data/racesAndClasses';
import type { GuidedStep } from '../ui/guidedTutorial';

export interface BossLoreInfo {
  title: string;
  backstory: string;
}

/**
 * Rich Boss Lore displayed on the World Map when selecting a Boss stage (3, 6, 9, 12, 15).
 */
export const BOSS_LORE: Record<number, BossLoreInfo> = {
  1: {
    title: 'The village\'s former head baker',
    backstory:
      'Once the festival\'s finest gingerbread chef, he was consumed by Krampus\'s dark magic and driven mad. He seized the supply depot and sealed every exit from Reindeer Village. We must defeat him to open the road and take our supplies back!'
  },
  2: {
    title: 'Ancient blizzard spirit of the Northern Lake',
    backstory:
      'A giant snowman awakened by Krampus\'s cursed storm. It froze the lake so villagers can\'t fish, and its freezing winds slow every intruder who tries to cross toward the Nutcracker Tower!'
  },
  3: {
    title: 'Wooden general loyal to the curse',
    backstory:
      'A former royal guard of the Toy Castle, twisted by the curse into believing the reindeer tribe is the enemy. He commands wind-up troops and armored slimes who block the road to the Snow Princess\'s castle!'
  },
  4: {
    title: 'Allied princess with a frozen heart',
    backstory:
      'She was once a friend of the reindeer tribe, but Krampus embedded a black ice crystal in her crown, chilling her heart and raising a glass curtain that blocks the mountain path. Break the curse to bring her back to her senses!'
  },
  5: {
    title: 'Winter Demon Lord who stole the Christmas Star',
    backstory:
      'The source of all the darkness! Krampus snatched the "Star of Warmth" to the mountaintop to curse the snowlands with eternal night. The battle that decides the fate of all 5 realms is here!'
  }
};

function heroStandArt(classId: ClassId): string {
  return `./assets/portraits/${classId}.png`;
}

/**
 * Pre-battle story dialogues (Hero ↔ Boss/NPC Full-Art Visual Novel banter) shown before READY... FIGHT!
 * Boss stages (3, 6, 9, 12, 15) set replayable: true so players always see the dramatic Hero vs Boss face-off (with instant Skip).
 */
export function getPreBattleStory(
  stageId: number,
  heroName: string,
  classId: ClassId = 'striker'
): { id: string; replayable?: boolean; steps: GuidedStep[] } | null {
  const heroArt = heroStandArt(classId);
  switch (stageId) {
    case OPENING_ID:
      return {
        id: 'opening',
        replayable: true,
        steps: [{
          speaker: '🦌 Reindeer Elder',
          pointer: '❄️ At the edge of the village',
          title: `Watch out, ${heroName}!`,
          body: '<i>"A gingerbread soldier has followed you through the snow! Stand your ground. I will show you how to fight."</i>',
          leftArt: heroArt,
          rightArt: './assets/npcs/cabin.png',
          activeSide: 'right',
          finishLabel: "LET'S FIGHT! ⚔️"
        }]
      };
    case 1:
      return {
        id: 'zone_1',
        steps: [
          {
            speaker: '🦌 Reindeer Elder',
            pointer: '❄️ Chapter 1 — Gingerbread Village',
            title: 'Footprints of the Candy Army',
            body: `<i>"${heroName}... Krampus's gingerbread patrols have seized the village exits. Fight through them all the way to the Gingerbread Marshal!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/cabin.png',
            activeSide: 'right'
          }
        ]
      };
    case 3:
      return {
        id: 'boss_3',
        replayable: true,
        steps: [
          {
            speaker: '🍪 Gingerbread Marshal',
            pointer: '👑 Zone 1 Boss Showdown (1/2)',
            title: 'The Gingerbread Marshal blocks the way!',
            body: `<i>"Hahaha! One little reindeer dares to take back the supplies? My bread was baked in the fires of Lord Krampus's wrath!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ Ready for battle (2/2)',
            title: 'Free the Gingerbread Village!',
            body: `<i>"Come to your senses, Chef! If words won't work, I'll smash your icing armor to bits right now!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 4:
      return {
        id: 'zone_2',
        steps: [
          {
            speaker: '🦌 Reindeer Elder',
            pointer: '❄️ Chapter 2 — Frozen Snowfield',
            title: 'Blizzard of the North',
            body: `<i>"Well done, ${heroName}! But beyond the village the enemies get far tougher. Stop by the Forge to level up your units and carry some warm cocoa from the shop!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/cabin.png',
            activeSide: 'right'
          }
        ]
      };
    case 6:
      return {
        id: 'boss_6',
        replayable: true,
        steps: [
          {
            speaker: '⛄ Snowman King',
            pointer: '👑 Zone 2 Boss Showdown (1/2)',
            title: 'The Snowman King awakens!',
            body: `<i>"Intruder in the frozen snowfield... in my blizzard your legs will freeze solid!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ Ready for battle (2/2)',
            title: 'Through the freezing storm!',
            body: `<i>"A little cold can't stop a reindeer warrior's blood! Brace for my ice-burst combo!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 7:
      return {
        id: 'zone_3',
        steps: [
          {
            speaker: '🔨 Winter Blacksmith',
            pointer: '🏰 Chapter 3 — Nutcracker Tower',
            title: 'Fortress of the Toy Army',
            body: `<i>"Careful, ${heroName}! This tower has double-armored slimes and cursed chains — forge some rare gear at my shop before the boss fight and it'll help a lot!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/forge.png',
            activeSide: 'right'
          }
        ]
      };
    case 9:
      return {
        id: 'boss_9',
        replayable: true,
        steps: [
          {
            speaker: '💂 Marshal Nutcracker',
            pointer: '👑 Zone 3 Boss Showdown (1/2)',
            title: 'Honor of the Golden Saber',
            body: `<i>"To fight through my battalions and reach me — impressive! In the name of the Nutcracker Tower, I will not let a rebel like you pass!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ Ready for battle (2/2)',
            title: 'Prove your warrior\'s pride!',
            body: `<i>"Krampus's curse is deceiving you! Come, Marshal — I'll use all my strength to wake you up!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 10:
      return {
        id: 'zone_4',
        steps: [
          {
            speaker: '🍷 Reindeer Bartender',
            pointer: '💎 Chapter 4 — Snow Princess Castle',
            title: 'Hall of Moonlit Mirrors',
            body: `<i>"You've reached the Snow Princess's castle, ${heroName}... She was once an ally of the reindeer tribe before Krampus froze her heart. Please set her free!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/npcs/tavern.png',
            activeSide: 'right'
          }
        ]
      };
    case 12:
      return {
        id: 'boss_12',
        replayable: true,
        steps: [
          {
            speaker: '❄️ Frost Queen',
            pointer: '👑 Zone 4 Boss Showdown (1/2)',
            title: 'Crystal Spear of Solitude',
            body: `<i>"Warmth is only an illusion... you dare step into my hall of mirrors? Become ice crystal for all eternity!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ Ready for battle (2/2)',
            title: 'Break the cursed crown!',
            body: `<i>"That crown is devouring your heart! I'll shatter the cursed crystal and bring you back!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 13:
      return {
        id: 'zone_5',
        steps: [
          {
            speaker: '❄️ Frost Queen (Freed)',
            pointer: '🔥 Final Chapter — Krampus Peak',
            title: 'The Road to the Demon Throne',
            body: `<i>"Thank you for lifting my curse, ${heroName}... Ahead lies Krampus Peak, home of the strongest foes. Prepare yourself fully, and bring back the starlight!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'right'
          }
        ]
      };
    case 15:
      return {
        id: 'boss_15',
        replayable: true,
        steps: [
          {
            speaker: '😈 Demon Lord Krampus',
            pointer: '👑 Final Showdown — Stage 15 (1/2)',
            title: 'Throne of the Winter Storm!',
            body: `<i>"So you finally climbed all the way up, reindeer warrior! There will be no more laughter this Christmas Eve. Receive the gift of bitter cold from my hammer!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_5_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '⚔️ The Deciding Battle (2/2)',
            title: 'For the village and for Christmas!',
            body: `<i>"Your darkness ends here, Krampus! With the strength of my whole reindeer tribe, I'll take back the Christmas Star!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_5_stand.png',
            activeSide: 'left'
          }
        ]
      };
    default:
      return null;
  }
}

/**
 * Quick Visual Novel face-off before a PvP Duel!
 */
export function getPvpPreBattleStory(
  heroName: string,
  heroClass: ClassId,
  rivalName: string,
  rivalClass: ClassId,
  rivalRating: number
): GuidedStep[] {
  const heroArt = heroStandArt(heroClass);
  const rivalArt = heroStandArt(rivalClass);
  return [
    {
      speaker: `⚔️ ${rivalName} (ELO ${rivalRating})`,
      pointer: '🏆 PvP Arena Challenge (1/2)',
      title: 'Your rival accepts the challenge!',
      body: `<i>"My 5-unit deck is ready, ${heroName}! Let's see who is the champion of the Winter Arena!"</i>`,
      leftArt: heroArt,
      rightArt: rivalArt,
      activeSide: 'right'
    },
    {
      speaker: `🦌 ${heroName}`,
      pointer: '🔥 Ready to duel! (2/2)',
      title: 'Bring it on!',
      body: `<i>"You're on, ${rivalName}! Watch out for my block-burst combos!"</i>`,
      leftArt: heroArt,
      rightArt: rivalArt,
      activeSide: 'left'
    }
  ];
}

/**
 * Post-battle victory dialogues shown after defeating Bosses (Stages 3, 6, 9, 12).
 * (Stage 15 uses getEndingStory!)
 */
export function getPostBattleStory(
  stageId: number,
  heroName: string,
  classId: ClassId = 'striker'
): { id: string; steps: GuidedStep[] } | null {
  const heroArt = heroStandArt(classId);
  switch (stageId) {
    case 3:
      return {
        id: 'post_boss_3_v2',
        steps: [
          {
            speaker: '🍪 Gingerbread Marshal (Freed)',
            pointer: '🎉 After Zone 1 (1/2)',
            title: 'The icing curse is broken!',
            body: `<i>"Oh... my head feels so much clearer! Thanks, ${heroName}, for knocking some sense into me. Take these supplies and treasures back to upgrade your camp — the road to the Northern Snowfield is open!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '✨ Zone 1 Complete! (2/2)',
            title: 'Rest up, then push on!',
            body: `<i>"Glad you're yourself again, Chef! Take care of the village — I'm heading straight to the Northern Snowfield!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_1_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 6:
      return {
        id: 'post_boss_6_v2',
        steps: [
          {
            speaker: '⛄ Snowman King (Calmed)',
            pointer: '🎉 After Zone 2 (1/2)',
            title: 'The blizzard has stopped!',
            body: `<i>"Ho... your power was warm enough to melt the curse in my heart... Head for the Nutcracker Tower, ${heroName}. The toy general awaits your challenge!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '✨ Zone 2 Complete! (2/2)',
            title: 'To the Nutcracker Tower!',
            body: `<i>"Thank you, Snowman King! I'll go wake the toy general up too!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_2_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 9:
      return {
        id: 'post_boss_9_v2',
        steps: [
          {
            speaker: '💂 Marshal Nutcracker (Bowing)',
            pointer: '🎉 After Zone 3 (1/2)',
            title: 'Honor returns to the Tower!',
            body: `<i>"Your skill and spirit are truly admirable, ${heroName}! My troops will guard Reindeer Village. Now hurry to the crystal castle and save the Frost Queen!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '✨ Zone 3 Complete! (2/2)',
            title: 'Onward to the Snow Princess Castle!',
            body: `<i>"I leave the village in your hands, Marshal. I'm off to rescue the Frost Queen now!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_3_stand.png',
            activeSide: 'left'
          }
        ]
      };
    case 12:
      return {
        id: 'post_boss_12_v2',
        steps: [
          {
            speaker: '❄️ Frost Queen (Curse Lifted)',
            pointer: '🎉 After Zone 4 (1/2)',
            title: 'The ice in her heart has melted!',
            body: `<i>"The cursed crown is shattered... thank you, ${heroName}. I'll open the ice bridge to Krampus Peak for you... please stop the Demon Lord!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'right'
          },
          {
            speaker: `🦌 ${heroName}`,
            pointer: '🔥 The road to Krampus Peak opens! (2/2)',
            title: 'The final battle awaits!',
            body: `<i>"Rest now, Your Majesty! Leave the rest to me and the reindeer tribe!"</i>`,
            leftArt: heroArt,
            rightArt: './assets/bosses/boss_4_stand.png',
            activeSide: 'left'
          }
        ]
      };
    default:
      return null;
  }
}

export function getEndingStory(
  heroName: string,
  totalStars: number,
  level: number,
  wins: number,
  classId: ClassId = 'striker'
): GuidedStep[] {
  const heroArt = heroStandArt(classId);
  const elder = './assets/npcs/cabin.png';
  const smith = './assets/npcs/forge.png';
  const krampus = './assets/bosses/boss_5_stand.png';
  const scene = (speaker: string, title: string, body: string, rightArt: string, activeSide: 'left' | 'right' = 'right'): GuidedStep => ({
    speaker, title, body, pointer: 'Epilogue — The Christmas Star', leftArt: heroArt, rightArt, activeSide
  });
  return [
    scene('Demon Lord Krampus', 'The silence after the storm', 'The Star of Warmth... you have broken my curse.', krampus),
    scene(heroName, 'A promise kept', 'The snowlands will see the morning again. This battle is over.', krampus, 'left'),
    scene('Demon Lord Krampus', 'The last guardian', 'I yield. But remember: winter always returns.', krampus),
    scene('Reindeer Elder', 'Home at last', 'Welcome home, brave hero. Bells ring across all five realms tonight.', elder),
    scene(heroName, 'The village stands', 'We could never have done it alone. Every reindeer fought for this day.', elder, 'left'),
    scene('Village Smith', 'A well-earned rest', 'The forge is warm, the cocoa is ready, and your weapons have earned their rest!', smith),
    scene('Reindeer Elder', 'A new winter', 'The Star has revealed a second path through every realm. The guardians there will be far stronger.', elder),
    scene(heroName, 'The next journey', 'Then I will return when I am ready. There is still so much worth protecting.', elder, 'left'),
    scene('Reindeer Elder', 'A new challenge awaits', 'Choose HARD at the Village Gate. Defeat its guardians in order and earn greater rewards. A mysterious ally may one day join us.', elder),
    {
      speaker: 'REINDEER',
      pointer: 'Epilogue complete',
      title: 'THE END?',
      body: '<b>HARD MODE UNLOCKED</b><br>Return to the Village Gate to begin a new journey.<br>New hidden class: Coming soon.',
      leftArt: heroArt, activeSide: 'left', finishLabel: 'RETURN TO VILLAGE'
    }
  ];
}
