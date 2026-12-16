/**
 * Pixel-art icon set. Replaces common emoji in the DOM with crisp hand-drawn
 * pixel sprites (inline SVG data URIs) so the UI looks consistent on every device.
 * Canvas text is untouched. Unknown emoji are left as-is.
 */
import { EXTRA_ICONS, type Def } from './pixelIconsExtra';
const O = '#3d3347';
const mk = (g: string, p: Record<string, string> = {}): Def => ({ g: g.trim().split('\n').map(s => s.trim()), p: { o: O, W: '#fffaf0', ...p } });

const HEART = (c: string, d: string) => mk(`
.oo.oo.
oRRoRRo
oRWRRRo
oRRRRDo
.oRRDo.
..oRo..
...o...`, { R: c, D: d });
const STAR = mk(`
...o...
..oYo..
ooYYYoo
oYYWYYo
.oYYYo.
.oYoYo.
.oo.oo.
`, { Y: '#f6c94a' });
const SPARK = mk(`
...o...
..oYo..
.oYYYo.
oYYWYYo
.oYYYo.
..oYo..
...o...`, { Y: '#f6d96a' });
const SWORDS = mk(`
oo.....oo
oSo...oSo
.oSo.oSo.
..oSSSo..
...oSo...
..oBSBo..
.oBo.oBo.
oBo...oBo
oo.....oo`, { S: '#d9e2ea', B: '#b0703c' });
const LOCK = mk(`
..ooo..
.o...o.
.o...o.
ooooooo
oYYYYYo
oYYoYYo
oYYYYYo
ooooooo`, { Y: '#e0a93a' });
const CROWN = mk(`
o...o...o
oo.oYo.oo
oYoYYYoYo
oYYYYYYYo
oYYRYRYYo
oYYYYYYYo
ooooooooo`, { Y: '#f6c94a', R: '#d9546a' });
const BOLT = mk(`
....oo.
...oYo.
..oYYo.
.oYYo..
oYYYYYo
.ooYYo.
...oYo.
...oYo.
....oo.`, { Y: '#f6d03a' });
const SHIELD = mk(`
ooooooo
oBBBBBo
oBWBBBo
oBBBBDo
oBBBBDo
.oBBDo.
..oDo..
...o...`, { B: '#6d9fd0', D: '#4a76a8' });
const FLAKE = mk(`
o..o..o
.oCoCo.
..oCo..
oCCWCCo
..oCo..
.oCoCo.
o..o..o`, { C: '#8fd0f0' });
const TROPHY = mk(`
ooooooo
oYYYYYo
oYWYYYo
.oYYYo.
..oYo..
..oYo..
.oYYYo.
.ooooo.`, { Y: '#f6c94a' });
const FIRE = mk(`
...o...
..oRo..
.oRRRo.
oRRORRo
oROYORo
oROYYOo
.oOOOo.
..ooo..`, { R: '#e0503a', O: '#f08a3a', Y: '#f8d860' });
const GIFT = mk(`
.oo.oo.
o.ooo.o
ooooooo
oRRYRRo
oRRYRRo
oYYYYYo
oRRYRRo
ooooooo`, { R: '#d9546a', Y: '#f6c94a' });
const BOOM = mk(`
...o.o...
o..oYo..o
.oYYYYYo.
.oYOOOYo.
oYYOWOYYo
.oYOOOYo.
.oYYYYYo.
o..oYo..o
...o.o...`, { Y: '#f6d03a', O: '#f08a3a' });
const GEM = mk(`
.ooooo.
oCWCCCo
oCCCCBo
.oCCBo.
..oBo..
...o...`, { C: '#7fe0e8', B: '#3fa8c0' });
const COIN = mk(`
.ooooo.
oYYYYYo
oYWYYYo
oYYYYYo
oYYYYDo
oYYYYDo
.ooooo.`, { Y: '#f6c94a', D: '#d9a02a' });
const STEW = mk(`
..W.W....
...W.W...
ooooooooo
oRRRRRRRo
oRRRRRRRo
.oRRRRRo.
..ooooo..`, { R: '#c8704a' });
const MAP = mk(`
ooooooooo
oGGoTToGo
oGToTGoGo
oTTGGToGo
oGGoTGoGo
ooooooooo`, { G: '#8fc08a', T: '#e8d4a0' });
const HAMMER = mk(`
.ooooo..
oSSSSSo.
oSSSSSo.
.oooBo..
...oBo..
...oBo..
...oBo..
....oo..`, { S: '#b8c4d0', B: '#b0703c' });
const CHAT = mk(`
ooooooo
oWWWWWo
oWoWoWo
oWWWWWo
ooWoooo
.oWo...
..o....`);
const HOUSE = mk(`
...o...
..oRo..
.oRRRo.
oRRRRRo
.oWWWo.
.oWBWo.
.ooooo.`, { R: '#d9546a', B: '#b0703c' });
const EXCL = mk(`
ooo
oRo
oRo
oRo
ooo
oRo
ooo`, { R: '#e0503a' });
const WARN = mk(`
...o...
..oYo..
..oYo..
.oYoYo.
.oYoYo.
oYYYYYo
ooooooo`, { Y: '#f6c94a' });
const CHECK = mk(`
.....oo
....oGo
oo.oGo.
oGoGo..
.oGo...
..o....`, { G: '#58b868' });
const DEER = mk(`
o..o.o..o
oo.oBo.oo
.oBBBBBo.
..oBBBo..
.oBWBWBo.
.oBBBBBo.
..oBBBo..
..oBRBo..
...ooo...`, { B: '#b0703c', R: '#e0503a' });
const HAND = mk(`
..oo...
.oWWo..
.oWWo..
.oWWoo.
.oWWWWo
oWWWWWo
oWWWWWo
.oWWWo.
..ooo..`);
const CARD = mk(`
ooooooo
oBBBBBo
oBYYYBo
oBYBYBo
oBYYYBo
oBBBBBo
ooooooo`, { B: '#7a68a8', Y: '#f6c94a' });
const BED = mk(`
o........
oWWoooooo
oWWBBBBBo
oBBBBBBBo
ooooooooo
o.......o`, { B: '#8a9fd0' });

const MAPPING: Record<string, Def> = {
  '★': STAR, '⭐': STAR, '🌟': STAR, '✨': SPARK, '✦': SPARK,
  '♥': HEART('#e0546a', '#b03850'), '❤': HEART('#e0546a', '#b03850'), '♡': HEART('#e0546a', '#b03850'), '💚': HEART('#58b868', '#388848'),
  '⚔': SWORDS, '🔒': LOCK, '👑': CROWN, '⚡': BOLT, '🛡': SHIELD, '❄': FLAKE, '🏆': TROPHY, '🔥': FIRE,
  '🎁': GIFT, '💥': BOOM, '💎': GEM, '🪙': COIN, '🍲': STEW, '🗺': MAP, '🔨': HAMMER, '💬': CHAT, '🏠': HOUSE,
  '❗': EXCL, '⚠': WARN, '✓': CHECK, '✅': CHECK, '🦌': DEER, '👆': HAND, '🎴': CARD, '🛏': BED,
  ...EXTRA_ICONS(HOUSE, CHECK)
};

const uriCache = new Map<Def, string>();
function uri(d: Def): string {
  let u = uriCache.get(d);
  if (u) return u;
  const h = d.g.length, w = Math.max(...d.g.map(r => r.length));
  let rects = '';
  d.g.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = d.p[ch];
    if (ch !== '.' && c) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`;
  }));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`;
  u = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  uriCache.set(d, u);
  return u;
}

const keys = Object.keys(MAPPING).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const RE = new RegExp(`(${keys.join('|')})\\uFE0F?`, 'g');
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'CANVAS', 'TITLE']);

function convertText(node: Text): void {
  const text = node.nodeValue;
  if (!text || !RE.test(text)) { RE.lastIndex = 0; return; }
  RE.lastIndex = 0;
  const parent = node.parentElement;
  if (!parent || SKIP.has(parent.tagName) || parent.closest('.no-pxi')) return;
  const frag = document.createDocumentFragment();
  let last = 0;
  for (const m of text.matchAll(RE)) {
    const i = m.index ?? 0;
    if (i > last) frag.appendChild(document.createTextNode(text.slice(last, i)));
    const s = document.createElement('span');
    s.className = 'pxi';
    s.style.backgroundImage = uri(MAPPING[m[1]]);
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', m[1]);
    frag.appendChild(s);
    last = i + m[0].length;
  }
  if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
  node.replaceWith(frag);
}

function convertTree(root: Node): void {
  if (root.nodeType === Node.TEXT_NODE) { convertText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list: Text[] = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) list.push(n as Text);
  list.forEach(convertText);
}

export function initPixelIcons(): void {
  convertTree(document.body);
  const pending = new Set<Node>();
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    const nodes = [...pending]; pending.clear();
    for (const n of nodes) if (n.isConnected) convertTree(n);
  };
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'characterData') pending.add(m.target);
      else m.addedNodes.forEach(n => pending.add(n));
    }
    if (!scheduled && pending.size) { scheduled = true; requestAnimationFrame(flush); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
