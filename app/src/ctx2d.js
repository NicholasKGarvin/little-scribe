/* A small subset of the browser's CanvasRenderingContext2D on top of a Skia canvas, so the
   web app's drawing code (themes, ink, balls, particles) runs unchanged on iPad.
   Like the browser, a path keeps the transform that was current when it was built. */
import {Skia, PaintStyle, StrokeCap, StrokeJoin, TileMode, matchFont} from '@shopify/react-native-skia';

const mul = (m, n) => [ // affine [a,b,c,d,e,f] like DOMMatrix: x' = a x + c y + e
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const inv = m => {const d = m[0] * m[3] - m[1] * m[2];
  return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d];};
const same = (m, n) => m.every((v, i) => Math.abs(v - n[i]) < 1e-9);
const sk = m => Skia.Matrix([m[0], m[2], m[4], m[1], m[3], m[5], 0, 0, 1]);

const colorCache = new Map();
export function color(s) {
  let c = colorCache.get(s);
  if (!c) {c = Skia.Color(s); colorCache.set(s, c);}
  return c;
}
const fonts = new Map();
function fontOf(size) {
  const k = Math.max(4, Math.round(size));
  let f = fonts.get(k);
  if (f === undefined) { // iOS system font; the web test build has no system fonts, so numbers are left out there
    try {f = matchFont({fontFamily: 'System', fontSize: k, fontWeight: '900'});} catch (e) {f = null;}
    fonts.set(k, f);
  }
  return f;
}

class Gradient {
  constructor(make) {this.make = make; this.stops = [];}
  addColorStop(p, c) {this.stops.push([p, c]);}
  shader() {return this.make(this.stops.map(s => color(s[1])), this.stops.map(s => s[0]));}
}

export class Ctx2D {
  constructor(canvas) {
    this.c = canvas; this.p = Skia.Paint(); this.p.setAntiAlias(true);
    this.m = [1, 0, 0, 1, 0, 0]; this.stack = [];
    this.fillStyle = '#000'; this.strokeStyle = '#000'; this.lineWidth = 1; this.lineCap = 'butt'; this.lineJoin = 'miter';
    this.globalAlpha = 1; this.dash = []; this.shadowColor = 'transparent'; this.shadowBlur = 0; this.shadowOffsetX = 0; this.shadowOffsetY = 0;
    this.font = ''; this.textAlign = 'start'; this.textBaseline = 'alphabetic';
    this.path = null; this.pathM = this.m;
  }
  /* state */
  save() {
    this.stack.push([this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin, this.globalAlpha, this.dash,
      this.shadowColor, this.shadowBlur, this.shadowOffsetX, this.shadowOffsetY, this.font, this.textAlign, this.textBaseline]);
    this.c.save();
  }
  restore() {
    const s = this.stack.pop(); if (!s) return;
    [this.m, this.fillStyle, this.strokeStyle, this.lineWidth, this.lineCap, this.lineJoin, this.globalAlpha, this.dash,
      this.shadowColor, this.shadowBlur, this.shadowOffsetX, this.shadowOffsetY, this.font, this.textAlign, this.textBaseline] = s;
    this.c.restore();
  }
  translate(x, y) {this.m = mul(this.m, [1, 0, 0, 1, x, y]); this.c.translate(x, y);}
  scale(x, y) {this.m = mul(this.m, [x, 0, 0, y, 0, 0]); this.c.scale(x, y);}
  rotate(a) {const co = Math.cos(a), si = Math.sin(a); this.m = mul(this.m, [co, si, -si, co, 0, 0]); this.c.rotate(a * 180 / Math.PI, 0, 0);}
  setTransform(a, b, c, d, e, f) {const n = [a, b, c, d, e, f]; this.c.concat(sk(mul(inv(this.m), n))); this.m = n;}
  setLineDash(d) {this.dash = d || [];}
  clearRect() {}
  /* paths */
  beginPath() {this.path = Skia.PathBuilder.Make(); this.pathM = this.m;}
  _pb() {if (!this.path) this.beginPath(); return this.path;}
  moveTo(x, y) {this._pb().moveTo(x, y);}
  lineTo(x, y) {const b = this._pb(); if (b.isEmpty()) b.moveTo(x, y); else b.lineTo(x, y);}
  closePath() {this._pb().close();}
  arc(x, y, r, a0, a1) {   // the app only draws whole circles (0..7)
    if (a1 - a0 >= Math.PI * 2 - 1e-6) this._pb().addCircle(x, y, Math.max(0, r));
    else this._pb().addArc(Skia.XYWHRect(x - r, y - r, 2 * r, 2 * r), a0 * 180 / Math.PI, (a1 - a0) * 180 / Math.PI);
  }
  ellipse(x, y, rx, ry, rot) {
    const b = Skia.PathBuilder.Make(); b.addOval(Skia.XYWHRect(x - rx, y - ry, 2 * rx, 2 * ry));
    if (rot) {const co = Math.cos(rot), si = Math.sin(rot); b.transform(sk([co, si, -si, co, x - co * x + si * y, y - si * x - co * y]));}
    this._pb().addPath(b.build());
  }
  roundRect(x, y, w, h, r) {this._pb().addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r));}
  _path() {
    const b = this._pb();
    if (same(this.pathM, this.m)) return b.build();
    const copy = Skia.PathBuilder.MakeFromPath(b.build()); copy.transform(sk(mul(inv(this.m), this.pathM))); return copy.build();
  }
  /* paint */
  _paint(style, fill) {
    const p = this.p; p.reset(); p.setAntiAlias(true);
    if (fill) p.setStyle(PaintStyle.Fill);
    else {
      p.setStyle(PaintStyle.Stroke); p.setStrokeWidth(this.lineWidth);
      p.setStrokeCap(this.lineCap === 'round' ? StrokeCap.Round : this.lineCap === 'square' ? StrokeCap.Square : StrokeCap.Butt);
      p.setStrokeJoin(this.lineJoin === 'round' ? StrokeJoin.Round : this.lineJoin === 'bevel' ? StrokeJoin.Bevel : StrokeJoin.Miter);
      if (this.dash.length) p.setPathEffect(Skia.PathEffect.MakeDash(this.dash.length % 2 ? this.dash.concat(this.dash) : this.dash, 0));
    }
    if (style instanceof Gradient) {p.setColor(color('#000')); p.setShader(style.shader()); p.setAlphaf(this.globalAlpha);}
    else {p.setColor(color(style)); p.setAlphaf(p.getAlphaf() * this.globalAlpha);}
    if (this.shadowColor !== 'transparent' && (this.shadowBlur || this.shadowOffsetX || this.shadowOffsetY)) {
      const s = this.shadowBlur / 2, sx = Math.hypot(this.m[0], this.m[1]) || 1;   // shadows ignore the transform in the browser
      p.setImageFilter(Skia.ImageFilter.MakeDropShadow(this.shadowOffsetX / sx, this.shadowOffsetY / sx, s / sx, s / sx, color(this.shadowColor), null));
    }
    return p;
  }
  fill() {this.c.drawPath(this._path(), this._paint(this.fillStyle, true));}
  stroke() {this.c.drawPath(this._path(), this._paint(this.strokeStyle, false));}
  fillRect(x, y, w, h) {this.c.drawRect(Skia.XYWHRect(x, y, w, h), this._paint(this.fillStyle, true));}
  createLinearGradient(x0, y0, x1, y1) {
    return new Gradient((cs, ps) => Skia.Shader.MakeLinearGradient({x: x0, y: y0}, {x: x1, y: y1}, cs, ps, TileMode.Clamp));
  }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    return new Gradient((cs, ps) => Skia.Shader.MakeTwoPointConicalGradient({x: x0, y: y0}, r0, {x: x1, y: y1}, r1, cs, ps, TileMode.Clamp));
  }
  /* pictures: im is {img: SkImage, complete} */
  drawImage(im, x, y, w, h) {
    const img = im && (im.img || im); if (!img || !img.width) return;
    const p = this._paint('#000', true); p.setAlphaf(this.globalAlpha);
    this.c.drawImageRect(img, Skia.XYWHRect(0, 0, img.width(), img.height()), Skia.XYWHRect(x, y, w, h), p);
  }
  /* text: the app only uses '900 <size>px ...' */
  fillText(s, x, y) {
    const size = parseFloat((this.font.match(/(\d+(\.\d+)?)px/) || [0, 16])[1]), f = fontOf(size);
    if (!f) return;
    const w = f.measureText(s).width, mt = f.getMetrics();
    if (this.textAlign === 'center') x -= w / 2; else if (this.textAlign === 'right' || this.textAlign === 'end') x -= w;
    if (this.textBaseline === 'middle') y -= (mt.ascent + mt.descent) / 2; else if (this.textBaseline === 'top') y -= mt.ascent;
    this.c.drawText(s, x, y, this._paint(this.fillStyle, true), f);
  }
}
