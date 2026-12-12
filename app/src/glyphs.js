/* Letter shapes, words and spoken lines: copied from the web app's index.html (same data, same rules).
   Units: top line y=0, dashed midline y=50, baseline y=100, descender y=145. */
const L=(...pts)=>({t:'L',pts});
const A=(cx,cy,rx,ry,a0,a1)=>({t:'A',cx,cy,rx,ry,a0,a1});
const C=(p0,p1,p2,p3)=>({t:'C',p:[p0,p1,p2,p3]});
const D=(x,y)=>({dot:true,x,y});

const GLYPHS={
  // ---- capitals
  A:[[L([40,0],[0,100])],[L([40,0],[80,100])],[L([16,62],[64,62])]],
  B:[[L([0,0],[0,100])],[L([0,0],[36,0]),A(36,25,25,25,-90,90),L([36,50],[0,50],[40,50]),A(40,75,27,25,-90,90),L([40,100],[0,100])]],
  C:[[A(46,50,46,50,-40,-320)]],
  D:[[L([0,0],[0,100])],[L([0,0],[24,0]),A(24,50,46,50,-90,90),L([24,100],[0,100])]],
  E:[[L([0,0],[0,100])],[L([0,0],[58,0])],[L([0,50],[48,50])],[L([0,100],[58,100])]],
  F:[[L([0,0],[0,100])],[L([0,0],[58,0])],[L([0,50],[48,50])]],
  G:[[A(48,50,48,50,-40,-360),L([96,50],[60,50])]],
  H:[[L([0,0],[0,100])],[L([70,0],[70,100])],[L([0,50],[70,50])]],
  I:[[L([30,0],[30,100])],[L([0,0],[60,0])],[L([0,100],[60,100])]],
  J:[[L([52,0],[52,72]),A(26,72,26,27,0,175)]],
  K:[[L([0,0],[0,100])],[L([62,0],[0,56],[64,100])]],
  L:[[L([0,0],[0,100],[58,100])]],
  M:[[L([0,0],[0,100])],[L([0,0],[42,100],[84,0],[84,100])]],
  N:[[L([0,0],[0,100])],[L([0,0],[70,100],[70,0])]],
  O:[[A(48,50,48,50,-90,-450)]],
  P:[[L([0,0],[0,100])],[L([0,0],[36,0]),A(36,25,26,25,-90,90),L([36,50],[0,50])]],
  Q:[[A(48,50,48,50,-90,-450)],[L([56,68],[94,106])]],
  R:[[L([0,0],[0,100])],[L([0,0],[36,0]),A(36,25,26,25,-90,90),L([36,50],[0,50],[62,100])]],
  S:[[A(34,25,32,25,-25,-270),A(34,75,34,25,-90,155)]],
  T:[[L([36,0],[36,100])],[L([0,0],[72,0])]],
  U:[[L([0,0],[0,64]),A(35,64,35,36,180,0),L([70,64],[70,0])]],
  V:[[L([0,0],[36,100],[72,0])]],
  W:[[L([0,0],[22,100],[46,0],[70,100],[92,0])]],
  X:[[L([0,0],[70,100])],[L([70,0],[0,100])]],
  Y:[[L([0,0],[36,50])],[L([72,0],[36,50],[36,100])]],
  Z:[[L([0,0],[64,0],[0,100],[64,100])]],
  // ---- small letters
  a:[[A(25,75,25,25,-30,-390)],[L([50,50],[50,100])]],
  b:[[L([0,0],[0,100])],[A(25,75,25,25,180,540)]],
  c:[[A(25,75,25,25,-40,-320)]],
  d:[[A(25,75,25,25,-30,-390)],[L([50,0],[50,100])]],
  e:[[L([0,75],[50,75]),A(25,75,25,25,0,-320)]],
  f:[[A(42,15,16,15,-20,-180),L([26,15],[26,100])],[L([8,50],[46,50])]],
  g:[[A(25,75,25,25,-30,-390)],[L([50,50],[50,122]),A(27,122,23,23,0,165)]],
  h:[[L([0,0],[0,100])],[A(23,73,23,23,180,360),L([46,73],[46,100])]],
  i:[[L([0,50],[0,100])],D(0,30)],
  j:[[L([30,50],[30,124]),A(10,124,20,21,0,170)],D(30,30)],
  k:[[L([0,0],[0,100])],[L([44,50],[0,78],[46,100])]],
  l:[[L([0,0],[0,100])]],
  m:[[L([0,50],[0,100])],[A(20,70,20,20,180,360),L([40,70],[40,100])],[A(60,70,20,20,180,360),L([80,70],[80,100])]],
  n:[[L([0,50],[0,100])],[A(23,73,23,23,180,360),L([46,73],[46,100])]],
  o:[[A(25,75,25,25,-90,-450)]],
  p:[[L([0,50],[0,145])],[A(25,75,25,25,180,540)]],
  q:[[A(25,75,25,25,-30,-390)],[L([50,50],[50,145])]],
  r:[[L([0,50],[0,100])],[A(23,73,23,23,180,310)]],
  s:[[A(22,62.5,20,12.5,-25,-270),A(22,87.5,22,12.5,-90,155)]],
  t:[[L([20,12],[20,100])],[L([0,50],[40,50])]],
  u:[[L([0,50],[0,77]),A(23,77,23,23,180,0),L([46,77],[46,50],[46,100])]],
  v:[[L([0,50],[25,100],[50,50])]],
  w:[[L([0,50],[17,100],[34,50],[51,100],[68,50])]],
  x:[[L([0,50],[48,100])],[L([48,50],[0,100])]],
  y:[[L([0,50],[28,100])],[L([50,50],[8,145])]],
  z:[[L([0,50],[45,50],[0,100],[45,100])]],
  // ---- numbers
  '0':[[A(30,50,30,50,-90,-450)]],
  '1':[[L([20,0],[20,100])]],
  '2':[[A(30,28,28,28,200,400),L([0,100],[62,100])]],
  '3':[[A(28,25,27,25,200,450),A(28,75,30,25,-90,160)]],
  '4':[[L([42,0],[0,66],[62,66])],[L([46,0],[46,100])]],
  '5':[[L([9,0],[9,49]),A(30,70,30,30,-135,150)],[L([9,0],[58,0])]],
  '6':[[C([50,2],[20,-2],[0,30],[0,70]),A(30,70,30,30,180,-175)]],
  '7':[[L([0,0],[60,0],[18,100])]],
  '8':[[A(30,25,24,25,-60,-270),A(30,75,28,25,-90,270),A(30,25,24,25,90,-60)]],
  '9':[[A(28,28,28,28,0,-360),L([56,28],[56,100])]],
};

const SETS={
  upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  lower:'abcdefghijklmnopqrstuvwxyz'.split(''),
  num:'0123456789'.split(''),
};
// [letter name (the capital itself: device voices read 'ay' as 'eye'), sound (device voice approximation), example word]
const PH={a:['A','ah','apple'],b:['B','buh','ball'],c:['C','kuh','cat'],d:['D','duh','dog'],e:['E','eh','egg'],
  f:['F','fuh','fish'],g:['G','guh','goat'],h:['H','huh','hat'],i:['I','ih','igloo'],j:['J','juh','jam'],
  k:['K','kuh','kite'],l:['L','luh','leaf'],m:['M','mmm','moon'],n:['N','nuh','nest'],o:['O','aw','octopus'],
  p:['P','puh','pig'],q:['Q','kwuh','queen'],r:['R','ruh','rabbit'],s:['S','sss','sun'],t:['T','tuh','top'],
  u:['U','uh','umbrella'],v:['V','vuh','van'],w:['W','wuh','web'],x:['X',null,'fox'],y:['Y','yuh','yo-yo'],z:['Z','zzz','zebra']};

/* ---------- Hangul: 14 basic consonants and 10 basic vowels.
   Stroke order follows the usual school rules: top to bottom, left to right;
   horizontals left→right, verticals top→bottom, ㅇ round from the top, anticlockwise. ---------- */
const HANGUL={
  'ㄱ':[[L([6,10],[72,10]),C([72,10],[72,45],[70,72],[58,96])]],
  'ㄴ':[[L([10,6],[10,90],[80,90])]],
  'ㄷ':[[L([10,10],[74,10])],[L([10,10],[10,90],[80,90])]],
  'ㄹ':[[L([10,8],[72,8],[72,50])],[L([10,50],[72,50])],[L([10,50],[10,92],[80,92])]],
  'ㅁ':[[L([12,10],[12,92])],[L([12,10],[72,10],[72,92])],[L([12,92],[72,92])]],
  'ㅂ':[[L([12,6],[12,92])],[L([68,6],[68,92])],[L([12,48],[68,48])],[L([12,92],[68,92])]],
  'ㅅ':[[C([42,4],[40,45],[25,75],[4,96])],[C([31,57],[45,72],[60,86],[80,96])]],
  'ㅇ':[[A(40,52,36,42,-90,-450)]],
  'ㅈ':[[L([8,10],[66,10]),C([66,10],[50,45],[30,75],[4,96])],[C([38,56],[50,72],[62,86],[80,96])]],
  'ㅊ':[[L([38,-6],[42,12])],[L([8,24],[66,24]),C([66,24],[52,55],[32,78],[4,98])],[C([40,65],[50,78],[62,90],[80,98])]],
  'ㅋ':[[L([8,10],[72,10]),C([72,10],[72,45],[70,72],[58,96])],[L([10,50],[71,50])]],
  'ㅌ':[[L([12,8],[72,8])],[L([12,50],[66,50])],[L([12,8],[12,92],[78,92])]],
  'ㅍ':[[L([4,12],[76,12])],[L([26,12],[24,88])],[L([54,12],[56,88])],[L([0,88],[80,88])]],
  'ㅎ':[[L([38,-6],[42,10])],[L([10,24],[70,24])],[A(40,66,27,28,-90,-450)]],
  'ㅏ':[[L([20,0],[20,100])],[L([20,50],[58,50])]],
  'ㅑ':[[L([20,0],[20,100])],[L([20,36],[58,36])],[L([20,64],[58,64])]],
  'ㅓ':[[L([0,50],[38,50])],[L([38,0],[38,100])]],
  'ㅕ':[[L([0,36],[38,36])],[L([0,64],[38,64])],[L([38,0],[38,100])]],
  'ㅗ':[[L([45,38],[45,76])],[L([0,76],[90,76])]],
  'ㅛ':[[L([30,38],[30,76])],[L([60,38],[60,76])],[L([0,76],[90,76])]],
  'ㅜ':[[L([0,34],[90,34])],[L([45,34],[45,90])]],
  'ㅠ':[[L([0,34],[90,34])],[L([30,34],[30,90])],[L([60,34],[60,90])]],
  'ㅡ':[[L([0,56],[90,56])]],
  'ㅣ':[[L([30,0],[30,100])]],
};
Object.assign(GLYPHS,HANGUL);
// [letter name, word, picture] — pictures reuse the word art where a Korean word fits it
const KO={'ㄱ':['기역','공','b'],'ㄴ':['니은','나뭇잎','l'],'ㄷ':['디귿','달','m'],'ㄹ':['리을'],'ㅁ':['미음','문어','o'],
  'ㅂ':['비읍'],'ㅅ':['시옷','사과','a'],'ㅇ':['이응','우산','u'],'ㅈ':['지읒','잼','j'],'ㅊ':['치읓','차','v'],
  'ㅋ':['키읔'],'ㅌ':['티읕','토끼','r'],'ㅍ':['피읖','팽이','t'],'ㅎ':['히읗','해','s'],
  'ㅏ':['아'],'ㅑ':['야'],'ㅓ':['어'],'ㅕ':['여','여우','x'],'ㅗ':['오'],'ㅛ':['요','요요','y'],'ㅜ':['우','우산','u'],'ㅠ':['유'],'ㅡ':['으'],'ㅣ':['이']};
const KO_SLUG={'ㄱ':'giyeok','ㄴ':'nieun','ㄷ':'digeut','ㄹ':'rieul','ㅁ':'mieum','ㅂ':'bieup','ㅅ':'siot','ㅇ':'ieung','ㅈ':'jieut','ㅊ':'chieut','ㅋ':'kieuk','ㅌ':'tieut','ㅍ':'pieup','ㅎ':'hieut','ㅏ':'a','ㅑ':'ya','ㅓ':'eo','ㅕ':'yeo','ㅗ':'o','ㅛ':'yo','ㅜ':'u','ㅠ':'yu','ㅡ':'eu','ㅣ':'i'};
export {KO_SLUG};
SETS.hangul=Object.keys(HANGUL);
const isKo=ch=>/[ㄱ-ㅣ]/.test(ch);
const NUMW=['zero','one','two','three','four','five','six','seven','eight','nine'];
const INK=['#ff8a3d','#2fa7f0','#45bf4f','#a767ec','#ff5c8a'];
const setOf=ch=>/[\u3131-\u3163]/.test(ch)?'hangul':/[A-Z]/.test(ch)?'upper':/[a-z]/.test(ch)?'lower':'num';
const cid=ch=>setOf(ch)+'-'+ch.toLowerCase();

/* ---------- what is said (keys match the recordings in voice/) ---------- */
const nameOf=ch=>/[0-9]/.test(ch)?NUMW[+ch]:(ch===ch.toLowerCase()?'little ':'big ')+PH[ch.toLowerCase()][0];
function line(key){
  // device-voice fallback text for each recording
  let m;
  if((m=key.match(/^intro-(upper|lower|num)-(.)$/))){
    const ch=m[1]==='upper'?m[2].toUpperCase():m[2];
    if(m[1]==='num') return NUMW[+ch]+'.';
    const [name,snd,word]=PH[m[2]];
    return cap(nameOf(ch))+'. '+cap(name)+(snd?` says ${snd}, like ${word}.`:`, like ${word}.`);
  }
  if((m=key.match(/^wrote-(upper|lower|num)-(.)$/))){ const ch=m[1]==='upper'?m[2].toUpperCase():m[2]; return 'You wrote '+nameOf(ch)+'!'; }
  if((m=key.match(/^count-(\d)$/))) return cap(NUMW[+m[1]])+'!';
  if((m=key.match(/^ko-(intro|wrote)-(.+)$/))){const j=Object.keys(KO_SLUG).find(k=>KO_SLUG[k]===m[2]);const[n,w]=KO[j];
    return m[1]==='intro'?(w?n+'. '+w+'!':n+'.'):('잘 썼어요! '+n+'!'+(w?' '+w+'!':''));}
  if((m=key.match(/^isfor-(.)$/))) return cap(PH[m[1]][0])+' is for '+PH[m[1]][2]+'!';
  return FIXED[key]||'';
}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const FIXED={watch:'Watch me write it.',trace:'Your turn! Trace it.',solo:'Now write it all by yourself!',
  'praise-0':'Hooray!','praise-1':'You did it!','praise-2':'Amazing!','praise-3':'Super writing!','praise-4':'Wow, great job!','praise-5':'Fantastic!',
  try:'Hello! I am Little Scribe. Let’s write!',
  'ko-watch':'잘 봐요. 이렇게 써요.','ko-trace':'이제 따라 써 보세요!','ko-solo':'이제 혼자 써 보세요!',
  'ko-praise-0':'와, 잘했어요!','ko-praise-1':'잘했어요!','ko-praise-2':'정말 멋져요!','ko-praise-3':'정말 잘 썼어요!',
  'ko-praise-4':'최고예요!','ko-praise-5':'대단해요!','ko-try':'안녕하세요! 한글을 써 봐요!'};

/* ---------- geometry ---------- */
const STEP=1.5;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function segPoints(seg){
  if(seg.t==='L') return seg.pts;
  if(seg.t==='A'){const n=Math.max(6,Math.ceil(Math.abs(seg.a1-seg.a0)/3)),out=[];
    for(let i=0;i<=n;i++){const a=(seg.a0+(seg.a1-seg.a0)*i/n)*Math.PI/180;out.push([seg.cx+seg.rx*Math.cos(a),seg.cy+seg.ry*Math.sin(a)]);}return out;}
  const [p0,p1,p2,p3]=seg.p,out=[];
  for(let i=0;i<=40;i++){const t=i/40,u=1-t;out.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]);}
  return out;
}
function buildStroke(spec){
  if(spec.dot) return {dot:true,pts:[[spec.x,spec.y]]};
  const raw=[];
  for(const seg of spec) for(const q of segPoints(seg)){const l=raw[raw.length-1];if(!l||dist(l,q)>.01)raw.push(q);}
  const pts=[raw[0].slice()];let acc=0;
  for(let i=1;i<raw.length;i++){const a=raw[i-1],b=raw[i],len=dist(a,b);if(!len)continue;let pos=STEP-acc;
    while(pos<=len){pts.push(lerp(a,b,pos/len));pos+=STEP;}acc=len-(pos-STEP);}
  const end=raw[raw.length-1]; if(dist(pts[pts.length-1],end)>.3) pts.push(end.slice());
  return {dot:false,pts};
}
const glyphCache={};
function getGlyph(ch){
  if(glyphCache[ch]) return glyphCache[ch];
  const strokes=GLYPHS[ch].map(buildStroke);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const s of strokes)for(const p of s.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  return glyphCache[ch]={ch,strokes,bbox:{x0,x1,y0,y1}};
}


export {GLYPHS,SETS,NUMW,INK,PH,KO,HANGUL,FIXED,STEP,setOf,cid,isKo,nameOf,line,cap,dist,lerp,getGlyph};
