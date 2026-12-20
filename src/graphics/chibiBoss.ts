import { REALMS } from '../data/realms';
import { getBossStandAssetPath, sharedImage } from './assetLoader';
import type { StageDef } from '../data/itemsAndStages';

// Cloth, trim, face and hair. Keep the pixel grid fixed even during a strike.
const costumes = {
  ginger: ['#9d2743', '#ef5152', '#ffce65', '#e79958', '#87402e'],
  snowman: ['#315997', '#5f99db', '#ffd057', '#efffff', '#99cbe5'],
  nutcracker: ['#982040', '#f24743', '#ffce58', '#fac087', '#42314b'],
  icequeen: ['#5747a5', '#6397ed', '#88ffff', '#ffe2db', '#b8d9ff'],
  krampus: ['#50205b', '#a93a76', '#ff803f', '#a04b65', '#342643'],
};
type Kind = keyof typeof costumes | `realm${number}`;
export function isChibi(s: StageDef): s is StageDef & { type: Kind } {
  return s.isBoss && (s.type.startsWith("realm") || Object.hasOwnProperty.call(costumes, s.type));
}
export type Pose = 'idle' | 'bob' | 'wind' | 'attack' | 'hurt' | 'blink';
export function drawChibi(
  cv: HTMLCanvasElement,
  kind: Kind,
  damage: number,
  frozen: boolean,
  preview?: Pose,
) {
  const now = performance.now(),
    wrap = cv.parentElement?.classList;
  const breath = kind === 'ginger' ? 780 : kind === 'snowman' ? 1220 :
    kind === 'nutcracker' ? 680 : kind === 'icequeen' ? 1480 : kind === 'krampus' ? 1140 : 940;
  const pose =
    preview ??
    (wrap?.contains('recoil-heavy') || wrap?.contains('recoil-light')
      ? 'hurt'
      : wrap?.contains('strike-b') || wrap?.contains('cast-b')
        ? 'attack'
        : wrap?.contains('windup-b')
          ? 'wind'
          : frozen
            ? 'idle'
            : now % 3300 < 105
              ? 'blink'
              : now % breath < breath / 2
                ? 'idle'
                : 'bob');
  const key = [kind, damage, frozen, pose].join('/');
  if (cv.dataset.bossKey === key) return;
  cv.dataset.bossKey = key;
  if (!(kind in costumes)) {
    const realm = REALMS[Number(kind.slice(5)) - 6];
    const sprite = sharedImage(getBossStandAssetPath(realm));
    const frame = realm.artId - 6;
    const size = 64;
    if (cv.width !== size || cv.height !== size) cv.width = cv.height = size;
    cv.classList.remove('hero-sprite');
    cv.classList.add('boss-chibi');
    const paint = () => {
      // A locked Gate card drops its key after drawing the silhouette.
      const locked = cv.dataset.locked === 'true';
      if (!locked && cv.dataset.bossKey !== key) return;
      const ctx = cv.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, size, size);
      const cols = sprite.naturalWidth / size;
      const dx = pose === 'attack' ? -2 : pose === 'hurt' || pose === 'wind' ? 2 : 0;
      ctx.drawImage(sprite, frame % cols * size, Math.floor(frame / cols) * size,
        size, size, dx, pose === 'bob' ? -1 : 0, size, size);
      if (locked || frozen || pose === 'hurt') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = locked ? '#000' : frozen ? '#66dfff88' : '#fff9';
        ctx.fillRect(0, 0, size, size);
        ctx.restore();
      }
    };
    if (sprite.naturalWidth) paint();
    else sprite.addEventListener('load',paint,{once:true});
    return;
  }
  if (cv.width !== 36) {
    cv.width = cv.height = 36;
    cv.classList.remove('hero-sprite');
    cv.classList.add('boss-chibi');
    delete cv.dataset.heroKey;
  }
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.clearRect(0, 0, 36, 36);
  const [dark, cloth, gold, skin, hair] = costumes[kind as keyof typeof costumes];
  const ink = '#30203e',
    white = '#fffcea',
    ice = '#9cdfff';
  const colors: Record<string, string> = {
    x: ink,
    d: dark,
    r: cloth,
    g: gold,
    s: skin,
    h: hair,
    w: white,
    i: ice,
    b: '#406494',
    a: '#f6983f',
    p: '#fa6373',
    t: '#46c8ba',
    v: '#cf8aff',
  };
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  function stamp(x: number, y: number, pattern: string) {
    pattern.split('/').forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (colors[row[i]]) rect(x + i, y + j, 1, 1, colors[row[i]]);
    });
  }
  const hurt = pose === 'hurt',
    hit = pose === 'attack',
    wind = pose === 'wind';
  const queen = kind === 'icequeen',
    snow = kind === 'snowman',
    demon = kind === 'krampus',
    toy = kind === 'nutcracker';
  // Pixel offsets keep the face and costume rigid. The queen levitates, the
  // snowman sinks before throwing and the marshal steps into his thrust.
  const bob = pose === 'bob';
  const lift = hurt ? (snow ? 2 : -1) : wind ? (snow || demon ? 2 : -1)
    : hit ? (snow || queen ? -2 : demon ? 2 : toy ? 0 : 1)
    : bob ? (queen ? -2 : toy ? 0 : 1) : 0;
  const dx = hurt ? (demon ? 1 : 2) : hit ? (toy ? -4 : queen ? 0 : -2)
    : wind ? (toy ? 2 : 1) : bob && toy ? 1 : 0;
  rect(8, 34, 24, 1, '#35465c55');
  stamp(
    hit && !queen ? (toy ? 8 : 9) : 12,
    queen ? 30 + lift : 30,
    '.xxxxx....xxxxx/.xhhgx....xghhx/xxdddx....xdddxx/xggggx....xggggx/xxxxxx....xxxxxx',
  );
  c.save();
  c.translate(dx, lift);
  // Cape, tunic, gauntlet, and armor break layers
  stamp(
    12,
    20,
    '...xxxxxxxxxxxx/...xrrrrrrrrrdxx/..xrrrddddddrrdx/.xrrdddddddddrdxx/xrrdddddddddddrdx/xrddddddddddddrdxx/xddddddddddddddrdx/xddddddddddddddrdxx/xdddddddddddddddrdx/xdddddddddddddddrdxx/xggggggggggggggggggx/xxxxxxxxxxxxxxxxxxxx',
  );
  if (queen || snow)
    stamp(
      11,
      22,
      '...xxxxxxxxxxxx/..xwwwwwwwwwwiix/.xwwwwwwwwwwwwiix/.xwwwwwwwwwwwiiix/xwwwwwwxwwwwwiiiix/xwwwwwwwwwwwwiiiix/xwwwwwwxwwwwiiiiix/xwwwwwwwwwwiiiiibx/.xiiiiiiiiiiiiibx/..xxxxxxxxxxxxxx',
    );
  if (!snow) {
    stamp(
      12,
      22,
      '..xxxxxxxxxxxx/.xrrrrrrrrrrrdx/xgrrrrrrrrrrrrdx/xgrrdrrgrrdrrrdx/xgrrrdrgrdrrrrdx/xgrrrrdgdrrrrrdx/xggggggggggggggx/xhhhhhgwhhhhhhhx/xrrrrrgggrrrrrdx/xrrrddrrrddrrrdx/xxxxxxxxxxxxxxxx',
    );
    if (queen)
      stamp(
        11,
        27,
        '...xiwwiirriwwix/..xiwwiirrriwwiix/.xiwwiirrrrriwwiix/xiwiiirrrrrrriiwiix/xgggggggggggggggggx/xxxxxxxxxxxxxxxxxxx',
      );
    if (damage > 0) stamp(15, 24, '..x/.xh/xhh/.xh/..x');
    if (damage >= 2) stamp(21, 24, 'xxhhx/xhshx/.xhhx/..xx');
  }
  stamp(
    hurt ? 25 : 24,
    hurt ? 19 : 22,
    damage < 2
      ? '..xxxx/.xwgggx/xggrrdgx/xrrrrddx/.xddddx/.xggggx/.xssshx/..xxxx'
      : '..xxx/.xsshx/xssshx/xsshhx/.xhhx/.xggx/..xx',
  );
  c.save();
  c.translate(hurt ? 1 : 0, hurt ? -1 : 0);
  stamp(
    10,
    8,
    '....xxxxxxxxxxxx/..xxhhhhhhhhhhhhxx/.xhhsssssssssssshhx/xhhsssssssssssssshhx/xhsssssssssssssssshx/xhsssssssssssssssshx/xhsssssssssssssssshx/xhsssssssssssssssshx/xhsssssssssssssssshx/xhsssssssssssssssshx/.xhsssssssssssssshhx/.xhhsssssssssssshhx/..xxhhsssssssshhxx/....xxhhhhhhhhxx/......xxxxxxxx',
  );
  if (toy)
    stamp(
      10,
      1,
      '..xxxxxxxxxxxxxxxx/.xggggggggggggggggx/.xrhrrrrrggrrrrrhdx/.xrhrrrrgwwgrrrrhdx/.xrhrrrrrggrrrrrhdx/.xrhrrrrrrrrrrrrhdx/.xggggggggggggggggx/xxxxxxxxxxxxxxxxxxxx/xhhhhhhhhhhhhhhhhhhx/xxxxxxxxxxxxxxxxxxxx/xwwx............xwwx/xiwx............xiwx',
    );
  else if (demon)
    stamp(
      7,
      2,
      '.xx....................xx/xggx..................xggx/xagx...xx...xx...xx...xgax/xagxx.xhhxxxhhxxxhhx.xxgax/.xaggxhhhhhhhhhhhhhhxggax/.xaagghhhhhhrrhhhhhhggaax/..xxaahhrrhhrrhhrrhhaaxx/....xhhhrrhhrrhhrrhhhx/....xhhhhhhrggrhhhhhhx/....xhhhhhggwwgghhhhhx/....xhhh...gggg...hhhx',
    );
  else if (queen)
    stamp(
      9,
      1,
      '..........xx/....xx...xiix...xx/....xix..xwwx..xix/..x.xiwxxiwwixxwix.x/.xixxiwiigwwgiiwixxix/.xwiigggiiggiigggiiwx/..xigwwgggvvgggwwgix/..xiiiiigvwwvgiiiiix/.xiwwwwwigvvgiwwwwwix/xiwiiwwwwiggiwwwiiwiix/xiwiiiwwi....iwwiiiwiix/xiwiiiii......iiiiiwiix/xiwii............iiwiix/xiwix............xiwiix/xiwix............xiwiix/xiwix............xiwiix/xiwix............xiwiix/xiwiix..........xiiwiix/.xiwix..........xiwiix/..xix............xiiix',
    );
  else if (snow)
    stamp(
      11,
      2,
      '........xx/.xx....xggx....xx/.xgx...xwwx...xgx/.xggx.xgppgx.xggx/.xgagxggggggxgagx/.xggggggggggggggx/.xgaagggaagggaagx/.xxxxxxxxxxxxxxxx/..wwwwwwwwwwwwww',
    );
  else
    stamp(
      10,
      3,
      '.......xx...xx/...xxxxhhxxxhhxxx/..xhhhaahhhaahhhx/.xhhhaahhhhaahhhhxx/xhhhaahhhhhhhhhhhhhhx/xhhhhhhhhhhhhhhhhhhx/.xwwwwwwwwwwwwwwwwx/.xwsswwsswsssswwswx/.xssswssssssssswssx',
    );
  if (hurt) stamp(13, 13, 'x..x....x..x/.xx......xx/x..x....x..x');
  else if (pose === 'blink') stamp(13, 15, 'xxxx....xxxx');
  else {
    stamp(
      12,
      12,
      queen
        ? 'xxxx......xxxx/.xxxx....xxxx/..xtx....xtx/..xwx....xwx'
        : 'xx..........xx/.xxx......xxx/..xxx....xxx/..xwx....xwx/..xxx....xxx',
    );
    if (demon || hit) {
      rect(15, 15, 1, 2, gold);
      rect(22, 15, 1, 2, gold);
    }
  }
  if (snow) stamp(10, 16, '......xaaa/..aaaawaaa/aaaaaaaaa/....x..x..x..x/.....xx.xx.xx');
  else if (toy) stamp(12, 17, 'x..xxx..xxx..x/xxxxxxxxxxxxxx/.xxwwwwwwwwxx/...wxwxwxwx/...xxxxxxxx');
  else if (demon)
    stamp(
      12,
      17,
      'w............w/hwxxxxxxxxxxwh/hhwppppppppwhh/.hhhhhhhhhhhh/..hhhhhhrhhh/....hhhrrh/......hh',
    );
  else if (!queen) stamp(13, 17, 'hh...ww...hh/.hhhhhhhhhh/.hhwwwwwwhh/..hhhhhhhh/....hhhh');
  else stamp(13, 17, 'pp........pp/....ppp');
  if (hurt || hit) stamp(16, 18, 'xxxxx/xpppx/xxxxx');
  c.restore();
  if (snow)
    stamp(
      11,
      21,
      'xxxxxxxxxxxxxxxxxxx/xpprrrpprrrpprrrppx/.xrrrdrrrdrrrdrrrdxx/..xxxxxxxxxxxxxxrrrpx/................xrrrx/................xpppx',
    );
  const x = wind ? (demon ? 9 : 6) : hit ? (snow ? 2 : 4) : hurt ? 6 : 4,
    y = wind ? (queen ? 1 : 3) : hit ? (snow ? 6 : demon ? 19 : 16) : hurt ? 18 : bob && toy ? 9 : 11;
  if (hit && (toy || queen)) {
    stamp(
      0,
      20,
      queen
        ? '....iwi/..iiwwwii/iwiiiiiiiiigggggg/..iivvvii/....ivi'
        : '.....wwwwwwwwg/..wwwggggggggg/gggggggggggggpg/.............g',
    );
    stamp(9, 21, '..xxxxxxx/.xgggrrrrx/xssshxrrrdx/xsshhxggggx/.xxxxxdddx/......xxx');
  } else {
    rect(x + 1, y + 3, 3, Math.min(16, 32 - y - 3), ink);
    rect(x + 2, y + 3, 1, Math.min(16, 32 - y - 3), gold);
    if (queen) stamp(x - 1, y, '....i/...iwi/..iwwwi/.iiwwwii/iwiwwwiwi/.iiwwwii/..iivii/...ivi/..ggggg');
    else if (toy) stamp(x + 1, y, '..w/.wg/.wg/.wg/xwg/xwg/xwg/xwg/xwg/xwg/xwg/ggggg/.gpg');
    else if (demon)
      stamp(x - 2, y, '.p..a..p/.apagaap/xxxxxxxxxx/xgghhhgggx/xahrgrhhax/xahrwrhhax/xgghghgggx/xxxxxxxxxx');
    else if (snow) stamp(x - 1, y, '..xxxx/.xwwiix/xwwiwiix/xwiiiiix/xwiwiibx/.xiiibx/.xiibbx/..xggx');
    else stamp(x - 2, y, 'x.......x/xwx...xwx/xiwxgxwix/xiwgggwix/xiwgpgwix/xiwgggwix/xwx.g.xwx/x...g...x');
    stamp(
      x + 1,
      wind ? 16 : hit ? 24 : hurt ? 26 : 23,
      '..xxxxxxx/.xgggrrrrx/xssshxrrrdx/xsshhxggggx/.xxxxxdddx/......xxx',
    );
  }
  c.restore();
  if (!frozen && (hit || wind || hurt)) {
    const spark = hurt ? 28 : wind ? 8 : 3;
    const sy = hurt ? 10 : wind ? 5 : 23;
    if (snow) stamp(spark-2,sy-3,'..i../i.w.i/.www./i.w.i/..i..');
    else if (queen) stamp(spark-2,sy-4,'..w/..i/.iwi/ivwvi/.ivi/..i/..v');
    else if (demon) stamp(spark-1,sy-4,'..p/...a./.pap./.aga.p/pagaga/paawap');
    else if (toy) stamp(spark-2,sy-2,'..g/..w/gwwwg/..w/..g');
    else stamp(spark-2,sy-2,'aa...g/gg..../...ww./a..ww./.g...a');
  }
  if (frozen) {
    c.globalCompositeOperation = 'source-atop';
    rect(0, 0, 36, 36, '#499df69c');
    c.globalCompositeOperation = 'source-over';
  }
}
