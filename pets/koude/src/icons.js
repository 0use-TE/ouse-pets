'use strict';
// Small pixel tiles for the controls. All tiles share the same 16×16 grid.
const tiles = {
  note:[
    '................','.##############.','.#yyyyyyyyyyyy#.','.#ybbbbbbbbbby#.',
    '.#yyyyyyyyyyyy#.','.#ybbbbbbbbyyy#.','.#yyyyyyyyyyyy#.','.#ybbbbbbbbbby#.','.#yyyyyyyyyyyy#.',
    '.#ybbbbbyyyyyy#.','.#yyyyyyyy#####.','.#yyyyyyyy#oo#..','.#yyyyyyyy#o#...','.#yyyyyyyy##....',
    '.##########.....','................'
  ],
  album:[
    '................','.##############.','.#wwwwwwwwwwww#.','.#wllllllllllw#.','.#wlllllllyylw#.',
    '.#wlllllllyylw#.','.#wlllgllllllw#.','.#wllggglggllw#.','.#wlggggghgglw#.','.#wgggghhhgggw#.',
    '.#wggghhhhhggw#.','.#whhhhhhhhhhw#.','.#wwwwwwwwwwww#.','.#wwwwwwwwwwww#.','.##############.','................'
  ],
  shop:[
    '...##########...','..#rrwwrrwwrr#..','..#rrwwrrwwrr#..','.#rrrwwrrwwrrr#.','.#rrwwrrrrwwrr#.',
    '#rrrwwrrrrwwrrr#','#dddffddddffddd#','################','..#ffffffffff#..','..######f###f#..',
    '..#lwll#f#l#f#..','..#llwl#f#l#f#..','..######f#b#f#..','..#ffffff#b#f#..','.##############.','................'
  ],
  file:[
    '..#########.....','..#wwwwwww##....','..#wwwwwww#f#...','..#wwwwwww#ff#..','..#wwwwwww####..',
    '..#wwwwwwwwww#..','..#wbbbbbbbbw#..','..#wwwwwwwwww#..','..#wbbbbbbbbw#..','..#wwwwwwwwww#..',
    '..#wbbbbbbbbw#..','..#wwwwwwwwww#..','..#wbbbbbwwww#..','..#wwwwwwwwww#..','..#wwwwwwwwww#..','..############..'
  ],
  egg:[
    '......####......','.....#wwww#.....','....#wwwwww#....','...#wwwwwwww#...','...#wwwwwwww#...',
    '..#wwwwwwwwww#..','..#wwyyyyyyww#..','..#wyyyyyyyyw#..','..#wyywwyyyow#..',
    '..#wyyyyyyyow#..','..#wyyyyyyoow#..','..#wwyoooowwf#..','...#wwwwwwwf#...','....#ffffff#....','.....######.....'
  ],
  worm:[
    '..........####..','.........#ffoo#.','........#foobbo#','........#oo#oo##','........#bo####.',
    '........#oob#...','........#foo#...','..###...#boo#...','.#fo#..#foob#...','.#oo###foob#....',
    '.#bofbbboob#....','..#ooboobb#.....','...##bbb##......','.....###........'
  ],
  blueberry:[
    '....###....####.','....#hg####ggh#.','.....#hg#gggh#..','...####bhhh##...',
    '..#luuu###b###..','.#lwwuvv#uluuv#.','.#luuviv#lwuvv#.','.#uuvvv###uvvi#.',
    '..#uvv#llv#vi#..','...###lwwuv##...','..#lu#luuuvv#...','.#lwuv#uvviv#...',
    '.#uuvvi#vvi#....','..#vvi#i###.....','...###..........'
  ],
  chicken:[
    '....######......','..##ffffff##....','.#fyyoooosoo#...','.#ywoooobsoob#..',
    '#fyoooobsosob#..','#fooobssosssb#..','#sosbsoossbb#...','#bossoossbbb#...',
    '.#bssssbbb##....','.#bbbbbbb#f##...','..#######.#ww#..','..........#ww###',
    '...........#www#','..........#fwww#','..........#ww##.','...........##...'
  ],
  pumpkin:[
    '...........###..','..........#gg#..','......####gh#...','....##wwwhh##...',
    '..##wwppwwgg##..','.#wggwpwwwggyw#.','.#hghwwyywwwfw#.','##fffffwwfffff##',
    '#yyooooooooooyy#','#oyyoyyyyoyyooo#','#fysoyyyyooyosb#','#oysooyyysoyssb#',
    '.#osooyyosbssb#.','.#sssboosbsssb#.','..###bsssb###...','.....#####......'
  ],
  heart: [
    '..####....####..','.#pppp#..#pppp#.', '#pwwppp##pppppp#',
    '#pwpppppppppppr#','#pppppppppppppr#','#pppppppppppprr#',
    '.#pppppppppprr#.','..#pppppppprr#..','...#pppppprr#...','....#pppprr#....',
    '.....#pprr#.....','......#rr#......','.......##.......'
  ],
  apple: [
    '........##......','...####.##......','...#ggg#b#......','....#gg#b###....',
    '..####bb#rrr##..','.#ppprrppppppr#.','#pwwppppppppprr#','#pwpppppppppprr#',
    '#ppppppppppprrr#','#ppppppppppprrr#','#pppppppppprrrd#','.#pppppppprrrd#.',
    '.#rppppprrrrdd#.','..#rrrrrrrrdd#..','...#ddd##ddd#...','....###..###....'
  ],
  hand: [
    '......##........','.....#ff###.....','.....#fw#ff###..','..##.#ff#ff#ff#.','.#fw##ff#ff#ff#.',
    '.#ff##ff#ff#ff#.','..#ff#ff#ff#ff#.','..#fffffffffff#.','.#fffffffffffs#.',
    '.#fffsfffffffs#.','..#fffsfffffs#..','...#fffffffs#...','....#ssssss#....',
    '....########....','....#lllllu#....','....########....'
  ],
  steps: [
    '.........##.##..','........#cc#cc#.','........#cc#cc#.','.......#.##.##.#','.......#c#cc#cc#','........##cc###.',
    '...##...#cccc#..','..#cc###cccccc#.','..#cc#c##cccc#..','##.##.##.####...',
    '#c#cc#cc#.......','.##cc###........','.#cccc#.........','#cccccc#........',
    '.#cccc#.........','..####..........'
  ],
  leaf: [
    '.............##.','.........####g#.','.......##ggggg#.','.....##ggggggg#.','....#gggggyggg#.','...#gggggygggh#.',
    '..#gggggyggggh#.','..#ggggyggggh#..','..#gggygggghh#..','..#ggygggghh#...','..#gygggghh#....',
    '...#yhhhh##.....','..#b#####.......','.#b#............','.##.............'
  ],
  flat: [
    '....##.##.##....','..##ff#ff#ff##..','.#ffbffbbffbff#.','.#bfffwffwfffb#.',
    '#ffbbffffffbbff#','#fbssbffffbssbf#','#ffbbffffffbbff#','#wffwffffffwffw#',
    '#fffw##ff##wfff#','.#ssfff##fffss#.', '#fssfww##wwfssf#','.##############.'
  ],
  sleep: [
    '........#######.','........#lllll#.','........####lu#.','..........#lu#..','...####..#lu#...','...#ll#.#lu####.',
    '...##u#.#llluu#.','...#u##.#######.','...#ll#.........','...####.........',
    '#######.........','#llllu#.........','###lu#..........','.#lu###.........','#llluu#.........','#######.........'
  ],
  moon: [
    '.....#####......','...##yyy#.......','..#yyww#.....#..','.#yywwy#....#y#.',
    '.#ywwy#....#yyy#','#yywyy#.....#y#.','#yyyyy#......#..','#yyyyyy#........',
    '#yyyyyyo#.......','#yyyyyyyo##...##','.#yyyyyyyoo###o#','.#oyyyyyyyyyyyo#',
    '..#oyyyyyyyyoo#.','...##ooooooo##..','.....#######....'
  ],
  sun: [
    '.......##.......','..##...##...##..','..##........##..','......####......',
    '....##yyyy##....','....#ywwyyy#....','...#yywyyyyy#...','##.#yyyyyyyo#.##',
    '##.#yyyyyyyo#.##','...#yyyyyyoo#...','....#yyyyoo#....','....##oooo##....',
    '......####......','..##........##..','..##...##...##..','.......##.......'
  ],
  expand: ['######....######','######....######','##............##','##............##','##............##','##............##','................','................','................','................','##............##','##............##','##............##','##............##','######....######','######....######'],
  help: ['....######....','..##########..','.###......###.','.###......###.','..........###.','.........###..','.......####...','.....####.....','.....###......','.....###......','..............','.....###......','.....###......']
};
const colors = {'#':'#462831', p:'#ff6969',r:'#e73949',d:'#af303b', w:'#fffce8', y:'#ffdd58', o:'#fd9a36', b:'#9b5735', c:'#a55e3c', f:'#ffdaa1',s:'#f09c6e',g:'#9adb4b',h:'#54943e',l:'#8ccffe',u:'#548ad9',v:'#5254ad',i:'#353470'};
function icon(name) {
  const tile = tiles[name==='empty'?'heart':name];
  let body='';
  if(tile) {
    const offsetX=Math.floor((16-tile[0].length)/2),offsetY=Math.floor((16-tile.length)/2);
    const paths={};
    tile.forEach((row,y)=>[...row].forEach((c,x)=>{
      if(c==='.')return;
      const fill=name==='empty'?(c==='#'?'#946443':'#ddb789'):colors[c];
      paths[fill]=(paths[fill]||'')+'M'+(x+offsetX)+' '+(y+offsetY)+'h1v1h-1Z';
    }));
    for(const [fill,d] of Object.entries(paths)) body+='<path fill="'+fill+'" d="'+d+'"/>';
  } else if(name==='mute'||name==='sound') {
    body='<path fill="#462831" d="M0 5h3l5-4h1v14H8l-5-4H0Z"/><path fill="#f5ac51" d="M1 6h3l3-3v10l-3-3H1Z"/>'+
      (name==='mute'?'<path stroke="#c03c37" stroke-width="2" d="M11 6l4 4m0-4l-4 4"/>':'<path fill="none" stroke="#462831" stroke-width="1.6" d="M11 5l1 2v2l-1 2m2-8 2 3v4l-2 3"/>');
  } else if(name==='shrink') body='<path stroke="#462831" stroke-width="2" fill="none" d="M0 5h5V0m6 0v5h5M0 11h5v5m6 0v-5h5"/>';
  return '<svg aria-hidden="true" viewBox="0 0 16 16" shape-rendering="crispEdges">'+body+'</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));

window.koudeFrames={
  idle:[53,17,405,310,433],pat:[522,17,406,311,433],eat:[990,15,404,312,433],
  sniff:[96,367,302,299,352],flat:[518,412,401,256,445],sleep:[1011,394,378,274,396],
  walk:[53,752,430,271,455],ball:[551,735,353,304,345],front:[1019,740,340,285,366]
};
