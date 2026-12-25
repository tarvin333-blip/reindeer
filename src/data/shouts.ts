/**
 * What everybody screams in a cut-in (PATCH 271, user: "text pops up in 3D pixel letters like a silly manga: OH MY GEAR! OOPS! OUCH!").
 * `cry` = finishers, `chant` = the small spell line under the name of the move, `hurt` = armour breaks 1, 2, 3 (one list each).
 * Keep a shout to 18 characters: it is drawn two lines high at most.
 */
export interface Voice { cry: string[]; chant: string[]; hurt: [string[], string[], string[]] }
export const VOICES: Record<string, Voice> = {
  // heroes
  striker: { cry: ['HAAAAAH!!', 'ONE CUT. DONE!!', 'RIDE, MY STAG!!'], chant: ['Blade of the winter stag, run with me!', 'Faster than falling snow.', 'My sword has never missed Christmas.'],
    hurt: [['TCH!!', 'NOT BAD!'], ['NOT YET!!', 'IS THAT ALL?!'], ['I STILL STAND!!', 'OH, NOW I AM MAD!']] },
  vanguard: { cry: ['PAPA SAYS NO!!', 'HRAAAAGH!!', 'BEHIND ME, KIDS!!'], chant: ['O golden shield, fall like a star!', 'Knees, do not fail me now...', 'This one is wrapped with love.'],
    hurt: [['OH MY GEAR!!', 'I JUST WAXED IT!'], ['OOF! MY BACK!', 'MY GOOD PLATE!!'], ['STILL GOT IT!!', 'DAD IS NOT DONE!!']] },
  frost: { cry: ['TIME... FREEZE!!', 'STAY STILL, DEAR!', 'TICK. TOCK. STOP!!'], chant: ['O frozen stars, stop the clock of the world...', 'Snow, sleep, silence... hush now.', 'Class is over. Nobody moves.'],
    hurt: [['OOPS!', 'OH? HOW RUDE!'], ['BRRR!!', 'NAUGHTY LIST!!'], ['NOW IT IS PERSONAL', 'OH, I FELT THAT!']] },
  cleric: { cry: ['HOLY MILK!!', 'DRINK UP!!', 'MOO-RACLE!!'], chant: ['O gentle light, be warm and full of calcium...', 'Blessed be the mug that never empties.', 'Please hold still, this is good for you!'],
    hurt: [['EEEK!!', 'OUCHIE!'], ['OUCH!! WHY?!', 'I SPILLED IT!!'], ['I FORGIVE YOU!!', 'M-MILK SAVE ME!']] },
  archer: { cry: ['BULLSEYE!!', 'LOOK UP, LOSER!!', 'YOO-HOO!!'], chant: ['Golden eagle, make it rain!', 'I never miss. Well... almost never.', 'A hundred arrows, all for you.'],
    hurt: [['YIKES!!', 'WHOOPSIE!'], ['HEY!! NOT COOL!', 'MY LUCKY CAPE!!'], ['OKAY, OW!!', 'WORTH IT!!']] },
  scythe: { cry: ['REST. IN. ICE.', 'REAP!!', 'GOODNIGHT!!'], chant: ['Come, silent winter, and take what is yours...', 'All songs end. So do you.', 'The snow remembers every name.'],
    hurt: [['UGH...', 'WHATEVER!'], ['HOW TYPICAL...', 'EVEN MY ARMOR LEFT'], ['PAIN. MY OLD PAL.', 'DARKER!!']] },
  // guardians of zones 1-10
  boss1: { cry: ['CRUMBLE!!', 'EAT THIS!!'], chant: ['Forward, cookie army!', 'Fresh from the oven of war.'], hurt: [['OH CRUMBS!!', 'MY ICING!!'], ['HALF-BAKED!!', 'OH SNAP!!'], ['STILL DELICIOUS!!', 'BITE ME!!']] },
  boss2: { cry: ['AVALANCHE!!', 'CHILL OUT!!'], chant: ['Bow before the crown of snow!', 'Winter has a fist.'], hurt: [['SNOW WAY!!', 'MY HAT!!'], ['I AM MELTING!!', 'ICE TRY!!'], ['BRRRUTAL!!', 'COLD MOVE!!']] },
  boss3: { cry: ['CRACK!!', 'FIRE AT WILL!!'], chant: ['Ready! Aim! Nutcrack!', 'By order of the toy marshal!'], hurt: [['OH NUTS!!', 'MY MEDALS!!'], ['UNWOUND!!', 'I NEED GLUE!!'], ['ATTENTION!! OW!!', 'NUTS TO YOU!!']] },
  boss4: { cry: ['KNEEL!!', 'FREEZE, PEASANT!!'], chant: ['Mirror of ice, show them their end.', 'Silence. The queen is speaking.'], hurt: [['HOW DARE YOU!!', 'MY CROWN!!'], ['IMPOSSIBLE!!', 'I NEVER CRACK!!'], ['ENOUGH!!', 'YOU PEASANT!!']] },
  boss5: { cry: ['NAUGHTY!!', 'INTO THE SACK!!'], chant: ['Blue fire, count their sins!', 'No presents. Only pain.'], hurt: [['GRAAAH!!', 'MY HORNS!!'], ['COAL FOR YOU!!', 'THAT TICKLES!!'], ['MWAHAHA!! OW!!', 'I AM CHRISTMAS!!']] },
  boss6: { cry: ['HOT HOT HOT!!', 'HAMMER TIME!!'], chant: ['The forge is hungry.', 'I will flatten you to foil.'], hurt: [['CLANG!!', 'MY BEST STEEL!!'], ['OUT OF COAL!!', 'BAAAH!!'], ['STILL GLOWING!!', 'RAM ON!!']] },
  boss7: { cry: ['SUGAR RUSH!!', 'SWEET DREAMS!!'], chant: ['Swirl, peppermint, swirl and bite!', 'One spoon of doom, stir well.'], hurt: [['OH FUDGE!!', 'EEEK!!'], ['MY FROSTING!!', 'SO NOT SWEET!!'], ['BITTER!!', 'SOUR LOSER!!']] },
  boss8: { cry: ['HOOOOT!!', 'STARFALL!!'], chant: ['Stars, open your thousand eyes...', 'I have read your ending.'], hurt: [['WHOOO?!', 'MY FEATHERS!!'], ['WHO DID THAT?!', 'SEEING STARS!!'], ['NOT WISE!!', 'HOOT!! OW!!']] },
  boss9: { cry: ['TIME IS UP!!', 'DING DONG!!'], chant: ['Gears of midnight, turn!', 'Your minute is over.'], hurt: [['TICK?! TOCK!!', 'MY SPRINGS!!'], ['I AM LATE!!', 'SCREW LOOSE!!'], ['OVERTIME!!', 'REWIND!!']] },
  boss10: { cry: ['LAST LIGHT!!', 'ASCEND!!'], chant: ['Northern lights, become my wings.', 'Even angels must judge.'], hurt: [['HERESY!!', 'MY HALO!!'], ['MY WINGS!!', 'I FALL?!'], ['STILL SHINING!!', 'GLORIOUS!!']] }
};
const last: Record<string, string> = {};
/** One line of a list, never the same twice in a row. */
export function pickLine(key: string, lines: string[], roll = Math.random()): string {
  const rest = lines.length > 1 ? lines.filter(l => l !== last[key]) : lines;
  return last[key] = rest[Math.min(rest.length - 1, Math.floor(roll * rest.length))];
}
/** `stage` = armour already lost (hurt: the piece that breaks now, 1-3). */
export function shoutFor(who: string, isSkill: boolean, stage: number): { cry: string; chant: string } | null {
  const v = VOICES[who];
  if (!v) return null;
  if (isSkill) return { cry: pickLine(who + 'c', v.cry), chant: pickLine(who + 'h', v.chant) };
  const n = Math.max(0, Math.min(2, stage - 1));
  return { cry: pickLine(who + n, v.hurt[n]), chant: '' };
}
