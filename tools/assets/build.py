#!/usr/bin/env python3
"""Builds asset-library/: the game's art and sound sorted into plain folders for other people and AIs.
The game itself never reads that folder; it keeps loading public/assets and public/audio.
  python3 tools/assets/build.py          rebuild everything (run it after adding or changing art)
  python3 tools/assets/build.py --zip D  also write one zip per folder into D
Needs Pillow, node and `npm install`."""
import json,os,re,shutil,subprocess,sys,tempfile,wave
from PIL import Image,ImageDraw,ImageFont
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.normpath(HERE+'/../..');os.chdir(ROOT)
A,LIB='public/assets/','asset-library/'
tmp=tempfile.mkdtemp();js=tmp+'/names.js'
subprocess.run(['npx','esbuild','tools/assets/names.ts','--bundle','--platform=node','--format=cjs','--define:import.meta.env={"BASE_URL":"/"}','--outfile='+js,'--log-level=error'],check=True)
N=json.loads(subprocess.run(['node',js],check=True,capture_output=True,text=True).stdout)
shutil.rmtree(LIB,ignore_errors=True)
INDEX=[];SHOW={}
slug=lambda t:re.sub(r'[^a-z0-9]+','-',t.lower().replace("'",'').replace('’','')).strip('-')
def note(path,source,about,**more):
    e={'file':path,'source':source,'about':about}
    if path.endswith(('.png','.webp')):
        with Image.open(LIB+path) as im:e['size']=list(im.size)
    e.update(more);INDEX.append(e)
def copy(src,dst,about,show=True,**more):
    os.makedirs(os.path.dirname(LIB+dst),exist_ok=True);shutil.copyfile(src,LIB+dst);note(dst,src,about,**more)
    if show and dst.endswith(('.png','.webp')):SHOW.setdefault(dst.split('/')[0],[]).append(dst)
def save(im,dst,source,about,show=True,**more):
    os.makedirs(os.path.dirname(LIB+dst),exist_ok=True);im.save(LIB+dst,optimize=True);note(dst,source,about,**more)
    if show:SHOW.setdefault(dst.split('/')[0],[]).append(dst)
def sheet(src):return Image.open(src).convert('RGBA')
def cell(im,c,r,w,h=None,x=0,y=0):h=h or w;return im.crop((x+c*w,y+r*h,x+c*w+w,y+r*h+h))
def grid(w,h=None,**k):return {'cell':[w,h or w],**k}

# 01 heroes ------------------------------------------------------------------------------------------------
CHIBI={'striker':'0 idle, 1 breathe, 2 slash, 3 hurt, 4 hurt without blood, 5-7 idle',
 'vanguard':'0 idle, 1 breathe, 2 wind-up, 3 shield bash, 4 hurt, 5 hurt without blood, 6 shield raised (cast), 7-9 idle',
 'frost':'0-1 idle, 2 wind-up, 3-5 cast / attack, 6-9 hurt, 10-12 idle',
 'cleric':'0 idle, 1 breathe, 2 wind-up, 3 staff swing, 4 hurt, 5 hurt without blood, 6 staff raised (cast), 7-9 idle',
 'archer':'0 idle, 1 breathe, 2 wind-up, 3 shot, 4 hurt, 5 bow raised (cast), 6-8 idle',
 'scythe':'0 idle, 1 breathe, 2 wind-up, 3 swing, 4 hurt, 5 scythe raised (cast), 6-8 idle'}
POSE={'cut_atk_a':'attack-1','cut_atk_b':'attack-2','cut_hurt_a':'armour-breaks','cut_hurt_b':'battle-worn','cut_down':'defeated-kneeling','cut_fall':'defeated-asleep','cut_win':'victory'}
for c,en in N['classes'].items():
    d=f'01-heroes/{c}/';en=en.title()
    copy(f'{A}portraits/{c}.png',d+'portrait.png',f'{en}: full-body illustration, looks right, stored at 2x (shrink by 2 with nearest neighbour for true pixels)')
    copy(f'{A}sprites/{c}_chibi.png',d+'battle-sheet.png',f'{en}: battle sprite, 32 px frames in one row',frames=grid(32,meaning=CHIBI[c]))
    copy(f'{A}sprites/{c}_map.png',d+'walk-sheet.png',f'{en}: map sprite, 32 px frames in one row',frames=grid(32,meaning='0-1 idle, 2-5 walk cycle, 6-8 idle'))
    n=Image.open(f'{A}sprites/{c}_act.png').width//64
    copy(f'{A}sprites/{c}_act.png',d+'action-sheet.png',f'{en}: big attack frames, 64 px; the 32 px body stands at x 16, y 28 of each frame',frames=grid(64,meaning='0-1 wind-up, 2 first beat, 3-5 strike, 6 recover'+(', 7-10 hurt' if n>7 else '')))
    for f,p in POSE.items():copy(f'{A}heroes/{c}/{f}.webp',f'{d}poses/{p}.webp',f'{en}: illustration, {p.replace("-"," ")}, looks right, stored at 2x')
copy(A+'sprites/smith.png','01-heroes/smith-npc-sheet.png','Forge smith, 32 px frames',frames=grid(32,meaning='0 idle, 1 raise, 2 swing, 3 strike'))

# 02 bosses, 03 monsters -----------------------------------------------------------------------------------
COLS='0-3 idle, 4 blink, 5-8 wind-up, 9-11 strike, 12-13 hurt; feet on row 59'
copy(A+'bosses/chibi-64.png','02-bosses/bosses-1-10-sheet.png','Animated bosses of zones 1-10, one row each',frames=grid(64,meaning=COLS,rows=[b[2] for b in N['bosses'][:10]]))
copy(A+'bosses/realm-64.webp','02-bosses/bosses-6-70-still-sheet.webp','Still sprites of bosses 6-70, 13 columns in reading order',False,frames=grid(64,meaning='column = (boss - 6) % 13, row = (boss - 6) // 13'))
im=sheet(A+'bosses/chibi-64.png')
for z,art,name in N['bosses']:
    k=f'{z:02d}-{slug(name)}'
    if z<=10:save(im.crop((0,(z-1)*64,896,z*64)),f'02-bosses/sprites/{k}-sheet.png',A+'bosses/chibi-64.png',f'{name}: 14 frames in one row',False,frames=grid(64,meaning=COLS));save(cell(im,0,z-1,64),f'02-bosses/sprites/{k}.png',A+'bosses/chibi-64.png',f'{name}: standing')
    for what in ['stand','attack']:
        for ext in ['webp','png']:
            f=f'{A}bosses/boss_{art}_{what}.{ext}'
            if os.path.exists(f):copy(f,f'02-bosses/illustrations/{k}-{what}.{ext}',f'{name} (zone {z}): illustration, {what}, looks left',z<=20)
copy(A+'enemies/minions-64.png','03-monsters/all-monsters-sheet.png','Every ordinary monster, one row each, attacks to the left',frames=grid(64,meaning=COLS,rows=list(N['foes'].values())))
im=sheet(A+'enemies/minions-64.png')
order=['cookie','candyslime','snowimp','frostwolf','toysoldier','ratknight','icewisp','crystalgolem','coalimp','shadowelf','thornpine','driftyeti','cavehex','riftowl','forkimp']
order+=[k for k in N['foes'] if k not in order];assert len(order)*64==im.height,(order,im.height)
INDEX[-1]['frames']['rows']=[N['foes'].get(k,k) for k in order]
for r,k in enumerate(order):
    name=N['foes'].get(k,k.title());s=slug(name)
    save(im.crop((0,r*64,896,r*64+64)),f'03-monsters/{s}-sheet.png',A+'enemies/minions-64.png',f'{name}: 14 frames in one row',False,frames=grid(64,meaning=COLS));save(cell(im,0,r,64),f'03-monsters/{s}.png',A+'enemies/minions-64.png',f'{name}: standing')

# 04 villagers ---------------------------------------------------------------------------------------------
for f,n in {'cabin':'elder-cabin','forge':'smith-forge','shop':'shopkeeper','tavern':'tavern-keeper'}.items():copy(f'{A}npcs/{f}.png',f'04-villagers/{n}.png',f'{n.replace("-"," ")}: half-body portrait, stored at 2x')
copy(A+'maps/fox.webp','04-villagers/fox-rescue-sheet.webp','Rescue fox',frames=grid(32,meaning='0 sitting, 1 asleep, 2 key, 3 cabin, 4 hole in the ice'))

# 05 puzzle blocks -----------------------------------------------------------------------------------------
UN=re.search(r"UNIT_ORDER = \[(.*?)\]",open('src/graphics/blockArt.ts').read())[1];UN=re.findall(r"'(\w+)'",UN)
OB=re.search(r"OBSTACLE_ORDER = \[(.*?)\]",open('src/graphics/blockArt.ts').read())[1];OB=re.findall(r"'(\w+)'",OB)
U={u[0]:u for u in N['units']}
copy(A+'units/units-32.png','05-puzzle-blocks/units-sheet.png','The 20 units (deck characters); row 1 = evolved forms',False,frames=grid(32,columns=[U[u][1] for u in UN]))
copy(A+'units/emblems-32.png','08-effects/unit-emblems-sheet.png','One emblem per unit (same columns as the units sheet): flies out when an evolved unit bursts',frames=grid(32,columns=[U[u][1] for u in UN]))
copy(A+'units/obstacles-32.png','05-puzzle-blocks/obstacles-sheet.png','Trick blocks; the 4 rows are idle frames',frames=grid(32,columns=OB))
im,ob=sheet(A+'units/units-32.png'),sheet(A+'units/obstacles-32.png')
for i,u in enumerate(UN):save(cell(im,i,0,32),f'05-puzzle-blocks/units/{slug(U[u][1])}.png',A+'units/units-32.png',f'Unit {U[u][1]}, block colour {U[u][2]}')
EV=dict(re.findall(r"(\w+): \{ name: '([^']+)', boom",open('src/data/evolution.ts').read()))
for i,u in enumerate(UN):save(cell(im,i,1,32),f'05-puzzle-blocks/units-evolved/{slug(EV[u])}.png',A+'units/units-32.png',f'Unit {EV[u]}, evolved form of {U[u][1]}')
for i,o in enumerate(OB):save(cell(ob,i,0,32),f'05-puzzle-blocks/obstacles/{o}.png',A+'units/obstacles-32.png',f'Trick block {o}'+(' (magenta = the part the game recolours)' if o=='mould' else ''),False)

# 06 items -------------------------------------------------------------------------------------------------
W=A+'winter/';sh={n:sheet(W+n+'.webp') for n in ['goods','gear','starter','sets','weapons','deep']}
for n in sh:copy(f'{W}{n}.webp',f'06-items/sheets/{n}.webp',f'Item sheet {n}, 40 px tiles in reading order (single files are cut out next door)',False,frames=grid(40))
for k,i in N['items'].items():
    s,cols,t=i['tile']
    if t<0:continue
    who=f' for {", ".join(i["classes"])}' if i.get('classes') else ''
    save(cell(sh[s],t%cols,t//cols,40),f'06-items/{ {"head":"hats","outfit":"outfits","weapon":"weapons"}[i["slot"]] }/{slug(i["name"])}{"-for-"+i["classes"][0] if k.startswith("set_") and i.get("classes") else ""}.png',f'{W}{s}.webp',f'{i["name"]}: {i["rarity"]} {i["slot"]}{who}',id=k)
G=re.findall(r"'(\w+)'",re.search(r"const goods = \[(.*?)\];",open('src/graphics/winterArt.ts').read(),re.S)[1])
for t,k in enumerate(G):
    name=N['goods'].get(k,k);save(cell(sh['goods'],t%5,t//5,40),f'06-items/goods/{slug(name)}.png',W+'goods.webp',f'{name}: food, potion or material',id=k)
src=re.search(r"const deep = \[(.*?)\n\];",open('src/graphics/winterArt.ts').read(),re.S)[1]
D=[f'deep_{z}{c}' for z in range(1,11) for c in 'abr']+re.findall(r"'(\w+)'",src)
for t,k in enumerate(D):
    if k in N['items']:continue
    m=re.match(r'deep_(\d+)([abr])',k);name=N['goods'].get(k,k.replace('_',' '))
    save(cell(sh['deep'],t%9,t//9,40),f'06-items/deep/{slug(name)}.png',W+'deep.webp',f'{name}: '+(f'zone {m[1]} {dict(a="fish",b="rare fish",r="relic")[m[2]]}' if m else 'fishing, feast, seed or crop'),id=k)
H=re.findall(r"'(\w+)'",re.search(r"^NAMES=\[(.*?)\]",open('tools/gear/pack.py').read(),re.M)[1])
copy(A+'sprites/hats.png','06-items/worn/hats-on-heads-sheet.png','Hats drawn to be worn by the 32 px heroes; tile row 16 = the brow, magenta = opening of a hood',frames=grid(32,28,columns=H,rows=re.findall(r"^  (\w+): \{ cx2",open('src/graphics/headAtlas.ts').read(),re.M)))

# 07 maps --------------------------------------------------------------------------------------------------
ZONE=['cookie-meadow','snow-peak','crystal-cavern','frost-rift','ice-citadel']+[slug(n) for n in N['realms'][:5]]
for z in range(1,11):
    f=f'{A}maps/scene-{z}.webp';im=sheet(f);d=f'07-maps/zone-{z:02d}-{ZONE[z-1]}/'
    copy(f,d+'props-sheet.webp',f'Zone {z} props: 16 pieces of 64 px (2 rows), then 14 columns x 4 variants of 32 px from y 128 (columns 0-5 solid, 6-11 walkable, 12-13 floating), then 96 px landmarks from y 256',False)
    for i in range(16):save(cell(im,i%8,i//8,64),f'{d}prop-{i:02d}.png',f,f'Zone {z} prop {i}, stands on its bottom edge',z in(1,4,6,7,9))
    if os.path.exists(f'{A}maps/poi-{z}.webp'):copy(f'{A}maps/poi-{z}.webp',d+'sites-sheet.webp',f'Zone {z} animated sites, one row each',frames=grid(96,meaning='8 frames, 6 per second, feet on row 94'))
EV=re.findall(r"(\w+): \d+",re.search(r"const EVENTS.*?= \{(.*?)\};",open('src/explore/poiArt.ts').read(),re.S)[1]);im=sheet(A+'maps/events.webp')
copy(A+'maps/events.webp','07-maps/encounters/all-encounters-sheet.webp','Encounters, one row each',False,frames=grid(96,rows=EV,meaning='8 frames, 6 per second, feet on row 94'))
copy(A+'maps/events-ash.webp','07-maps/encounters/all-encounters-lava-sheet.webp','The same encounters in soot for the lava zone',False,frames=grid(96,rows=EV))
for r,k in enumerate(EV):save(cell(im,0,r,96),f'07-maps/encounters/{k}.png',A+'maps/events.webp',f'Encounter {k}: first frame')
for f,n,t,fr in [('chests','chests','One chest per zone (rows)',grid(48,meaning='0 shut ... 5 open, 6 empty')),('doors','boss-gates','Locked gates of zones 1-10',grid(96,meaning='row 0 gate fronts, row 1 door leaves, row 2 props, row 3 the yeti keeper (8 frames)')),
  ('court-kit','boss-room-furniture','Furniture of the boss rooms',grid(64,meaning='rows 0-2 single pieces, rows 3-5 two animated pieces of 8 frames each; feet on row 62')),('court','boss-room-centrepieces','Thrones and big centrepieces',grid(128)),('regalia','boss-room-regalia','Thrones, table, globe, clock, harp',grid(80)),
  ('boss-events','boss-room-stories','Story object in each boss room, one row per zone',grid(96,meaning='8 frames')),('hoard','chained-hoard','Chained chest',grid(64,meaning='chained, glowing, open, empty')),('puzzle_sites','puzzle-buildings','Puzzle buildings and a treasure chest',grid(56)),
  ('candy','candy-buildings','Candy houses and sweets',grid(96)),('magma','magma-buildings','Volcano, forge, mine, bridge',grid(96)),('ore','mine-props','Mine cart, crates, well',grid(80)),('falls','lava-falls','Lava fall frames',None)]:
    copy(f'{A}maps/{f}.webp',f'07-maps/shared/{n}.webp',t,**({'frames':fr} if fr else {}))
copy(A+'maps/camp_bg.png','07-maps/shared/village.png','The village from above (background picture)')

copy(A+'maps/pools.webp','07-maps/shared/magic-pools-sheet.webp','Magic pools to fish in, one per zone',frames=grid(64,meaning='columns = zones 1-10'))
F=A+'farm/'
for v,n in (('','winter'),('-spring','spring'),('-summer','summer'),('-autumn','autumn')):
    copy(F+f'land{v}.webp',f'07-maps/farm/land-{n}.webp',f'The farm ground in {n}')
    copy(F+f'build{v}.webp',f'07-maps/farm/buildings-{n}.webp',f'Farm buildings in {n}',frames=grid(64,meaning='feet on row 62'))
    copy(F+f'decor{v}.webp',f'07-maps/farm/decorations-{n}.webp',f'Farm decorations in {n}',frames=grid(64,meaning='10 per row: '+', '.join(N['decor'])))
copy(F+'farm.webp','07-maps/farm/crops-sheet.webp','Crops in four stages and giant crops')
copy(F+'wild.webp','07-maps/farm/forest-sheet.webp','Trees, rocks, logs and brambles; rows = seasons')
copy(F+'tufts.webp','07-maps/farm/ground-plants-sheet.webp','Soft ground plants; rows = spring, autumn, winter, summer',frames=grid(32))

# 08 effects -----------------------------------------------------------------------------------------------
E8='08-effects/'
ABOUT={'hits':'Impacts by kind of damage','boss_fx':'Enemy weapons, waves and thrown things (p_ = projectile)','buff_fx':'Buffs, heals, guards and light spells','vanguard_earth':'Stone, gold and amethyst of the Vanguard','frost_storm':'Ice lance, blizzard and northern lights of the Ice Mage','vanguard_ult':'Giant shield, floor seal and rocks'}
for a,t in N['atlas'].items():
    src=f'{A}vfx/{a}.webp';im=sheet(src);copy(src,f'{E8}{a.replace("_","-")}/atlas.webp',ABOUT[a]+': packed atlas; the strips beside it are the same frames in equal cells',False)
    for k,fr in t.items():
        fr=[(f+[0,0])[:6] for f in fr];real=[f for f in fr if f[2]>0 and f[3]>0]
        x0,y0=min(f[4] for f in real),min(f[5] for f in real);w,h=max(f[4]+f[2] for f in real)-x0,max(f[5]+f[3] for f in real)-y0
        while fr and fr[-1][2]*fr[-1][3]==0:fr.pop()
        o=Image.new('RGBA',(w*len(fr),h))
        for i,f in enumerate(fr):
            if f[2]*f[3]:o.paste(im.crop((f[0],f[1],f[0]+f[2],f[1]+f[3])),(i*w+f[4]-x0,f[5]-y0))
        save(o,f'{E8}{a.replace("_","-")}/{k}.png',src,f'{k}: {len(fr)} frame'+('s' if len(fr)>1 else ''),len(fr)>3,frames=grid(w,h,count=len(fr),anchor=[-x0,-y0]))
V=A+'vfx/'
im=sheet(V+'class_fx.webp');copy(V+'class_fx.webp',E8+'classes/atlas.webp','Class effects, one row each',False,frames=grid(64))
for r,(k,t) in enumerate([('frost-crescent','Winter Reaper: reaping crescent'),('falling-scythe','Winter Reaper: scythe'),('skull-mark','skull mark'),('chain','violet chain'),('trap','Archer: snare trap'),('arrow-rain','Archer: arrows from the sky'),('star-burst','Archer: burst of light'),('whirlwind','Archer: twisting shot'),('crimson-claw','enemy claw marks'),('ice-lotus','Ice Mage: deep freeze'),('violet-fire','Winter Reaper: soul fire'),('golden-eagle','Archer: eagle spirit'),('arrow','one still arrow')]):
    n=1 if k=='arrow' else 9;save(im.crop((0,r*64,64*n,r*64+64)),f'{E8}classes/{k}.png',V+'class_fx.webp',t,frames=grid(64,count=n))
for f,d,w,h,t in [('striker_ult','striker-stag-and-cross',64,64,'row 0 golden stag at a gallop, row 1 cross burst'),('frost_ult','ice-clock',64,64,'row 0 ice clock then it shatters, row 1 crystals then they melt'),('archer_ult','rune-gate',64,64,'row 0 rune gate, row 1 giant arrow, row 2 star burst'),('reaper_ult','winter-reaper-spirit',96,96,'row 0 idle, row 1 swing (lands on frame 4), row 2 dissolve')]:
    copy(f'{V}{f}.webp',f'{E8}ultimates/{d}.webp','Ultimate: '+t,frames=grid(w,h,meaning=t))
for f,w,h,t in [('ice_spike',32,32,'spike sprouts, rises, bursts, shatters'),('ice_freeze',32,32,'crystal that traps a target'),('ice_bolt',32,32,'ice ball: swirl, ball, flight, shatter'),('ice_block',32,32,'ice round a block'),('ice_rim',32,32,'thin ice rim'),('stone_coat',32,32,'stone shell on a block: rim, whole, cracks, molten gold, bursts'),('snowflake',32,32,'falling flake'),('flurry_slash',64,64,'golden X slashes'),('star_bolt',64,54,'star orb: sparkles, orb, flight, burst, ring, dust'),('shield_slam',32,32,'wind rings and star burst'),('warm_milk',72,128,'mug tilts, pours, splash with hearts')]:
    copy(f'{V}{f}.png',f'{E8}drawn-by-owner/{f.replace("_","-")}.png','Effect: '+t,frames=grid(w,h,meaning=t))
for f,w,h,t in [('blizzard',32,32,'cloud, hail, splash'),('glacier_spikes',32,32,'glacier armour'),('ward_ring',32,32,'magic ring'),('bulwark',32,32,'water pillar; row 0 behind the body, row 1 in front'),('battle_rest',64,68,'healing wreath'),('adrenaline',64,64,'red flame'),('wind_veil',64,64,'wind vortex'),('smite',64,72,'pillar of light'),('judgement',64,80,'lance of light'),('holy_light',64,88,'ring and wings'),('earthsplit',64,64,'rock pillars'),('ground_pound',96,72,'crater and rock burst')]:
    copy(f'{V}{f}.png',f'{E8}drawn-by-owner/older/{f.replace("_","-")}.png','Effect no longer used by the game: '+t,frames=grid(w,h,meaning=t))

# 09 interface, 10 board skins, 11 backgrounds -------------------------------------------------------------
im=sheet(A+'ui/icons.webp')
for i,k in enumerate(['cabin','shop','forge','tavern','world-gate','bag','gear','duel','quest','coins','gem','hook','trophy','heart','shield','rune']):save(cell(im,i,0,32),f'09-interface/icons/{k}.png',A+'ui/icons.webp','Menu icon '+k)
for f in sorted(os.listdir(A+'ui')):
    if f=='icons.webp':continue
    n=f.replace('_','-');g='rooms' if f.startswith('room_') else 'pieces'
    copy(A+'ui/'+f,f'09-interface/{g}/{n}','Painted room behind a menu (stretched)' if g=='rooms' else 'Interface piece (frames, buttons and plates are 9-slice: keep the corners, stretch the middle)')
copy(A+'title/logo.png','09-interface/logo.png','Game logo');copy(A+'icon.png','09-interface/app-icon.png','App icon')
for b,name in N['boards']:
    f=A+'boards/'+('ice' if b=='classic' else b)+'.webp';copy(f,f'10-board-skins/{slug(name)}.webp',f'Board skin {name}: '+('one picture behind the board' if b=='classic' else 'left half = figure that hugs the left edge, right half = right edge, both stand on the bottom row'))
copy(A+'boards/cats_moves.webp','10-board-skins/kitten-christmas-films.webp','Looping parts of Kitten Christmas; windows and timing in src/graphics/boardMoves.ts',False)
ROW=['cookie-village','snow-peak','crystal-cavern','frost-rift','ice-citadel','magma-hollow','candy-cottage','starless-deep','clockwork-yard','aurora-shrine']
k=0
for r in range(8):
    f=f'{A}scenes/row{r}.webp';im=Image.open(f).convert('RGB');n=3 if r<5 else 2;w=im.width//n
    for c in range(n):
        name=f'battle-{k:02d}'+('-'+ROW[k] if k<10 else '-'+['hero-lodge','druid-gate','gingerbread-castle','ice-colosseum','nutcracker-palace','snow-queen-throne','krampus-throne','treasure-hall','world-tree','plush-friends','dragon-forge'][k-10]);k+=1
        save(im.crop((c*w+3,3,c*w+w-3,im.height-3)),f'11-backgrounds/{name}.png',f,'Battle background')
for f,t in [('far','sky, castle and mountains'),('wood2','far forest'),('wood1','near forest'),('near','village and lake')]:copy(f'{A}title/{f}.webp',f'11-backgrounds/title-layers/{f}.webp','Title screen parallax layer: '+t)
copy(A+'winter/tower.webp','11-backgrounds/frost-tower.webp','The Frost Tower at night')
for f in ['raid','news','xmas','cats']:copy(f'{A}news/{f}.webp',f'11-backgrounds/news-{f}.webp','News banner picture')
for i in (1,2,3):copy(f'{A}story/intro_{i}.jpg',f'11-backgrounds/story-intro-{i}.jpg','Opening story picture')

# 12 music, 13 sounds --------------------------------------------------------------------------------------
LOOP={int(z):[float(a),float(b)] for z,a,b in re.findall(r'(\d): \[([\d.]+), ([\d.]+)\]',re.search(r'const LOOP_POINTS.*?\};',open('src/audio/zoneAudio.ts').read(),re.S)[0])}
MUS={'bgm_intro':'title','bgm_story':'story','bgm_town':'village','bgm_victory':'victory','battle_normal':'battle-calm','battle_1':'battle-climax','boss_1':'boss','boss_2':'near-death','main_1':'unused-main','magic_1':'unused-battle'}
for f,n in MUS.items():copy(f'public/audio/{f}.mp3',f'12-music/{n}.mp3','Music: '+n.replace('-',' '))
for z in range(1,6):
    copy(f'public/audio/explore_zone{z}.mp3',f'12-music/explore-zone-{z}-{ZONE[z-1]}.mp3',f'Exploration music, zone {z}',loop_seconds=LOOP[z]);copy(f'public/audio/amb_zone{z}.mp3',f'12-music/ambience-zone-{z}-{ZONE[z-1]}.mp3',f'Ambience, zone {z} (loops whole)')
GROUP={'farm':'farm','atk':'attacks','skill':'skills','boss':'enemies','cry':'unit-cries','fx':'effects','land':'block-landings','splat':'effects','ui':'interface'}
for f in sorted(os.listdir('public/audio/sfx')):
    p=f[:-4].split('_',1)
    with wave.open('public/audio/sfx/'+f) as w:sec=round(w.getnframes()/w.getframerate(),2)
    copy('public/audio/sfx/'+f,f'13-sounds/{GROUP[p[0]]}/{f.replace("_","-")}',f'Sound: {" ".join(p).replace("_"," ")}',seconds=sec)

# previews, index ------------------------------------------------------------------------------------------
font=ImageFont.truetype(os.path.join('/usr/share/fonts/truetype/dejavu','DejaVuSans.ttf'),11)
for d,files in SHOW.items():
    WID,x,y,row=1400,8,8,0;put=[]
    for f in files:
        im=Image.open(LIB+f).convert('RGBA');big=max(im.size)
        if big<=48:im=im.resize((im.width*2,im.height*2),0)
        elif im.width>690 or im.height>190:
            k=min(690/im.width,190/im.height);im=im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.LANCZOS)
        t='/'.join(f.split('/')[1:]);w=max(im.width,int(font.getlength(t)))
        if x+w>WID-8:x=8;y+=row+22;row=0
        put.append((im,x,y,t));x+=w+12;row=max(row,im.height)
    o=Image.new('RGBA',(WID,y+row+24),(74,92,122,255));dr=ImageDraw.Draw(o)
    for im,x,y,t in put:o.alpha_composite(im,(x,y));dr.text((x,y+im.height+3),t,(235,240,250),font=font)
    o.convert('P',palette=Image.ADAPTIVE,colors=256).save(f'{LIB}{d}/_preview.png',optimize=True)
files=[e['file'] for e in INDEX];dup={f for f in files if files.count(f)>1};assert not dup,dup
RAW='https://raw.githubusercontent.com/tarvin333-blip/reindeer/main/asset-library/'
json.dump({'base_url':RAW,'about':'file = path inside this folder, source = the file the game loads, size = [width, height] in pixels, frames.cell = size of one frame, frames.anchor = the point of impact inside a frame','count':len(INDEX),'assets':INDEX},open(LIB+'index.json','w'),ensure_ascii=False,indent=1)
shutil.copyfile(HERE+'/README.md',LIB+'README.md');shutil.copyfile(HERE+'/STYLE.md',LIB+'STYLE.md')
from collections import Counter
print(len(INDEX),'files',dict(Counter(f.split('/')[0] for f in files)))
if '--zip' in sys.argv:
    out=sys.argv[sys.argv.index('--zip')+1];os.makedirs(out,exist_ok=True)
    for d in sorted(os.listdir(LIB)):
        if os.path.isdir(LIB+d):shutil.make_archive(os.path.join(out,d),'zip',LIB,d)
