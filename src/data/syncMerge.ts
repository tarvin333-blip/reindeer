/**
 * Which copy of a hero wins between this device and the account (PATCH 342, a friend lost upgrades).
 * Time alone cannot decide: an old phone that only OPENS the game writes a fresh time. So each device
 * remembers what it last agreed on with the account (`base`) and asks who CHANGED since then.
 */
export interface SyncCopy { data: string; savedAt?: number }

/** What a save says, without its time stamp and whatever order its keys are in. */
export function heroSig(data: string): string {
  const stable = (v: unknown): string => {
    if (!v || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
    if (Array.isArray(v)) return `[${v.map(stable).join()}]`;
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter(k => k !== 'savedAt' && o[k] !== undefined).sort().map(k => `${k}:${stable(o[k])}`).join()}}`;
  };
  let s = data;
  try { s = stable(JSON.parse(data)); } catch { /* compare the text */ }
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}.${s.length}`;
}

/**
 * first = the first look at the account since the page was opened.
 * bootStamp = the time this device's copy carried when the page was opened.
 */
export function takeCloud(local: SyncCopy, cloud: SyncCopy, base: string | undefined, first: boolean, bootStamp?: number): boolean {
  const l = heroSig(local.data), c = heroSig(cloud.data);
  if (l === c || c === base) return false;  // same, or the account has not moved: what is here is newer
  if (l === base) return true;              // only the account moved: another device played
  if (base !== undefined && !first) return true; // another device is playing right now
  return (cloud.savedAt || 0) > (bootStamp || local.savedAt || 0) + 2000;
}
