import assert from 'node:assert/strict';
let t = 1000;
Object.defineProperty(performance, 'now', { value: () => t, configurable: true });
const wait: [number, () => void][] = [];
const g = globalThis as unknown as Record<string, unknown>;
g.window = { setTimeout: (f: () => void, ms: number) => { wait.push([t + ms, f]); return wait.length; }, clearTimeout: () => {} };
g.document = { getElementById: () => null };
const run = (to: number, look: () => void): void => {
  for (; t < to; t++) { for (const w of wait.splice(0)) if (w[0] <= t) w[1](); else wait.push(w); look(); }
};
void import('../src/graphics/stageClock').then(({ stageNow, strikeStop, STOP }) => {
  for (const b of Object.keys(STOP) as (keyof typeof STOP)[]) {
    let last = stageNow(), still = 0;
    const from = t;
    strikeStop(b);
    run(from + 3700, () => { const n = stageNow(); assert.ok(n >= last && n <= t, 'never backwards, never ahead'); if (n === last) still++; last = n; });
    assert.ok(Math.abs(still - STOP[b][0]) <= 2, `${b} hangs ${still}`);
    assert.equal(stageNow(), t, `${b}: the picture has caught up`);
  }
  // a rain of hits never stops the stage for good
  const from = t;
  for (let i = 0; i < 40; i++) { strikeStop('last'); run(t + 60, () => { stageNow(); }); assert.ok(t - stageNow() < 1500, `lag ${t - stageNow()}`); }
  assert.ok(stageNow() > from);
  console.log('stage clock ok');
});
