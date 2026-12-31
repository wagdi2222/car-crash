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
  // shade(نقطة، ناظم) يعطي تظليلاً مخبوزاً في لون الرأس
  geo(deg, shade) {
    const T = this.t, N = T.length, F = new Float32Array(N), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), map = new Map(), n = [0, 0, 0], lim = Math.cos(deg * Math.PI / 180), col = shade ? new Float32Array(N * 3) : null;
    for (let i = 0; i < N; i += 3) { cross(T[i], T[i + 1], T[i + 2], n); F[i] = n[0]; F[i + 1] = n[1]; F[i + 2] = n[2]; }
    const key = (p) => Math.round(p[0] * 500) + ',' + Math.round(p[1] * 500) + ',' + Math.round(p[2] * 500);
    for (let i = 0; i < N; i++) { const k = key(T[i]); if (!map.has(k)) map.set(k, []); map.get(k).push(i - i % 3); }
    for (let i = 0; i < N; i++) {
      const f = i - i % 3, l = Math.hypot(F[f], F[f + 1], F[f + 2]) || 1; let x = 0, y = 0, z = 0;
      for (const o of map.get(key(T[i]))) { const m = Math.hypot(F[o], F[o + 1], F[o + 2]) || 1; if ((F[f] * F[o] + F[f + 1] * F[o + 1] + F[f + 2] * F[o + 2]) / (l * m) >= lim) { x += F[o]; y += F[o + 1]; z += F[o + 2]; } }
      const d = Math.hypot(x, y, z) || 1; nor.set([x / d, y / d, z / d], i * 3); pos.set(T[i], i * 3);
      if (shade) col.fill(shade(T[i], y / d), i * 3, i * 3 + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }
}
function cross(a, b, c, o) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx;
}
const mir = (g) => g.map((r) => r.map((p) => [-p[0], p[1], p[2]]));

// دمج أشكال لها المادة نفسها (بألوان عند الحاجة)
const tc = new THREE.Color();
// دمج الرؤوس المتطابقة: ثلث العمل على معالج الرسوم للشكل نفسه تماماً
function weld(g) {
  const at = ['position', 'normal', 'color'].map((k) => g.attributes[k]).filter(Boolean).map((a) => a.array), n = at[0].length / 3, bits = at.map((a) => new Int32Array(a.buffer, a.byteOffset, a.length));
  let cap = 1; while (cap < n * 2) cap *= 2; const tab = new Int32Array(cap).fill(-1), first = new Int32Array(n), idx = new Uint32Array(n); let m = 0;
  const same = (i, j) => { for (const b of bits) if (b[i * 3] !== b[j * 3] || b[i * 3 + 1] !== b[j * 3 + 1] || b[i * 3 + 2] !== b[j * 3 + 2]) return false; return true; };
  for (let i = 0; i < n; i++) {
    let h = 17; for (const b of bits) for (let k = 0; k < 3; k++) h = Math.imul(h ^ b[i * 3 + k], 0x5bd1e995) ^ (h >>> 13);
    h = (h ^ (h >>> 15)) & (cap - 1); while (tab[h] >= 0 && !same(first[tab[h]], i)) h = (h + 1) & (cap - 1);
    if (tab[h] < 0) { tab[h] = m; first[m++] = i; } idx[i] = tab[h];
  }
  const r = new THREE.BufferGeometry(); ['position', 'normal', 'color'].forEach((k) => { const a = g.attributes[k]; if (!a) return; const o = new Float32Array(m * 3); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] = a.array[first[i] * 3 + c]; r.setAttribute(k, new THREE.BufferAttribute(o, 3)); });
  r.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1)); return r;
}
function merge(list, colors, uvs) {
  let n = 0; const P = list.map((e) => { let g = e.g.index ? e.g.toNonIndexed() : e.g; if (e.m) { if (g === e.g) g = g.clone(); g.applyMatrix4(e.m); } n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = colors ? new Float32Array(n * 3) : null; let o = 0;
  P.forEach((g, i) => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); const c = g.attributes.position.count; if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3); else if (col) { tc.set(list[i].c === undefined ? 0xffffff : list[i].c); for (let k = 0; k < c; k++) { col[(o + k) * 3] = tc.r; col[(o + k) * 3 + 1] = tc.g; col[(o + k) * 3 + 2] = tc.b; } } o += c; });
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!uvs) g = weld(g); else { const uv = new Float32Array(n * 2); let q = 0; for (const g2 of P) { uv.set(g2.attributes.uv.array, q); q += g2.attributes.uv.count * 2; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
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
const SOFT = [[0, 0.915], [0.06, 0.965], [0.16, 0.985], [0.45, 0.99], [0.72, 1], [0.8, 0.99], [0.9, 0.965], [0.96, 0.93], [1, 0.885]];
const BOXY = [[0, 0.95], [0.08, 0.985], [0.4, 1], [0.86, 0.995], [0.95, 0.98], [1, 0.95]];
const FLAT = [[0, 0.93], [0.55, 1], [1, 0.94]];
const SPEC = {
  // كوبيه رياضية منخفضة
  arrow: {
    F: 2.62, R: -2.6, W: 1.36, bowF: 0.52, bowR: 0.24, sill: 0.27, wz: [1.86, -1.8], r: [0.5, 0.53], prof: SOFT, tF: 0.1, tR: 0.05, flare: 0.075,
    belt: [[-2.6, 1.12], [-1.8, 1.2], [-0.7, 1.06], [0.6, 1.0], [1.3, 1.05], [1.86, 1.08], [2.3, 0.9], [2.62, 0.7]], crown: 0.06,
    roof: [[-2.25, 1.13], [-1.5, 1.39], [-0.6, 1.6], [0.05, 1.64], [0.45, 1.56], [1.5, 1.02]], rf: 0.4, rr: -0.75, side: [-1.35, 1.2], tumble: 0.42, roofMat: 'dark', wheel: 'blade', seat: 0.9, fit: 0.9,
    light: 'slash', tail: 'bar', wing: 1, diff: 1, scoop: 1,
  },
  // سيدان انسيابية كهربائية
  falcon: {
    F: 2.62, R: -2.68, W: 1.31, bowF: 0.42, bowR: 0.26, sill: 0.3, wz: [1.88, -1.86], r: [0.5, 0.5], prof: SOFT, tF: 0.1, tR: 0.08, flare: 0.035,
    belt: [[-2.68, 1.17], [-1.86, 1.2], [-0.6, 1.14], [0.8, 1.1], [1.88, 1.07], [2.32, 0.95], [2.62, 0.8]], crown: 0.075,
    roof: [[-2.4, 1.19], [-1.6, 1.5], [-0.7, 1.75], [0.05, 1.79], [0.5, 1.7], [1.58, 1.12]], rf: 0.5, rr: -1.0, side: [-1.75, 1.3], tumble: 0.36, roofMat: 'dark', wheel: 'aero', seat: 1,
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
    roof: [[-2.2, 1.21], [-1.45, 1.56], [-0.75, 1.8], [0.05, 1.84], [0.5, 1.75], [1.48, 1.15]], rf: 0.5, rr: -0.98, side: [-1.6, 1.2], tumble: 0.34, roofMat: 'paint', wheel: 'multi', seat: 1.02,
    light: 'dragon', tail: 'knot', chrome: 1,
  },
  // كروس أوفر عائلية
  wave: {
    F: 2.52, R: -2.56, W: 1.33, bowF: 0.36, bowR: 0.2, sill: 0.36, wz: [1.8, -1.76], r: [0.54, 0.54], prof: SOFT, tF: 0.09, tR: 0.06, flare: 0.04,
    belt: [[-2.56, 1.36], [-1.76, 1.36], [-0.4, 1.28], [0.8, 1.24], [1.8, 1.2], [2.25, 1.08], [2.52, 0.94]], crown: 0.085,
    roof: [[-2.6, 1.36], [-2.2, 1.74], [-1.7, 1.97], [-0.5, 2.05], [0.15, 2.03], [0.55, 1.92], [1.52, 1.26]], rf: 0.55, rr: -1.75, side: [-2.1, 1.26], tumble: 0.27, roofMat: 'dark', wheel: 'star', seat: 1.1, clad: 1,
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
// دقة الشبكة: كاملة، ومخففة للجودة المنخفضة
const TS = 0.775; // موضع خط الكتف من ارتفاع الجانب
const FULL = { NT: [0, 0.05, 0.1, 0.15, 0.2, 0.28, 0.36, 0.47, 0.56, 0.62, 0.68, 0.74, 0.763, TS, 0.787, 0.81, 0.86, 0.91, 0.95, 0.98, 1], HU: [0, 0.14, 0.28, 0.4, 0.5, 0.58, 0.63, 0.68, 0.75, 0.82, 0.88, 0.925, 0.96, 0.985, 0.996, 1] };
const LITE = { NT: [0, 0.15, 0.36, 0.56, 0.68, TS, 0.86, 0.95, 1], HU: [0, 0.3, 0.58, 0.68, 0.88, 0.97, 1] };
// مقطع الجانب: عتبة منسحبة، تقعّر الباب، حافة كتف حادة، ثم ميل للداخل نحو النوافذ
const LOW = curve([[0, -0.1], [0.05, -0.045], [0.15, -0.002]]), MID = curve([[0.15, 0], [0.28, -0.03], [0.47, -0.062], [0.68, -0.034], [TS, 0]]), UPP = curve([[TS, 0], [0.86, -0.036], [0.94, -0.078], [1, -0.135]]);
// مقطع المقدمة والمؤخرة: كم تنسحب الواجهة عند كل ارتفاع
const NOSE = curve([[0, 0.1], [0.05, 0.03], [0.1, 0], [0.15, 0.03], [0.28, 0.03], [0.4, 0], [0.56, 0.008], [0.74, 0.045], [0.86, 0.095], [0.95, 0.16], [1, 0.24]]), TAIL = curve([[0, 0.24], [0.1, 0.13], [0.2, 0.02], [0.28, 0], [0.5, 0], [0.56, 0.012], [0.62, 0.055], [0.74, 0.085], [0.86, 0.07], [0.95, 0.012], [0.98, 0.012], [1, 0.035]]);
const ZS = 1.13; // طول السيارة بالنسبة لعرضها كالسيارات الحقيقية
const GB = 0x0a0b0d; // أسود لامع
function build(kind, open, lite) {
  const { NT, HU } = lite ? LITE : FULL, NU = [...HU.slice(1).reverse().map((u) => -u), ...HU], den = (n) => lite ? Math.max(2, Math.round(n * 0.6)) : n;
  const q0 = SPEC[kind], zp = (a) => a.map(([z, y]) => [z * ZS, y]), s = { ...q0, F: q0.F * ZS, R: q0.R * ZS, wz: q0.wz.map((z) => z * ZS), belt: zp(q0.belt), roof: zp(q0.roof).map(([z, y]) => [z, q0.sharp || kind === 'rider' ? y : y - Math.max(0, y - 1.15) * 0.1]), rf: q0.rf * ZS, rr: q0.rr * ZS, side: q0.side.map((z) => z * ZS) };
  const sharp = s.sharp, boxy = kind === 'rider', W = s.W, belt = curve(s.belt, sharp), roof = curve(s.roof, sharp), prof = curve(s.prof, sharp), sill = s.sill, two = kind === 'arrow' || kind === 'lamp';
  const S = {}, L = {}, soup = (m) => S[m] || (S[m] = new Soup());
  // قطعة جاهزة: مادة، شكل، موضع، دوران، لون
  const add = (m, g, x = 0, y = 0, z = 0, r, c, k) => { const o = new THREE.Object3D(); o.position.set(x, y, z); if (r) o.rotation.set(...r); if (k) o.scale.set(...k); o.updateMatrix(); (L[m] = L[m] || []).push({ g, m: o.matrix.clone(), c: m === 'dark' && !c ? GB : m === 'paint' ? undefined : c }); };
  const both = (f) => { f(1); f(-1); }, bell = (x, w) => Math.exp(-x * x / (w * w));
  const zr = s.roof[0][0], zf = s.roof[s.roof.length - 1][0], AR = s.r.map((r) => r + (s.clad ? 0.07 : 0.045));
  const plan = (z) => 1 - s.tF * (sharp || boxy ? sm((z - 1.5) / (s.F - 1.3)) : sm((z - s.wz[0] - 0.1) / (s.F - s.wz[0] - 0.1))) - s.tR * sm((-1.4 - z) / (-1.2 - s.R));
  const doorZ = (z) => sm((z - s.wz[1] - AR[1]) / 0.35) * sm((s.wz[0] - AR[0] - z) / 0.35), ends = (z) => sm((s.F - z) / 0.7) * sm((z - s.R) / 0.7);
  // نصف العرض عند أي نقطة: مقطع + انتفاخ الرفارف + خط الكتف + تقعّر الأبواب + شفة حول العجلة
  const soft = !sharp && !boxy;
  const half = (z, y) => {
    const t = (y - sill) / (belt(z) - sill); let w = W * plan(z) * (soft ? 1 : prof(t));
    if (soft) { const D = doorZ(z); w += t < 0.15 ? LOW(t) : t < TS ? MID(t) * (0.3 + 0.7 * D) : UPP(t); for (const c of s.wz) w += (s.flare + 0.02) * bell(z - c, (z - c) * c > 0 ? 0.95 : 0.7) * sm(t * 3) * (1 - 0.55 * sm((t - TS) / 0.22)); return w; }
    if (s.flare) for (const c of s.wz) w += s.flare * bell(z - c, 0.66) * sm(t * 3) * (1 - 0.35 * sm((t - 0.7) / 0.3));
    if (!sharp) { const D = doorZ(z); w += 0.012 * ends(z) * bell(t - 0.757, 0.035) - 0.02 * D * bell(t - 0.42, 0.19) + 0.02 * D * bell(t - 0.09, 0.06); }
    return w;
  };
  // الواجهة: أبرز نقطة عند المصد، وحافة علوية مدوّرة مع الغطاء
  const lipR = (y, b, h, r) => { const q = Math.max(0, Math.min(1, (y - b + h) / h)); return r * (1 - Math.sqrt(1 - q * q * 0.98)); };
  const rake = (y, e) => { const b = belt(e > 0 ? s.F : s.R); if (soft) return (e > 0 ? NOSE : TAIL)((y - sill) / (b - sill)); return e > 0 ? (sharp ? 0.22 : 0.5) * Math.pow(Math.max(0, Math.abs(y - 0.58) - 0.06), 2) * (y > 0.58 ? 1.4 : 1.6) + (sharp ? 0 : lipR(y, b, 0.11, 0.1)) : 0.3 * Math.pow(Math.max(0, Math.abs(y - 0.82) - 0.1), 2) + (sharp || boxy ? 0 : lipR(y, b, 0.06, 0.04)); };
  const kE = (z) => z > 0 ? sm((z - s.F + 0.45) / 0.45) : sm((s.R + 0.45 - z) / 0.45);
  const bow = (u, e) => { const a = Math.min(1, Math.abs(u)); return (e > 0 ? s.bowF : s.bowR) * (sharp ? 1 - Math.pow(a, 1.6) : Math.pow(Math.max(0, 1 - Math.pow(a, 2.7)), 0.56)); };
  const sideP = (z, y, o = 0) => [half(z, y) + o, y, z - Math.sign(z) * kE(z) * rake(y, z)];
  const endQ = (e, u, y) => { const z = e > 0 ? s.F : s.R; return [u * half(z, y), y, z + e * (bow(u, e) - rake(y, e))]; }, tn = [0, 0, 0];
  // نقطة على الواجهة مرفوعة عن السطح باتجاه الناظم
  const endP = (e, u, y, o = 0) => { const p = endQ(e, u, y); if (!o) return p; const c = Math.max(-0.997, Math.min(0.997, u)); cross(endQ(e, c - 0.003, y), endQ(e, c + 0.003, y), endQ(e, c, y + 0.01), tn); const l = Math.hypot(...tn) * (tn[2] * e < 0 ? -1 : 1) || 1; return [p[0] + tn[0] / l * o, y + tn[1] / l * o, p[2] + tn[2] / l * o]; };
  // طيّة غطاء المحرك: من طرفي الزجاج إلى المقدمة. hU يحرّك أعمدة الشبكة معها فتبقى الحافة نظيفة
  const hq = (z) => Math.max(0, Math.min(1, (z - zf + 0.2) / (s.F - zf + 0.2))), hc = (q) => mix(0.8, 0.58, q), hb = (q) => mix(0.06, 0.1, q), hU = (z, u) => { const q = hq(z), c = hc(q), b = hb(q), a = Math.abs(u); return Math.sign(u) * (a < 0.58 ? a / 0.58 * c : a < 0.68 ? c + (a - 0.58) / 0.1 * b : c + b + (a - 0.68) / 0.32 * (1 - c - b)); };
  const topP = (z, u, dy = 0) => {
    const e = Math.sign(z), b = belt(z), k = e > 0 ? sm((z - s.F + 1.1) / 1.1) : sm((s.R + 0.5 - z) / 0.5), a = Math.abs(u);
    let hood = 0; if (!sharp && z > zf - 0.2) { const q = hq(z); hood = Math.pow(Math.sin(Math.PI * q), 0.7) * (boxy ? 0.02 : 0.034) * (1 - sm((a - hc(q)) / hb(q))); } if (soft) hood += (two ? 0.04 : 0.02) * bell(a - 0.87, 0.12) * bell(z - s.wz[0], 0.95);
    return [u * half(z, b), b + s.crown * (1 - u * u) * (1 - kE(z)) + hood + dy, z + e * (k * bow(u, e) - kE(z) * rake(b, e))];
  };
  const SK = soup('paint');

  // ---- جانبا البدن مع فتحات العجلات ----
  const AN = lite ? 12 : 20, cols = [], arch = (i) => { const c = s.wz[i], R = AR[i], ay = s.r[i], C = []; C.push([c - R, sill]); for (let k = 0; k <= AN; k++) { const a = Math.PI * (1 - k / AN); let z = c + Math.cos(a) * R, y = ay + Math.sin(a) * R; if (sharp) { const q = k / AN * 2 - 1; z = c + q * R; y = ay + Math.min(1, (1 - Math.abs(q)) * 2.1) * R * 0.84; } C.push([z, y]); } C.push([c + R, sill]); return C; };
  const A0 = arch(0), A1 = arch(1), seg = (a, b, n) => { const m = [...range(a, b, n).slice(1, -1), ...[0.025, 0.055, 0.1].flatMap((d) => [a > s.R + 0.01 ? a + d : 0, b < s.F - 0.01 ? b - d : 0]).filter((z) => z && z > a && z < b)].sort((p, q) => p - q); for (const z of m) cols.push([z, sill]); };
  cols.push([s.R, sill]); seg(s.R, s.wz[1] - AR[1], 5); cols.push(...A1); seg(s.wz[1] + AR[1], s.wz[0] - AR[0], 14); cols.push(...A0); seg(s.wz[0] + AR[0], s.F, 6); cols.push([s.F, sill]);
  const twin = (m, g, h) => { soup(m).grid(g, h); soup(m).grid(mir(g), [-h[0], h[1], h[2]]); };
  // صفوف الشبكة تتبع خط الكتف حتى فوق فتحات العجلات
  const rowY = (z, yb, t) => { const b = belt(z), P = Math.max(mix(sill, b, 0.68), mix(yb, b, 0.3)); return t < 0.68 ? mix(yb, P, t / 0.68) : mix(P, b, (t - 0.68) / 0.32); };
  twin('paint', cols.map(([z, yb]) => NT.map((t) => sideP(z, rowY(z, yb, t)))), [1, 0, 0]);
  // شفة بارزة حول فتحة العجلة
  if (!sharp) for (const i of [0, 1]) twin('paint', range(-0.12, 1.12, den(26)).map((t) => { const a = Math.PI * (1 - t); return [[-0.004, 0.012], [0.006, 0.022], [0.03, 0.02], [0.052, 0.008], [0.066, -0.004]].map(([d, o]) => { const z = s.wz[i] + Math.cos(a) * (AR[i] + d), y = Math.max(sill + 0.02, s.r[i] + Math.sin(a) * (AR[i] + d)); return sideP(z, Math.min(y, belt(z) - 0.03), o); }); }), [1, 0, 0]);
  for (const A of [A0, A1]) twin('well', A.map(([z, y]) => [sideP(z, y), [half(z, y) - 0.16, y, z]]), [0, 1, 0]); // سماكة حافة الرفرف
  // ---- الواجهتان ----
  for (const e of [1, -1]) { const z = e > 0 ? s.F : s.R; SK.grid(NT.map((t) => NU.map((u) => endP(e, u, rowY(z, sill, t)))), [0, 0, e]); }
  // ---- غطاء المقدمة والصندوق الخلفي وحافة النوافذ ----
  SK.grid(range(0, 1, den(20)).map((t) => { const z = mix(zf - 0.14, s.F, 1 - Math.pow(1 - t, 1.5)); return NU.map((u) => topP(z, hU(z, u))); }), [0, 1, 0]);
  const deck = open ? -0.95 : Math.max(zr + 0.12, s.R + 0.1);
  SK.grid(range(0, 1, open ? 14 : 9).map((t) => NU.map((u) => topP(mix(s.R, deck, Math.pow(t, 1.4)), u))), [0, 1, 0]);
  const cb = (z) => half(z, belt(z)) - 0.03;
  twin('dark', range(Math.min(deck, zr), zf, 18).map((z) => [topP(z, 1), [cb(z) - 0.16, belt(z) + 0.004, z]]), [0, 1, 0]);

  // ---- المقصورة الزجاجية ----
  const cw = (z, y) => { const h = Math.max(0, y - belt(z)); return cb(z) - s.tumble * Math.pow(h, 1.12) - (sharp ? 0 : 0.05 * h * h); };
  const yF = roof(s.rf), yR = roof(s.rr), rc = sharp ? 0.012 : 0.07;
  const cabP = (z, u, o = 0) => { const y = Math.max(roof(z), belt(z)), x = cw(z, y); let k = 0; if (z > s.rf) k = (yF - y) / (yF - belt(zf)) * 0.26; else if (z < s.rr) k = -(yR - y) / (yR - belt(zr)) * (boxy ? 0.03 : 0.2); return [u * x, y + rc * (1 - Math.pow(Math.abs(u), 2.4)) + o, z + (sharp ? 0 : k * (1 - u * u))]; };
  const cabS = (z, t, o = 0) => { const b = belt(z), y = mix(b, Math.max(roof(z), b), t); return [cw(z, y) + o, y, z]; };
  const CU = [-1, -0.97, -0.9, -0.78, -0.6, -0.35, 0, 0.35, 0.6, 0.78, 0.9, 0.97, 1];
  const top = (a, b, n, m, o = 0, us = CU) => soup(m).grid(range(a, b, n).map((z) => us.map((u) => cabP(z, u, o))), [0, 1, 0]);
  const sideW = (a, b, n, m, o = 0, t0 = 0, t1 = 1) => twin(m, range(a, b, n).map((z) => range(t0, t1, 5).map((t) => cabS(z, t, o))), [1, 0, 0]);
  const rail = (a, b, n, m, r, dx = 0.35, dy = 0.25) => { for (const q of [1, -1]) { const pts = range(a, b, n).map((z) => { const p = cabP(z, 1); return new THREE.Vector3(q * (p[0] - r * dx), p[1] - r * dy, p[2]); }); add(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', sharp ? 0 : 0.5), n + 4, r, 6)); } };
  top(s.rf, zf, 12, 'glass');
  // إطار أسود حول الزجاج الأمامي، ومسّاحتان
  top(s.rf, s.rf + 0.09, 1, 'dark', 0.004); for (const us of [[0.945, 0.97, 1], [-1, -0.97, -0.945]]) top(s.rf, zf, 12, 'dark', 0.004, us);
  if (!sharp) for (const [u0, u1] of [[-0.72, -0.02], [0.02, 0.72]]) add('dark', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(range(u0, u1, 5).map((u) => new THREE.Vector3(...cabP(zf - 0.07 - (u - u0) * 0.09, u, 0.028)))), 8, 0.012, 4));
  if (!open) {
    top(s.rr, s.rf, 12, s.roofMat); top(zr, s.rr, 14, s.bed ? 'dark' : 'tint');
    // بطانة السقف من الداخل، وزجاج خلفي مظلل
    soup('dark').grid(range(s.rr - 0.1, s.rf, 10).map((z) => CU.map((u) => cabP(z, u * 0.97, -0.035))), [0, -1, 0]);
    const zb = two ? s.side[0] : (s.side[0] + s.side[1]) / 2 - 0.05; sideW(zb, s.side[1], 14, 'glass'); if (!two) sideW(s.side[0], zb, 12, 'tint');
    sideW(s.side[1], zf, 4, 'dark'); if (s.side[0] > zr + 0.05) sideW(zr, s.side[0], 10, 'paint');
    rail(zr, zf, 26, 'paint', sharp ? 0.045 : 0.04); if (!s.bed) for (const us of [[0.93, 0.965, 1], [-1, -0.965, -0.93]]) top(zr, s.rr, 12, 'dark', 0.004, us);
    // إطار النوافذ والعمود الأوسط
    if (!two) sideW(zb - 0.075, zb + 0.075, 1, 'dark', 0.006); if (boxy || kind === 'wave') sideW(-1.76, -1.64, 1, 'dark', 0.006);
    sideW(s.side[0], s.side[1] + 0.12, 22, s.chrome ? 'chrome' : 'dark', 0.008, 0, 0.055); sideW(s.side[0], s.side[1], 22, 'dark', 0.004, 0.9, 1); sideW(s.side[0], s.side[0] + 0.05, 1, 'dark', 0.004);
  } else { rail(s.rf, zf, 10, 'paint', 0.05); const p = cabP(s.rf, 1); add('dark', new THREE.CapsuleGeometry(0.045, p[0] * 2 - 0.1, 3, 8), 0, p[1] + 0.02, s.rf, [0, 0, Math.PI / 2]); }

  // ---- خطوط وقطع على سطح البدن ----
  // شريط يتبع مساراً [ع، ص] على الجانب
  const strip = (m, path, w, o = 0.005) => twin(m, path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nz = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; return [sideP(p[0] - nz, p[1] - ny, o), sideP(p[0] + nz, p[1] + ny, o)]; }), [1, 0, 0]);
  // خط على الغطاء العلوي: نقاط [ع، u]
  const topLine = (path, w = 0.014) => { const P = path.map(([z, u]) => topP(z, u, 0.005)); soup('dark').grid(P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2; return [[p[0] - nx, p[1], p[2] - nz], [p[0] + nx, p[1], p[2] + nz]]; }), [0, 1, 0]); };
  // رقعة على الواجهة الأمامية (e=1) أو الخلفية (e=-1): حدودها دوال من u
  const face = (m, e, u0, u1, y0, y1, o = 0.012, n = 12) => {
    const f = (q, u) => typeof q === 'function' ? q(u) : q, us = [...new Set([...range(u0, u1, den(n)), ...NU.filter((u) => u > u0 + 1e-3 && u < u1 - 1e-3)])].sort((a, b) => a - b);
    soup(m).grid(range(0, 1, 4).map((t) => us.map((u) => endP(e, u, mix(f(y0, u), f(y1, u), t), o))), [0, 0, e]);
  };
  const pair = (m, e, u0, u1, y0, y1, o, n) => { face(m, e, u0, u1, y0, y1, o, n); const w = (q) => typeof q === 'function' ? (u) => q(-u) : q; face(m, e, -u1, -u0, w(y0), w(y1), o, n); };
  const sideBox = (m, z0, z1, y0, y1, o = 0.01, n = 6) => { const f = (q, z) => typeof q === 'function' ? q(z) : q; twin(m, range(z0, z1, n).map((z) => range(0, 1, 4).map((t) => sideP(z, mix(f(y0, z), f(y1, z), t), o))), [1, 0, 0]); };
  // فواصل الأبواب والمقابض الغائرة
  const d1 = Math.min(s.side[1] - 0.12, s.wz[0] - AR[0] - 0.14), d2 = two ? -0.78 : (s.side[0] + s.side[1]) / 2 - 0.05, d3 = s.wz[1] + AR[1] + 0.03, lo = sill + 0.13, door = (z, lean = 0) => range(0, 1, 26).map((t) => [z + lean * (1 - t), mix(lo, belt(z) - 0.015, t)]), PG = 0.013;
  strip('dark', door(d1, 0.1), PG); strip('dark', door(d2), PG);
  if (!two) { strip('dark', range(0, 1, 26).map((t) => [mix(d3 + 0.12, d3 - 0.25, sm(t)), mix(lo, belt(d3) - 0.015, t)]), PG); strip('dark', range(d3 + 0.12, d1 + 0.1, 14).map((z) => [z, lo]), PG); } else strip('dark', range(d2, d1 + 0.1, 12).map((z) => [z, lo]), PG);
  if (!sharp) for (const z of two ? [d2 + 0.12] : [d2 + 0.1, d2 - 0.95]) { const y = (q) => belt(q) - 0.12; sideBox('dark', z, z + 0.34, (q) => y(q) - 0.03, (q) => y(q) + 0.03, 0.004); sideBox(s.chrome ? 'chrome' : 'paint', z + 0.012, z + 0.328, (q) => y(q) - 0.021, (q) => y(q) + 0.021, 0.01); }
  // فاصل المصد عن الرفرف، ومنفذ الشحن
  if (!sharp) { const a = s.wz[0] + AR[0], y0 = s.r[0] + 0.1; strip('dark', range(0, 1, 5).map((t) => [mix(a + 0.01, s.F - 0.03, t), mix(y0, y0 + 0.06, t)]), PG); const b = s.wz[1] - AR[1]; strip('dark', range(0, 1, 5).map((t) => [mix(b - 0.01, s.R + 0.03, t), mix(y0, y0 + 0.08, t)]), PG);
    const c = s.wz[1] - 0.06, y = Math.min(belt(c) - 0.13, s.r[1] + AR[1] + 0.13); if (y > s.r[1] + AR[1] + 0.07) strip('dark', range(0, 1, 16).map((t) => [c + Math.cos(t * 6.2832) * 0.075, y + Math.sin(t * 6.2832) * 0.05]), 0.009); }
  // غطاء المقدمة وغطاء الصندوق: خطوط الفصل
  if (!sharp) { const zn = s.F - 0.16; for (const q of [1, -1]) topLine(range(zf + 0.02, zn, 14).map((z) => [z, q * (0.87 - 0.03 * (z - zf))])); topLine(range(-0.83, 0.83, 18).map((u) => [zn, u])); if (zr > s.R + 0.35) for (const q of [1, -1]) topLine(range(s.R + 0.02, zr + 0.05, 6).map((z) => [z, q * 0.84])); const bR = belt(s.R); pair('dark', -1, 0.835, 0.845, sill + 0.42, bR - 0.02, 0.005, 1); face('dark', -1, -0.84, 0.84, sill + 0.415, sill + 0.427, 0.005, 14); }
  // عتبات سفلية داكنة منسحبة للداخل، وحواف العجلات لسيارات البر
  const a1 = s.wz[1] + AR[1], a0 = s.wz[0] - AR[0];
  sideBox('dark', a1, a0, sill, sill + (s.clad ? 0.15 : 0.065), 0.012, 14); twin('dark', range(a1, a0, 6).map((z) => [[half(z, sill) + 0.012, sill, z], [half(z, sill) - 0.12, sill - 0.09, z]]), [1, -0.5, 0]);
  if (s.chrome) strip('chrome', range(a1 + 0.05, a0 - 0.05, 12).map((z) => [z, sill + 0.115]), 0.024, 0.014);
  if (s.clad) for (const i of [0, 1]) { const c = s.wz[i], R = AR[i] + 0.045; strip('dark#16171a', sharp ? [[-1, 0], [-0.5, 1], [0.5, 1], [1, 0]].reduce((o, p, k, q) => { if (k) for (let j = 1; j <= 5; j++) o.push([c + mix(q[k - 1][0], p[0], j / 5) * R, s.r[i] - 0.06 + mix(q[k - 1][1], p[1], j / 5) * (R * 0.84 + 0.06)]); else o.push([c - R, s.r[i] - 0.06]); return o; }, []) : range(0, 1, 22).map((t) => { const a = Math.PI * (1.02 - t * 1.04); return [c + Math.cos(a) * R, s.r[i] + Math.sin(a) * R]; }), 0.11, 0.022); }
  // تجاويف العجلات من الداخل، والهيكل السفلي
  const wx = s.wz.map((z, i) => half(z, s.r[i] + AR[i] + 0.02) - 0.215);
  for (const i of [0, 1]) both((q) => add('well', new THREE.CylinderGeometry(AR[i], AR[i], 0.5, 16, 1, true, -0.25, Math.PI + 0.5), q * (wx[i] - 0.18), s.r[i], s.wz[i], [0, 0, Math.PI / 2], 0, sharp ? [0.8, 1, 1] : null));
  add('vc', box(1.5, 0.5, s.F - s.R - 0.16), 0, sill + 0.17, (s.F + s.R) / 2, null, 0x08090b);

  // ---- المصابيح والشبك ----
  const bF = belt(s.F), bR = belt(s.R), H = 'head', T = 'tail', D = 'dark', LENS = 'dark#14171d', RED = 'dark#3a0306', MESH = 'dark#ff00ff';
  // عدسة بروجكتر: حلقة كروم وزجاج داكن ونقطة ضوء
  const proj = (e, u, y, r) => both((q) => { const p = endP(e, u, y, 0.016), o = endP(e, u, y, 0.05), ry = Math.atan2(q * (o[0] - p[0]), o[2] - p[2]), at = (d) => { const c = endP(e, u, y, d); return [q * c[0], c[1], c[2]]; }; add('chrome', new THREE.TorusGeometry(r, r * 0.16, 6, 20), ...at(0.018), [0, ry, 0]); add('dark', new THREE.SphereGeometry(r * 0.92, 12, 8), ...at(0.006), [0, ry, 0], 0x2a3340, [1, 1, 0.45]); add(H, new THREE.CircleGeometry(r * 0.42, 12), ...at(0.012 + r * 0.45), [0, ry, 0]); });
  // إطار بارز مشطوف حول فتحة: يعطي الواجهة عمقاً حقيقياً
  const frame = (e, u0, u1, y0, y1, w = 0.035, h = 0.03, m = 'paint') => {
    const f = (q, u) => typeof q === 'function' ? q(u) : q, us = range(u0, u1, den(16)), sec = [[1, 0.002], [0.55, h * 0.8], [0.25, h], [0, h * 0.8], [-0.1, 0.004]];
    for (const [q, d] of [[y0, -1], [y1, 1]]) soup(m).grid(us.map((u) => sec.map(([k, o]) => endP(e, u, f(q, u) + d * k * w, o))), [0, 0, e]);
    for (const [u, d] of [[u0, -1], [u1, 1]]) if (Math.abs(u) < 0.97) { const du = w / (W * 1.2); soup(m).grid(range(-0.06, 1.06, 6).map((t) => sec.map(([k, o]) => endP(e, u + d * k * du, mix(f(y0, u), f(y1, u), t), o))), [0, 0, e]); }
  };
  const pframe = (e, u0, u1, y0, y1, ...a) => { const g = (q) => typeof q === 'function' ? (u) => q(-u) : q; frame(e, u0, u1, y0, y1, ...a); frame(e, -u1, -u0, g(y0), g(y1), ...a); };
  // فتحة هواء بشبك سداسي (اللون الخاص يرسمه المُظلِّل) وعوارض اختيارية
  const vent = (u0, u1, y0, y1, bars = 0, m = 'paint', e = 1) => { const f = (q, u) => typeof q === 'function' ? q(u) : q; face(MESH, e, u0, u1, y0, y1, 0.006, 14); frame(e, u0, u1, y0, y1, 0.035, 0.032, m); for (let k = 1; k <= bars; k++) face('dark#2a2c31', e, u0, u1, (u) => mix(f(y0, u), f(y1, u), k / (bars + 1)) - 0.008, (u) => mix(f(y0, u), f(y1, u), k / (bars + 1)) + 0.008, 0.024, 14); };
  const vents = (u0, u1, y0, y1, bars, m, e) => { const g = (q) => typeof q === 'function' ? (u) => q(-u) : q; vent(u0, u1, y0, y1, bars, m, e); vent(-u1, -u0, g(y0), g(y1), bars, m, e); };
  // شفرات LED صغيرة داخل المصباح
  const leds = (m, e, u0, u1, n, y0, y1, o = 0.016) => { const f = (q, u) => typeof q === 'function' ? q(u) : q; for (let k = 0; k < n; k++) { const a = mix(u0, u1, k / n), b = a + (u1 - u0) / n * 0.62; pair(m, e, a, b, f(y0, a), f(y1, a), o, 1); } };
  const SPL = () => { face('dark#0c0d0f', 1, -1, 1, sill - 0.005, sill + 0.05, 0.02, 24); soup('dark').grid(range(-1, 1, 24).map((u) => { const p = endP(1, u, sill + 0.03, 0.07), q = endP(1, u, sill + 0.03, -0.05); return [[p[0], sill + 0.012, p[2]], [q[0], sill + 0.03, q[2]]]; }), [0, 1, 0]); };
  // شبك سفلي: فتحة داكنة بعوارض
  const grille = (u, y0, y1, n, m = 'dark#2a2c31') => { face(D, 1, -u, u, y0, y1, 0.008, 14); const g = (q, a) => typeof q === 'function' ? q(a) : q; for (let k = 1; k <= n; k++) face(m, 1, -u * 0.96, u * 0.96, (a) => mix(g(y0, a), g(y1, a), k / (n + 1)) - 0.006, (a) => mix(g(y0, a), g(y1, a), k / (n + 1)) + 0.006, 0.02, 14); };
  if (s.light === 'slash') { const a = (u) => 0.47 + (u - 0.45) * 0.2, b = (u) => 0.575 + (u - 0.45) * 0.3; pair(LENS, 1, 0.45, 1, a, b, 0.008, 14); pframe(1, 0.45, 1, a, b, 0.018, 0.016, 'dark'); sideBox(LENS, s.F - 0.34, s.F, (z) => mix(0.7, a(1), sm((z - s.F + 0.34) / 0.34)), b(1), 0.008); pair(H, 1, 0.47, 1, (u) => b(u) - 0.034, (u) => b(u) - 0.014, 0.018, 14); sideBox(H, s.F - 0.24, s.F, b(1) - 0.034, b(1) - 0.014, 0.014); proj(1, 0.62, 0.575, 0.036); proj(1, 0.75, 0.602, 0.036); proj(1, 0.88, 0.632, 0.036);
    vent(-0.4, 0.4, 0.33, (u) => 0.44 - u * u * 0.2, 1); vents(0.5, 0.93, 0.33, (u) => 0.4 + (u - 0.5) * 0.12, 1); SPL(); }
  if (s.light === 'blade') { const a = (u) => 0.6 + sm((u - 0.5) / 0.4) * -0.02, b = (u) => 0.685 + sm((u - 0.46) / 0.5) * 0.08; pair(LENS, 1, 0.46, 1, a, b, 0.008, 14); pframe(1, 0.46, 1, a, b, 0.018, 0.016, 'dark'); sideBox(LENS, s.F - 0.4, s.F, (z) => mix(0.735, 0.58, sm((z - s.F + 0.4) / 0.4)), (z) => mix(0.785, 0.765, (z - s.F + 0.4) / 0.4), 0.008); pair(H, 1, 0.48, 1, (u) => b(u) - 0.032, (u) => b(u) - 0.012, 0.018, 14); sideBox(H, s.F - 0.3, s.F, 0.733, 0.753, 0.014); proj(1, 0.6, 0.65, 0.036); proj(1, 0.73, 0.66, 0.038); proj(1, 0.86, 0.667, 0.038);
    vent(-0.6, 0.6, 0.35, (u) => 0.45 - u * u * 0.1, 1); vents(0.74, 0.92, 0.36, 0.53); SPL(); }
  if (s.light === 'dragon') { const a = (u) => 0.69 - sm((u - 0.44) / 0.4) * 0.05, b = 0.8; vent(-0.6, 0.6, 0.35, (u) => 0.57 - u * u * 0.14, 0, 'chrome'); for (let k = -5; k <= 5; k++) face('chrome', 1, k * 0.1 - 0.008, k * 0.1 + 0.008, 0.36, 0.565 - k * k * 0.0014, 0.022, 1); face('chrome', 1, -0.44, 0.44, 0.765, 0.785, 0.016, 16);
    pair(LENS, 1, 0.44, 1, a, b, 0.008, 14); pframe(1, 0.44, 1, a, b, 0.018, 0.016, 'dark'); sideBox(LENS, s.F - 0.36, s.F, (z) => mix(0.77, 0.64, sm((z - s.F + 0.36) / 0.36)), 0.8, 0.008); pair(H, 1, 0.46, 1, 0.768, 0.786, 0.018, 14); sideBox(H, s.F - 0.26, s.F, 0.768, 0.786, 0.014); leds(H, 1, 0.92, 0.99, 2, 0.665, 0.75); proj(1, 0.56, 0.728, 0.036); proj(1, 0.68, 0.716, 0.037); proj(1, 0.8, 0.708, 0.037); vents(0.76, 0.93, 0.36, 0.52, 0); SPL(); }
  if (s.light === 'split') { face(LENS, 1, -1, 1, 0.79, 0.87, 0.006, 20); face(H, 1, -1, 1, 0.834, 0.854, 0.016, 20); sideBox(LENS, s.F - 0.3, s.F, 0.79, 0.87, 0.006); sideBox(H, s.F - 0.22, s.F, 0.834, 0.854, 0.013); pair(LENS, 1, 0.6, 0.95, 0.56, 0.735, 0.01, 8); pframe(1, 0.6, 0.95, 0.56, 0.735, 0.022, 0.024, 'dark'); proj(1, 0.69, 0.65, 0.056); proj(1, 0.84, 0.65, 0.056); vent(-0.54, 0.54, 0.44, 0.6, 1); face('dark#16171a', 1, -1, 1, sill, sill + 0.07, 0.014, 20); face('chrome', 1, -0.5, 0.5, sill + 0.015, sill + 0.045, 0.024); }
  if (s.light === 'fang') { const a = (u) => 0.41 + (u - 0.42) * 0.16, b = (u) => 0.5 + (u - 0.42) * 0.19; pair(LENS, 1, 0.42, 1, a, b, 0.008, 14); pframe(1, 0.42, 1, a, b, 0.016, 0.016, 'dark'); pair(H, 1, 0.44, 0.99, (u) => b(u) - 0.03, (u) => b(u) - 0.012, 0.018, 14); pair(H, 1, 0.945, 0.965, 0.33, 0.5, 0.018, 2); proj(1, 0.58, 0.478, 0.032); proj(1, 0.7, 0.5, 0.032); proj(1, 0.82, 0.522, 0.032); vent(-0.32, 0.32, 0.29, 0.385, 1); vents(0.42, 0.9, 0.29, (u) => 0.36 + (u - 0.42) * 0.12, 1); SPL(); face('trim', 1, -0.96, 0.96, 0.235, 0.25, 0.075, 20); }
  if (s.light === 'line') { face(D, 1, -0.99, 0.99, bF - 0.13, bF - 0.045, 0.006, 12); face(H, 1, -0.985, 0.985, bF - 0.1, bF - 0.07, 0.014, 12); face('dark#16171a', 1, -0.97, 0.97, sill, sill + 0.24, 0.016); pair(LENS, 1, 0.6, 0.9, 0.58, 0.655, 0.022, 3); proj(1, 0.68, 0.617, 0.028); proj(1, 0.8, 0.617, 0.028); }
  if (s.light === 'round') { face(MESH, 1, -0.97, 0.97, 0.93, 1.24, 0.008); frame(1, -0.95, 0.95, 0.93, 1.24, 0.03, 0.04, 'dark'); both((q) => { const p = endP(1, 0.76, 1.085, 0.02); add('chrome', new THREE.TorusGeometry(0.15, 0.02, 8, 30), q * p[0], 1.085, p[2] + 0.01); add('dark', new THREE.SphereGeometry(0.146, 20, 10), q * p[0], 1.085, p[2] - 0.02, null, 0x2a3038, [1, 1, 0.35]); add(H, new THREE.RingGeometry(0.108, 0.126, 30), q * p[0], 1.085, p[2] + 0.026); add('chrome', new THREE.TorusGeometry(0.056, 0.01, 6, 20), q * p[0], 1.085, p[2] + 0.034); add(H, new THREE.CircleGeometry(0.03, 14), q * p[0], 1.085, p[2] + 0.04); }); for (let k = 0; k < 3; k++) face('chrome', 1, -0.56, 0.56, 0.975 + k * 0.085, 1.0 + k * 0.085, 0.03); face('dark#16171a', 1, -1, 1, sill, 0.78, 0.085); face('chrome', 1, -0.4, 0.4, 0.5, 0.56, 0.1); pair(LENS, 1, 0.66, 0.86, 0.59, 0.69, 0.092, 3); proj(1, 0.76, 0.64, 0.036); }
  if (s.light === 'oval') { face(LENS, 1, -0.97, 0.97, (u) => 0.7 + Math.pow(Math.abs(u), 6) * 0.05, (u) => 0.83 - Math.pow(Math.abs(u), 6) * 0.05, 0.008, 24); both((q) => { const p = endP(1, 0.74, 0.765, 0.016), o = endP(1, 0.74, 0.765, 0.05), ry = Math.atan2(q * (o[0] - p[0]), o[2] - p[2]); add(H, new THREE.TorusGeometry(0.072, 0.012, 8, 26), q * p[0], 0.765, p[2], [0, ry, 0]); }); proj(1, 0.74, 0.765, 0.034); frame(1, -0.97, 0.97, (u) => 0.7 + Math.pow(Math.abs(u), 6) * 0.05, (u) => 0.83 - Math.pow(Math.abs(u), 6) * 0.05, 0.018, 0.018, 'dark'); vent(-0.5, 0.5, 0.39, (u) => 0.53 - u * u * 0.12, 1); vents(0.72, 0.9, 0.4, 0.5); SPL(); }
  if (s.tail === 'bar') { const y = bR - 0.165; face(RED, -1, -1, 1, y - 0.06, y + 0.055, 0.008, 20); frame(-1, -1, 1, y - 0.06, y + 0.055, 0.016, 0.018, 'dark'); face(T, -1, -1, 1, y + 0.012, y + 0.036, 0.018, 20); leds(T, -1, 0.62, 1, 7, y - 0.042, y - 0.008); sideBox(RED, s.R, s.R + 0.3, y - 0.06, y + 0.055, 0.008); sideBox(T, s.R, s.R + 0.24, y + 0.012, y + 0.036, 0.014); }
  if (s.tail === 'wrap') { const y = bR - 0.175, l = (u) => y - 0.095 * sm((u - 0.38) * 3); pair(RED, -1, 0.38, 1, l, y + 0.06, 0.008, 14); pframe(-1, 0.38, 1, l, y + 0.06, 0.016, 0.018, 'dark'); sideBox(RED, s.R, s.R + 0.4, (z) => mix(y - 0.095, y + 0.03, sm((z - s.R) / 0.4)), y + 0.06, 0.008); pair(T, -1, 0.41, 1, y + 0.026, y + 0.046, 0.018, 14); sideBox(T, s.R, s.R + 0.32, y + 0.026, y + 0.046, 0.014); pair(T, -1, 0.6, 0.98, y - 0.074, y - 0.058, 0.018, 10); leds(T, -1, 0.62, 0.95, 6, y - 0.044, y + 0.006); pair('dark#b9b9b9', -1, 0.46, 0.57, y - 0.03, y + 0.01, 0.014, 3); face(D, -1, -0.38, 0.38, y + 0.03, y + 0.05, 0.01, 10); }
  if (s.tail === 'knot') { const y = bR - 0.175; face(RED, -1, -1, 1, y - 0.06, y + 0.06, 0.008, 20); frame(-1, -1, 1, y - 0.06, y + 0.06, 0.016, 0.018, 'dark'); sideBox(RED, s.R, s.R + 0.28, y - 0.06, y + 0.06, 0.008); face(T, -1, -1, 1, y + 0.03, y + 0.046, 0.018, 20); sideBox(T, s.R, s.R + 0.22, y + 0.03, y + 0.046, 0.014); leds(T, -1, 0.5, 0.98, 6, y - 0.042, y + 0.014); face('chrome', -1, -0.92, 0.92, 0.43, 0.45, 0.014, 16); }
  if (s.tail === 'line') { face(D, -1, -0.99, 0.99, bR - 0.16, bR - 0.05, 0.006); face(T, -1, -0.985, 0.985, bR - 0.12, bR - 0.088, 0.014); face('dark#16171a', -1, -1, 1, sill, sill + 0.24, 0.05); pair(D, -1, 0.83, 0.842, sill + 0.24, bR - 0.17, 0.008, 1); face(D, -1, -0.84, 0.84, bR - 0.19, bR - 0.178, 0.008, 2); }
  if (s.tail === 'ring') { both((q) => { for (const u of [0.5, 0.76]) { const p = endP(-1, u, 0.92, 0.01); add('dark', cyl(0.115, 0.115, 0.03, 26), q * p[0], 0.92, p[2], [Math.PI / 2, 0, 0], 0x4a0509); add('chrome', new THREE.TorusGeometry(0.117, 0.01, 6, 28), q * p[0], 0.92, p[2] - 0.014); add(T, new THREE.TorusGeometry(0.084, 0.012, 8, 26), q * p[0], 0.92, p[2] - 0.018); add(T, new THREE.CircleGeometry(0.02, 12), q * p[0], 0.92, p[2] - 0.022, [0, Math.PI, 0]); } }); face(T, -1, -0.38, 0.38, 0.925, 0.937, 0.012); face('trim', -1, -0.94, 0.94, 1.09, 1.105, 0.02, 16); }
  if (s.tail === 'block') { pair(RED, -1, 0.83, 0.95, 0.88, 1.16, 0.02, 2); pair(T, -1, 0.85, 0.93, 1.03, 1.13, 0.03, 2); pair('dark#c86a10', -1, 0.85, 0.93, 0.97, 1.015, 0.03, 2); pair('dark#d8d8d8', -1, 0.85, 0.93, 0.91, 0.955, 0.03, 2); face('dark#16171a', -1, -1, 1, sill, 0.68, 0.085); }
  if (s.tail === 'dots') { const y = bR - 0.2; face(LENS, -1, -0.97, 0.97, y - 0.075, y + 0.075, 0.008, 20); both((q) => { const p = endP(-1, 0.76, y, 0.012), o = endP(-1, 0.76, y, 0.05), ry = Math.atan2(q * (o[0] - p[0]), o[2] - p[2]); add('dark', new THREE.CircleGeometry(0.058, 20), q * p[0], y, p[2], [0, ry, 0], 0x4a0509); add(T, new THREE.TorusGeometry(0.052, 0.01, 8, 24), q * p[0], y, p[2], [0, ry, 0]); }); }
  // مصد خلفي داكن وناشر هواء وعاكسان ولوحتان
  if (soft) { const dy = (u) => sill + (s.diff ? 0.27 : 0.2) - Math.pow(Math.abs(u), 5) * 0.1; face('dark#101113', -1, -0.98, 0.98, sill, dy, 0.012, 18); frame(-1, -0.94, 0.94, sill + 0.005, dy, 0.02, 0.02); pair(RED, -1, 0.74, 0.92, dy(0.8) + 0.035, dy(0.8) + 0.06, 0.014, 4); if (s.diff) face(MESH, -1, -0.62, 0.62, sill + 0.13, sill + 0.24, 0.016, 12);
    for (const x of s.diff ? [-0.62, -0.38, -0.13, 0.13, 0.38, 0.62] : [-0.42, -0.14, 0.14, 0.42]) { const p = endP(-1, x / W, sill + 0.08, 0); add('dark', side([[-0.03, 0.15], [0.2, 0.06], [0.2, -0.04], [-0.1, -0.03]], 0.02), x, sill + 0.03, p[2] + 0.02); }
    // مخارج عادم معدنية مدمجة
    if (s.diff) both((q) => { for (const d of [0, 0.15]) { const x = 0.8 + d, p = endP(-1, x / W, sill + 0.15, 0); add('chrome', cyl(0.062, 0.062, 0.12, 20, true), q * x, sill + 0.15, p[2] - 0.03, [Math.PI / 2, 0, 0]); add('chrome', new THREE.TorusGeometry(0.06, 0.009, 6, 22), q * x, sill + 0.15, p[2] - 0.09); add('dark', new THREE.CircleGeometry(0.058, 18), q * x, sill + 0.15, p[2] - 0.05, [0, Math.PI, 0], 0x020203); } }); }
  // شارة أصلية صغيرة: نجمة رالي الرمال
  if (!sharp) for (const e of [1, -1]) { const y = e > 0 ? bF - (boxy ? 0.03 : 0.1) : bR - (boxy ? 0.12 : 0.045), p = endP(e, 0, y, 0.012), q = endP(e, 0, y, 0.05), rx = -Math.atan2(q[1] - p[1], Math.abs(q[2] - p[2])) * 1; add('chrome', new THREE.TorusGeometry(0.046, 0.008, 6, 20), 0, p[1], p[2], [e > 0 ? rx : -rx, 0, 0]); add('chrome', new THREE.OctahedronGeometry(0.034, 0), 0, p[1], p[2], [e > 0 ? rx : -rx, 0, 0], 0, [0.8, 1, 0.25]); }
  const plate = (e, y, o) => { const p = endP(e, 0, y, o); add('dark', rbox(0.6, 0.17, 0.03, 0.012), 0, y, p[2]); add('plate', new THREE.PlaneGeometry(0.56, 0.135), 0, y, p[2] + e * 0.017, [0, e > 0 ? 0 : Math.PI, 0]); };
  plate(-1, boxy ? 0.8 : sill + (s.diff ? 0.4 : 0.34), 0.014); if (boxy || kind === 'pearl') plate(1, boxy ? 0.66 : 0.695, boxy ? 0.09 : 0.02);
  if (s.stripes) for (const u of [-0.3, 0.14]) { soup('trim').grid(range(zf + 0.02, s.F - 0.02, 14).map((z) => [0, 0.08, 0.16].map((q) => topP(z, u + q, 0.004))), [0, 1, 0]); if (!open) top(s.rr, s.rf - 0.02, 8, 'trim', 0.008, [u, u + 0.08, u + 0.16]); }
  if (s.gold) { soup('trim').grid(range(zf + 0.2, s.F, 14).map((z) => [-0.03, 0, 0.03].map((q) => topP(z, q, 0.004))), [0, 1, 0]); strip('trim', range(-1.05, 1.15, 14).map((z) => [z, mix(0.46, 0.34, (z + 1.05) / 2.2)]), 0.03, 0.01); }
  // فتحات هواء جانبية للسيارات الرياضية
  if (s.scoop) sideBox(D, -1.2, -0.84, (z) => 0.5 + (z + 1.2) * 0.3, (z) => 0.92 - (z + 1.2) * 0.55, 0.008);
  // الأجنحة
  if (s.wing) { const z = s.R + 0.06, y = belt(z) + (s.wing > 1 ? 0.4 : 0.18), w = s.wing > 1 ? 2.5 : 2.1, foil = side([[-0.2, 0.03], [-0.12, 0.045], [0.08, 0.03], [0.2, 0], [0.05, -0.012], [-0.12, 0.01]], w); add(s.wing > 1 ? 'trim' : 'dark', foil, 0, y, z - 0.02, [0.1, 0, 0]); both((q) => { add('dark', box(0.035, y - belt(z) + 0.04, 0.2), q * 0.62, (y + belt(z)) / 2, z + 0.02, [0.2, 0, 0]); if (s.wing > 1) add('paint', rbox(0.04, 0.22, 0.48, 0.015), q * w / 2, y, z - 0.02); }); }
  if (s.lip) SK.grid(range(0, 1, 3).map((t) => NU.filter((u) => Math.abs(u) < 0.93).map((u) => { const p = topP(s.R + 0.16 * (1 - t), u); return [p[0], p[1] + 0.05 * t * t * (1 - Math.pow(Math.abs(u), 6)), p[2] - 0.03 * t]; })), [0, 1, 0]);
  if (s.roofWing && !open) { const p = cabP(s.rr - 0.22, 1); add('paint', rbox(p[0] * 1.88, 0.045, 0.44, 0.02), 0, p[1] + 0.15, s.rr - 0.26, [-0.06, 0, 0]); add('dark', rbox(0.34, 0.02, 0.03, 0.008), 0, p[1] + 0.135, s.rr - 0.485, null, 0x7a0a10); }
  // شاحنة الفولاذ: عدّة رحلات البر
  if (sharp) {
    for (const q of [1, -1]) topLine(range(zf + 0.03, s.F - 0.12, 6).map((z) => [z, q * 0.86])); topLine(range(-0.86, 0.86, 8).map((u) => [s.F - 0.12, u])); topLine(range(-0.86, 0.86, 8).map((u) => [zf + 0.05, u]));
    // فتحة تهوية وسط الغطاء
    for (let k = 0; k < 5; k++) { const z = mix(zf + 0.35, zf + 0.75, k / 4), p = topP(z, 0, 0.014); add('dark', box(0.9 - k * 0.08, 0.02, 0.05), 0, p[1], z, [0.35, 0, 0]); }
    // مصد أمامي بقضبان وخطافي سحب وصفيحة حماية
    const pf = endP(1, 0, sill + 0.12, 0.05), zB = pf[2] + 0.06;
    add('dark', rbox(1.5, 0.12, 0.16, 0.03), 0, sill + 0.2, zB); add('chrome', rbox(1.1, 0.16, 0.05, 0.02), 0, sill + 0.05, zB - 0.02, [0.5, 0, 0]);
    add('dark', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.5, 0.24], [-0.42, 0.52], [0.42, 0.52], [0.5, 0.24]].map(([x, y]) => new THREE.Vector3(x, sill + y, zB + 0.02)), false, 'catmullrom', 0.12), 20, 0.034, 8));
    both((q) => { add('trim', new THREE.TorusGeometry(0.055, 0.018, 6, 14), q * 0.62, sill + 0.13, zB + 0.07, [0, Math.PI / 2, 0]); for (const i of [0, 1]) for (let k = 0; k < 5; k++) { const a = Math.PI * (0.14 + 0.18 * k), z = s.wz[i] + Math.cos(a) * AR[i] * 1.06, y = s.r[i] + Math.sin(a) * AR[i] * 0.93; add('chrome', new THREE.SphereGeometry(0.014, 6, 4), q * (half(z, y) + 0.026), y, z); } });
    // عتبة جانبية، ومساحة زجاج واحدة كبيرة
    both((q) => { const x = q * (half(0, sill) + 0.07); add('dark', rbox(0.16, 0.05, 2.3, 0.02), x, sill - 0.03, 0.05); for (const z of [-0.8, 0.9]) add('dark', box(0.2, 0.04, 0.06), x - q * 0.1, sill, z); });
    if (!open) {
      add('dark', new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...cabP(zf - 0.08, -0.5, 0.03)), new THREE.Vector3(...cabP(zf - 0.62, 0.42, 0.03))), 1, 0.014, 5));
      // قضيب إضاءة على السقف
      const pr = cabP(s.rf, 0), y = pr[1] + 0.085, z = s.rf - 0.1; add('dark', rbox(1.36, 0.1, 0.12, 0.03), 0, y, z); for (let k = 0; k < 7; k++) { add('chrome', new THREE.TorusGeometry(0.036, 0.007, 5, 14), -0.54 + k * 0.18, y, z + 0.064); add('head', new THREE.CircleGeometry(0.022, 10), -0.54 + k * 0.18, y, z + 0.066); } both((q) => add('dark', box(0.05, 0.1, 0.08), q * 0.6, y - 0.07, z));
      // غطاء الصندوق: ألواح متراكبة، وعارضتا حمل
      for (let k = 0; k < 9; k++) { const zz = mix(zr + 0.18, s.rr - 0.1, k / 8), a = cabP(zz, 0.86, 0.012), b = cabP(zz, 0, 0.012); add('dark', box(a[0] * 2, 0.012, 0.03), 0, b[1], zz, [-Math.atan2(roof(zz + 0.1) - roof(zz - 0.1), 0.2), 0, 0], 0x2b2e33); }
      for (const zz of [mix(zr, s.rr, 0.3), mix(zr, s.rr, 0.75)]) { const a = cabP(zz, 0.95, 0); add('dark', cyl(0.028, 0.028, a[0] * 2, 8), 0, a[1] + 0.13, zz, [0, 0, Math.PI / 2]); both((q) => add('dark', box(0.05, 0.16, 0.07), q * a[0] * 0.96, a[1] + 0.05, zz)); }
    }
    // مصد خلفي بدرجة وضوءا رجوع
    const pb = endP(-1, 0, sill + 0.1, 0.05); add('dark', rbox(1.9, 0.07, 0.24, 0.02), 0, sill + 0.2, pb[2] - 0.05); add('chrome', rbox(0.5, 0.012, 0.16, 0.004), 0, sill + 0.24, pb[2] - 0.05); pair('dark#d8d8d8', -1, 0.62, 0.74, sill + 0.08, sill + 0.13, 0.06, 2); pair('dark#c86a10', -1, 0.76, 0.86, sill + 0.08, sill + 0.13, 0.06, 2);
  }
  // المرايا: غطاء بلون السيارة وقاعدة سوداء وزجاج عاكس
  both((q) => { const z = s.side[1] - 0.24, b = belt(z), x = cb(z), sq = sharp || boxy; add('paint', sq ? rbox(0.24, 0.17, 0.12, 0.03) : new THREE.SphereGeometry(0.11, 16, 10), q * (x + 0.17), b + 0.125, z, [0, q * 0.12, 0], 0, sq ? null : [1.15, 0.66, 0.72]); add('dark', sq ? box(0.2, 0.03, 0.1) : new THREE.SphereGeometry(0.105, 14, 8, 0, 6.3, 1.7, 1.45), q * (x + 0.17), b + (sq ? 0.035 : 0.115), z, null, 0, sq ? null : [1.15, 0.72, 0.74]); add('chrome', new THREE.CircleGeometry(0.085, 16), q * (x + 0.17), b + 0.125, z - (sq ? 0.063 : 0.068), [0, Math.PI, 0], 0, [1.1, sq ? 0.8 : 0.62, 1]); add('dark', box(0.16, 0.026, 0.05), q * (x + 0.03), b + 0.05, z, [0, 0, q * 0.3]); });
  // إضافات سيارة البر: حامل سقف، عجلة احتياطية، شبك
  if (s.rack && !open) { both((q) => { add('dark', cyl(0.026, 0.026, 2.6, 8), q * 0.98, 2.44, -1.0, [Math.PI / 2, 0, 0]); for (const z of [-2.1, -1.0, 0.1]) add('dark', box(0.05, 0.14, 0.05), q * 0.98, 2.37, z); }); for (const z of [-1.95, -1.3, -0.7, -0.1]) add('dark', cyl(0.018, 0.018, 1.96, 6), 0, 2.44, z, [0, 0, Math.PI / 2]); }
  if (s.spare) { add('dark', cyl(0.45, 0.45, 0.2, 28), 0, 1.24, s.R - 0.15, [Math.PI / 2, 0, 0], 0x1a1b1e); add('paint', cyl(0.36, 0.41, 0.05, 28), 0, 1.24, s.R - 0.27, [-Math.PI / 2, 0, 0]); add('chrome', new THREE.TorusGeometry(0.415, 0.012, 6, 32), 0, 1.24, s.R - 0.255); add('dark', rbox(0.3, 0.03, 0.1, 0.012), 0, 2.32, s.R + 0.02); both((q) => add('dark', box(0.16, 0.05, 2.4), q * (W + 0.05), sill - 0.02, 0.05)); }
  if (!open && !sharp && !boxy) add('dark', new THREE.ConeGeometry(0.05, 0.13, 8), 0, roof(s.rr) + rc + 0.045, s.rr + 0.1, [-0.6, 0, 0], 0, [0.45, 1, 1.7]); // هوائي زعنفة
  // ملاقط المكابح
  for (const i of [0, 1]) both((q) => add('trim', rbox(0.08, 0.2, 0.09, 0.025), q * (wx[i] + 0.045), s.r[i] + 0.11, s.wz[i] - 0.18, [0.75, 0, 0]));
  // فتحتا دفع نحيفتان في ناشر الهواء (تتوهجان مع السرعة الإضافية)
  pair('glow', -1, 0.24, 0.42, sill + 0.075, sill + 0.115, sharp || boxy ? 0.1 : 0.02, 3);

  // ---- المقصورة الداخلية ----
  const fl = 0.5, sy = s.seat - 0.36, IN = 0x17181b, SE = s.gold ? 0x7a1e22 : s.chrome ? 0xa38f76 : kind === 'bee' ? 0xb0aa9e : 0x26272b, v = (g, c, ...a) => add('vc', g, a[0], a[1], a[2], a[3], c);
  const z0 = open ? -0.95 : Math.max(-2.05, zr + 0.35), z1 = zf - 0.3, iw = cb(0) - 0.12, il = z1 - z0, zc = (z0 + z1) / 2;
  v(box(iw * 2, 0.04, il), IN, 0, fl, zc);
  both((q) => { v(box(0.1, belt(0) - fl + 0.02, il), IN, q * iw, (belt(0) + fl) / 2, zc); });
  v(box(iw * 2, belt(z0) - fl, 0.08), IN, 0, (belt(z0) + fl) / 2, z0);
  v(rbox(iw * 1.98, 0.26, 0.66, 0.1), 0x1c1d20, 0, belt(zf) - 0.17, zf - 0.36); // لوحة القيادة
  v(rbox(0.5, 0.29, 0.03, 0.012), 0x0b0c0f, 0, belt(zf) + 0.03, zf - 0.72, [-0.18, 0, 0]); add('screen', new THREE.PlaneGeometry(0.46, 0.25), 0, belt(zf) + 0.032, zf - 0.738, [0.18, Math.PI, 0]);
  const chair = (x, z, w = 0.56) => { v(rbox(w, 0.17, 0.6, 0.07), SE, x, fl + 0.17, z + 0.2); v(rbox(w, 0.74, 0.17, 0.07), SE, x, sy + 0.24, z - 0.18, [-0.2, 0, 0]); v(rbox(w * 0.46, 0.17, 0.11, 0.05), SE, x, sy + 0.65, z - 0.26, [-0.2, 0, 0]); };
  const sz = s.rf - 0.55; chair(0.46, sz); chair(-0.46, sz); if (!open && !two && !s.bed) chair(0, sz - 1.2, 1.5);
  v(rbox(0.22, 0.24, 1.1, 0.05), 0x1c1d20, 0, fl + 0.16, sz + 0.25);
  { const wh = new THREE.TorusGeometry(0.17, 0.022, 8, 22); v(wh, 0x0d0e11, 0.46, sy + 0.24, sz + 0.62, [-0.42, 0, 0]); v(box(0.3, 0.05, 0.03), 0x0d0e11, 0.46, sy + 0.24, sz + 0.62, [-0.42, 0, 0]); v(cyl(0.025, 0.03, 0.4, 8), 0x0d0e11, 0.46, sy + 0.18, sz + 0.8, [1.2, 0, 0]); }

  // ---- الناتج: شكل واحد لكل مادة ----
  // تظليل مخبوز للطلاء: أغمق قرب الأرض وحول العجلات وتحت الحواف
  const shade = (p, ny) => { let a = 0.5 + 0.5 * sm((p[1] - sill + 0.05) / 0.5); s.wz.forEach((c, i) => { const d = Math.hypot(p[2] - c, p[1] - s.r[i]) - AR[i]; if (Math.abs(p[0]) > 0.8) a *= 0.62 + 0.38 * sm(d / 0.16); }); return a * (ny < 0 ? 1 + 0.45 * ny : 1); };
  const deg = s.deg || 48, out = {};
  for (const k in S) if (S[k].t.length) { const [m, c] = k.split('#'); (L[m] = L[m] || []).push({ g: S[k].geo(m === 'paint' || m === 'glass' || m === 'tint' || m === 'dark' ? deg : 40, m === 'paint' ? shade : null), c: c ? parseInt(c, 16) : m === 'dark' ? GB : undefined }); }
  for (const m in L) out[m] = merge(L[m], m === 'vc' || m === 'dark' || m === 'paint', m === 'plate');
  return { geos: out, spec: s, seat: [0.46, sy, sz], fit: s.fit || 1, rear: s.R - s.bowR, wheels: [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([q, i]) => ({ x: q * wx[i], z: s.wz[i], r: s.r[i] })), style: s.wheel };
}
// مقطع جانبي (ع، ص) يُمدّ بالعرض
function side(pts, w) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); return g; }
// نسخة بعيدة: تُجمع الرؤوس المتقاربة ذات الاتجاه نفسه، فتختفي التفاصيل الدقيقة ويبقى الشكل
function coarse(g, cell) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, I = g.index, n = I ? I.count : P.count, map = new Map(), pos = new Map(), out = [], idx = [], q = (v) => Math.round(v / cell), mg = (i) => C && C.getX(i) > 0.8 && C.getY(i) < 0.1 && C.getZ(i) > 0.8; // لون الشبك السداسي يصير أسود من بعيد
  const id = (i) => {
    const pk = q(P.getX(i)) + ',' + q(P.getY(i)) + ',' + q(P.getZ(i)); let p = pos.get(pk); if (!p) pos.set(pk, p = [0, 0, 0, 0]); p[0] += P.getX(i); p[1] += P.getY(i); p[2] += P.getZ(i); p[3]++;
    const x = N.getX(i), y = N.getY(i), z = N.getZ(i), k = pk + (Math.abs(y) > 0.75 ? (y > 0 ? 'u' : 'd') : Math.abs(x) > Math.abs(z) ? (x > 0 ? 'r' : 'l') : z > 0 ? 'f' : 'b') + (mg(i) ? 'm' : ''); let e = map.get(k);
    if (!e) { e = { i: out.length, p, n: [0, 0, 0], c: [0, 0, 0], w: 0 }; map.set(k, e); out.push(e); }
    e.n[0] += x; e.n[1] += y; e.n[2] += z; e.w++; if (C && !mg(i)) { e.c[0] += C.getX(i); e.c[1] += C.getY(i); e.c[2] += C.getZ(i); } return e;
  };
  const seen = new Set();
  for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map((j) => id(I ? I.getX(t + j) : t + j)), [a, b, c] = v; if (a.p === b.p || b.p === c.p || a.p === c.p) continue; const k = [a.i, b.i, c.i].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a.i, b.i, c.i); }
  const r = new THREE.BufferGeometry(), f = (fn) => new THREE.Float32BufferAttribute(out.flatMap(fn), 3);
  r.setAttribute('position', f((e) => [e.p[0] / e.p[3], e.p[1] / e.p[3], e.p[2] / e.p[3]])); r.setAttribute('normal', f((e) => { const l = Math.hypot(...e.n) || 1; return e.n.map((v) => v / l); })); if (C) r.setAttribute('color', f((e) => e.c.map((v) => v / e.w)));
  r.setIndex(idx); r.userData.shared = true; return r;
}
const FAR = {};
// الأجزاء التي تُرى من بعيد فقط
export const farModel = (kind, open) => { const k = kind + (open ? '+' : ''); if (FAR[k]) return FAR[k]; const m = carModel(kind, open, true), o = {}; for (const g of ['paint', 'dark', 'glass', 'tint', 'head', 'tail', 'chrome', 'trim']) if (m.geos[g]) o[g] = coarse(m.geos[g], g === 'head' || g === 'tail' ? 0.05 : 0.11); return (FAR[k] = o); };
export const farWheel = (style) => { const k = 'w' + style; if (FAR[k]) return FAR[k]; const w = wheelModel(style, true); return (FAR[k] = { tire: coarse(w.tire, 0.2), rim: coarse(w.rim, 0.16) }); };
const CACHE = {};
export const carModel = (kind, open, lite) => { const k = kind + (open ? '+' : '') + (lite ? '-' : ''); return CACHE[k] || (CACHE[k] = build(kind, open, lite)); };

// ---------- العجلات (نصف قطرها ١ وتُكبّر حسب السيارة) ----------
const WH = {};
export function wheelModel(style, lite) {
  const key = style + (lite ? '-' : ''); if (WH[key]) return WH[key];
  const lathe = (p, n = lite ? 18 : 30) => { const g = new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q[0], q[1])), n); g.rotateZ(-Math.PI / 2); return g; };
  const off = style === 'star' || style === 'steel', RR = off ? 0.69 : 0.77, P = [[RR - 0.03, -0.32], [RR + 0.03, -0.37], [RR + 0.1, -0.385], [0.93, -0.36], [0.985, -0.31], [1, -0.2], [1, -0.08], [0.98, -0.07], [0.98, 0.07], [1, 0.08], [1, 0.2], [0.985, 0.31], [0.93, 0.36], [RR + 0.1, 0.385], [RR + 0.03, 0.37], [RR - 0.03, 0.32]], tire = lathe(P);
  if (off) { const a = tire.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), z = a.getZ(i); if (Math.hypot(y, z) > 0.96 && Math.floor(i / P.length) % 2) { a.setY(i, y * 0.97); a.setZ(i, z * 0.97); } } tire.computeVertexNormals(); }
  const SIL = style === 'gold' ? 0xc9952a : style === 'steel' ? 0x33363c : style === 'blade' ? 0x26282d : 0xb4b9c2, DK = 0x0e0f11, L = [], add = (g, c, x = 0, y = 0, z = 0, r) => { const o = new THREE.Object3D(); o.position.set(x, y, z); if (r) o.rotation.set(...r); o.updateMatrix(); L.push({ g, m: o.matrix.clone(), c }); };
  add(lathe([[RR - 0.045, 0.31], [RR - 0.075, 0.12], [RR - 0.09, -0.3], [0, -0.3]]), DK); // جوف الجنط
  add(lathe([[RR - 0.05, 0.3], [RR - 0.035, 0.35], [RR - 0.005, 0.362], [RR + 0.012, 0.34]]), style === 'blade' ? 0x8d929b : SIL); // الحافة
  add(cyl(RR - 0.17, RR - 0.17, 0.05, 30), 0x6e7279, -0.02, 0, 0, [0, 0, Math.PI / 2]); add(cyl(0.3, 0.3, 0.08, 20), 0x303237, 0, 0, 0, [0, 0, Math.PI / 2]); // قرص المكابح
  // شعاع مقعّر بحافة وسطى تلمع: عرضه عند المركز w0 وعند الطرف w1، وtw التفافه
  const spoke = (a, w0, w1, c, tw = 0, x0 = 0.2, dep = 0.09) => {
    const S = new Soup(), J = lite ? 3 : 6, R0 = 0.1, R1 = RR - 0.04, rows = range(0, 1, J).map((t) => { const r = mix(R0, R1, t), w = mix(w0, w1, t * t), th = a + tw * t * t, x = x0 - 0.05 * Math.sin(Math.PI * t) + (0.33 - x0) * t * t, at = (k, dx) => [x + dx, Math.cos(th) * r - Math.sin(th) * k, Math.sin(th) * r + Math.cos(th) * k]; return [at(-w * 0.5, -dep), at(-w * 0.5, -0.012), at(-w * 0.22, 0.004), at(w * 0.22, 0.004), at(w * 0.5, -0.012), at(w * 0.5, -dep)]; });
    S.grid(rows, [1, 0, 0]); add(S.geo(30), c);
  };
  const N = Math.PI * 2;
  if (style === 'aero') { for (let k = 0; k < 10; k++) spoke(k / 10 * N, 0.07, 0.26, k % 2 ? DK : SIL, 0.38); } else if (style === 'star') { for (let k = 0; k < 6; k++) for (const q of [-0.13, 0.13]) spoke(k / 6 * N + q * 0.6, 0.075, 0.09, SIL, q * 1.2); } else if (style === 'multi') { for (let k = 0; k < 18; k++) spoke(k / 18 * N, 0.04, 0.07, k % 3 ? SIL : 0x7d828b, 0.12); } else if (style === 'steel') { for (let k = 0; k < 7; k++) spoke(k / 7 * N, 0.22, 0.46, SIL, 0, 0.29, 0.06); } else { for (let k = 0; k < 5; k++) for (const q of [-1, 1]) spoke(k / 5 * N + q * 0.07, 0.085, 0.075, SIL, q * 0.2, 0.16); }
  add(lathe([[0, 0.25], [0.085, 0.25], [0.115, 0.225], [0.13, 0.12]], 18), style === 'steel' ? DK : SIL); for (let k = 0; k < 5; k++) add(cyl(0.017, 0.017, 0.03, 6), 0x55585f, 0.215, Math.cos(k / 5 * N) * 0.15, Math.sin(k / 5 * N) * 0.15, [0, 0, Math.PI / 2]);
  return (WH[key] = { tire: merge([{ g: tire }]), rim: merge(L, true) });
}
