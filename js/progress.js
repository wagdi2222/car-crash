// التقدّم المحفوظ على الجهاز: الدنانير، ومشتريات المرآب، والكؤوس، والأرقام القياسية، وسيارة الشبح
import { localStorageGet, localStorageSet } from './audio.js';
import { PAINTS, FLAMES } from './kart.js';
import { BODIES } from './cars.js';
// الأول = سيارة المتسابق الأصلية
export const RIDES = [{ name: 'سيارته', icon: '⭐', price: 0 }, ...BODIES];

export const CUPS = [
  { id: 'sands', name: 'كأس الرمال', icon: '🏜️', courses: ['desert', 'canyon', 'hajar'], card: ['#f3a65a', '#7a2f5a'] },
  { id: 'nights', name: 'كأس الليالي', icon: '🌙', courses: ['coast', 'souq', 'night'], card: ['#3f6fd0', '#1d1240'] },
  { id: 'heritage', name: 'كأس الأمجاد', icon: '🏛️', courses: ['petra', 'nile', 'asir'], card: ['#e58a6f', '#2f5a3c'] },
  { id: 'wonders', name: 'كأس العجائب', icon: '✨', courses: ['socotra', 'snow', 'neon'], card: ['#2fc7b8', '#8a1a7a'] },
  { id: 'travel', name: 'كأس الرحّالة', icon: '🧳', courses: ['shibam', 'marsh', 'blue'], card: ['#e0a868', '#173f94'] },
  { id: 'grand', name: 'الكأس الكبرى', icon: '👑', courses: ['desert', 'coast', 'canyon', 'souq', 'hajar', 'night'], card: ['#e0a520', '#6b2a0c'] },
  { id: 'legends', name: 'كأس الأساطير', icon: '🐉', courses: ['petra', 'socotra', 'nile', 'snow', 'asir', 'neon'], card: ['#7a4ac8', '#141a5a'] },
];
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const PRIZE = [40, 28, 20, 14, 10, 8, 6, 5]; // دنانير حسب المركز

const load = () => { try { return JSON.parse(localStorageGet('rimal-prog')) || {}; } catch (e) { return {}; } };
const P = load();
const arr = (a, n) => (Array.isArray(a) ? a.filter((i) => Number.isInteger(i) && i >= 0 && i < n) : []);
export const progress = {
  wallet: Math.max(0, P.w | 0),
  paints: new Set([0, ...arr(P.p, PAINTS.length)]), flames: new Set([0, ...arr(P.f, FLAMES.length)]),
  rides: new Set([0, ...arr(P.b, RIDES.length)]),
  paint: 0, flame: 0, ride: 0,
  cups: Object.fromEntries(Object.entries(P.c && typeof P.c === 'object' ? P.c : {}).filter(([, v]) => v === 1 || v === 2 || v === 3)), records: P.r && typeof P.r === 'object' ? P.r : {},
  // جولة المغامرات: المهمات المنجزة والكنوز المكتشفة
  tales: { done: (P.t && Array.isArray(P.t.d) ? P.t.d : []).filter((x) => typeof x === 'string'), chests: arr(P.t && P.t.c, 40), seen: !!(P.t && P.t.i) },
  stars: P.s && typeof P.s === 'object' ? P.s : {},
  // تطوير السيارة [المحرك، الإطارات]، وعدّادات الإنجازات، واللقب، والممرات السرية المكتشفة
  up: [0, 1].map((i) => (P.u && Number.isInteger(P.u[i]) ? Math.max(0, Math.min(3, P.u[i])) : 0)),
  stats: P.a && typeof P.a === 'object' && !Array.isArray(P.a) ? P.a : {}, title: Number.isInteger(P.ti) ? P.ti : 0,
  cuts: (Array.isArray(P.k) ? P.k : []).filter((x) => typeof x === 'string'),
};
if (progress.paints.has(P.sp)) progress.paint = P.sp;
if (progress.flames.has(P.sf)) progress.flame = P.sf;
if (progress.rides.has(P.sb)) progress.ride = P.sb;
export function save() {
  const g = progress;
  localStorageSet('rimal-prog', JSON.stringify({ w: g.wallet, p: [...g.paints], f: [...g.flames], sp: g.paint, sf: g.flame, b: [...g.rides], sb: g.ride, c: g.cups, r: g.records, s: g.stars, t: { d: g.tales.done, c: g.tales.chests, i: g.tales.seen ? 1 : 0 }, u: g.up, a: g.stats, ti: g.title, k: g.cuts }));
}
export const skin = () => [progress.paint, progress.flame, progress.ride];
// ما يصل من الشبكة يُتحقق منه قبل استخدامه
export const cleanSkin = (s) => (Array.isArray(s) ? [PAINTS[s[0]] ? s[0] | 0 : 0, FLAMES[s[1]] ? s[1] | 0 : 0, RIDES[s[2]] ? s[2] | 0 : 0] : [0, 0, 0]);
// تطوير صغير بثلاثة مستويات. يعمل في اللعب الفردي فقط حتى يبقى اللعب مع الأصدقاء عادلاً
export const UPS = [
  { icon: '⚙️', name: 'المحرك', text: 'سرعة قصوى وتسارع أعلى قليلاً', price: [120, 260, 480] },
  { icon: '🛞', name: 'الإطارات', text: 'أسرع على الرمل وأثبت تحت المطر', price: [100, 220, 420] },
];
export function upgrade(i) {
  const lv = progress.up[i], c = UPS[i].price[lv];
  if (lv >= 3 || progress.wallet < c) return false;
  progress.wallet -= c; progress.up[i]++; save(); return true;
}
export function earn(n) { progress.wallet += n; save(); }
export function buy(kind, i) {
  const list = { paint: PAINTS, flame: FLAMES, ride: RIDES }[kind], own = progress[kind + 's'];
  if (!own.has(i)) { if (progress.wallet < list[i].price) return false; progress.wallet -= list[i].price; own.add(i); }
  progress[kind] = i; save(); return true;
}
// أفضل مركز في الكأس (١ ذهب، ٢ فضة، ٣ برونز)
export function cupResult(id, place) { if (place <= 3 && !(progress.cups[id] <= place)) { progress.cups[id] = place; save(); } }

// تسجيل الشبح: [س، ص، ع، الاتجاه] كل عُشر ثانية، بأعداد صحيحة لتصغير الحجم
export class GhostRec {
  constructor() { this.a = []; this.t = 0; }
  add(dt, k) { this.t -= dt; if (this.t > 0) return; this.t += 0.1; this.a.push(Math.round(k.pos.x * 10), Math.round(k.y * 10), Math.round(k.pos.z * 10), Math.round(k.heading * 100)); }
}
export function ghostAt(a, t) {
  const n = a.length / 4, u = Math.max(0, Math.min(n - 1.001, t * 10)), i = Math.floor(u) * 4, f = u - Math.floor(u), L = (k) => a[i + k] + (a[i + 4 + k] - a[i + k]) * f;
  return n < 2 ? null : { x: L(0) / 10, y: L(1) / 10, z: L(2) / 10, h: L(3) / 100, end: t * 10 >= n - 1 };
}
export const loadGhost = (key) => { try { const g = JSON.parse(localStorageGet('rimal-ghost-' + key)); return g && Array.isArray(g.a) && g.a.length > 40 ? g : null; } catch (e) { return null; } };
export const saveGhost = (key, char, sk, a) => localStorageSet('rimal-ghost-' + key, JSON.stringify({ char, skin: sk, a }));
