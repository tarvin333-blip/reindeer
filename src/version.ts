declare const __GIT_HASH__: string;

/** Bump on every merge to main so the player can see which build is live. */
export const PATCH = 305;
/** What is new, in one short line: it runs past players who still have the older build (updateCheck.ts). */
export const WHATS_NEW = 'Skill mastery at 3 and 5, stronger Vanguard counters and farm building flips';
export const BUILD = typeof __GIT_HASH__ === 'string' ? __GIT_HASH__ : 'dev';

export function showPatchLabel(): void {
  const el = document.createElement('div');
  el.id = 'patchLabel';
  const no = document.createElement('span');
  no.className = 'pl-no';
  no.textContent = `PATCH ${PATCH} · ${BUILD}`;
  el.append(no);
  document.body.appendChild(el);
}
