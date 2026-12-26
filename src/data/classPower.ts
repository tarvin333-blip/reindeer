/**
 * What the two sturdy classes turn into power (PATCH 291, user: "he hits lightly but his armour is heavy: turn it into some
 * kind of power; the same for the Cleric's healing"). Pure numbers.
 * IRON WEIGHT (Vanguard): DEF and half of the shield he holds go into every strike. The shield is not spent.
 * SAVED LIGHT (Cleric): what she heals, even at full HP, is kept as light and bursts out with her next strike.
 */
const SHIELD_PART = 0.5, SHIELD_CAP = 1.5, LIGHT_CAP = 2.5, LIGHT_CAP_PVP = 1;
/** Strike power from armour. The shield's part stops at 1.5x DEF, so piling up shield for ever does not pay. */
export const ironWeight = (def: number, shield: number, share = SHIELD_PART, cap = SHIELD_CAP): number => Math.round(def + Math.min(Math.max(0, shield) * share, def * cap));
/** The most light she can hold. Duels are fought with far bigger HP, so heals there are bigger too: she holds less. */
export const lightCap = (mag: number, pvp: boolean): number => Math.round(mag * (pvp ? LIGHT_CAP_PVP : LIGHT_CAP));
export const addLight = (now: number, healed: number, cap: number): number => Math.min(cap, now + Math.max(0, Math.round(healed)));
