/** The few browser globals the game's modules touch while they load. */
const none = (): undefined => undefined;
Object.assign(globalThis, {
  matchMedia: () => ({ matches: true, addEventListener: none }),
  localStorage: { getItem: () => null, setItem: none, removeItem: none },
  Image: class { addEventListener = none; decode = async () => undefined; },
  document: { getElementById: () => null, createElement: () => ({ getContext: () => null, style: {}, classList: { add: none } }), addEventListener: none, querySelector: () => null },
  addEventListener: none
});
(globalThis as Record<string, unknown>).window ??= globalThis;
