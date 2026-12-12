/* Little Scribe play engine: the same rules and drawing as the web app (index.html), with the
   browser parts (DOM, WebAudio, pointer events) replaced by plain calls from the React screens. */
import {Skia} from '@shopify/react-native-skia';
import {Asset} from 'expo-asset';
import {GLYPHS, SETS, INK, KO, KO_SLUG, STEP, setOf, cid, isKo, dist, lerp, getGlyph} from './glyphs';
import {IMAGES} from './media';
import {store, save, starsOf, award} from './store';
import {sfx, speak, stopVoice} from './sound';

const dpr = 1; // Skia pictures are drawn in points
const now = () => performance.now();
const hsl = (h, s, l) => {const a = s * Math.min(l, 1 - l), f = n => {const k = (n + h / 30) % 12;
  return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');};
  return '#' + f(0) + f(8) + f(4);};

/* ---------- user interface state the React screens show ---------- */
const listeners = new Set();
export const ui = {screen: 'home', ch: null, stage: 1, owl: 'idle', word: '', doneBar: false, party: false, bump: 0, starsV: 0, theme: 'classic', ready: false};
let snap = {...ui};
export const subscribe = fn => {listeners.add(fn); return () => listeners.delete(fn);};
export const getUI = () => snap;
function setUI(patch) {Object.assign(ui, patch); snap = {...ui}; listeners.forEach(f => f());}

/* ---------- pictures ---------- */
const IMG = {};
const pic = {owl_a: 'owl_a', owl_b: 'owl_b', owl_happy: 'owl_happy', star: 'star', flower_pink: 'flower_pink', flower_orange: 'flower_orange',
  flower_purple: 'flower_purple', flower_blue: 'flower_blue', t_brush: 'themes/brush', t_lantern: 'themes/lantern', t_mugunghwa: 'themes/mugunghwa',
  t_gimbap: 'themes/gimbap', t_subway: 'themes/subway', fish: 'words/word_f'};
for (const k in pic) IMG[k] = {img: null, complete: false};
export async function loadImages() {
  await Promise.all(Object.entries(pic).map(async ([k, f]) => {
    try {
      const a = Asset.fromModule(IMAGES[f]); await a.downloadAsync();
      const img = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(a.localUri || a.uri));
      if (img) IMG[k] = {img, complete: true};
    } catch (e) {}
  }));
}
const FLOWERS = ['flower_pink', 'flower_orange', 'flower_purple', 'flower_blue'];
const OWL_TIP = [0.6175, 0.7394]; // where the pencil tip sits in the owl pictures (from the Blender scene)

/* ---------- play state ---------- */
export const S = {ch: null, g: null, stage: 1, si: 0, prog: 0, done: [], dragging: false, pid: null, last: null, snap: null, demo: null, reward: null,
  busy: false, token: 0, hintT: -9, scale: 1, ox: 0, oy: 0, tol: 16, tolStart: 24, w: 0, h: 0, cardX: 0, cardY: 0, targets: /** @type {Record<number,{x:number,y:number}>} */ ({}), partyT: 0};
const DEMO_SPEED = 100;
const cur = () => S.g && S.g.strokes[S.si];
const hasWord = ch => isKo(ch) ? !!KO[ch][2] : /[a-z]/i.test(ch);
export const wordImage = ch => IMAGES['words/word_' + (isKo(ch) ? KO[ch][2] : ch.toLowerCase())];
const introKey = ch => isKo(ch) ? 'ko-intro-' + KO_SLUG[ch] : 'intro-' + cid(ch);
/* ---------- particles ---------- */
const P=[];
function burst(x,y,n,{kinds=['confetti'],speed=400,up=false,size=10}={}){
  for(let i=0;i<n;i++){const a=up?(-Math.PI/2+(Math.random()-.5)*1.1):Math.random()*Math.PI*2,v=speed*(.45+Math.random()*.6);
    P.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,rot:Math.random()*6,vr:(Math.random()-.5)*9,life:0,max:1.3+Math.random()*1.3,
      kind:kinds[i%kinds.length],color:INK[Math.floor(Math.random()*INK.length)],img:FLOWERS[Math.floor(Math.random()*4)],size:size*(.7+Math.random()*.7)});}
}
function drawParticles(c,dt){
  if(S.demoOwl&&S.ch){const o=S.demoOwl;if(o.img.complete){c.save();c.shadowColor='rgba(0,0,0,.18)';c.shadowBlur=10;c.shadowOffsetY=6;c.drawImage(o.img,o.x,o.y,o.sz,o.sz);c.restore();}}
  drawFlying(c);
  for(let i=P.length-1;i>=0;i--){const p=P[i];p.life+=dt;if(p.life>p.max){P.splice(i,1);continue;}
    p.vy+=(p.kind==='spark'?300:900)*dt;p.vx*=.99;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
    c.save();c.globalAlpha=Math.min(1,(p.max-p.life)*2);c.translate(p.x,p.y);c.rotate(p.rot);const s=p.size;
    if(p.kind==='confetti'){c.fillStyle=p.color;c.fillRect(-s*.5,-s*.28,s,s*.56);c.fillStyle='rgba(255,255,255,.35)';c.fillRect(-s*.5,-s*.28,s,s*.18);}
    else if(p.kind==='spark'){c.fillStyle='#fff6c2';c.beginPath();for(let k=0;k<8;k++){const a=k*Math.PI/4,rr=k%2?s*.18:s*.6;c.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}c.fill();}
    else{const im=p.kind==='star'?IMG.star:IMG[p.img];if(im.complete)c.drawImage(im,-s*1.1,-s*1.1,s*2.2,s*2.2);}
    c.restore();}
}

/* ---------- drawing ---------- */
function poly(c,pts,upto){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);const n=Math.min(pts.length-1,upto);for(let i=1;i<=n;i++)c.lineTo(pts[i][0],pts[i][1]);if(n===0)c.lineTo(pts[0][0]+.01,pts[0][1]);}
const tangent=(pts,i)=>{const a=pts[Math.max(0,i-3)],b=pts[Math.min(pts.length-1,i+3)];return Math.atan2(b[1]-a[1],b[0]-a[0]);};
function snapK(){return S.snap?Math.min(1,(performance.now()-S.snap.t0)/1000/S.snap.dur):1;}
function endSnap(){if(S.snap&&snapK()>=1){S.snap=null;S.prog=0;}}
function shownProg(){if(!S.snap)return S.prog;const k=snapK();return Math.round(S.snap.from*Math.pow(1-k,3));}
function shade(hex,amt){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=amt<0?0:255,p=Math.abs(amt);
  r=Math.round(r+(t-r)*p);g=Math.round(g+(t-g)*p);b=Math.round(b+(t-b)*p);return`rgb(${r},${g},${b})`;}
function glossyInk(c,pts,upto,color,w){            // a soft 3D tube
  poly(c,pts,upto);c.save();c.translate(0,2.4);c.lineWidth=w;c.strokeStyle='rgba(46,42,69,.13)';c.stroke();c.restore();
  poly(c,pts,upto);c.lineWidth=w;c.strokeStyle=shade(color,-.12);c.stroke();
  poly(c,pts,upto);c.lineWidth=w*.78;c.strokeStyle=color;c.stroke();
  c.save();c.translate(-1.2,-2.2);poly(c,pts,upto);c.lineWidth=w*.2;c.strokeStyle='rgba(255,255,255,.42)';c.stroke();c.restore();
}
function glossyBall(c,x,y,r,color,label,alpha=1){
  c.save();c.globalAlpha=alpha;
  c.beginPath();c.ellipse(x,y+r*.9,r*.9,r*.28,0,0,7);c.fillStyle='rgba(46,42,69,.14)';c.fill();
  const g=c.createRadialGradient(x-r*.35,y-r*.45,r*.1,x,y,r);g.addColorStop(0,shade(color,.45));g.addColorStop(.55,color);g.addColorStop(1,shade(color,-.22));
  c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=g;c.fill();c.lineWidth=2.2;c.strokeStyle='#fff';c.stroke();
  c.beginPath();c.ellipse(x-r*.3,y-r*.5,r*.38,r*.2,-.5,0,7);c.fillStyle='rgba(255,255,255,.55)';c.fill();
  if(label){c.fillStyle='#fff';c.font=`900 ${r*1.15}px`;c.textAlign='center';c.textBaseline='middle';
    c.shadowColor='rgba(0,0,0,.25)';c.shadowOffsetY=1;c.fillText(label,x,y+r*.08);}
  c.restore();
}
function arrowAt(c,p,ang,t){
  c.save();c.translate(p[0],p[1]);c.rotate(ang);c.translate(Math.sin(t*5)*2.5,0);
  c.beginPath();c.moveTo(10,0);c.lineTo(-6,-9);c.lineTo(-2,0);c.lineTo(-6,9);c.closePath();
  c.shadowColor='rgba(46,42,69,.25)';c.shadowOffsetY=1.5;c.shadowBlur=2;
  const g=c.createLinearGradient(0,-9,0,9);g.addColorStop(0,'#ffb15c');g.addColorStop(1,'#ff7a2a');
  c.fillStyle=g;c.fill();c.shadowColor='transparent';c.lineWidth=2.2;c.strokeStyle='#fff';c.lineJoin='round';c.stroke();c.restore();
}
function drawImg(c,im,x,y,s,rot=0){if(!im.complete)return;c.save();c.translate(x,y);c.rotate(rot);c.drawImage(im,-s/2,-s/2,s,s);c.restore();}

/* =====================================================================
   TRACE STYLES — every character gets one; it stays the same for all three stages.
     g:      groove colours [outer, inner, dotted centre]
     lines:  writing-line colours [solid, faint]
     dot:    colour of the numbered start dots
     ink(c, pts, upto, si, W)   draws a traced stroke up to point index `upto`
     tap(c, p, si)              draws a finished dot stroke (the dot on i and j)
     runner(c, p, ang, t)       what the child pulls along
   ===================================================================== */
const BRUSH_TIP=[0.2169,0.9429];
const hash=i=>{const x=Math.sin(i*12.9898+78.233)*43758.5453;return x-Math.floor(x);};
// call fn at points `gap` units apart along pts[0..upto]; k = 0..1 grows in as the line passes
function along(pts,upto,gap,fn){
  const step=Math.max(1,Math.round(gap/STEP)), n=Math.min(upto,pts.length-1);
  for(let i=Math.round(step/2),j=0;i<=n;i+=step,j++){const k=Math.min(1,(n-i)*STEP/10+(upto>=pts.length-1?1:0));fn(pts[i],tangent(pts,i),j,k,i);}
}
const easeBack=k=>{const s=1.9;k=Math.min(1,Math.max(0,k));return 1+(s+1)*Math.pow(k-1,3)+s*Math.pow(k-1,2);};
function spriteAt(c,im,p,size,rot=0,alpha=1){if(!im.complete||size<=0)return;c.save();c.globalAlpha*=alpha;c.translate(p[0],p[1]);c.rotate(rot);c.drawImage(im,-size/2,-size/2,size,size);c.restore();}

const METRO=['#2fbf71','#ff8a3d','#2f7fe0','#a767ec','#e0b020'];
const CHALK=['#fbfbf4','#ffe98a','#ffb3c8','#a9dcff'];
const THEMES={
  classic:{g:['#e8e0d0','#f3eee4','#cbbfa8'],lines:['#bcdcec','#e0edf4'],dot:'#2fbf71',
    ink(c,pts,upto,si,W){glossyInk(c,pts,upto,INK[si%INK.length],W);},
    tap(c,p,si){glossyBall(c,p[0],p[1],10,INK[si%INK.length]);},
    runner(c,p,ang,t,si){glossyBall(c,p[0],p[1],11.5+(S.dragging?0:Math.sin(t*5)),INK[si%INK.length]);}},

  brush:{g:['#e6dcc6','#f1e9d8','#c9b99a'],lines:['#d8c7a6','#e9dcc3'],dot:'#c0392b',
    ink(c,pts,upto,si,W){ // ink on hanji: a soft wet edge, a solid body and a few dry streaks
      poly(c,pts,upto);c.lineWidth=W*1.12;c.strokeStyle='rgba(29,26,34,.18)';c.stroke();
      poly(c,pts,upto);c.lineWidth=W*.92;c.strokeStyle='#1d1a22';c.stroke();
      for(let k=0;k<2;k++){c.save();const o=(k?1:-1)*W*.28;c.translate(o*.35,o*.3);poly(c,pts,upto);c.lineWidth=.9;c.strokeStyle='rgba(241,233,216,.22)';c.setLineDash([18+hash(k)*20,3+hash(k+9)*4]);c.stroke();c.restore();}
      c.setLineDash([]);c.beginPath();c.arc(pts[0][0],pts[0][1],W*.55,0,7);c.fillStyle='#1d1a22';c.fill();},
    tap(c,p){c.beginPath();c.arc(p[0],p[1],9.5,0,7);c.fillStyle='#1d1a22';c.fill();},
    runner(c,p){const im=IMG.t_brush,sz=78;if(im.complete)c.drawImage(im,p[0]-sz*BRUSH_TIP[0],p[1]-sz*BRUSH_TIP[1],sz,sz);}},

  subway:{g:['#d7dee6','#e8edf2','#b6c2cf'],lines:['#c6d3df','#e2e9ef'],dot:'#2f7fe0',
    ink(c,pts,upto,si,W){const col=METRO[si%METRO.length];
      poly(c,pts,upto);c.lineWidth=W*.95;c.strokeStyle='#fff';c.stroke();
      poly(c,pts,upto);c.lineWidth=W*.7;c.strokeStyle=col;c.stroke();
      along(pts,upto,24,(p,a,j,k)=>{const r=4.6*easeBack(k);if(r<=0)return;c.beginPath();c.arc(p[0],p[1],r,0,7);c.fillStyle='#fff';c.fill();c.lineWidth=2.4;c.strokeStyle='#2e2a45';c.stroke();});},
    tap(c,p,si){c.beginPath();c.arc(p[0],p[1],8,0,7);c.fillStyle='#fff';c.fill();c.lineWidth=4;c.strokeStyle=METRO[si%METRO.length];c.stroke();},
    runner(c,p,ang){spriteAt(c,IMG.t_subway,p,44,ang);}},

  lantern:{g:['#46538f','#39457c','#aebaf0'],lines:['rgba(255,255,255,.4)','rgba(255,255,255,.18)'],dot:'#ff6f9f',
    ink(c,pts,upto,si,W){
      poly(c,pts,upto);c.lineWidth=2.2;c.strokeStyle='#c9a26b';c.stroke();
      along(pts,upto,17,(p,a,j,k)=>{const s=24*easeBack(k);if(s<=0)return;
        c.save();c.shadowColor='rgba(255,190,120,.9)';c.shadowBlur=18;spriteAt(c,IMG.t_lantern,[p[0],p[1]-2],s,Math.sin(performance.now()/700+j)*.08);c.restore();});},
    tap(c,p){c.save();c.shadowColor='rgba(255,190,120,.9)';c.shadowBlur=18;spriteAt(c,IMG.t_lantern,p,24);c.restore();},
    runner(c,p,ang,t){const r=7+Math.sin(t*8)*1.5,g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r*2.6);
      g.addColorStop(0,'rgba(255,250,200,1)');g.addColorStop(.35,'rgba(255,220,120,.8)');g.addColorStop(1,'rgba(255,200,80,0)');
      c.beginPath();c.arc(p[0],p[1],r*2.6,0,7);c.fillStyle=g;c.fill();}},

  mugunghwa:{g:['#d6ebc8','#e8f5dd','#a9cf93'],lines:['#bfdcae','#dbeccf'],dot:'#d6336c',
    ink(c,pts,upto,si,W){
      poly(c,pts,upto);c.lineWidth=5.5;c.strokeStyle='#3f9a3a';c.stroke();
      along(pts,upto,8,(p,a,j,k)=>{const s=easeBack(k);if(s<=0)return;const side=j%2?1:-1;
        c.save();c.translate(p[0],p[1]);c.rotate(a+side*1.0);c.scale(s,s);c.beginPath();c.ellipse(6,0,6.5,3,0,0,7);
        c.fillStyle=j%3?'#5cc24f':'#47ad3f';c.fill();c.restore();});
      along(pts,upto,28,(p,a,j,k)=>spriteAt(c,IMG.t_mugunghwa,p,26*easeBack(k),j*.7));},
    tap(c,p){spriteAt(c,IMG.t_mugunghwa,p,26);},
    runner(c,p,ang,t){const f=Math.abs(Math.sin(t*12));c.save();c.translate(p[0],p[1]-4);
      for(const s of[-1,1]){c.save();c.scale(s*(.35+.65*f),1);c.beginPath();c.ellipse(6,-3,7,5.5,-.4,0,7);c.fillStyle='#ffb347';c.fill();
        c.beginPath();c.ellipse(5,4,4.5,3.5,.4,0,7);c.fillStyle='#ff8a3d';c.fill();c.restore();}
      c.fillStyle='#2e2a45';c.fillRect(-1,-6,2,12);c.restore();}},

  chalk:{g:['rgba(255,255,255,.08)','rgba(255,255,255,.05)','rgba(255,255,255,.25)'],lines:['rgba(255,255,255,.28)','rgba(255,255,255,.12)'],dot:'#ffb3c8',
    ink(c,pts,upto,si,W){const col=CHALK[si%CHALK.length];
      poly(c,pts,upto);c.lineWidth=W*.8;c.strokeStyle=col;c.globalAlpha=.88;c.stroke();c.globalAlpha=1;
      const n=Math.min(upto,pts.length-1);c.fillStyle='#2f4f3e';     // chalk grain: tiny gaps
      for(let i=0;i<=n;i++){const h=hash(i+si*97);if(h<.8)continue;const a=tangent(pts,i)+Math.PI/2,o=(hash(i*3+1)-.5)*W*.75;
        c.globalAlpha=.18+hash(i*7)*.22;c.beginPath();c.arc(pts[i][0]+Math.cos(a)*o,pts[i][1]+Math.sin(a)*o,.5+hash(i*5)*1.1,0,7);c.fill();}
      c.globalAlpha=1;},
    tap(c,p,si){c.beginPath();c.arc(p[0],p[1],8,0,7);c.fillStyle=CHALK[si%CHALK.length];c.fill();},
    runner(c,p,ang){c.save();c.translate(p[0],p[1]);c.rotate(-.7);c.fillStyle='#fbfbf4';c.beginPath();c.roundRect(-3.5,-22,7,24,2.5);c.fill();
      c.fillStyle='rgba(0,0,0,.08)';c.fillRect(-3.5,-22,2.5,24);c.restore();}},

  sea:{g:['rgba(255,255,255,.22)','rgba(255,255,255,.14)','rgba(255,255,255,.45)'],lines:['rgba(255,255,255,.45)','rgba(255,255,255,.2)'],dot:'#ff8a3d',
    ink(c,pts,upto,si,W){
      poly(c,pts,upto);c.lineWidth=W*.8;c.strokeStyle='rgba(255,255,255,.2)';c.stroke();
      along(pts,upto,5.5,(p,a,j,k,i)=>{const r=(3+hash(i+si*31)*4.5)*easeBack(k);if(r<=0)return;const o=(hash(i*7)-.5)*W*.45,q=[p[0]+Math.cos(a+1.57)*o,p[1]+Math.sin(a+1.57)*o];
        c.beginPath();c.arc(q[0],q[1],r,0,7);c.fillStyle='rgba(255,255,255,.22)';c.fill();c.lineWidth=1.3;c.strokeStyle='rgba(255,255,255,.9)';c.stroke();
        c.beginPath();c.arc(q[0]-r*.35,q[1]-r*.35,r*.25,0,7);c.fillStyle='#fff';c.fill();});},
    tap(c,p){c.beginPath();c.arc(p[0],p[1],8,0,7);c.fillStyle='rgba(255,255,255,.3)';c.fill();c.lineWidth=1.6;c.strokeStyle='#fff';c.stroke();},
    runner(c,p,ang){const left=Math.cos(ang)<0;c.save();c.translate(p[0],p[1]);c.rotate(left?ang+Math.PI:ang);if(left)c.scale(-1,1);
      if(IMG.fish.complete)c.drawImage(IMG.fish,-20,-20,40,40);c.restore();}},

  gimbap:{g:['#cfa56b','#ddb985','#b38a52'],lines:['#c99c63','#d9b27d'],dot:'#3fa34d',
    ink(c,pts,upto,si,W){along(pts,upto,14,(p,a,j,k)=>spriteAt(c,IMG.t_gimbap,p,22*easeBack(k),hash(j+si*13)*6));},
    tap(c,p){spriteAt(c,IMG.t_gimbap,p,22);},
    runner(c,p,ang,t){spriteAt(c,IMG.t_gimbap,p,28+Math.sin(t*6),t*2);}},
};
const THEME_ORDER=['classic','brush','subway','lantern','mugunghwa','chalk','sea','gimbap'];
function themeOf(ch){
  if(store.style&&store.style!=='mix') return store.style;
  const list=SETS[setOf(ch)], i=list.indexOf(ch), off={upper:0,lower:3,num:5,hangul:1}[setOf(ch)];
  return THEME_ORDER[(i+off)%THEME_ORDER.length];
}
let TH=THEMES.classic;

function badgePos(s){ // numbered start badge; nudged before short strokes so it never hides them (e.g. ㅗ)
  const p=s.pts[0];if(s.dot||s.pts.length*STEP>=55)return p;
  const a=tangent(s.pts,0);return[p[0]-Math.cos(a)*17,p[1]-Math.sin(a)*17];
}
function draw(c,t){
  if(!S.g)return;
  TH=THEMES[ui.theme]||THEMES.classic;
  drawBg(c,t);
  const k=dpr*S.scale;c.setTransform(k,0,0,k,dpr*S.ox,dpr*S.oy);c.lineCap='round';c.lineJoin='round';
  const xl=-S.ox/S.scale,xr=(S.w-S.ox)/S.scale,lower=setOf(S.ch)==='lower'&&S.g.bbox.y1>110;
  c.lineWidth=1.8;c.strokeStyle=TH.lines[0];c.beginPath();c.moveTo(xl,0);c.lineTo(xr,0);c.moveTo(xl,100);c.lineTo(xr,100);c.stroke();
  c.setLineDash([5,6]);c.beginPath();c.moveTo(xl,50);c.lineTo(xr,50);c.stroke();
  if(lower){c.strokeStyle=TH.lines[1];c.beginPath();c.moveTo(xl,145);c.lineTo(xr,145);c.stroke();}
  c.setLineDash([]);

  const strokes=S.g.strokes,R=S.reward,small=setOf(S.ch)==='lower';
  if(R){const[cx,cy]=glyphCenter(),e=Math.min(1,R.t/.8),b=(1+.08*Math.sin(R.t*9)*Math.exp(-R.t*.6)+.03)*(1-.14*e);c.translate(cx,cy+(S.h>S.w*1.05?0:-24)*e);c.scale(b,b);c.rotate(.05*Math.sin(R.t*5)*Math.exp(-R.t*.5));c.translate(-cx,-cy);}

  // 1. the letter's groove
  if(S.stage<=2&&!R){
    strokes.forEach(s=>{if(s.dot){c.beginPath();c.arc(s.pts[0][0],s.pts[0][1],12.5,0,7);c.fillStyle=TH.g[0];c.fill();return;}
      poly(c,s.pts,1e9);c.lineWidth=small?24:28;c.strokeStyle=TH.g[0];c.stroke();});
    strokes.forEach((s,i)=>{if(s.dot){c.beginPath();c.arc(s.pts[0][0],s.pts[0][1],10,0,7);c.fillStyle=TH.g[1];c.fill();return;}
      c.save();c.translate(0,1.6);poly(c,s.pts,1e9);c.lineWidth=small?19:23;c.strokeStyle=TH.g[1];c.stroke();c.restore();});
    if(S.stage===2)strokes.forEach(s=>{if(s.dot)return;poly(c,s.pts,1e9);c.lineWidth=2.6;c.setLineDash([.1,7]);c.strokeStyle=TH.g[2];c.stroke();c.setLineDash([]);});
  }
  // 2. ink
  const inkColor=i=>R?hsl((R.t*150+i*70)%360,.85,.58):INK[i%INK.length];
  const W=(S.stage===3?18:20)*(small?.8:1);
  const rainbow=R&&TH===THEMES.classic;
  S.done.forEach(i=>{const s=strokes[i];
    if(s.dot){if(rainbow)glossyBall(c,s.pts[0][0],s.pts[0][1],10,'#ff8a3d');else TH.tap(c,s.pts[0],i);}
    else if(rainbow){const col=inkColor(i);poly(c,s.pts,1e9);c.lineWidth=W;c.strokeStyle=col;c.stroke();c.save();c.translate(-1.2,-2.2);poly(c,s.pts,1e9);c.lineWidth=W*.28;c.strokeStyle='rgba(255,255,255,.5)';c.stroke();c.restore();}
    else TH.ink(c,s.pts,s.pts.length-1,i,W);});
  const st=cur(),sp=st?shownProg():0;
  if(st&&!st.dot&&sp>0) TH.ink(c,st.pts,sp,S.si,W);

  // 3. guides
  const hinting=t-S.hintT<1.2;
  if(st&&!R&&S.stage>=2){
    if(S.stage===2&&!st.dot){
      const e=st.pts[st.pts.length-1];drawImg(c,IMG.flower_pink,e[0],e[1],24+Math.sin(t*3)*1.5,t*.5);
      const ai=Math.min(st.pts.length-2,sp+Math.round((sp===0?22:17)/STEP));if(ai>sp)arrowAt(c,st.pts[ai],tangent(st.pts,ai),t);
    }
    for(let i=strokes.length-1;i>=S.si;i--){
      const s=strokes[i];if(i===S.si&&sp>0)continue;
      const isCur=i===S.si;
      if(isCur&&(!S.dragging||hinting)){const q=(t*1.3)%1;c.beginPath();c.arc(s.pts[0][0],s.pts[0][1],12+q*16,0,7);c.strokeStyle=`rgba(47,191,113,${.6*(1-q)})`;c.lineWidth=3.5;c.stroke();}
      const pop=isCur&&hinting?1+.25*Math.abs(Math.sin(t*14)):1;
      const bp=badgePos(s);
      glossyBall(c,bp[0],bp[1],(isCur?12:8)*pop,TH.dot,String(i+1),isCur?1:.55);
    }
    // the ball the child pulls along
    if(!st.dot&&(sp>0||S.dragging)){TH.runner(c,st.pts[sp],tangent(st.pts,sp),t,S.si);}
  }
  if(S.stage===1&&S.demo&&!R)for(let i=strokes.length-1;i>S.si;i--)glossyBall(c,strokes[i].pts[0][0],strokes[i].pts[0][1],8,TH.dot,String(i+1),.55);

  // 4. counting flowers for numbers
  if(R&&R.count>0){const[cx]=glyphCenter(),gap=21,x0=cx-(R.count-1)*gap/2;
    for(let i=0;i<R.counted;i++){const age=R.t-R.at[i],sc=Math.min(1,age*5)*(1+.3*Math.max(0,1-age*3));
      drawImg(c,IMG[FLOWERS[i%4]],x0+i*gap,122,22*sc,Math.sin(t*2+i)*.2);}}

  // 5. the owl writes during the demo
  // (drawn on the full-screen layer so it can lean out past the card)
  S.demoOwl=null;
  if(S.stage===1&&S.demo){const p=demoPos();if(p){const q=toScreen([p[0],p[1]+Math.sin(t*6)*.8]),sz=82*S.scale*(R?1:1);
    S.demoOwl={img:IMG[S.demo.mode==='hop'?'owl_b':'owl_a'],x:q[0]-sz*OWL_TIP[0],y:q[1]-sz*OWL_TIP[1],sz};}}
}

/* ---------- demo (watch stage) ---------- */
function demoPos(){
  const d=S.demo,st=S.g.strokes[S.si];if(!st)return d.from;
  if(d.mode==='hop'&&d.from){const k=Math.min(1,d.t/.5),e=k*k*(3-2*k),p=lerp(d.from,st.pts[0],e);return[p[0],p[1]-Math.sin(k*Math.PI)*28];}
  return st.pts[Math.min(S.prog,st.pts.length-1)];
}
function updateDemo(dt){
  const d=S.demo,strokes=S.g.strokes;d.t+=dt;
  if(d.mode==='wait'){if(d.t>1.1){d.mode='draw';d.t=0;}return;}
  if(d.mode==='hop'){if(d.t>.5){d.mode='draw';d.t=0;}return;}
  if(d.mode==='end'){if(d.t>.5){S.demo=null;stageComplete();}return;}
  const st=strokes[S.si];
  if(st.dot){if(d.t>.3)demoNext();return;}
  S.prog=Math.min(st.pts.length-1,Math.floor(d.t*DEMO_SPEED/STEP));
  if(S.prog>=st.pts.length-1)demoNext();
}
function demoNext(){
  const st=cur();S.done.push(S.si);sfx.pop(S.si);const d=S.demo;d.from=st.pts[st.pts.length-1];S.si++;S.prog=0;
  if(S.si>=S.g.strokes.length){d.mode='end';d.t=0;}else{d.mode='hop';d.t=0;}
}
/* ---------- card background (the web app's CSS backgrounds, drawn) ---------- */
export const BORDER = {brush: '#fffaf0', lantern: '#353c7c', chalk: '#b07b4b'};
function rad(c, x, y, r, stops) {const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach(s => g.addColorStop(s[0], s[1])); c.fillStyle = g; c.fillRect(0, 0, S.w, S.h);}
function lin(c, y0, y1, a, b) {const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, S.w, S.h);}
function drawBg(c, t) {
  const w = S.w, h = S.h, tn = ui.theme;
  c.save();
  if (tn === 'brush') {
    c.fillStyle = '#f7f0e1'; c.fillRect(0, 0, w, h);
    rad(c, w * .18, h * .28, Math.max(w, h) * .38, [[0, 'rgba(190,150,90,.13)'], [1, 'rgba(190,150,90,0)']]);
    rad(c, w * .8, h * .75, Math.max(w, h) * .35, [[0, 'rgba(190,150,90,.1)'], [1, 'rgba(190,150,90,0)']]);
    c.strokeStyle = 'rgba(150,120,80,.06)'; c.lineWidth = 1; c.beginPath();
    for (let x = -h; x < w + h; x += 7) {c.moveTo(x, h); c.lineTo(x + h * .21, 0);} c.stroke();
  } else if (tn === 'subway') {
    c.fillStyle = '#f2f5f8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(150,170,190,.16)'; c.lineWidth = 2; c.beginPath();
    for (let x = 1; x < w; x += 56) {c.moveTo(x, 0); c.lineTo(x, h);} for (let y = h - 1; y > 0; y -= 56) {c.moveTo(0, y); c.lineTo(w, y);} c.stroke();
  } else if (tn === 'lantern') {
    lin(c, 0, h, '#10163a', '#2a2f6e');
    rad(c, w * .5, h * 1.2, Math.max(w, h) * .55, [[0, 'rgba(255,150,190,.25)'], [1, 'rgba(255,150,190,0)']]);
    c.fillStyle = '#fff';
    [[.12, .18, 1.6], [.32, .08, 1.4], [.72, .14, 1.8], [.88, .3, 1.4], [.08, .62, 1.4], [.92, .7, 1.6], [.5, .05, 1.2], [.6, .4, 1.1]]
      .forEach(([x, y, r], i) => {c.globalAlpha = .6 + .4 * Math.sin(t * 1.5 + i); c.beginPath(); c.arc(w * x, h * y, r, 0, 7); c.fill();});
    c.globalAlpha = 1;
  } else if (tn === 'mugunghwa') {
    lin(c, 0, h, '#f5fcef', '#e3f4d7');
    c.fillStyle = 'rgba(92,194,79,.16)'; c.beginPath(); c.ellipse(w * .08, h * .92, w * .3, h * .14, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(w * .94, h * .1, w * .26, h * .12, 0, 0, 7); c.fill();
  } else if (tn === 'chalk') {
    rad(c, w * .5, h * .45, Math.hypot(w, h) * .5, [[0, '#3f6b53'], [.85, '#25402f'], [1, '#25402f']]);
  } else if (tn === 'sea') {
    lin(c, 0, h, '#78cdf0', '#2b86c8');
    rad(c, w * .5, -h * .1, Math.max(w, h) * .6, [[0, 'rgba(189,234,255,1)'], [1, 'rgba(189,234,255,0)']]);
    c.fillStyle = 'rgba(255,255,255,.07)';
    for (let x = -h; x < w + h; x += 110) {c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 34, 0); c.lineTo(x + 34 - h * .4, h); c.lineTo(x - h * .4, h); c.closePath(); c.fill();}
  } else if (tn === 'gimbap') {
    lin(c, 0, h, '#f1d6aa', '#e2bb84');
    c.fillStyle = 'rgba(120,70,30,.05)'; for (let x = 0; x < w; x += 11) c.fillRect(x, 0, 1, h);
    c.fillStyle = 'rgba(120,70,30,.09)'; for (let x = 0; x < w; x += 42) c.fillRect(x, 0, 3, h);
  } else {
    lin(c, 0, h, '#fffdf6', '#fff6e4');
    rad(c, w * .3, h * .2, Math.max(w, h) * .6, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]);
  }
  // party rays behind the letter after the last stage
  const a = Math.max(0, Math.min(1, ui.party ? (t - S.partyT) / .5 : 0));
  if (a > 0) {
    const R = Math.hypot(w, h);
    c.translate(w / 2, h / 2); c.rotate((t / 18) * Math.PI * 2); c.fillStyle = 'rgba(255,194,46,.22)'; c.globalAlpha = a;
    for (let i = 0; i < 18; i++) {const a0 = i * Math.PI / 9; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a0) * R, Math.sin(a0) * R);
      c.lineTo(Math.cos(a0 + Math.PI / 18) * R, Math.sin(a0 + Math.PI / 18) * R); c.closePath(); c.fill();}
  }
  c.restore();
}

/* ---------- flying stars (to the stage buttons) ---------- */
const FLY = [];
function flyStar(from, n) {FLY.push({from, n, t0: now()});}
const ease = t => {const p = [.5, 0, .4, 1]; let x = t; for (let i = 0; i < 6; i++) { // cubic-bezier(.5,0,.4,1)
  const bx = 3 * p[0] * x * (1 - x) ** 2 + 3 * p[2] * x * x * (1 - x) + x ** 3, d = 3 * p[0] * (1 - x) ** 2 + 6 * (p[2] - p[0]) * x * (1 - x) + 3 * (1 - p[2]) * x * x;
  x -= (bx - t) / (d || 1); x = Math.max(0, Math.min(1, x));} return 3 * p[1] * x * (1 - x) ** 2 + 3 * p[3] * x * x * (1 - x) + x ** 3;};
function drawFlying(c) {
  for (let i = FLY.length - 1; i >= 0; i--) {
    const f = FLY[i], k = Math.min(1, (now() - f.t0) / 900), e = ease(k), tg = S.targets[f.n] || {x: f.from[0], y: 0};
    const tx = tg.x, ty = tg.y, mid = [(f.from[0] + tx) / 2, Math.min(f.from[1], ty) - 120];
    const seg = e < .5 ? e / .5 : (e - .5) / .5, a = e < .5 ? f.from : mid, b = e < .5 ? mid : [tx, ty];
    const x = a[0] + (b[0] - a[0]) * seg, y = a[1] + (b[1] - a[1]) * seg;
    const sc = e < .5 ? .4 + 1.2 * seg : 1.6 - 1.05 * seg, rot = e * 2 * Math.PI;
    drawImg(c, IMG.star, x, y, 64 * sc, rot);
    if (k >= 1) {FLY.splice(i, 1); setUI({starsV: ui.starsV + 1, bump: f.n * 1000 + (ui.bump % 1000) + 1}); sfx.pop(3);}
  }
}

/* ---------- screens ---------- */
export function openChar(ch, stage) {
  S.ch = ch; S.g = getGlyph(ch); store.set = setOf(ch); save();
  setUI({screen: 'play', ch, theme: themeOf(ch)}); layout();
  const n = starsOf(ch); setStage(stage || (n === 0 ? 1 : n === 1 ? 2 : n === 2 ? 3 : 1));
}
export function goHome() {S.token++; S.demoOwl = null; S.ch = null; S.g = null; S.reward = null; S.demo = null; FLY.length = 0; P.length = 0; stopVoice();
  setUI({screen: 'home', ch: null, word: '', party: false, doneBar: false});}
export function step(d) {const list = SETS[setOf(S.ch)], i = list.indexOf(S.ch); openChar(list[(i + d + list.length) % list.length]);}
export function sayAgain() {if (S.ch) speak([introKey(S.ch)]);}
function showWord(mode) {setUI({word: mode && hasWord(S.ch) ? mode : ''});}
function owlState(s) {
  setUI({owl: s});
  if (s === 'hop') {const tok = S.token; setTimeout(() => {if (ui.owl === 'hop' && tok === S.token) setUI({owl: 'idle'});}, 600);}
}
export function setStage(n) {
  S.token++; S.stage = n; S.si = 0; S.prog = 0; S.done = []; S.dragging = false; S.snap = null; S.reward = null; S.busy = false; S.demo = null;
  setUI({stage: n, doneBar: false, party: false, word: ''});
  if (n === 1) {S.demo = {mode: 'wait', t: 0}; owlState('away'); speak([introKey(S.ch)]); const tok = S.token; setTimeout(() => {if (S.stage === 1 && tok === S.token) showWord('show');}, 900);}
  else {owlState('idle'); speak([isKo(S.ch) ? (n === 2 ? 'ko-trace' : 'ko-solo') : (n === 2 ? 'trace' : 'solo')]);}
}
export function layout(w = S.w, h = S.h) {
  S.w = w; S.h = h;
  if (!S.g || !w || !h) return;
  const b = S.g.bbox, gw = b.x1 - b.x0, Y0 = -30, Y1 = setOf(S.ch) === 'lower' ? 164 : 122;
  S.scale = Math.min(S.h / (Y1 - Y0), S.w / (gw + 150));
  S.ox = S.w / 2 - (b.x0 + gw / 2) * S.scale + S.w * .04;
  S.oy = -Y0 * S.scale + (S.h - (Y1 - Y0) * S.scale) / 2;
  S.tol = Math.max(20, 52 / S.scale); S.tolStart = Math.max(22, Math.min(30, 88 / S.scale));
}

/* ---------- tracing input (points are in card coordinates) ---------- */
const toWorld = (x, y) => [(x - S.ox) / S.scale, (y - S.oy) / S.scale];
const tolNow = () => S.stage === 3 ? S.tol * 1.25 : S.tol;
const canTrace = () => (endSnap(), true) && S.g && S.stage >= 2 && !S.busy && !S.reward && !S.snap && cur();
export function touchDown(id, x, y) {
  if (!canTrace()) return;
  const st = cur(), w = toWorld(x, y);
  if (st.dot) {if (dist(w, st.pts[0]) < S.tolStart * 1.3) completeStroke(); else hint(); return;}
  if (st.pts.slice(S.prog, S.prog + 9).some(p => dist(w, p) < S.tolStart * (S.stage === 3 ? 1.2 : 1))) {S.dragging = true; S.pid = id; S.last = w;}
  else hint();
}
export function touchMove(id, x, y) {
  if (!S.dragging || id !== S.pid) return;
  const w = toWorld(x, y), n = Math.max(1, Math.ceil(dist(S.last, w) / 2));
  for (let k = 1; k <= n; k++) {const r = advance(lerp(S.last, w, k / n)); if (r === 'off') {if (now() / 1000 - S.hintT > 1.2) hint(); break;} if (r === 'done') {completeStroke(); return;}}
  S.last = w;
}
export function touchUp(id) {if (!S.dragging || id !== S.pid) return; S.dragging = false; const st = cur(); if ((st.pts.length - 1 - S.prog) * STEP <= 12) completeStroke();}

function advance(p) {
  const pts = cur().pts, n = pts.length, win = Math.ceil(28 / STEP), tol = tolNow(); let bi = -1, bd = 1e9;
  for (let i = S.prog; i <= Math.min(n - 1, S.prog + win); i++) {const d = dist(p, pts[i]); if (d < bd) {bd = d; bi = i;}}
  if (bd <= tol) {if (bi > S.prog) S.prog = bi; return (n - 1 - S.prog) * STEP <= 3 ? 'done' : 'ok';}
  return bd > tol * 1.25 ? 'off' : 'ok';
}
function snapBack() {S.dragging = false; if (S.prog < 2) {S.prog = 0; return;} S.snap = {from: S.prog, t0: now(), dur: .45}; sfx.boop();}
function hint() {S.hintT = now() / 1000; sfx.hint();}
function completeStroke() {
  S.dragging = false; const st = cur(), end = st.pts[st.pts.length - 1];
  S.done.push(S.si); sfx.pop(S.si); owlState('hop');
  const sp = toScreen(end); burst(sp[0], sp[1], 12, {kinds: ['star', 'spark'], speed: 260, size: 12});
  S.si++; S.prog = 0; if (S.si >= S.g.strokes.length) stageComplete();
}
function stageComplete() {
  const n = S.stage, tok = S.token; award(S.ch, n);
  if (n < 3) {
    S.busy = true; sfx.stage();
    const c = toScreen(glyphCenter()); burst(c[0], c[1], 24, {kinds: ['star', 'spark', 'confetti'], speed: 460, size: 13});
    flyStar(c, n);
    setTimeout(() => {if (tok === S.token) setStage(n + 1);}, n === 1 ? 1100 : 1500);
  } else {flyStar(toScreen(glyphCenter()), 3); bigReward();}
}
function bigReward() {
  const tok = S.token, count = /[0-9]/.test(S.ch) ? +S.ch : -1;
  S.reward = {t: 0, counted: 0, count}; S.partyT = now() / 1000; setUI({party: true}); sfx.fanfare(); owlState('happy');
  const keys = isKo(S.ch) ? ['ko-wrote-' + KO_SLUG[S.ch]] : ['praise-' + Math.floor(Math.random() * 6), 'wrote-' + cid(S.ch)];
  if (hasWord(S.ch)) {if (!isKo(S.ch)) keys.push('isfor-' + S.ch.toLowerCase()); setTimeout(() => {if (tok === S.token) showWord('big');}, 700);}
  for (let i = 1; i <= count; i++) keys.push('count-' + i);
  speak(keys);
  const r = {left: S.cardX, top: S.cardY, width: S.w, height: S.h, bottom: S.cardY + S.h};
  [0, 300, 650, 1000, 1400].forEach((d, i) => setTimeout(() => {if (tok !== S.token) return;
    burst(r.left + r.width * (i % 2 ? .88 : .12), r.bottom - 10, 34, {kinds: ['flower', 'confetti', 'star'], speed: 820, up: true, size: 16});
    if (i === 1 || i === 3) burst(r.left + r.width / 2, r.top + r.height * .42, 30, {kinds: ['flower', 'star', 'spark'], speed: 560, size: 17});
  }, d));
  setTimeout(() => {if (tok === S.token) setUI({doneBar: true});}, count > 0 ? 2200 + count * 700 : 2000);
}
const toScreen = p => [S.cardX + S.ox + p[0] * S.scale, S.cardY + S.oy + p[1] * S.scale];
const glyphCenter = () => {const b = S.g.bbox; return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];};

/* ---------- one frame: update, then draw the card and the full-screen layer ---------- */
let lastT = now();
export function tick() {
  const tn = now(), dt = Math.min(.05, (tn - lastT) / 1000); lastT = tn;
  if (S.g && ui.screen === 'play') {
    if (S.demo) updateDemo(dt);
    endSnap();
    if (S.reward) {const R = S.reward; R.t += dt; R.at = R.at || [];
      if (R.count > 0 && R.counted < R.count && R.t > 1.4 + R.counted * .7) {R.at.push(R.t); R.counted++; sfx.pop(R.counted);}}
  }
  return dt;
}
export const drawCard = (ctx) => {if (S.g && ui.screen === 'play') draw(ctx, now() / 1000);};
export const drawFx = (ctx, dt) => drawParticles(ctx, dt);
export const busyFx = () => P.length > 0 || FLY.length > 0 || !!S.demoOwl;
export {themeOf, THEMES, INK as INK_COLORS};
export function restyle() {if (S.ch) setUI({theme: themeOf(S.ch)}); else setUI({});}
export function refresh() {setUI({starsV: ui.starsV + 1});}
