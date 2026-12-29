/**
 * "NEW THINGS UNLOCKED" (PATCH 232, user): after the ending, and at each Hard / Hell / Tower milestone, the village
 * shows one scene with everything that just opened, then walks the player to each feature in turn.
 * The look cannot be skipped (user's wish) and resumes where it stopped if the game was closed.
 * It never presses a button for the player: only the lit place and the card react to taps.
 */
import { SFX } from '../audio/sfx';
import { looked, pendingChapter, type Chapter, type Feature } from '../data/unlocks';
import { QUEST_MAP } from '../data/quests';
import { getStage } from '../data/itemsAndStages';
import { arenaPath, paintScene } from '../graphics/arenaArt';
import { heroPosePath, preloadSprite } from '../graphics/assetLoader';
import { hydrateAllIcons } from '../graphics/pixelPrimitives';
import { acceptQuest, claimQuest, questRewardLines } from '../state/questState';
import { persistSave, save } from '../state/saveStore';
import { dev } from '../state/saveStore';
import { closeFacilityDrawer, openFacilityTab, renderLobby } from './lobbyScreen';

let running = false, watch = 0;
const layer = () => document.getElementById('unlockLayer')!;

/** Called by the village whenever no building is open. True = the scene (or the look) has the screen. */
export function showUnlocks(): boolean {
  if (running) return true;
  if (!save.hasSave || dev.sandbox || dev.training || dev.bot) return false;
  let c = pendingChapter(save);
  // a hero who already uses everything in a chapter does not need the lesson
  while (c && looked(save, c) >= c.features.length && !save.quests?.['qt_' + c.id]) {
    if (!save.quests) save.quests = {};
    save.quests['qt_' + c.id] = { s: 'done', b: 0 };
    persistSave();
    c = pendingChapter(save);
  }
  if (!c) return false;
  running = true;
  void scene(c);
  return true;
}

const stageOf = (c: Chapter) => getStage(c.id === 'hard' ? 18 : c.id === 'hard1' ? 15 : 12);

async function scene(c: Chapter): Promise<void> {
  const hero = save, pose = heroPosePath(save.classId, 'cut_win'), stage = stageOf(c);
  await Promise.all([preloadSprite(pose), preloadSprite(arenaPath(stage, false))]);
  if (save !== hero) { running = false; return; }
  const el = layer();
  el.className = 'unlock-layer scene';
  el.innerHTML = `
    <canvas class="ul-bg px"></canvas>
    <div class="ul-hero"><img src="${pose}" alt=""></div>
    <div class="ul-title"><small>NEW THINGS UNLOCKED</small><b class="px-font">${c.title}</b></div>
    <div class="ul-lead">${c.lead}</div>
    <div class="ul-list">${c.features.map((f, i) => `<div class="ul-card" style="--i:${i}"><i>${f.icon}</i><span><b>${f.name}</b>${f.line}</span></div>`).join('')}</div>
    <button class="px-btn btn-gold ul-go" style="--i:${c.features.length}">SHOW ME AROUND</button>`;
  const cv = el.querySelector('canvas')!;
  cv.width = Math.max(1, Math.round(el.clientWidth / 2)); cv.height = Math.max(1, Math.round(el.clientHeight / 2));
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#1b1636'; g.fillRect(0, 0, cv.width, cv.height);
  paintScene(g, stage, cv.width, Math.round(cv.height * 0.5));
  // the hall melts into the night in coarse steps, so the cards below stay easy to read
  for (let y = 0; y < cv.height; y += 4) {
    const k = Math.min(1, Math.max(0, (y / cv.height - 0.16) / 0.32));
    g.fillStyle = `rgba(27, 22, 54, ${(0.25 + 0.75 * Math.round(k * 8) / 8).toFixed(3)})`;
    g.fillRect(0, y, cv.width, 4);
  }
  hydrateAllIcons();
  SFX.victory();
  el.querySelector<HTMLButtonElement>('.ul-go')!.onclick = () => {
    SFX.click();
    acceptQuest('qt_' + c.id);
    look(c);
  };
}

/** Next feature the player has not looked at yet. */
function look(c: Chapter): void {
  const i = looked(save, c);
  if (i >= c.features.length) { finish(c); return; }
  const f = c.features[i], el = layer();
  el.className = 'unlock-layer tour';
  el.innerHTML = `<div class="tour-shade"></div><div class="tour-ring"></div>
    <div class="tour-card"><div class="tour-face"><img src="${import.meta.env.BASE_URL}assets/npcs/cabin.png" alt=""></div>
      <div class="tour-main"><div class="tour-head"><b>${f.icon} ${f.name}</b><small>${i + 1}/${c.features.length}</small></div>
      <div class="tour-txt">${f.teach}</div>
      <button class="px-btn btn-gold">${i + 1 < c.features.length ? 'NEXT' : 'GOT IT!'}</button></div></div>`;
  openAt(f);
  hydrateAllIcons();
  aim(f);
  clearInterval(watch);
  watch = window.setInterval(() => aim(f), 120); // the drawer slides in, lists load: keep the light on its target
  const next = () => {
    clearInterval(watch);
    SFX.click();
    if (!save.tour) save.tour = {};
    save.tour[c.id] = i + 1;
    persistSave();
    look(c);
  };
  el.querySelector('button')!.onclick = next;
  el.querySelector<HTMLElement>('.tour-ring')!.onclick = next; // tapping the lit thing counts as "seen" too
}

function openAt(f: Feature): void {
  openFacilityTab(f.at.fac, f.at.sub || '');
  if (f.at.tap) document.querySelector<HTMLElement>('#campDrawerBody ' + f.at.tap)?.click();
  document.querySelector('#campDrawer ' + f.at.sel)?.scrollIntoView({ block: 'nearest' });
}

function aim(f: Feature): void {
  const el = layer(), ring = el.querySelector<HTMLElement>('.tour-ring'), shade = el.querySelector<HTMLElement>('.tour-shade'), card = el.querySelector<HTMLElement>('.tour-card');
  if (!ring || !shade || !card) return;
  const t = document.querySelector<HTMLElement>('#campDrawer ' + f.at.sel), box = el.getBoundingClientRect(), k = box.width / (el.offsetWidth || 1) || 1;
  const r = t?.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight;
  if (!r || r.width < 2 || r.height < 2) { ring.style.display = 'none'; shade.style.clipPath = 'none'; return; }
  const x0 = Math.max(3, (r.left - box.left) / k - 5), y0 = Math.max(3, (r.top - box.top) / k - 5);
  const x1 = Math.min(W - 3, (r.right - box.left) / k + 5), y1 = Math.min(H - 3, (r.bottom - box.top) / k + 5);
  Object.assign(ring.style, { display: 'block', left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
  shade.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x0}px ${y0}px, ${x1}px ${y0}px, ${x1}px ${y1}px, ${x0}px ${y1}px, ${x0}px ${y0}px)`;
  // the card stands on the side with more room
  card.classList.toggle('up', y0 > H - y1);
}

function finish(c: Chapter): void {
  clearInterval(watch);
  const id = 'qt_' + c.id;
  acceptQuest(id); // no-op when it is already running
  if (!save.tour) save.tour = {};
  save.tour[c.id] = c.features.length;
  const got = claimQuest(id) ?? questRewardLines(QUEST_MAP[id]);
  c.quests.forEach(acceptQuest);
  persistSave();
  const quests = c.quests.map(q => QUEST_MAP[q]).filter(q => q && save.quests?.[q.id]?.s === 'active');
  const el = layer();
  el.className = 'unlock-layer done';
  el.innerHTML = `<div class="tour-shade"></div><div class="ul-done">
    <div class="ul-title"><small>${QUEST_MAP[id].title}</small><b class="px-font">TOUR DONE!</b></div>
    <div class="ul-card"><i>🎁</i><span><b>YOU GOT</b>${got.join(', ')}</span></div>
    ${quests.map(q => `<div class="ul-card"><i>📜</i><span><b>NEW QUEST: ${q.title}</b>${q.goal}</span></div>`).join('')}
    <button class="px-btn btn-gold ul-go">LET'S GO!</button></div>`;
  hydrateAllIcons();
  SFX.win();
  el.querySelector<HTMLButtonElement>('.ul-go')!.onclick = () => {
    el.className = 'unlock-layer';
    el.innerHTML = '';
    running = false;
    closeFacilityDrawer(); // back in the village, where another milestone may be waiting
    renderLobby();
  };
}
