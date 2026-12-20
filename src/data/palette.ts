export const PAL: Record<string, string> = {
  K: '#5a4c69', M: '#8c7e96', W: '#fbf8f2', C: '#efe8dc', D: '#786787',
  R: '#e07b67', RL: '#f2b1a2', RD: '#b55443',
  G: '#72b38e', GL: '#b5dcc4', GD: '#4d8565',
  Y: '#e6c67e', YL: '#faecc2', YD: '#ba954a',
  B: '#7ea8cc', BL: '#c2dff2', BD: '#50799c',
  L: '#b09ac7', LL: '#d8cae8', LD: '#7e6699',
  S: '#f4d9c6', SD: '#dcb69e', BR: '#a47d63', BRD: '#7d5b45'
};

export const K = PAL.K;

export const HAIR_COLORS = ['#8f6a56', '#e6c67e', '#584c66', '#d88388', '#8bb3ce', '#f8f4ec'];
export const TRIM_COLORS = ['#e6c67e', '#f8f4ec', '#edb2b6', '#b5d6c3', '#bdd9eb', '#d3c4e3'];

// Lineless shaded 12x12 icons (uses highlight/mid/shadow instead of black 1px outlines)
export const ICONS_12: Record<string, string[]> = {
  sword: ['.........WW.','........WWB.','.......WWB..','......WWB...','.....WWB....','..YYWWB.....','.YLWWB......','..YYD.......','.BRY........','BRB.........','BRD.........','............'],
  shield:['..YYYYYYYY..','.YLBBBBBBYD.','.YLBWWWWBYD.','.YLBWWWWBYD.','.YLBBLBLBYD.','.YLBBBBBBYD.','..YDBBBBYD..','..YDBBBBYD..','...YDBBYD...','....YDYD....','.....YD.....','............'],
  hammer:['..LLLLLLLL..','.WLLLLLLLLD.','.WLLYYYYLLD.','.WLLLLLLLLD.','..LDDDDDDD..','.....BR.....','.....BR.....','.....BR.....','.....BR.....','.....BR.....','....BRD.....','............'],
  deer:  ['.Y.B....B.Y.','.BRB....BRB.','..BRRRRRBR..','..BRRRRRBR..','.BRKBRBRKBR.','.BRRRRRRRBR.','..BRRLRLBR..','...BRRRBR...','....BRDB....','............','............','............'],
  hero:  ['...YYYYYY...','..YLSSSSYD..','..YSSKKSYD..','..YSSSSSYD..','...SDSSSD...','..RRRRRRRR..','.RLRRRRRRRD.','.RLRRYYRRRD.','..RDRRRRDR..','..MM....MM..','............','............'],
  coin:  ['...YYYYYY...','..YLYYYYYD..','.YLYWWWWYYD.','.YLYWYYWYYD.','.YLYWYYWYYD.','.YLYYYYYYYD.','..YDYYYYYD..','...YDYDYD...','............','............','............','............'],
  gem:   ['....BBBB....','...BLWWBB...','..BLWWWWBB..','.BLWWWWBBBB.','.BBBBBBBBBD.','..BBBBBDBD..','...BBBDBD...','....BBBD....','.....BD.....','............','............','............'],
  heart: ['............','.RRR....RRR.','RLWWR..RRRRD','RLWWRRRRRRRD','RLRRRRRRRRRD','RRRRRRRRRRRD','.RRRRRRRRRD.','..RRRRRRRD..','...RRRRRD...','....RRRD....','.....RD.....','............'],
  bolt:  ['.....YYYY...','....YLYY....','...YLYY.....','..YLYYYYDD..','.YLYYYYYYYD.','....YYYYYD..','...YYYYD....','..YYYYD.....','.YYYYD......','.YDDD.......','............','............'],
  star:  ['.....YY.....','....YLYY....','....YLYY....','.YYYLYYYYDD.','YLYYYYYYYYYD','.YYYYYYYYYD.','..YYYYYYYD..','..YYD..YYD..','.YYD....YYD.','.YD......YD.','............','............'],
  star_empty:['.....CC.....','....WCCC....','....WCCC....','.CCWCCCCCMM.','WCCCCCCCCCCM','.CCCCCCCCCM.','..CCCCCCCM..','..CCM..CCM..','.CCM....CCM.','.CM......CM.','............','............'],
  snow:  ['.....BB.....','..B..WW..B..','...BLWWBB...','.BBLWWWWBBD.','..BLWWWWBD..','BBWWWWWWWWBD','..BLWWWWBD..','.BBLWWWWBBD.','...BLWWBD...','..B..BD..B..','.....BD.....','............'],
  sound_on:['.....BB.....','....BLBB..Y.','...BLBBB...Y','.BBLBBBB.Y.Y','BLBBBBBB.Y.Y','BLBBBBBB.Y.Y','.BBLBBBB.Y.Y','...BLBBB...Y','....BLBB..Y.','.....BD.....','............','............'],
  sound_off:['.....MM.....','....CMMM....','...CMMMM.R.R','.CCMMMMM..R.','CMMMMMMM.R.R','CMMMMMMM....','.CCMMMMM....','...CMMMM....','....CMMM....','.....MM.....','............','............'],
  play:  ['...GG.......','...GLG......','...GLGG.....','...GLGGG....','...GLGGGG...','...GLGGGGG..','...GLGGGGD..','...GLGGGD...','...GLGGD....','...GLGD.....','...GD.......','............'],
  back:  ['.......GG...','......GLG...','.....GLGG...','....GLGGG...','...GLGGGG...','..GLGGGGG...','...GDGGGG...','....GDGGG...','.....GDGG...','......GDG...','.......GD...','............'],
  check: ['............','.........GG.','........GLGD','.......GLGGD','.GG...GLGGD.','GLGD.GLGGD..','.GGGGGGGD...','..GGGGGD....','...GGGD.....','....GD......','............','............'],
  skull: ['...WWWWWW...','..WWWWWWWW..','.WWWWWWWWCC.','.WWKWWKWWCC.','.WWWWWWWWCC.','..WWCCWWCC..','...WWWWCC...','...WCWCWC...','....CCCC....','............','............','............'],
  crown: ['............','.YY..YY..YY.','YLYYYLYYYLYD','YLYYYYYYYYYD','YLYYRYYRYYYD','YLYYYYYYYYYD','.YDDDDDDDDD.','............','............','............','............','............'],
  sparkles:['.....YY.....','....YLYY....','...YLYYYY...','.YYLYWWYYYD.','YLYYWWWWYYYD','.YYYYWWYYYD.','...YYYYYYD..','....YYYYD...','.....YYD....','............','............','............'],
  craft: ['..BBBBBBBB..','.BLWWWWBBBD.','.BLBBBBBBBD.','..BDDDDDDD..','....BDBD....','...BBDBBD...','..BBBBBDBD..','.BDDDDDDDDD.','............','............','............','............'],
  potion:['....YYYY....','....YDYD....','...WWWWCC...','..WWWWWWCC..','.WWGLGGGGCC.','.WGLGGGGGCC.','.WGGGGGGGCC.','..GGGGGGGD..','...GDDDDD...','............','............','............'],
  supply_pack: ['....YYYY....', '...YLYYD....', '..GGGGGGGG..', '.GCGGGGGGD..', '.GCGGGGGGD..', '.GYYYYYYGD..', '.GYWYYWYDGD.', '.GYYYYYYGD..', '.GGGGGGGGD..', '.GDDDDDDDD..', '..DD....DD..', '............'],
  glacier_potion: ['....YYYY....', '....YDYD....', '....WWCC....', '...WWWWCC...', '..WWWWWWCC..', '.WBBBBBBBCC.', '.WBCBWBBBDC.', '.WBWWWWBBDC.', '.WBBWBBBBDC.', '..BBBDDDDD..', '...DDDDDD...', '............'],
  boss_pack: ['...YYYYYY...', '..YLYYYYYD..', '.YLYYYYYYYD.', 'YYBBBBBBBBYD', 'YLBWWWWBBBYD', 'YLBBWWBBBBYD', 'YLBBWWBBBBYD', 'YLBBBBBBBBYD', 'YYDDDDDDDDYD', '.YDDDDDDDDD.', '............', '............'],
  royal_feast: ['......W.....', '...W..W.....', '....W..W....', '..YYYYYYYY..', '.YLYYYYYYYD.', 'YLYRRRRRYYYD', 'YLYRWRWRYYYD', 'YLYRRRRRYYYD', '.YLYYYYYYYD.', '..YDDDDDDD..', '...DDDDDD...', '............'],
  smith_pack: ['.....BB.....', '....BWWB....', '...BWWBBD...', '..BWWBBBBD..', '..BBBDDBBD..', '.DYYYYYYYYD.', 'DYLYYYYYYYDD', 'DYYBBBBBYYDD', 'DYYBBBBBYYDD', 'DYDDDDDDDDDD', '.DDDDDDDDDD.', '............'],
  replay:['...BBBBBB...','.BLBBBBBBBD.','BLBD....BBBD','BLD......BBD','BLD....BBBBD','BLD.....BBBD','BLBD....BBBD','.BDBBBBBBBD.','...BDDDDD...','............','............','............']
};
