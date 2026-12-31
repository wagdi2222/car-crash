// مخاطر الحلبات: لكل حلبة شيء حيّ يتحرك على الطريق.
// كل المواضع تُحسب من زمن السباق وحده، فيراها كل اللاعبين في المكان نفسه دون إرسال شيء عبر الشبكة.
import * as THREE from '../lib/three.module.min.js';
import { mergeStatic } from './scenery.js';
import { tint } from './looks.js';
import { FXG } from './fx.js';

// kind: cross يعبر الطريق، roll يتدحرج نحوك، fall يسقط من السماء، jet نافورة ترميك عالياً، slide حاجز ضوئي ينزلق
export const HAZARDS = {
  desert: { kind: 'cross', model: 'camel', n: 2, group: 2, speed: 4.2, r: 1.9, tip: 'احذر قافلة الجِمال! 🐪', hit: 'صدمت جملاً! 🐪' },
  souq: { kind: 'cross', model: 'cart', n: 2, group: 1, speed: 5, r: 2.1, tip: 'احذر عربات الباعة! 🛒', hit: 'عربة البائع! 🛒' },
  coast: { kind: 'jet', n: 2, tip: 'نوافير الكورنيش ترميك عالياً: نفّذ حيلة! ⛲', hit: 'طِر! ⛲' },
  canyon: { kind: 'roll', model: 'boulder', n: 3, r: 2.3, tip: 'احذر الصخور المتدحرجة! 🪨', hit: 'صخرة! 🪨' },
  night: { kind: 'fall', model: 'meteor', n: 3, r: 3.6, tip: 'ابتعد عن الدوائر الحمراء: شهب تسقط! ☄️', hit: 'أصابك شهاب! ☄️' },
  hajar: { kind: 'cross', model: 'goat', n: 3, group: 3, speed: 6.5, r: 1.35, tip: 'احذر قطعان الماعز! 🐐', hit: 'ماعز في الطريق! 🐐' },
  petra: { kind: 'fall', model: 'rock', n: 3, r: 3.4, tip: 'ابتعد عن الدوائر الحمراء: صخور تتساقط! 🪨', hit: 'صخرة ساقطة! 🪨' },
  nile: { kind: 'cross', model: 'scarab', n: 2, group: 1, speed: 5.5, r: 2.4, tip: 'احذر الجُعران وكرته! 🪲', hit: 'كرة الجُعران! 🪲' },
  asir: { kind: 'cross', model: 'baboon', n: 3, group: 2, speed: 7, r: 1.7, steal: true, tip: 'قرود عسير تسرق دنانيرك! 🐒', hit: 'سرق القرد دنانيرك! 🐒' },
  socotra: { kind: 'cross', model: 'crab', n: 3, group: 1, speed: 6, r: 1.9, tip: 'احذر السرطانات العملاقة! 🦀', hit: 'قرصك السرطان! 🦀' },
  snow: { kind: 'roll', model: 'snowball', n: 3, r: 2.5, tip: 'احذر كرات الثلج! ❄️', hit: 'كرة ثلج! ❄️' },
  shibam: { kind: 'cross', model: 'ostrich', n: 3, group: 2, speed: 9.5, r: 1.6, tip: 'احذر النعام المسرع! 🐦', hit: 'نعامة مسرعة! 🐦' },
  marsh: { kind: 'cross', model: 'buffalo', n: 3, group: 2, speed: 4, r: 2.2, tip: 'جواميس الأهوار تعبر الطريق! 🐃', hit: 'صدمت جاموساً! 🐃' },
  blue: { kind: 'roll', model: 'orange', n: 3, r: 2.3, tip: 'احذر البرتقال المتدحرج! 🍊', hit: 'برتقالة عملاقة! 🍊' },
  neon: { kind: 'slide', n: 3, tip: 'مُرّ من جانب الحواجز الضوئية! ⚡', hit: 'صعقتك الحواجز! ⚡' },
};

const REACH = 19, ROLL_T = 11, ROLL_LEN = 62, FALL_T = 4.6;
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- المجسّمات ----------
export function maker(mat) {
  const g = new THREE.Group();
  const put = (geo, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, parent = g) => { const m = new THREE.Mesh(tint(geo, color), mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
  return { g, put };
}
const S = (r = 1, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), C = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), B = (x, y, z) => new THREE.BoxGeometry(x, y, z), K = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
// حيوان بأربع أرجل: زوجان قطريان يتحركان بالتبادل
export function legs(put, g, color, hoof, w, l, h, r) {
  const L = [new THREE.Group(), new THREE.Group()];
  [[w, l, 0], [-w, l, 1], [w, -l, 1], [-w, -l, 0]].forEach(([x, z, q]) => { const p = new THREE.Group(); p.position.set(x, h, z); L[q].add(p); put(C(r * 1.2, r * 0.75, h), color, 0, -h / 2, 0, 1, 1, 1, 0, 0, 0, p); put(S(r * 1.15, 8, 6), hoof, 0, -h + r * 0.7, r * 0.3, 1, 0.7, 1.3, 0, 0, 0, p); });
  g.add(L[0], L[1]);
  return L;
}
export const MODELS = {
  // نعامة تجري على ساقيها
  ostrich(mat) {
    const { g, put } = maker(mat), c = 0x241c1a, w = 0xf4efe6, k = 0xd9a08a;
    put(S(), c, 0, 2.55, -0.1, 0.72, 0.68, 1.05, -0.15); for (const s of [-1, 1]) { put(S(0.62), c, s * 0.55, 2.6, -0.25, 0.4, 0.8, 1.25); put(S(0.36), w, s * 0.62, 2.35, -1.05, 0.5, 0.75, 1); }
    for (let q = 0; q < 5; q++) put(S(0.32), w, (q - 2) * 0.22, 3.0 + (q % 2) * 0.18, -1.2, 0.8, 1.3, 0.9, -0.5);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 2.7, 0.8], [0, 3.3, 1.25], [0, 4.2, 1.2], [0, 4.95, 1.45]].map((p) => new THREE.Vector3(...p))), 12, 0.15, 7), k, 0, 0, 0);
    put(S(0.28), k, 0, 5.05, 1.55, 0.85, 0.85, 1.15); put(K(0.15, 0.6), 0xe0903a, 0, 5.0, 2.0, 1, 0.9, 0.7, Math.PI / 2); for (const s of [-1, 1]) { put(S(0.1), 0xffffff, s * 0.2, 5.13, 1.68); put(S(0.06), 0x100804, s * 0.25, 5.14, 1.73); }
    const L = [new THREE.Group(), new THREE.Group()];
    [-1, 1].forEach((s, q) => { const p = new THREE.Group(); p.position.set(s * 0.34, 2.2, 0); L[q].add(p); put(C(0.27, 0.13, 1.0), k, 0, -0.45, 0, 1, 1, 1, 0.1, 0, 0, p); put(C(0.1, 0.08, 1.3), k, 0, -1.45, 0.02, 1, 1, 1, -0.1, 0, 0, p); put(B(0.3, 0.12, 0.6), 0x6a4a3a, 0, -2.12, 0.22, 1, 1, 1, 0, 0, 0, p); });
    g.add(L[0], L[1]);
    return { g, legs: L, stride: 0.75 };
  },
  // جاموس الأهوار بقرنين معقوفين
  buffalo(mat) {
    const { g, put } = maker(mat), c = 0x3a3432, d = 0x1d1917, h = 0x8a7d6c;
    put(S(), c, 0, 1.95, -0.1, 0.98, 0.92, 1.75); put(S(0.85), c, 0, 2.25, 0.85, 1, 1, 1); put(S(0.8), c, 0, 2.0, -1.15, 1.05, 1.05, 0.85); put(S(0.52), c, 0, 2.05, 1.9, 0.85, 0.85, 1.25); put(S(0.36), d, 0, 1.85, 2.5, 1, 0.75, 0.75);
    for (const s of [-1, 1]) { put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.3, 2.5, 1.75], [0.95, 2.62, 1.5], [1.35, 2.95, 1.1], [1.2, 3.35, 0.85], [0.85, 3.5, 0.85]].map((p) => new THREE.Vector3(p[0] * s, p[1], p[2]))), 12, 0.12, 7), h, 0, 0, 0); put(S(0.2), c, s * 0.62, 2.2, 1.6, 1.6, 0.5, 0.8); put(S(0.09), 0x0a0808, s * 0.4, 2.25, 2.12); }
    put(C(0.05, 0.07, 1.4), d, 0, 1.7, -1.95, 1, 1, 1, 0.2); put(S(0.13), d, 0, 0.98, -2.1);
    return { g, legs: legs(put, g, c, d, 0.5, 1.05, 1.45, 0.2), stride: 0.45 };
  },
  // برتقالة عملاقة سقطت من عربة البائع
  orange(mat) { const { g, put } = maker(mat), geo = new THREE.SphereGeometry(2.1, 26, 18); geo.scale(1, 0.95, 1); put(geo, 0xff8a1c, 0, 0, 0); put(C(0.16, 0.22, 0.6), 0x5a3a1c, 0, 2.1, 0); put(S(0.6, 10, 6), 0x3f8a34, 0.55, 2.15, 0, 1.3, 0.16, 0.65, 0, 0.4, 0.2); return { g, r: 2.1 }; },
  camel(mat) {
    const { g, put } = maker(mat), c = 0xc99a5f, d = 0x8a5f33;
    put(S(), c, 0, 3.15, 0, 0.95, 0.9, 1.75); put(S(0.75), c, 0, 4.0, -0.1, 0.8, 1.05, 0.95); put(S(0.3), d, 0, 4.72, -0.1);
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 3.2, 1.3], [0, 2.9, 2.2], [0, 3.7, 2.85], [0, 4.85, 2.8]].map((p) => new THREE.Vector3(...p))), 12, 0.34, 8), c, 0, 0, 0);
    put(S(0.42), c, 0, 4.95, 2.95, 0.85, 0.9, 1.1); put(S(0.3), c, 0, 4.78, 3.42, 0.85, 0.75, 1.2); put(S(0.12), 0x3a2414, 0, 4.72, 3.75);
    for (const s of [-1, 1]) { put(S(0.1), 0x120a06, s * 0.33, 5.08, 3.12); put(K(0.12, 0.35), c, s * 0.28, 5.38, 2.72, 1, 1, 1, 0, 0, -s * 0.5); put(B(0.12, 1.1, 1.9), 0xb0263a, s * 0.96, 3.3, -0.05, 1, 1, 1, 0, 0, s * 0.12); for (let k = 0; k < 5; k++) put(S(0.1, 6, 5), 0xf2c14e, s * 1.06, 2.7, -0.85 + k * 0.4); }
    put(B(1.7, 0.16, 1.9), 0xb0263a, 0, 3.92, -0.05); put(B(1.5, 0.1, 0.3), 0x1fa89a, 0, 4.03, 0.6); put(B(1.5, 0.1, 0.3), 0x1fa89a, 0, 4.03, -0.7); put(C(0.06, 0.09, 1.2), d, 0, 2.9, -1.85, 1, 1, 1, 0.3);
    return { g, legs: legs(put, g, c, d, 0.52, 1.15, 2.7, 0.19), stride: 0.5 };
  },
  goat(mat) {
    const { g, put } = maker(mat), c = 0xe8ddc8, d = 0x7a5232;
    put(S(), c, 0, 1.35, 0, 0.55, 0.58, 1.0); put(S(0.6), d, 0, 1.42, -0.45, 0.95, 0.95, 0.95); put(C(0.22, 0.3, 0.8), c, 0, 1.85, 0.95, 1, 1, 1, 0.6); put(S(0.3), c, 0, 2.2, 1.25, 0.8, 0.85, 1.35); put(K(0.09, 0.4), c, 0, 1.85, 1.5, 1, 1, 1, Math.PI);
    for (const s of [-1, 1]) { put(new THREE.TorusGeometry(0.42, 0.075, 6, 12, Math.PI * 0.75), 0x4a3826, s * 0.18, 2.35, 0.8, 1, 1, 1, 0, Math.PI / 2, 0); put(S(0.06), 0x120a06, s * 0.23, 2.28, 1.42); put(S(0.13), c, s * 0.34, 2.18, 1.1, 1.5, 0.5, 0.7); }
    return { g, legs: legs(put, g, c, 0x3a2a1a, 0.3, 0.62, 1.0, 0.12), stride: 0.7 };
  },
  baboon(mat) {
    const { g, put } = maker(mat), c = 0x8d8377, m = 0xc2b9aa, f = 0xd98a78;
    put(S(), c, 0, 1.45, -0.1, 0.6, 0.62, 0.95, -0.25); put(S(0.82), m, 0, 1.75, 0.55, 1, 0.95, 0.85); put(S(0.42), c, 0, 2.25, 1.05); put(S(0.3), f, 0, 2.18, 1.36, 0.85, 1, 0.7); put(S(0.22), f, 0, 2.02, 1.58, 0.9, 0.75, 1.3); put(S(0.3), f, 0, 1.4, -1.0, 1.1, 0.95, 0.5);
    for (const s of [-1, 1]) { put(S(0.07), 0xffffff, s * 0.13, 2.3, 1.55); put(S(0.04), 0x100804, s * 0.13, 2.3, 1.61); put(S(0.32), m, s * 0.42, 2.2, 0.95, 0.7, 1.2, 0.9); }
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.6, -1], [0, 2.3, -1.5], [0, 2.1, -2.1], [0, 1.3, -2.3]].map((p) => new THREE.Vector3(...p))), 10, 0.09, 6), c, 0, 0, 0); put(S(0.2), 0xf2b632, 0.5, 1.2, 1.35, 1, 1, 1);
    return { g, legs: legs(put, g, c, 0x3a322a, 0.42, 0.62, 1.2, 0.17), stride: 0.85 };
  },
  crab(mat) {
    const { g, put } = maker(mat), c = 0xe2502e, d = 0xa62f18, W = new THREE.Group();
    // يمشي بالعرض: مقدمته للجانب
    put(S(), c, 0, 1.25, 0, 1.15, 0.62, 1.55); put(S(), 0xf4c9a0, 0, 1.02, 0, 1.05, 0.5, 1.42);
    for (const s of [-1, 1]) { put(C(0.07, 0.09, 0.7), d, 0.85, 1.95, s * 0.42); put(S(0.2), 0xffffff, 0.88, 2.35, s * 0.42); put(S(0.11), 0x0c0c0c, 1.03, 2.37, s * 0.42); put(C(0.2, 0.24, 1.0), d, 1.0, 1.3, s * 1.45, 1, 1, 1, 0, 0, -1.0); put(S(0.55), c, 1.75, 1.6, s * 1.5, 1.2, 0.75, 0.9); put(K(0.24, 0.85), c, 2.35, 1.85, s * 1.28, 1, 1, 1, 0, 0, -1.3); put(K(0.2, 0.7), d, 2.3, 1.45, s * 1.68, 1, 1, 1, 0, 0, -1.6); }
    const L = [new THREE.Group(), new THREE.Group()];
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(0.55 - k * 0.42, 1.0, s * 1.25); L[(k + (s > 0 ? 1 : 0)) % 2].add(p); put(C(0.13, 0.1, 1.0), d, 0, 0.1, s * 0.4, 1, 1, 1, s * 1.15, 0, 0, p); put(K(0.12, 1.2), c, 0, -0.42, s * 0.92, 1, 1, 1, Math.PI - s * 0.25, 0, 0, p); }
    g.add(L[0], L[1]);
    return { g, legs: L, stride: 0.35, W };
  },
  cart(mat) {
    const { g, put } = maker(mat), w = 0x8a5a2e, t = 0x5a3719, cols = [0xd62839, 0xf2b632, 0x1fa89a, 0x7b2cbf, 0xf07a2a];
    put(B(2.3, 0.25, 3.1), w, 0, 1.25, 0.5); for (const s of [-1, 1]) { put(B(0.12, 0.5, 3.1), t, s * 1.15, 1.55, 0.5); put(C(0.06, 0.06, 2.1), t, s * 1.05, 2.5, 1.9); put(C(0.06, 0.06, 2.1), t, s * 1.05, 2.5, -0.9); put(C(0.06, 0.06, 1.6), t, s * 0.8, 1.35, -1.8, 1, 1, 1, Math.PI / 2); }
    for (let k = 0; k < 6; k++) put(B(0.42, 0.1, 3.3), k % 2 ? 0xf6efe0 : 0xc8322a, -1.05 + k * 0.42, 3.6 - Math.abs(k - 2.5) * 0.1, 0.5, 1, 1, 1, 0, 0, (2.5 - k) * 0.12);
    for (let k = 0; k < 9; k++) put(S(0.36, 9, 7), cols[k % 5], -0.75 + (k % 3) * 0.75, 1.68 + (k % 2) * 0.1, -0.45 + Math.floor(k / 3) * 0.95);
    // البائع يدفعها
    put(C(0.35, 0.62, 1.9, 12), 0xf0e8d8, 0, 0.98, -2.9); put(S(0.45), 0x2f6f8f, 0, 1.75, -2.9, 1.05, 0.9, 0.8); put(S(0.34), 0xb67a4c, 0, 2.45, -2.88); put(new THREE.TorusGeometry(0.27, 0.13, 8, 14), 0xf2efe6, 0, 2.66, -2.9, 1, 1, 1, Math.PI / 2); put(S(0.22), 0xf2efe6, 0, 2.8, -2.9); for (const s of [-1, 1]) put(C(0.1, 0.1, 1.0), 0x2f6f8f, s * 0.55, 1.65, -2.4, 1, 1, 1, 1.35);
    const wh = new THREE.Group(); wh.position.set(0, 0.8, 0.7); g.add(wh);
    for (const s of [-1, 1]) { put(new THREE.TorusGeometry(0.72, 0.1, 6, 18), t, s * 1.32, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0, wh); for (let k = 0; k < 4; k++) put(B(0.07, 1.4, 0.1), w, s * 1.32, 0, 0, 1, 1, 1, k * Math.PI / 4, 0, 0, wh); }
    return { g, wheel: wh, wr: 0.8 };
  },
  scarab(mat) {
    const { g, put } = maker(mat), c = 0x1f7f8f, d = 0x12505c, au = 0xf2b632;
    // الجُعران خلف كرة حجرية ضخمة
    put(S(), c, 0, 1.15, -2.3, 1.05, 0.8, 1.45); put(S(0.62), d, 0, 1.2, -0.98, 1.2, 0.8, 0.7); put(B(0.07, 0.06, 2.3), au, 0, 1.94, -2.4); put(new THREE.TorusGeometry(0.98, 0.07, 6, 20, Math.PI), au, 0, 1.15, -1.5, 1.02, 0.82, 1);
    for (const s of [-1, 1]) { put(S(0.15), au, s * 0.45, 1.45, -0.62); put(K(0.12, 0.5), d, s * 0.25, 1.35, -0.4, 1, 1, 1, 1.2); }
    const L = [new THREE.Group(), new THREE.Group()];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * 0.9, 1.0, -1.5 - k * 0.75); L[(k + (s > 0 ? 1 : 0)) % 2].add(p); put(C(0.12, 0.09, 1.3), d, s * 0.42, -0.42, 0, 1, 1, 1, 0, 0, s * 0.75, p); }
    g.add(L[0], L[1]);
    const ball = new THREE.Group(); ball.position.set(0, 1.95, 1.1); g.add(ball);
    put(new THREE.IcosahedronGeometry(1.95, 2), 0xd8b274, 0, 0, 0, 1, 1, 1, 0, 0, 0, ball); put(new THREE.TorusGeometry(1.93, 0.13, 6, 30), 0xa8552a, 0, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0, ball); put(new THREE.TorusGeometry(1.93, 0.13, 6, 30), c, 0, 0, 0, 1, 1, 1, 0, 0, 0, ball);
    return { g, legs: L, stride: 0.45, wheel: ball, wr: 1.95 };
  },
  boulder(mat) { const { g, put } = maker(mat), geo = new THREE.IcosahedronGeometry(2.1, 1), a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), s = 0.9 + 0.2 * hash(Math.round(x * 9) + Math.round(y * 9) * 3, Math.round(z * 9)); a.setXYZ(i, x * s, y * s, z * s); } geo.computeVertexNormals(); put(geo, 0xb4603a, 0, 0, 0); for (let k = 0; k < 5; k++) put(new THREE.DodecahedronGeometry(0.5, 0), k % 2 ? 0x8f4527 : 0xcf7c4e, Math.sin(k * 2.4) * 1.75, Math.cos(k * 1.7) * 1.75, Math.sin(k * 1.3 + 1) * 0.9); return { g, r: 2.1 }; },
  snowball(mat) { const { g, put } = maker(mat); put(new THREE.IcosahedronGeometry(2.2, 3), 0xe4ecf6, 0, 0, 0); for (let k = 0; k < 11; k++) put(S(0.55, 8, 6), k % 3 ? 0xd2ddec : 0x8fa2ba, Math.sin(k * 2.4) * 1.9, Math.cos(k * 1.7) * 1.9, Math.sin(k * 3.3 + 1) * 1.3, 1, 0.8, 1); return { g, r: 2.2 }; },
  rock(mat) { const { g, put } = maker(mat); put(new THREE.DodecahedronGeometry(1.7, 0), 0xb4705a, 0, 0, 0, 1, 1.25, 1); put(new THREE.DodecahedronGeometry(0.9, 0), 0xd08a72, 1.1, 0.5, 0.4); return { g, r: 1.7 }; },
  meteor(mat, glow) { const { g, put } = maker(mat); put(new THREE.DodecahedronGeometry(1.35, 0), 0x3a2620, 0, 0, 0); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), glow); g.add(m); return { g, r: 1.4, fire: true }; },
};

export class Hazards {
  constructor(scene, track, fx) {
    this.scene = scene; this.track = track; this.fx = fx; this.on = true; this.t = 0;
    const cfg = this.cfg = track.kind === 'race' ? HAZARDS[track.course.id] : null;
    this.list = []; this.group = new THREE.Group(); scene.add(this.group);
    if (!cfg) return;
    this.mats = [];
    const own = (m) => { this.mats.push(m); return m; };
    this.mat = own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
    this.sign();
    const spots = this.spots(cfg.n);
    if (cfg.kind === 'cross') spots.forEach((i, s) => { for (let k = 0; k < cfg.group; k++) this.list.push(this.model(cfg.model, { i: i + (k % 2) * 2, phase: s * 5.3, off: k * 4.6, r: cfg.r, flip: s % 2 })); });
    else if (cfg.kind === 'roll') spots.forEach((i, s) => { this.list.push(this.model(cfg.model, { i, phase: s * 3.7, r: cfg.r, seed: s * 7 })); });
    else if (cfg.kind === 'fall') {
      const glow = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a24).multiplyScalar(2.2), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
      const mark = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a1a).multiplyScalar(1.6), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide })), geo = new THREE.RingGeometry(0.82, 1, 40), fill = new THREE.CircleGeometry(1, 32), soft = own(new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.22, depthWrite: false }));
      spots.forEach((i, s) => { for (let k = 0; k < 2; k++) {
        const o = this.model(cfg.model, { i: i + k * 7, phase: s * 1.7 + k * FALL_T / 2, r: cfg.r, seed: s * 5 + k }, glow), h = new THREE.Group();
        for (const [q, m] of [[geo, mark], [fill, soft]]) { const w = new THREE.Mesh(q, m); w.rotation.x = -Math.PI / 2; h.add(w); }
        o.mark = h; this.group.add(h); this.list.push(o);
      } });
    } else if (cfg.kind === 'jet') {
      const water = own(new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })), rim = own(new THREE.MeshStandardMaterial({ color: 0x2a6f9a, roughness: 0.4 })), foam = own(new THREE.MeshBasicMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.8, depthWrite: false }));
      const col = new THREE.CylinderGeometry(0.55, 1.1, 1, 14, 1, true); col.translate(0, 0.5, 0); const rg = new THREE.TorusGeometry(1.5, 0.12, 6, 28), fg = new THREE.CircleGeometry(1.45, 24);
      spots.forEach((i, s) => [-7.5, 0, 7.5].forEach((lat, k) => {
        const g = new THREE.Group(), w = new THREE.Mesh(col, water), r = new THREE.Mesh(rg, rim), f = new THREE.Mesh(fg, foam); r.rotation.x = f.rotation.x = -Math.PI / 2; r.position.y = 0.06; f.position.y = 0.07; g.add(w, r, f);
        this.group.add(g); this.at(g.position, i, lat); this.list.push({ g, w, f, i: i % track.N, lat, phase: s * 1.4 + k * 1.55, r: 1.9 });
      }));
    } else if (cfg.kind === 'slide') {
      const beam = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2f8f).multiplyScalar(2.4) })), body = own(new THREE.MeshStandardMaterial({ color: 0x1a1c34, roughness: 0.4, metalness: 0.6 }));
      spots.forEach((i, s) => {
        const g = new THREE.Group(); for (const x of [-3.6, 3.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.4, 0.5), body); p.position.set(x, 1.7, 0); g.add(p); const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), beam); c.position.set(x, 3.8, 0); g.add(c); }
        for (const y of [0.7, 1.6, 2.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 0.14), beam); b.position.y = y; g.add(b); }
        mergeStatic(g); this.group.add(g); const t = track.tangents[i]; g.rotation.y = Math.atan2(t.x, t.z); this.list.push({ g, i, phase: s * 2.2, r: 4.2, wall: true });
      });
    }
    this.p = new THREE.Vector3();
    this.group.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
    this.update(0, 0);
  }

  // أماكن مستقيمة بعيدة عن خط البداية والصناديق والمنحدرات
  spots(n) {
    const t = this.track, N = t.N, c = t.course, busy = [...c.boxes.map((i) => [i, 14]), ...(c.jumps || []).map((i) => [i, 26]), [0, 48]];
    const bend = (i) => { const a = t.tangents[(i - 10 + N) % N], b = t.tangents[(i + 10) % N]; return Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)); };
    const out = [];
    for (let s = 0; s < n; s++) {
      const from = Math.round(50 + (N - 100) * s / n), to = Math.round(50 + (N - 100) * (s + 1) / n); let best = -1, bs = 1e9;
      for (let i = from; i < to; i++) {
        let q = bend(i) + Math.abs(t.slope(i)) * 0.8;
        for (const [b, r] of busy) { const d = Math.min(Math.abs(i - b), N - Math.abs(i - b)); if (d < r) q += (r - d) * 0.2; }
        for (const b of out) if (Math.abs(i - b) < 60) q += 2;
        if (q < bs) { bs = q; best = i; }
      }
      out.push(best);
    }
    this.where = out;
    return out;
  }
  // مثلث تحذير على جانبي الطريق قبل كل خطر
  sign() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#d62828'; g.beginPath(); g.moveTo(64, 6); g.lineTo(124, 114); g.lineTo(4, 114); g.closePath(); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(64, 30); g.lineTo(105, 103); g.lineTo(23, 103); g.closePath(); g.fill();
    g.fillStyle = '#1a1a1a'; g.fillRect(59, 52, 10, 28); g.beginPath(); g.arc(64, 91, 6, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.signMat = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x332208 }); this.mats.push(this.signMat); this.signGeo = new THREE.PlaneGeometry(2.6, 2.6);
  }
  model(name, o, glow) {
    const m = MODELS[name](this.mat, glow), keep = [...(m.legs || []), ...(m.wheel ? [m.wheel] : [])];
    for (const k of m.legs || []) for (const p of k.children) mergeStatic(p);
    if (m.wheel) mergeStatic(m.wheel);
    for (const k of keep) m.g.remove(k);
    mergeStatic(m.g); for (const k of keep) m.g.add(k);
    this.group.add(m.g); return { ...m, ...o, i: o.i % this.track.N };
  }
  at(v, i, lat) { const t = this.track, N = t.N, a = ((Math.floor(i) % N) + N) % N, b = (a + 1) % N, f = i - Math.floor(i), P = t.points[a], Q = t.points[b], r = t.rights[a]; v.x = P.x + (Q.x - P.x) * f + r.x * lat; v.z = P.z + (Q.z - P.z) * f + r.z * lat; v.y = FXG.at(v.x, v.z); return v; }

  place(o, t) {
    const k = this.cfg.kind, N = this.track.N;
    if (k === 'cross') {
      // ذهاب وإياب مع استراحة على الرمل
      const span = REACH * 2, go = span / this.cfg.speed, T = (go + 3.5) * 2, u = ((t + o.phase) % T + T) % T, back = u >= T / 2, w = back ? u - T / 2 : u;
      const l = Math.max(-REACH, Math.min(REACH, w * this.cfg.speed - REACH - o.off)); o.walk = l > -REACH && l < REACH;
      o.lat = (back ? -l : l) * (o.flip ? -1 : 1); o.dir = (back ? -1 : 1) * (o.flip ? -1 : 1); o.live = true; o.idx = o.i;
    } else if (k === 'roll') {
      const u = ((t + o.phase) % ROLL_T + ROLL_T) % ROLL_T, n = Math.floor((t + o.phase) / ROLL_T), e = u / ROLL_T;
      o.live = e < 0.94; o.idx = o.i + ROLL_LEN * (1 - e / 0.94); o.lat = (hash(n, o.seed) - 0.5) * 15 + Math.sin(e * 9 + o.seed) * 1.6; o.e = e; o.drop = Math.max(0, 1 - e * 12);
    } else if (k === 'fall') {
      const u = ((t + o.phase) % FALL_T + FALL_T) % FALL_T, n = Math.floor((t + o.phase) / FALL_T); o.u = u; o.lat = (hash(n, o.seed) - 0.5) * 17; o.idx = o.i; o.live = u > 2.0 && u < 2.45; o.soon = u > 0.4 && u < 2.45; o.n = n;
    } else if (k === 'jet') { const u = ((t + o.phase) % 4.6 + 4.6) % 4.6; o.idx = o.i; o.live = u > 2.5 && u < 4.1; o.e = o.live ? Math.min(1, (u - 2.5) * 6, (4.1 - u) * 4) : 0; o.soon = u > 1.3; } else { o.idx = o.i; o.lat = Math.sin(t * 0.6 + o.phase) * 7.8; o.live = true; }
    o.idx = ((o.idx % N) + N) % N;
  }

  update(t, dt) {
    if (!this.cfg) return;
    this.t = t; this.group.visible = this.on;
    if (!this.on) return;
    if (!this.signs) {
      this.signs = [];
      for (const i of this.where) for (const s of [-1, 1]) { const q = (i - 14 + this.track.N) % this.track.N, m = new THREE.Mesh(this.signGeo, this.signMat), T = this.track.tangents[q]; this.at(m.position, q, s * 14.6); m.position.y += 2.3; m.rotation.y = Math.atan2(-T.x, -T.z); this.group.add(m); this.signs.push(m); }
    }
    const k = this.cfg.kind;
    for (const o of this.list) {
      this.place(o, t);
      const g = o.g, r = this.track.rights[Math.floor(o.idx)];
      if (k === 'cross') {
        const x = g.position.x, z = g.position.z; this.at(g.position, o.idx, o.lat);
        const want = Math.atan2(r.x * o.dir, r.z * o.dir) ; let d = want - (o.rot === undefined ? want : o.rot); d = Math.atan2(Math.sin(d), Math.cos(d)); o.rot = (o.rot === undefined ? want : o.rot) + d * Math.min(1, dt * 3); g.rotation.y = o.rot;
        const mv = Math.hypot(g.position.x - x, g.position.z - z); o.d = (o.d || 0) + (mv < 3 ? mv : 0);
        const a = o.walk ? Math.sin(o.d * 1.6 / (o.stride || 0.6) * 0.6) * (o.stride || 0.5) : 0;
        if (o.legs) o.legs.forEach((L, q) => { for (const p of L.children) p.rotation.x += ((q ? -a : a) - p.rotation.x) * Math.min(1, dt * 14 || 1); });
        if (o.wheel) o.wheel.rotation.x = o.d / o.wr;
        g.position.y += o.walk ? Math.abs(Math.cos(o.d * 0.95 / (o.stride || 0.6))) * 0.09 : 0;
      } else if (k === 'roll') {
        g.visible = o.live;
        if (o.was && !o.live && o.near) { this.fx.explode(this.p.copy(g.position).setY(1.2), this.cfg.model === 'snowball' ? 0xdfeaf6 : this.cfg.model === 'orange' ? 0xff9a2a : 0xc8764a); }
        o.was = o.live;
        if (o.live) { this.at(g.position, o.idx, o.lat); const h = Math.abs(Math.sin(o.e * 34)) * 1.1 * (1 - o.e); g.position.y += o.r * 0.9 + h + o.drop * 16; const T = this.track.tangents[Math.floor(o.idx)]; g.rotation.set(0, Math.atan2(-T.x, -T.z), 0); g.rotateX(o.e * ROLL_LEN * this.track.length / this.track.N / o.r); if (Math.random() < dt * 14 && o.near) this.fx.dust(this.p.copy(g.position).setY(0.4)); }
      } else if (k === 'fall') {
        const fly = o.u > 1.2 && o.u < 2.0, rest = o.u >= 2.0 && o.u < 3.6; g.visible = fly || (rest && !o.fire && o.u < 3.2); o.mark.visible = o.soon;
        this.at(g.position, o.idx, o.lat); o.mark.position.copy(g.position); o.mark.position.y += 0.14; o.mark.scale.setScalar(this.cfg.r * (0.55 + 0.45 * Math.min(1, o.u / 2)) * (1 + Math.sin(t * 16) * 0.05));
        if (fly) { const e = (2.0 - o.u) / 0.8; g.position.y += o.r + e * 46; g.position.x += o.fire ? e * 22 : 0; g.rotation.set(o.u * 5, o.u * 3, 0); if (o.fire && o.near) this.fx.trail(this.p.set(g.position.x, g.position.y - FXG.at(g.position.x, g.position.z), g.position.z), 0xff7a1a); } else if (rest) g.position.y += o.r * 0.5 - Math.max(0, o.u - 2.7) * 4;
        if (o.live && o.boom !== o.n) { o.boom = o.n; if (o.near) { this.fx.explode(this.p.copy(g.position).setY(0.8), o.fire ? 0xff6a1a : 0xc88a70); this.boom = g.position; } }
      } else if (k === 'jet') {
        o.w.visible = o.e > 0; o.w.scale.set(1, Math.max(0.01, o.e * 9 * (1 + Math.sin(t * 23 + o.lat) * 0.06)), 1); o.f.scale.setScalar(o.soon ? 0.85 + Math.sin(t * 20 + o.lat) * 0.12 : 0.5);
        if (o.near && o.e > 0.3 && Math.random() < dt * 40) this.fx.norm.add(g.position.x, 8 * o.e, g.position.z, (Math.random() - 0.5) * 7, 2, (Math.random() - 0.5) * 7, 0xdff4ff, 0.8, 0.8, { grav: 16, op: 0.7 });
      } else this.at(g.position, o.idx, o.lat);
    }
  }
  // لا مؤثرات لما هو بعيد عن اللاعب
  focus(pos) { for (const o of this.list) o.near = (o.g.position.x - pos.x) ** 2 + (o.g.position.z - pos.z) ** 2 < 14400; }

  // هل لمست السيارة خطراً؟ يرجع نوعه
  touch(k) {
    if (!this.cfg || !this.on || k.y > 3.4 || k.carpetT > 0) return null;
    for (const o of this.list) {
      if (!o.live) continue;
      const dx = k.pos.x - o.g.position.x, dz = k.pos.z - o.g.position.z;
      if (o.wall) { const T = this.track.tangents[Math.floor(o.idx)], r = this.track.rights[Math.floor(o.idx)]; if (Math.abs(dx * T.x + dz * T.z) < 1.9 && Math.abs(dx * r.x + dz * r.z) < 4.6) return o; continue; }
      if (this.cfg.kind === 'roll' && o.drop > 0.2) continue;
      const R = o.r + 1.1; if (dx * dx + dz * dz < R * R) return o;
    }
    return null;
  }

  // للآليين: عدّل المسار لتفادي ما سيكون أمامك
  avoid(k, lane) {
    this.alert = false;
    if (!this.cfg || !this.on || this.cfg.kind === 'jet') return lane;
    const N = this.track.N, step = this.track.length / N, v = Math.max(12, k.speed), save = {};
    for (const o of this.list) {
      let di = (o.idx - k.idx + N) % N; if (di > N / 2) di -= N;
      const reach = this.cfg.kind === 'roll' ? 46 : 28; if (di < -1 || di > reach) continue;
      const eta = di * step / (v + (this.cfg.kind === 'roll' ? 18 : 0));
      save.lat = o.lat; save.idx = o.idx; save.live = o.live; save.soon = o.soon; const u = o.u, e = o.e, dr = o.drop, n = o.n, w = o.walk, d = o.dir;
      this.place(o, this.t + eta); const l = o.lat, bad = this.cfg.kind === 'fall' ? o.live || o.soon : o.live;
      Object.assign(o, save, { u, e, drop: dr, n, walk: w, dir: d });
      const gap = o.r + 2.9; if (!bad || Math.abs(l) > 13) continue;
      this.alert = true;
      if (Math.abs(lane - l) > gap) continue;
      const a = l - gap, b = l + gap; lane = a < -10 ? b : b > 10 ? a : Math.abs(lane - a) < Math.abs(lane - b) ? a : b;
    }
    return Math.max(-10, Math.min(10, lane));
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const m of this.mats || []) { if (m.map) m.map.dispose(); m.dispose(); }
  }
}
