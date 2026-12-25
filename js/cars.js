// السيارات: هياكل حديثة تُبنى من منحنيات (جانب، سقف، مقدمة) مع زجاج ومقصورة وإضاءة شريطية وجنوط
// تصاميم أصلية بروح السيارات الكهربائية الحديثة، بلا شعارات ولا أسماء شركات
import * as THREE from '../lib/three.module.min.js';

// الترتيب ثابت: مشتريات اللاعبين محفوظة برقم الهيكل
export const BODIES = [
  { id: 'arrow', name: 'السهم', icon: '🏎️', price: 120 },
  { id: 'falcon', name: 'الشاهين', icon: '🦅', price: 250 },
  { id: 'rider', name: 'فارس البر', icon: '🚙', price: 180 },
  { id: 'pearl', name: 'اللؤلؤة', icon: '🚘', price: 180 },
  { id: 'wave', name: 'الموجة', icon: '🌊', price: 250 },
  { id: 'lamp', name: 'المصباح السحري', icon: '🪔', price: 350 },
  { id: 'steel', name: 'الفولاذ', icon: '🛻', price: 300 },
  { id: 'bee', name: 'النحلة', icon: '🐝', price: 120 },
];
export const LAMP_RIDE = 6; // جائزة الغول (رقمها في قائمة المرآب)
// سيارة كل متسابق الأصلية، بترتيب المتسابقين
export const OWN_BODY = [1, 0, 7, 3, 4, 6, 5, 1, 0, 2];

// ---------- أدوات ----------
const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// منحنى يمر بالنقاط دون تموّج (أو خطوط مستقيمة للتصاميم الحادة)
function curve(p, sharp) {
  const n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h;
    if (sharp) return mix(p[i][1], p[i + 1][1], t);
    const a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * p[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * p[i + 1][1] + (b - a) * h * m[i + 1];
  };
}

// مجمّع مثلثات بمادة واحدة: يحسب الإضاءة الناعمة ويُبقي الحواف الأشد من زاوية معينة حادة
class Soup {
  constructor() { this.t = []; }
  tri(a, b, c) { this.t.push(a, b, c); }
  // شبكة نقاط [صف][عمود]، وhint اتجاه الخارج
  grid(g, hint) {
    let s = 0; const q = [], n = [0, 0, 0];
    for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < g[i].length - 1; j++) { const a = g[i][j], b = g[i][j + 1], c = g[i + 1][j + 1], d = g[i + 1][j]; q.push([a, b, c], [a, c, d]); }
    for (const [a, b, c] of q) { cross(a, b, c, n); s += n[0] * hint[0] + n[1] * hint[1] + n[2] * hint[2]; }
    for (const [a, b, c] of q) if (s >= 0) this.tri(a, b, c); else this.tri(a, c, b);
  }
  geo(deg) {
    const T = this.t, N = T.length, F = new Float32Array(N), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), map = new Map(), n = [0, 0, 0], lim = Math.cos(deg * Math.PI / 180);
    for (let i = 0; i < N; i += 3) { cross(T[i], T[i + 1], T[i + 2], n); F[i] = n[0]; F[i + 1] = n[1]; F[i + 2] = n[2]; }
    const key = (p) => Math.round(p[0] * 500) + ',' + Math.round(p[1] * 500) + ',' + Math.round(p[2] * 500);
    for (let i = 0; i < N; i++) { const k = key(T[i]); if (!map.has(k)) map.set(k, []); map.get(k).push(i - i % 3); }
    for (let i = 0; i < N; i++) {
      const f = i - i % 3, l = Math.hypot(F[f], F[f + 1], F[f + 2]) || 1; let x = 0, y = 0, z = 0;
      for (const o of map.get(key(T[i]))) { const m = Math.hypot(F[o], F[o + 1], F[o + 2]) || 1; if ((F[f] * F[o] + F[f + 1] * F[o + 1] + F[f + 2] * F[o + 2]) / (l * m) >= lim) { x += F[o]; y += F[o + 1]; z += F[o + 2]; } }
      const d = Math.hypot(x, y, z) || 1; nor.set([x / d, y / d, z / d], i * 3); pos.set(T[i], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
  }
}
function cross(a, b, c, o) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx;
}
const mir = (g) => g.map((r) => r.map((p) => [-p[0], p[1], p[2]]));

// دمج أشكال لها المادة نفسها (بألوان عند الحاجة)
const tc = new THREE.Color();
function merge(list, colors) {
  let n = 0; const P = list.map((e) => { let g = e.g.index ? e.g.toNonIndexed() : e.g; if (e.m) { if (g === e.g) g = g.clone(); g.applyMatrix4(e.m); } n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = colors ? new Float32Array(n * 3) : null; let o = 0;
  P.forEach((g, i) => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); const c = g.attributes.position.count; if (col) { tc.set(list[i].c === undefined ? 0xffffff : list[i].c); for (let k = 0; k < c; k++) { col[(o + k) * 3] = tc.r; col[(o + k) * 3 + 1] = tc.g; col[(o + k) * 3 + 2] = tc.b; } } o += c; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.userData.shared = true; // مشتركة بين كل السيارات من هذا الطراز، لا تُحذف مع السيارة
  return g;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
function rbox(w, h, d, r = 0.06) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.lineTo(-x, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 }); g.translate(0, 0, r - d / 2); return g;
}

// ---------- المواصفات ----------
// كل النقاط [ع، ارتفاع] من الخلف إلى الأمام. F/R نهايتا الجانب، وbowF/bowR بروز المقدمة والمؤخرة في الوسط
const SOFT = [[0, 0.9], [0.1, 0.955], [0.42, 1], [0.72, 0.99], [0.88, 0.965], [0.95, 0.935], [1, 0.885]];
const BOXY = [[0, 0.95], [0.08, 0.985], [0.4, 1], [0.86, 0.995], [0.95, 0.98], [1, 0.95]];
const FLAT = [[0, 0.93], [0.55, 1], [1, 0.94]];
const SPEC = {
  // كوبيه رياضية منخفضة
  arrow: {
    F: 2.62, R: -2.6, W: 1.36, bowF: 0.52, bowR: 0.24, sill: 0.27, wz: [1.86, -1.8], r: [0.5, 0.53], prof: SOFT, tF: 0.1, tR: 0.05, flare: 0.075,
    belt: [[-2.6, 1.12], [-1.8, 1.2], [-0.7, 1.06], [0.6, 1.0], [1.3, 1.05], [1.86, 1.08], [2.3, 0.9], [2.62, 0.7]], crown: 0.06,
    roof: [[-2.25, 1.13], [-1.5, 1.42], [-0.6, 1.66], [0.05, 1.7], [0.45, 1.62], [1.45, 1.02]], rf: 0.4, rr: -0.75, side: [-1.35, 1.2], tumble: 0.42, roofMat: 'dark', wheel: 'blade', seat: 0.9, fit: 0.9,
    light: 'slash', tail: 'bar', wing: 1, diff: 1, scoop: 1,
  },
  // سيدان انسيابية كهربائية
  falcon: {
    F: 2.62, R: -2.68, W: 1.31, bowF: 0.42, bowR: 0.26, sill: 0.3, wz: [1.88, -1.86], r: [0.5, 0.5], prof: SOFT, tF: 0.1, tR: 0.08, flare: 0.035,
    belt: [[-2.68, 1.17], [-1.86, 1.2], [-0.6, 1.14], [0.8, 1.1], [1.88, 1.07], [2.32, 0.95], [2.62, 0.8]], crown: 0.075,
    roof: [[-2.4, 1.19], [-1.6, 1.55], [-0.7, 1.83], [0.1, 1.87], [0.55, 1.77], [1.52, 1.12]], rf: 0.5, rr: -1.0, side: [-1.75, 1.3], tumble: 0.36, roofMat: 'dark', wheel: 'aero', seat: 1,
    light: 'blade', tail: 'wrap', lip: 1,
  },
  // دفع رباعي صندوقي فاخر
  rider: {
    F: 2.62, R: -2.62, W: 1.36, bowF: 0.12, bowR: 0.06, sill: 0.46, wz: [1.86, -1.76], r: [0.58, 0.58], prof: BOXY, tF: 0.03, tR: 0.02, flare: 0, deg: 32,
    belt: [[-2.62, 1.44], [0, 1.42], [1.3, 1.42], [2.4, 1.36], [2.62, 1.31]], crown: 0.05,
    roof: [[-2.66, 1.45], [-2.52, 2.22], [-2.3, 2.3], [0.5, 2.3], [0.66, 2.24], [1.06, 1.42]], rf: 0.62, rr: -2.42, side: [-2.3, 0.94], tumble: 0.1, roofMat: 'paint', wheel: 'star', seat: 1.12, clad: 1,
    light: 'round', tail: 'block', rack: 1, spare: 1, grille: 1,
  },
  // سيدان فاخرة بخطوط هادئة وكروم
  pearl: {
    F: 2.68, R: -2.72, W: 1.31, bowF: 0.34, bowR: 0.2, sill: 0.3, wz: [1.92, -1.84], r: [0.51, 0.51], prof: SOFT, tF: 0.08, tR: 0.07, flare: 0.03,
    belt: [[-2.72, 1.19], [-1.84, 1.23], [-0.4, 1.17], [0.9, 1.13], [1.92, 1.1], [2.4, 1.0], [2.68, 0.86]], crown: 0.085,
    roof: [[-2.2, 1.21], [-1.45, 1.62], [-0.75, 1.88], [0.1, 1.92], [0.55, 1.82], [1.4, 1.15]], rf: 0.5, rr: -0.98, side: [-1.6, 1.2], tumble: 0.34, roofMat: 'paint', wheel: 'multi', seat: 1.02,
    light: 'dragon', tail: 'knot', chrome: 1,
  },
  // كروس أوفر عائلية
  wave: {
    F: 2.52, R: -2.56, W: 1.33, bowF: 0.36, bowR: 0.2, sill: 0.36, wz: [1.8, -1.76], r: [0.54, 0.54], prof: SOFT, tF: 0.09, tR: 0.06, flare: 0.04,
    belt: [[-2.56, 1.36], [-1.76, 1.36], [-0.4, 1.28], [0.8, 1.24], [1.8, 1.2], [2.25, 1.08], [2.52, 0.94]], crown: 0.085,
    roof: [[-2.6, 1.36], [-2.2, 1.78], [-1.7, 2.04], [-0.5, 2.14], [0.2, 2.12], [0.6, 2.0], [1.5, 1.26]], rf: 0.55, rr: -1.75, side: [-2.1, 1.26], tumble: 0.27, roofMat: 'dark', wheel: 'star', seat: 1.1, clad: 1,
    light: 'split', tail: 'bar', roofWing: 1,
  },
  // سيارة خارقة ذهبية التفاصيل
  lamp: {
    F: 2.56, R: -2.56, W: 1.42, bowF: 0.66, bowR: 0.2, sill: 0.24, wz: [1.84, -1.74], r: [0.5, 0.56], prof: SOFT, tF: 0.12, tR: 0.03, flare: 0.12,
    belt: [[-2.56, 1.16], [-1.74, 1.24], [-0.6, 1.0], [0.6, 0.92], [1.3, 1.0], [1.84, 1.09], [2.25, 0.88], [2.56, 0.62]], crown: 0.05,
    roof: [[-2.0, 1.16], [-1.2, 1.44], [-0.35, 1.63], [0.25, 1.62], [0.6, 1.5], [1.6, 0.94]], rf: 0.55, rr: -0.5, side: [-0.75, 1.3], tumble: 0.5, roofMat: 'dark', wheel: 'gold', seat: 0.86, fit: 0.84,
    light: 'fang', tail: 'ring', wing: 2, diff: 1, scoop: 1, gold: 1,
  },
  // شاحنة فولاذية حادة الزوايا
  steel: {
    F: 2.72, R: -2.86, W: 1.36, bowF: 0.16, bowR: 0.02, sill: 0.44, wz: [1.86, -1.84], r: [0.57, 0.57], prof: FLAT, tF: 0.05, tR: 0.02, flare: 0, sharp: 1, deg: 9,
    belt: [[-2.86, 1.36], [1.5, 1.24], [2.72, 1.06]], crown: 0.01,
    roof: [[-2.84, 1.38], [0.28, 2.18], [1.72, 1.25]], rf: 0.28, rr: -0.8, side: [-1.25, 1.52], tumble: 0.34, roofMat: 'dark', wheel: 'steel', seat: 1.0, fit: 0.92, clad: 2, bed: 1,
    light: 'line', tail: 'line',
  },
  // سيارة مدينة صغيرة مرحة
  bee: {
    F: 2.22, R: -2.18, W: 1.27, bowF: 0.34, bowR: 0.2, sill: 0.32, wz: [1.6, -1.56], r: [0.49, 0.49], prof: SOFT, tF: 0.1, tR: 0.08, flare: 0.05,
    belt: [[-2.18, 1.28], [-1.56, 1.3], [0, 1.22], [0.9, 1.19], [1.6, 1.14], [1.98, 1.03], [2.22, 0.9]], crown: 0.1,
    roof: [[-2.2, 1.3], [-1.95, 1.72], [-1.55, 2.0], [-0.5, 2.09], [0.2, 2.06], [0.55, 1.95], [1.3, 1.2]], rf: 0.5, rr: -1.65, side: [-1.7, 1.08], tumble: 0.26, roofMat: 'dark', wheel: 'aero', seat: 1.1,
    light: 'oval', tail: 'dots', roofWing: 1, stripes: 1,
  },
};

// ---------- البناء ----------
const NT = [0, 0.05, 0.12, 0.24, 0.42, 0.58, 0.72, 0.82, 0.89, 0.95, 1], NU = [-1, -0.94, -0.84, -0.7, -0.5, -0.25, 0, 0.25, 0.5, 0.7, 0.84, 0.94, 1];
function build(kind, open) {
  const s = SPEC[kind], sharp = s.sharp, W = s.W, belt = curve(s.belt, sharp), roof = curve(s.roof, sharp), prof = curve(s.prof, sharp), sill = s.sill;
  const S = {}, L = {}, soup = (m) => S[m] || (S[m] = new Soup());
  // قطعة جاهزة: مادة، شكل، موضع، دوران، لون
  const add = (m, g, x = 0, y = 0, z = 0, r, c, k) => { const o = new THREE.Object3D(); o.position.set(x, y, z); if (r) o.rotation.set(...r); if (k) o.scale.set(...k); o.updateMatrix(); (L[m] = L[m] || []).push({ g, m: o.matrix.clone(), c }); };
  const both = (f) => { f(1); f(-1); };
  const zr = s.roof[0][0], zf = s.roof[s.roof.length - 1][0], AR = s.r.map((r) => r + (s.clad ? 0.08 : 0.055));
  const plan = (z) => 1 - s.tF * sm((z - 0.9) / (s.F - 0.9)) - s.tR * sm((-0.9 - z) / (-0.9 - s.R));
  const half = (z, y) => { const t = (y - sill) / (belt(z) - sill); let w = W * plan(z) * prof(t); if (s.flare) for (const c of s.wz) w += s.flare * Math.exp(-Math.pow((z - c) / 0.62, 2)) * sm(t * 3) * (1 - 0.35 * sm((t - 0.7) / 0.3)); return w; };
  // ميل الواجهة: أبرز نقطة عند ارتفاع المصد
  const rake = (y, e) => e > 0 ? (sharp ? 0.22 : 0.3) * Math.pow(Math.max(0, Math.abs(y - 0.62) - 0.06), 2) * (y > 0.62 ? 2 : 1.2) : 0.22 * Math.pow(Math.max(0, Math.abs(y - 0.8) - 0.1), 2);
  const kE = (z) => z > 0 ? sm((z - s.F + 0.45) / 0.45) : sm((s.R + 0.45 - z) / 0.45);
  const bow = (u, e) => (e > 0 ? s.bowF : s.bowR) * (1 - Math.pow(Math.abs(u), sharp ? 1.6 : 2.5));
  const sideP = (z, y, o = 0) => [half(z, y) + o, y, z - Math.sign(z) * kE(z) * rake(y, z)];
  const endP = (e, u, y, o = 0) => { const z = e > 0 ? s.F : s.R; return [u * half(z, y), y, z + e * (bow(u, e) - rake(y, e) + o)]; };
  const topP = (z, u, dy = 0) => { const e = Math.sign(z), b = belt(z), k = e > 0 ? sm((z - s.F + 1.1) / 1.1) : sm((s.R + 0.5 - z) / 0.5); return [u * half(z, b), b + s.crown * (1 - u * u) * (1 - kE(z)) + dy, z + e * (k * bow(u, e) - kE(z) * rake(b, e))]; };
  const SK = soup('paint');

  // ---- جانبا البدن مع فتحات العجلات ----
  const cols = [], arch = (i) => { const c = s.wz[i], R = AR[i], ay = s.r[i], C = []; C.push([c - R, sill]); for (let k = 0; k <= 16; k++) { const a = Math.PI * (1 - k / 16); let z = c + Math.cos(a) * R, y = ay + Math.sin(a) * R; if (sharp) { const q = k / 16 * 2 - 1; z = c + q * R; y = ay + Math.min(1, (1 - Math.abs(q)) * 2.1) * R * 0.84; } C.push([z, y]); } C.push([c + R, sill]); return C; };
  const seg = (a, b, n) => { for (const z of range(a, b, n).slice(1, -1)) cols.push([z, sill]); };
  cols.push([s.R, sill]); seg(s.R, s.wz[1] - AR[1], 4); cols.push(...arch(1)); seg(s.wz[1] + AR[1], s.wz[0] - AR[0], 14); cols.push(...arch(0)); seg(s.wz[0] + AR[0], s.F, 5); cols.push([s.F, sill]);
  const sg = cols.map(([z, yb]) => NT.map((t) => sideP(z, mix(yb, belt(z), t)))); SK.grid(sg, [1, 0, 0]); SK.grid(mir(sg), [-1, 0, 0]);
  // ---- الواجهتان ----
  for (const e of [1, -1]) { const z = e > 0 ? s.F : s.R; SK.grid(NT.map((t) => NU.map((u) => endP(e, u, mix(sill, belt(z), t)))), [0, 0, e]); }
  // ---- غطاء المقدمة والصندوق الخلفي وحافة النوافذ ----
  SK.grid(range(zf - 0.14, s.F, 14).map((z) => NU.map((u) => topP(z, u))), [0, 1, 0]);
  const deck = open ? -0.95 : Math.max(zr + 0.12, s.R + 0.1);
  SK.grid(range(s.R, deck, open ? 14 : 8).map((z) => NU.map((u) => topP(z, u))), [0, 1, 0]);
  const cb = (z) => half(z, belt(z)) - 0.035;
  { const g = range(Math.min(deck, zr), zf, 18).map((z) => [topP(z, 1), [cb(z) - 0.16, belt(z) + 0.004, z]]); soup('dark').grid(g, [0, 1, 0]); soup('dark').grid(mir(g), [0, 1, 0]); }

  const two = kind === 'arrow' || kind === 'lamp';
  // ---- المقصورة الزجاجية ----
  const cw = (z, y) => cb(z) - s.tumble * Math.pow(Math.max(0, y - belt(z)), 1.12);
  const yF = roof(s.rf), yR = roof(s.rr), rc = sharp ? 0.012 : 0.07;
  const cabP = (z, u, o = 0) => { const y = Math.max(roof(z), belt(z)), x = cw(z, y); let k = 0; if (z > s.rf) k = (yF - y) / (yF - belt(zf)) * 0.22; else if (z < s.rr) k = -(yR - y) / (yR - belt(zr)) * (kind === 'rider' ? 0.03 : 0.16); return [u * x, y + rc * (1 - u * u) + o, z + (sharp ? 0 : k * (1 - u * u))]; };
  const cabS = (z, t, o = 0) => { const b = belt(z), y = mix(b, Math.max(roof(z), b), t); return [cw(z, y) + o, y, z]; };
  const top = (a, b, n, m, o = 0, us = NU) => soup(m).grid(range(a, b, n).map((z) => us.map((u) => cabP(z, u, o))), [0, 1, 0]);
  const sideW = (a, b, n, m, o = 0, t0 = 0, t1 = 1) => { const g = range(a, b, n).map((z) => range(t0, t1, 5).map((t) => cabS(z, t, o))); soup(m).grid(g, [1, 0, 0]); soup(m).grid(mir(g), [-1, 0, 0]); };
  const rail = (a, b, n, m, r) => { for (const q of [1, -1]) { const pts = range(a, b, n).map((z) => { const p = cabP(z, 1); return new THREE.Vector3(q * (p[0] - r * 0.35), p[1] - r * 0.25, p[2]); }); add(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', sharp ? 0 : 0.5), n + 4, r, 5)); } };
  top(s.rf, zf, 10, 'glass');
  if (!open) {
    top(s.rr, s.rf, 10, s.roofMat); top(zr, s.rr, 12, s.bed ? 'dark' : 'tint');
    // بطانة السقف من الداخل، وزجاج خلفي مظلل
    soup('dark').grid(range(s.rr - 0.1, s.rf, 10).map((z) => NU.map((u) => cabP(z, u * 0.97, -0.035))), [0, -1, 0]);
    const zb = two ? s.side[0] : (s.side[0] + s.side[1]) / 2 - 0.05; sideW(zb, s.side[1], 14, 'glass'); if (!two) sideW(s.side[0], zb, 12, 'tint'); sideW(s.side[1], zf, 4, 'dark'); if (s.side[0] > zr + 0.05) sideW(zr, s.side[0], 8, 'paint');
    rail(zr, zf, 26, 'paint', sharp ? 0.045 : 0.036);
    // العمود الأوسط، وخط لامع أسفل النوافذ
    const mid = (s.side[0] + s.side[1]) / 2 - (s.side[0] > -1 ? 9 : 0.05); if (mid > -5) sideW(mid - 0.07, mid + 0.07, 1, 'dark', 0.006);
    if (kind === 'rider' || kind === 'wave') sideW(-1.62, -1.5, 1, 'dark', 0.006);
    sideW(s.side[0], s.side[1] + 0.12, 22, s.chrome ? 'chrome' : 'dark', 0.008, 0, 0.05);
  } else { rail(s.rf, zf, 10, 'paint', 0.05); const p = cabP(s.rf, 1); add('paint', new THREE.CapsuleGeometry(0.05, p[0] * 2 - 0.1, 3, 8), 0, p[1] + 0.02, s.rf, [0, 0, Math.PI / 2]); }

  // ---- خطوط وقطع على سطح البدن ----
  // شريط يتبع مساراً [ع، ص] على الجانب
  const strip = (m, path, w, o = 0.008) => {
    const g = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nz = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; return [sideP(p[0] - nz, p[1] - ny, o), sideP(p[0] + nz, p[1] + ny, o)]; });
    soup(m).grid(g, [1, 0, 0]); soup(m).grid(mir(g), [-1, 0, 0]);
  };
  // رقعة على الواجهة الأمامية (e=1) أو الخلفية (e=-1): حدودها دوال من u
  const face = (m, e, u0, u1, y0, y1, o = 0.012, n = 12) => {
    const f = (q, u) => typeof q === 'function' ? q(u) : q, g = range(0, 1, 4).map((t) => range(u0, u1, n).map((u) => endP(e, u, mix(f(y0, u), f(y1, u), t), o)));
    soup(m).grid(g, [0, 0, e]);
  };
  const pair = (m, e, u0, u1, y0, y1, o, n) => { face(m, e, u0, u1, y0, y1, o, n); const w = (q) => typeof q === 'function' ? (u) => q(-u) : q; face(m, e, -u1, -u0, w(y0), w(y1), o, n); };
  const sideBox = (m, z0, z1, y0, y1, o = 0.01, n = 5) => { const f = (q, z) => typeof q === 'function' ? q(z) : q, g = range(z0, z1, n).map((z) => range(0, 1, 3).map((t) => sideP(z, mix(f(y0, z), f(y1, z), t), o))); soup(m).grid(g, [1, 0, 0]); soup(m).grid(mir(g), [-1, 0, 0]); };
  // فواصل الأبواب والمقابض
  const d1 = Math.min(s.side[1] - 0.12, s.wz[0] - AR[0] - 0.12), d2 = two ? -0.72 : (s.side[0] + s.side[1]) / 2 - 0.05, lo = sill + 0.12, door = (z, lean = 0) => range(0, 1, 8).map((t) => [z + lean * (1 - t), mix(lo, belt(z) - 0.02, t)]);
  strip('dark', door(d1, 0.1), 0.022); strip('dark', door(d2), 0.022); if (!two) { const d3 = s.wz[1] + AR[1] + 0.02; strip('dark', range(0, 1, 8).map((t) => [mix(d3 + 0.1, d3 - 0.25, sm(t)), mix(lo + 0.05, belt(d3) - 0.02, t)]), 0.022); strip('dark', range(d3 + 0.1, d1 + 0.1, 12).map((z) => [z, lo]), 0.022); } else strip('dark', range(d2, d1 + 0.1, 10).map((z) => [z, lo]), 0.022);
  if (!sharp) { strip(s.chrome ? 'chrome' : 'dark', range(d2 + 0.1, d2 + 0.42, 3).map((z) => [z, belt(z) - 0.17]), 0.05, 0.02); if (!two) strip(s.chrome ? 'chrome' : 'dark', range(d2 - 0.82, d2 - 0.5, 3).map((z) => [z, belt(z) - 0.17]), 0.05, 0.02); }
  // عتبات سفلية داكنة، وحواف العجلات لسيارات البر
  sideBox('dark', s.wz[1] + AR[1], s.wz[0] - AR[0], sill, sill + (s.clad ? 0.16 : 0.09), 0.014, 12);
  if (s.chrome) strip('chrome', range(s.wz[1] + AR[1] + 0.05, s.wz[0] - AR[0] - 0.05, 12).map((z) => [z, sill + 0.13]), 0.03, 0.016);
  if (s.clad) for (const i of [0, 1]) { const c = s.wz[i], R = AR[i] + 0.05; strip('dark', sharp ? [[-1, 0], [-0.5, 1], [0.5, 1], [1, 0]].reduce((o, p, k, q) => { if (k) for (let j = 1; j <= 5; j++) o.push([c + mix(q[k - 1][0], p[0], j / 5) * R, s.r[i] - 0.06 + mix(q[k - 1][1], p[1], j / 5) * (R * 0.84 + 0.06)]); else o.push([c - R, s.r[i] - 0.06]); return o; }, []) : range(0, 1, 18).map((t) => { const a = Math.PI * (1.02 - t * 1.04); return [c + Math.cos(a) * R, s.r[i] + Math.sin(a) * R]; }), 0.13, 0.03); }
  // تجاويف العجلات من الداخل
  for (const i of [0, 1]) both((q) => add('well', new THREE.CylinderGeometry(AR[i], AR[i], 0.62, 16, 1, true, -0.25, Math.PI + 0.5), q * (W - (i ? 0.44 : 0.52)), s.r[i], s.wz[i], [0, 0, Math.PI / 2], 0, sharp ? [0.8, 1, 1] : null));
  add('vc', box(1.5, 0.5, s.F - s.R + 0.1), 0, sill + 0.21, (s.F + s.R) / 2, null, 0x08090b); // أرضية وهيكل

  // ---- المصابيح والشبك ----
  const bF = belt(s.F), bR = belt(s.R), H = 'head', T = 'tail', D = 'dark';
  const plate = (e, y) => face('vc_plate', e, -0.2, 0.2, y - 0.055, y + 0.055, 0.03, 3);
  if (s.light === 'slash') { pair(D, 1, 0.6, 0.97, (u) => 0.52 + (u - 0.6) * 0.16, (u) => 0.6 + (u - 0.6) * 0.2, 0.012); pair(H, 1, 0.63, 0.96, (u) => 0.555 + (u - 0.6) * 0.17, (u) => 0.585 + (u - 0.6) * 0.19, 0.02); face(D, 1, -0.5, 0.5, 0.31, (u) => 0.45 - u * u * 0.12, 0.012); pair(D, 1, 0.62, 0.92, 0.32, (u) => 0.36 + (u - 0.6) * 0.3, 0.012); }
  if (s.light === 'blade') { pair(D, 1, 0.56, 0.99, (u) => 0.655 + (u - 0.56) * 0.06, (u) => 0.72 + (u - 0.56) * 0.12, 0.01); pair(H, 1, 0.6, 0.985, (u) => 0.695 + (u - 0.56) * 0.1, (u) => 0.722 + (u - 0.56) * 0.115, 0.02); sideBox(H, s.F - 0.2, s.F, 0.73, 0.765, 0.012); face(D, 1, -0.68, 0.68, 0.34, (u) => 0.43 - u * u * 0.06, 0.012); pair(D, 1, 0.76, 0.93, 0.36, 0.5, 0.012, 4); }
  if (s.light === 'dragon') { face(D, 1, -0.62, 0.62, 0.36, (u) => 0.56 - u * u * 0.18, 0.012); for (const y of [0.4, 0.455, 0.51]) face('chrome', 1, -0.62 + (y - 0.36) * 1.6, 0.62 - (y - 0.36) * 1.6, y, y + 0.014, 0.024); face('chrome', 1, -0.98, 0.98, 0.775, 0.8, 0.02, 20); pair(D, 1, 0.52, 0.985, 0.68, 0.77, 0.012); pair(H, 1, 0.55, 0.98, 0.735, 0.762, 0.022); pair(H, 1, 0.6, 0.72, 0.69, 0.715, 0.022, 3); pair(H, 1, 0.78, 0.9, 0.69, 0.715, 0.022, 3); }
  if (s.light === 'split') { face(D, 1, -0.98, 0.98, 0.825, 0.875, 0.01, 20); face(H, 1, -0.97, 0.97, 0.842, 0.862, 0.02, 20); pair(D, 1, 0.66, 0.95, 0.58, 0.74, 0.012, 5); pair(H, 1, 0.71, 0.79, 0.62, 0.7, 0.024, 3); pair(H, 1, 0.83, 0.91, 0.62, 0.7, 0.024, 3); face(D, 1, -0.62, 0.62, 0.42, 0.56, 0.012); face('chrome', 1, -0.5, 0.5, 0.36, 0.39, 0.014); }
  if (s.light === 'fang') { pair(D, 1, 0.48, 0.96, (u) => 0.45 + (u - 0.48) * 0.12, (u) => 0.53 + (u - 0.48) * 0.12, 0.012); pair(H, 1, 0.52, 0.95, (u) => 0.495 + (u - 0.48) * 0.12, (u) => 0.52 + (u - 0.48) * 0.12, 0.022); pair(H, 1, 0.9, 0.95, 0.34, 0.5, 0.022, 2); face(D, 1, -0.34, 0.34, 0.27, 0.4, 0.012); pair(D, 1, 0.44, 0.85, 0.28, 0.42, 0.012); face('trim', 1, -0.92, 0.92, 0.245, 0.27, 0.05, 20); }
  if (s.light === 'line') { face(D, 1, -0.99, 0.99, bF - 0.13, bF - 0.045, 0.006, 12); face(H, 1, -0.985, 0.985, bF - 0.1, bF - 0.066, 0.014, 12); face(D, 1, -0.97, 0.97, sill, sill + 0.24, 0.016); pair(H, 1, 0.66, 0.86, 0.6, 0.635, 0.026, 3); }
  if (s.light === 'round') { face(D, 1, -0.98, 0.98, 0.94, 1.23, 0.01); both((q) => { const p = endP(1, 0.76, 1.085); add('chrome', new THREE.TorusGeometry(0.155, 0.022, 8, 28), q * p[0], 1.085, p[2] + 0.03); add('vc', cyl(0.15, 0.15, 0.04, 24), q * p[0], 1.085, p[2] + 0.01, [Math.PI / 2, 0, 0], 0x20242c); add(H, new THREE.RingGeometry(0.092, 0.132, 28), q * p[0], 1.085, p[2] + 0.034); add(H, new THREE.CircleGeometry(0.05, 18), q * p[0], 1.085, p[2] + 0.034); }); for (let k = 0; k < 5; k++) face('chrome', 1, -0.55, 0.55, 0.975 + k * 0.05, 0.99 + k * 0.05, 0.03); face(D, 1, -1, 1, sill, 0.78, 0.09); face('chrome', 1, -0.4, 0.4, 0.53, 0.6, 0.105); pair(H, 1, 0.7, 0.84, 0.62, 0.66, 0.1, 3); }
  if (s.light === 'oval') { face(D, 1, -0.95, 0.95, (u) => 0.7 + Math.pow(Math.abs(u), 6) * 0.05, (u) => 0.84 - Math.pow(Math.abs(u), 6) * 0.05, 0.01, 24); both((q) => { const p = endP(1, 0.73, 0.77), a = 0.52 * q; add(H, new THREE.TorusGeometry(0.082, 0.02, 8, 24), q * p[0], 0.77, p[2] + 0.02, [0, a, 0]); add('chrome', new THREE.SphereGeometry(0.055, 12, 8), q * p[0], 0.77, p[2], [0, a, 0]); }); face(D, 1, -0.55, 0.55, 0.38, (u) => 0.5 - u * u * 0.12, 0.012); }
  if (s.tail === 'bar') { const y = bR - 0.16; face(D, -1, -0.99, 0.99, y - 0.06, y + 0.06, 0.008, 20); face(T, -1, -0.985, 0.985, y - 0.018, y + 0.022, 0.018, 20); pair(T, -1, 0.72, 0.97, y - 0.045, y - 0.03, 0.018, 4); sideBox(T, s.R, s.R + 0.16, y - 0.012, y + 0.022, 0.012); }
  if (s.tail === 'wrap') { const y = bR - 0.17; pair(D, -1, 0.44, 0.995, (u) => y - 0.07 * sm((u - 0.44) * 4), y + 0.055, 0.008); pair(T, -1, 0.47, 0.99, y + 0.018, y + 0.042, 0.018); pair(T, -1, 0.66, 0.99, y - 0.052, y - 0.03, 0.018); pair(T, -1, 0.955, 0.99, y - 0.05, y + 0.04, 0.018, 2); sideBox(T, s.R, s.R + 0.24, y + 0.014, y + 0.04, 0.012); }
  if (s.tail === 'knot') { const y = bR - 0.17; face(D, -1, -0.99, 0.99, y - 0.05, y + 0.055, 0.008, 20); face(T, -1, -0.985, 0.985, y + 0.025, y + 0.04, 0.018, 20); for (let k = 0; k < 4; k++) pair(T, -1, 0.56 + k * 0.11, 0.62 + k * 0.11, (u) => y - 0.04 + (u % 0.11) * 0.1, y + 0.015, 0.018, 2); face('chrome', -1, -0.9, 0.9, 0.42, 0.445, 0.02, 16); }
  if (s.tail === 'line') { face(D, -1, -0.99, 0.99, bR - 0.16, bR - 0.05, 0.006); face(T, -1, -0.985, 0.985, bR - 0.125, bR - 0.085, 0.014); pair(D, -1, 0.0, 0.002, 0.7, bR - 0.18, 0.01, 1); face(D, -1, -1, 1, sill, sill + 0.24, 0.05); pair(D, -1, 0.83, 0.845, sill + 0.24, bR - 0.17, 0.01, 1); }
  if (s.tail === 'ring') { both((q) => { for (const u of [0.5, 0.76]) { const p = endP(-1, u, 0.92); add(D, cyl(0.125, 0.125, 0.04, 24), q * p[0], 0.92, p[2] + 0.01, [Math.PI / 2, 0, 0]); add(T, new THREE.TorusGeometry(0.09, 0.02, 8, 24), q * p[0], 0.92, p[2] - 0.02); } }); face(T, -1, -0.38, 0.38, 0.925, 0.94, 0.012); face('trim', -1, -0.94, 0.94, 1.09, 1.11, 0.02, 16); }
  if (s.tail === 'block') { pair(T, -1, 0.82, 0.95, 0.88, 1.14, 0.03, 2); pair(D, -1, 0.8, 0.97, 0.86, 1.16, 0.015, 2); face(D, -1, -1, 1, sill, 0.68, 0.1); }
  if (s.tail === 'dots') { const y = bR - 0.2; face(D, -1, -0.95, 0.95, y - 0.08, y + 0.08, 0.008, 20); both((q) => { const p = endP(-1, 0.76, y); add(T, new THREE.TorusGeometry(0.062, 0.018, 8, 22), q * p[0], y, p[2] - 0.02, [0, 0.35 * q, 0]); }); }
  // مصد خلفي داكن وناشر هواء، ولوحتان
  if (!sharp && s.tail !== 'block') face(D, -1, -0.96, 0.96, sill, (u) => sill + 0.2 - Math.pow(Math.abs(u), 4) * 0.08, 0.02, 16);
  if (s.diff) for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) add(D, box(0.03, 0.16, 0.34), x, sill + 0.04, s.R - s.bowR * 0.4);
  if (s.tail !== 'block') plate(-1, sill + (sharp ? 0.36 : 0.32));
  // غطاء المقدمة: خطا الفصل وتقويسة
  { const g = (u, w) => range(zf + 0.12, s.F - 0.12, 12).map((z) => { const v = u + (z - zf) * -0.03; return [topP(z, v, 0.005), topP(z, v + w, 0.005)]; }); if (!sharp) for (const q of [0.84, -0.862]) soup(D).grid(g(q, 0.022).map((r, i, a) => q < 0 ? mir(g(0.84, 0.022))[i] : a[i]), [0, 1, 0]); }
  if (s.stripes) for (const u of [-0.3, 0.14]) { soup('trim').grid(range(zf + 0.1, s.F - 0.02, 12).map((z) => [0, 0.08, 0.16].map((q) => topP(z, u + q, 0.007))), [0, 1, 0]); if (!open) top(s.rr, s.rf - 0.02, 8, 'trim', 0.008, [u, u + 0.08, u + 0.16]); }
  if (s.gold) { for (const u of [-0.045]) soup('trim').grid(range(zf + 0.2, s.F, 12).map((z) => [0, 0.045, 0.09].map((q) => topP(z, u + q, 0.007))), [0, 1, 0]); strip('trim', range(-1.05, 1.15, 14).map((z) => [z, mix(0.5, 0.36, (z + 1.05) / 2.2)]), 0.045, 0.014); }
  // فتحات هواء جانبية للسيارات الرياضية
  if (s.scoop) sideBox(D, -1.16, -0.78, (z) => 0.5 + (z + 1.16) * 0.3, (z) => 0.92 - (z + 1.16) * 0.55, 0.012);
  // الأجنحة
  if (s.wing) { const y = belt(-2.3) + (s.wing > 1 ? 0.42 : 0.2), w = s.wing > 1 ? 2.5 : 2.1; add(s.wing > 1 ? 'trim' : D, rbox(w, 0.06, 0.4, 0.028), 0, y, -2.5, [0.14, 0, 0]); both((q) => { add(D, box(0.05, y - belt(-2.3) + 0.1, 0.22), q * 0.62, (y + belt(-2.3)) / 2, -2.42, [0.2, 0, 0]); if (s.wing > 1) add('paint', rbox(0.05, 0.24, 0.5, 0.02), q * w / 2, y - 0.02, -2.5); }); }
  if (s.lip) add(D, rbox(1.9, 0.035, 0.16, 0.015), 0, bR + 0.045, s.R - 0.02, [0.2, 0, 0]);
  if (s.roofWing && !open) { const p = cabP(s.rr - 0.22, 1); add('paint', rbox(p[0] * 1.9, 0.05, 0.42, 0.022), 0, p[1] + 0.16, s.rr - 0.28, [-0.06, 0, 0]); }
  // المرايا
  both((q) => { const z = s.side[1] - 0.2, b = belt(z), x = cb(z); add('paint', sharp || kind === 'rider' ? rbox(0.26, 0.19, 0.12, 0.03) : new THREE.SphereGeometry(0.12, 14, 10), q * (x + 0.17), b + 0.13, z, null, 0, sharp || kind === 'rider' ? null : [1.15, 0.72, 0.75]); add(D, box(0.18, 0.035, 0.06), q * (x + 0.03), b + 0.045, z); });
  // إضافات سيارة البر: حامل سقف، عجلة احتياطية، شبك
  if (s.rack && !open) { both((q) => { add(D, cyl(0.03, 0.03, 2.5, 8), q * 0.98, 2.44, -0.95, [Math.PI / 2, 0, 0]); for (const z of [-2.0, -0.95, 0.1]) add(D, box(0.05, 0.14, 0.05), q * 0.98, 2.37, z); }); for (const z of [-1.9, -1.3, -0.7, -0.1]) add(D, cyl(0.022, 0.022, 1.96, 6), 0, 2.44, z, [0, 0, Math.PI / 2]); }
  if (s.spare) { add('vc', cyl(0.46, 0.46, 0.2, 26), 0, 1.16, s.R - 0.16, [Math.PI / 2, 0, 0], 0x15161a); add('paint', cyl(0.39, 0.42, 0.05, 26), 0, 1.16, s.R - 0.28, [-Math.PI / 2, 0, 0]); add('chrome', new THREE.TorusGeometry(0.42, 0.016, 6, 30), 0, 1.16, s.R - 0.265); add(D, rbox(0.3, 0.035, 0.1, 0.015), 0, 2.32, s.R + 0.02); both((q) => add(D, box(0.16, 0.05, 2.3), q * (W + 0.05), sill - 0.02, 0.05)); }
  if (!open && !sharp && kind !== 'rider') add(D, new THREE.ConeGeometry(0.05, 0.16, 8), 0, roof(s.rr) + rc + 0.05, s.rr + 0.1, [-0.5, 0, 0], 0, [0.5, 1, 1.6]); // هوائي زعنفة
  // ملاقط المكابح
  for (const i of [0, 1]) both((q) => add('trim', rbox(0.1, 0.2, 0.1, 0.03), q * (W - 0.2), s.r[i] + 0.12, s.wz[i] - 0.17, [0.75, 0, 0]));
  // فتحتا الدفع (تتوهجان مع السرعة الإضافية)
  both((q) => { const p = endP(-1, 0.36, sill + 0.1); add('chrome', new THREE.TorusGeometry(0.095, 0.016, 6, 20), q * p[0], sill + 0.1, p[2] - 0.035, null, 0, [1.3, 0.75, 1]); add('glow', new THREE.CircleGeometry(0.09, 18), q * p[0], sill + 0.1, p[2] - 0.034, [0, Math.PI, 0], 0, [1.3, 0.75, 1]); });

  // ---- المقصورة الداخلية ----
  const fl = 0.52, sy = s.seat - 0.34, IN = 0x17181d, SE = s.gold ? 0x7a1e22 : s.chrome ? 0xb9a488 : kind === 'bee' ? 0xc9c3b6 : 0x2b2d34, v = (g, c, ...a) => add('vc', g, a[0], a[1], a[2], a[3], c);
  const z0 = open ? -0.95 : Math.max(-1.95, zr + 0.35), z1 = zf - 0.3, iw = cb(0) - 0.12, il = z1 - z0, zc = (z0 + z1) / 2;
  v(box(iw * 2, 0.04, il), IN, 0, fl, zc);
  both((q) => { v(box(0.1, belt(0) - fl + 0.02, il), IN, q * iw, (belt(0) + fl) / 2, zc); });
  v(box(iw * 2, belt(z0) - fl, 0.08), IN, 0, (belt(z0) + fl) / 2, z0);
  v(rbox(iw * 1.98, 0.3, 0.62, 0.1), 0x202228, 0, belt(zf) - 0.17, zf - 0.34); // لوحة القيادة
  v(rbox(0.62, 0.34, 0.035, 0.015), 0x0b0d12, 0, belt(zf) + 0.06, zf - 0.68, [-0.18, 0, 0]); add('screen', new THREE.PlaneGeometry(0.56, 0.29), 0, belt(zf) + 0.063, zf - 0.7, [0.18, Math.PI, 0]);
  const chair = (x, z, w = 0.56) => { v(rbox(w, 0.17, 0.6, 0.07), SE, x, fl + 0.17, z + 0.2); v(rbox(w, 0.78, 0.17, 0.07), SE, x, sy + 0.24, z - 0.18, [-0.2, 0, 0]); v(rbox(w * 0.5, 0.2, 0.12, 0.05), SE, x, sy + 0.68, z - 0.27, [-0.2, 0, 0]); };
  const sz = s.rf - 0.55; chair(0.46, sz); chair(-0.46, sz); if (!open && !two && !s.bed) chair(0, sz - 1.15, 1.5);
  v(rbox(0.22, 0.24, 1.1, 0.05), 0x202228, 0, fl + 0.16, sz + 0.25);
  { const wh = new THREE.TorusGeometry(0.17, 0.024, 8, 22); v(wh, 0x0d0e11, 0.46, sy + 0.26, sz + 0.62, [-0.42, 0, 0]); v(box(0.3, 0.05, 0.03), 0x0d0e11, 0.46, sy + 0.26, sz + 0.62, [-0.42, 0, 0]); v(cyl(0.025, 0.03, 0.4, 8), 0x0d0e11, 0.46, sy + 0.2, sz + 0.8, [1.2, 0, 0]); }

  // ---- الناتج: شكل واحد لكل مادة ----
  const deg = s.deg || 48, out = {};
  if (S.vc_plate) { (L.vc = L.vc || []).push({ g: S.vc_plate.geo(20), c: 0xe9e9e4 }); delete S.vc_plate; }
  for (const m in S) if (S[m].t.length) (L[m] = L[m] || []).push({ g: S[m].geo(m === 'paint' || m === 'glass' || m === 'tint' || m === 'dark' ? deg : 40) });
  for (const m in L) out[m] = merge(L[m], m === 'vc');
  return { geos: out, spec: s, seat: [0.46, sy, sz], fit: s.fit || 1, rear: s.R - s.bowR, wheels: [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([q, i]) => ({ x: q * (W - 0.2 - (s.tF > 0.07 && !i ? 0.06 : 0)), z: s.wz[i], r: s.r[i] })), style: s.wheel };
}
const CACHE = {};
export const carModel = (kind, open) => { const k = kind + (open ? '+' : ''); return CACHE[k] || (CACHE[k] = build(kind, open)); };

// ---------- العجلات (نصف قطرها ١ وتُكبّر حسب السيارة) ----------
const WH = {};
export function wheelModel(style) {
  if (WH[style]) return WH[style];
  const lathe = (p, n = 26) => { const g = new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q[0], q[1])), n); g.rotateZ(-Math.PI / 2); return g; };
  const off = style === 'star' || style === 'steel', RR = off ? 0.66 : 0.74, tire = lathe([[RR - 0.03, -0.32], [RR + 0.03, -0.36], [0.9, -0.36], [0.97, -0.31], [1, -0.2], [1, -0.1], [0.975, -0.09], [0.975, -0.06], [1, -0.05], [1, 0.05], [0.975, 0.06], [0.975, 0.09], [1, 0.1], [1, 0.2], [0.97, 0.31], [0.9, 0.36], [RR + 0.03, 0.36], [RR - 0.03, 0.32]]);
  if (off) { const a = tire.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), z = a.getZ(i); if (Math.hypot(y, z) > 0.96 && Math.floor(i / 18) % 2 === 1) { a.setY(i, y * 0.965); a.setZ(i, z * 0.965); } } tire.computeVertexNormals(); }
  const SIL = style === 'gold' ? 0xe2a92e : style === 'steel' ? 0x3a3d44 : style === 'blade' ? 0x2c2e34 : 0xc6cad1, DK = 0x1a1b1f, L = [], add = (g, c, x = 0, y = 0, z = 0, r) => { const o = new THREE.Object3D(); o.position.set(x, y, z); if (r) o.rotation.set(...r); o.updateMatrix(); L.push({ g, m: o.matrix.clone(), c }); };
  add(lathe([[RR - 0.05, 0.3], [RR - 0.09, 0.1], [RR - 0.1, -0.3], [0, -0.3]]), DK); // جوف الجنط
  add(lathe([[RR - 0.07, 0.27], [RR - 0.04, 0.345], [RR + 0.005, 0.35], [RR + 0.01, 0.3]]), SIL); // الحافة
  add(cyl(RR - 0.2, RR - 0.2, 0.05, 28), 0x8b8f96, 0.02, 0, 0, [0, 0, Math.PI / 2]); // قرص المكابح
  const spoke = (a, w0, w1, x0, x1, c, d = 0.07) => { const R = RR - 0.05, g = box(d, R - 0.1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const out = p.getY(i) > 0; p.setZ(i, p.getZ(i) * (out ? w1 : w0)); p.setX(i, p.getX(i) + (out ? x1 : x0)); } g.computeVertexNormals(); g.translate(0, (R + 0.1) / 2, 0); g.rotateX(a); add(g, c); };
  const N = Math.PI * 2;
  if (style === 'aero') { for (let k = 0; k < 5; k++) { spoke(k / 5 * N, 0.2, 0.5, 0.25, 0.31, SIL, 0.05); spoke((k + 0.5) / 5 * N, 0.1, 0.24, 0.2, 0.25, DK, 0.05); } } else if (style === 'star') { for (let k = 0; k < 6; k++) { spoke(k / 6 * N - 0.13, 0.07, 0.08, 0.24, 0.3, SIL); spoke(k / 6 * N + 0.13, 0.07, 0.08, 0.24, 0.3, SIL); } } else if (style === 'multi') { for (let k = 0; k < 16; k++) spoke(k / 16 * N, 0.045, 0.075, 0.24, 0.31, k % 2 ? 0x9a9ea6 : SIL); } else if (style === 'steel') { for (let k = 0; k < 7; k++) spoke(k / 7 * N, 0.2, 0.34, 0.27, 0.27, k % 7 ? SIL : 0x474b53, 0.06); add(lathe([[0, 0.31], [0.24, 0.31], [0.27, 0.27]], 7), 0x23252a); } else { for (let k = 0; k < 5; k++) { spoke(k / 5 * N - 0.1, 0.08, 0.06, 0.2, 0.31, SIL); spoke(k / 5 * N + 0.1, 0.08, 0.06, 0.2, 0.31, SIL); } }
  add(cyl(0.11, 0.13, 0.12, 16), SIL, 0.25, 0, 0, [0, 0, -Math.PI / 2]);
  return (WH[style] = { tire: merge([{ g: tire }]), rim: merge(L, true) });
}
