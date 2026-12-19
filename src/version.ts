declare const __GIT_HASH__: string;

/** Bump on every merge to main so the player can see which build is live. */
export const PATCH = 141;
export const BUILD = typeof __GIT_HASH__ === 'string' ? __GIT_HASH__ : 'dev';

export function showPatchLabel(): void {
  const el = document.createElement('div');
  el.id = 'patchLabel';
  el.textContent = `PATCH ${PATCH} · ${BUILD}`;
  document.body.appendChild(el);
}
