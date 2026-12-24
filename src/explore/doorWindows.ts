/** What the gates, keepers and old clocks of bossDoor.ts say (PATCH 254). The Wilds scene lends its window, purse and fights (DoorUi). */
import { BELL, BITE, clockTask, clockText, DOORS, FACE, jailerStage, riddle, SIGNS, tooEarly, toll, torchStage, torchTime } from '../data/bossDoors';
import type { Difficulty } from '../data/difficulty';
import type { StageDef } from '../data/itemsAndStages';
import { SFX } from '../audio/sfx';
import { doorArtPath, doorStep, drawDoor, drawHands, drawSign, openDoor, type BossDoor, type DoorHands, type DoorLand } from './bossDoor';
import { sharedImage } from '../graphics/assetLoader';
import { sceneProp } from './scenery';
import { skyAt } from './mirrorIce';

interface Btn { label: string; cls?: string; sub?: string; off?: string; fn?: () => void }
export interface DoorUi {
  mode: Difficulty;
  modal(title: string, body: string, buttons: Btn[]): void;
  purse(): string;
  coins(): number;
  pay(n: number): void;
  hurt(part: number): number;
  heal(part: number): number;
  fight(stage: StageDef, done: (won: boolean) => void): void;
}
type Trip = DoorLand & { base: HTMLCanvasElement };

// ── the picture in the window
let pic: { st: Trip; talk: boolean; clock?: number; sign?: number } | undefined;
const small = (): boolean => window.innerHeight < 720;
const gatePic = (st: Trip, talk = false): string => { pic = { st, talk }; return `<canvas id="evBanner" class="px door-pic" width="150" height="${small() ? 74 : 100}"></canvas>`; };
const clockPic = (st: Trip, minutes: number): string => { pic = { st, talk: false, clock: minutes }; return `<canvas id="evBanner" class="px door-pic" width="150" height="${small() ? 74 : 92}"></canvas>`; };
/** Called every frame while a window is open. */
export function paintDoorPic(t: number): void {
  const cv = document.querySelector<HTMLCanvasElement>('canvas.door-pic'), c = cv?.getContext('2d');
  if (!cv || !c || !pic?.st.door) { pic = undefined; return; }
  const { st } = pic, d = st.door!, h = cv.height;
  c.imageSmoothingEnabled = false;
  if (pic.clock !== undefined) {
    c.fillStyle = '#2a1c2c'; c.fillRect(0, 0, 150, h);
    for (let i = 0; i < 40; i++) { c.fillStyle = i % 3 ? '#3a2834' : '#4c3438'; c.fillRect((i * 53) % 150, (i * 31) % h, 5 + i % 7, 1); }
    const x = 75, y = h >> 1, R = y - 4;
    for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) {
      const r = Math.hypot(u, v);
      if (r > R) continue;
      c.fillStyle = r > R - 1.2 ? '#4a2c1c' : r > R - 4 ? (u + v < 0 ? '#f0c060' : '#b8803a') : r > R - 5.2 ? '#7a5228' : u + v > R * 0.9 ? '#efe2c4' : '#fff8e6';
      c.fillRect(x + u, y + v, 1, 1);
    }
    for (let i = 0; i < 60; i++) {
      if (i % 5 && R < 40) continue;
      const a = i / 60 * Math.PI * 2, r = R - 8, big = i % 15 === 0;
      c.fillStyle = i % 5 ? '#c9b49a' : '#5a3a4a';
      c.fillRect(Math.round(x + Math.sin(a) * r) - (big ? 1 : 0), Math.round(y - Math.cos(a) * r) - (big ? 1 : 0), big ? 3 : i % 5 ? 1 : 2, big ? 3 : i % 5 ? 1 : 2);
    }
    drawHands(c, x, y, R - 10, pic.clock);
    return;
  }
  const foot = h - 9, x0 = Math.round(d.x - 75), y0 = Math.round(d.foot - foot);
  c.fillStyle = '#1c1430'; c.fillRect(0, 0, 150, h);
  c.drawImage(st.base, Math.max(0, x0), y0, 150, h, Math.max(0, -x0), 0, 150, h);
  drawDoor(c, d, 75, foot, t, pic.talk);
  const img = sharedImage(doorArtPath());
  if (d.zone === 4 && img.naturalWidth) c.drawImage(img, Math.floor(t * 5) % 8 * 96, 288, 96, 96, (d.aide!.x < d.x ? 22 : 128) - 48, foot + 6 - 90, 96, 96);
  if (d.zone === 6) sceneProp(c, 6, 8, d.aide!.x < d.x ? 22 : 128, foot + 6);
  if (pic.sign !== undefined) { c.fillStyle = '#5f6fb8'; c.fillRect(103, 5, 44, 44); c.fillStyle = '#141138'; c.fillRect(104, 6, 42, 42); drawSign(c, SIGNS[pic.sign], 125, 27, 5, t); }
}

const later: Btn = { label: 'LATER' };
const PINK = '<br><span class="ev-note">They are marked in pink on your mini-map now.</span>';
/** The hero stands before a shut gate (or its keeper). */
export function gateWindow(st: Trip, h: DoorHands, ui: DoorUi, say: (text: string) => void): void {
  const d = st.door, def = DOORS[st.zone];
  if (!d || d.open) return;
  const title = def.name.toUpperCase(), how = def.how, count = `<br><b>${def.tag}: ${d.done} / ${def.count}</b>`;
  switch (d.zone) {
    case 2: {
      const s = torchTime(d.misses), stage = torchStage(d.done, d.misses);
      ui.modal(title, `${gatePic(st)}${how}${count}`, [
        { label: `LIGHT TORCH ${d.done + 1}`, cls: 'btn-berry', sub: `Beat ${stage.boss} within ${s} seconds. Too slow? You still keep the loot and get more time.`, fn: () => ui.fight(stage, won => {
          if (!won || d.open) return;
          if ((stage.hurry?.left ?? 0) > 0) {
            const hp = ui.heal(0.15);
            doorStep(st, d.done, h);
            if (!d.open) { SFX.win(); say(`Torch ${d.done}/${def.count} burns for good!${hp ? ` +${hp} HP` : ''}`); }
          } else { d.misses++; SFX.deny(); say('The storm was faster. Next time the torch burns 20 seconds longer.'); }
        }) }, later]);
      return;
    }
    case 4: {
      const price = toll(ui.mode);
      ui.modal(title, `${gatePic(st)}${d.misses ? '"Brrr, that soup was ice! Try once more, little one."' : how}${ui.purse()}`, [
        { label: `PAY ${price}\u00a0G`, cls: 'btn-gold', off: ui.coins() < price ? 'Not enough coins. Fetch him some soup instead!' : undefined, fn: () => { ui.pay(price); openDoor(st, h); } },
        { label: 'FETCH HIS SOUP', cls: 'btn-sage', sub: 'Free. Take a bowl from the pot and hurry back before it gets cold.', fn: () => { h.changed(); say('The soup pot is the pink dot on your mini-map.'); } }, later]);
      return;
    }
    case 5: {
      const boss = jailerStage(st.zone);
      ui.modal(title, `${gatePic(st)}${how}<br><b>${boss.boss}</b>: stronger than an ELITE. He locks columns of your board.<br><span class="ev-note">He is marked in red on your mini-map now.</span>`, [{ label: 'I WILL FIND HIM', cls: 'btn-gold' }]);
      return;
    }
    case 6:
      ui.modal(title, `${gatePic(st)}${d.carry ? '<b>The iron is too cold.</b> It must glow when it hits the anvil. Dip it into the lava, then hurry!' : how}<br><span class="ev-note">The ore cart is the pink dot on your mini-map.</span>`, [{ label: 'TO THE CART', cls: 'btn-gold' }]);
      return;
    case 7:
      ui.modal(title, `${gatePic(st, true)}${how}${count}`, [{ label: 'ASK ME!', cls: 'btn-gold', fn: () => ask(st, d, h, ui, say) }, later]);
      return;
    case 8:
      ui.modal(title, `${gatePic(st)}${how}<br>The sign on the door: <b>${SIGNS[d.sign].name}</b>${PINK}`, [{ label: 'I WILL FIND IT', cls: 'btn-gold' }]);
      pic!.sign = d.sign;
      return;
    case 9: setClock(st, d, h, ui); return;
    case 10: {
      const sky = st.floor?.mirror && skyAt(st.floor.mirror.clock);
      ui.modal(title, `${gatePic(st)}${how}${count}${sky ? `<br>${sky.lit ? '<b>The lights shine right now!</b> Hurry!' : `The lights come back in <b>${Math.ceil(sky.left)}</b> seconds.`}` : ''}${PINK}`, [{ label: 'I WILL LIGHT THEM', cls: 'btn-gold' }]);
      return;
    }
    default:
      ui.modal(title, `${gatePic(st)}${how}${count}${d.zone === 3 ? '<br><span class="ev-note">The wide marks on your mini-map show roughly where to look.</span>' : PINK}`, [{ label: 'I WILL FIND THEM', cls: 'btn-gold' }]);
  }
}

function ask(st: Trip, d: BossDoor, h: DoorHands, ui: DoorUi, say: (text: string) => void): void {
  const r = riddle(st.seed, d.asked);
  ui.modal(`QUESTION ${d.done + 1} OF ${d.def.count}`, `${gatePic(st, true)}<b>"${r.q}"</b>`, [...r.a.map((text, i): Btn => ({
    label: text, cls: 'btn-card', fn: () => {
      d.asked++;
      if (i === r.right) { SFX.orbArrive(d.done * 3 + 2); doorStep(st, d.done, h); if (!d.open) { say('"Correct!"'); ask(st, d, h, ui, say); } return; }
      SFX.hit(1);
      const lost = ui.hurt(BITE);
      say(`CRUNCH! It nibbles your finger.${lost ? ` -${lost} HP.` : ''} The answer was: ${r.a[r.right]}`);
      ask(st, d, h, ui, say);
    }
  })), { label: 'LEAVE' }]);
}

const quote = (st: Trip, i: number): string => { const w = clockTask(st.seed).witnesses[i]; return `Clock ${i + 1} shows <b>${clockText(w.shows)}</b>: "${w.says}"`; };
/** One of the two old street clocks. */
export function witnessWindow(st: Trip, i: number, h: DoorHands, ui: DoorUi): void {
  const p = st.door?.parts[i], w = clockTask(st.seed).witnesses[i];
  if (!p) return;
  if (!p.done) { p.done = true; p.t = 0; h.mark(545 + i); h.changed(); }
  ui.modal('OLD STREET CLOCK', `${clockPic(st, w.shows)}It stopped at <b>${clockText(w.shows)}</b>, in the same moment as the clock over the gate. It creaks:<br><b>"${w.says}"</b><br>${st.door!.open ? 'The gate is open already.' : 'So what was the RIGHT time? Set it at the Midnight Gate.'}`, [{ label: 'GOT IT', cls: 'btn-gold' }]);
}
function setClock(st: Trip, d: BossDoor, h: DoorHands, ui: DoorUi): void {
  d.set ??= 0;
  const notes = d.parts.filter(p => p.done).map(p => quote(st, p.i)).join('<br>');
  ui.modal(d.def.name.toUpperCase(), `${clockPic(st, d.set)}<div class="door-time" id="doorTime"></div><div class="door-keys" id="doorKeys"></div>
    <div id="doorSay">${notes || d.def.how}</div>${notes ? '' : '<span class="ev-note">The clocks are marked in pink on your mini-map now.</span>'}`, [
    { label: 'SET THE CLOCK', cls: 'btn-gold', fn: () => {
      if (d.set === d.time) { openDoor(st, h); return; }
      const lost = ui.hurt(BELL), early = tooEarly(d.set!, d.time);
      SFX.boom();
      setClock(st, d, h, ui);
      const say = document.getElementById('doorSay');
      if (say) say.innerHTML = `<b class="ev-bad">BONG! ${clockText(d.set!)} is too ${early ? 'EARLY' : 'LATE'}.${lost ? ` -${lost} HP` : ''}</b>${notes ? '<br>' + notes : ''}`;
    } }, { label: 'LEAVE' }]);
  const time = document.getElementById('doorTime'), keys = document.getElementById('doorKeys');
  if (!time || !keys) return;
  const show = (): void => { time.textContent = clockText(d.set!); if (pic) pic.clock = d.set; };
  for (const [label, by] of [['- HOUR', -60], ['+ HOUR', 60], ['- 15 MIN', -15], ['+ 15 MIN', 15]] as const) {
    const b = document.createElement('button');
    b.className = 'px-btn btn-card'; b.textContent = label;
    b.onclick = () => { d.set = (d.set! + by + FACE) % FACE; SFX.crunch(by > 0 ? 3 : 1); show(); };
    keys.appendChild(b);
  }
  show();
}
