// أشكال المتسابقين: وجوه وملابس وتعابير
import * as THREE from '../lib/three.module.min.js';

// ---------- أدوات ----------
// تلوين الشكل نفسه حتى تُدمج القطع مختلفة الألوان في رسمة واحدة
const tmpC = new THREE.Color();
export function tint(geo, color) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  tmpC.set(color);
  for (let i = 0; i < n; i++) { a[i * 3] = tmpC.r; a[i * 3 + 1] = tmpC.g; a[i * 3 + 2] = tmpC.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
const dome = (r, end = Math.PI / 2) => new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, end);
const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cap = (r, l, n = 8) => new THREE.CapsuleGeometry(r, l, 3, n);
const torus = (r, t, a = 6, b = 18, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
// صندوق بحواف مدوّرة
function rbox(w, h, d, r = 0.1) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.lineTo(-x, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3 });
  g.translate(0, 0, -(d - r * 2) / 2); return g;
}
// ---------- المتسابقون ----------
const HAIR = 0x1c120c;
const LOOK = [
  { skin: 0xc58a5a, nose: 'hawk', beard: 'short', top: 0xf6f3ea, vest: 0x1f1a17, brow: 0.32, wide: 1 }, // صقر
  { skin: 0xe0ac84, nose: 'small', lash: 1, top: 0x5a2390, vest: 0xff70a6, brow: 0.12, wide: 0.86, lips: 0xc23a5e, goggles: 1 }, // ليلى
  { skin: 0xd49a6c, nose: 'big', beard: 'long', hair: 0xe9e4d8, top: 0x2f7f74, vest: 0xb8862e, brow: -0.25, wide: 1.1, cheeks: 1 }, // جحا
  { skin: 0xd9a27a, nose: 'small', lash: 1, top: 0x7c1730, vest: 0xe9b43b, brow: 0.05, wide: 0.86, lips: 0xb02a3e, jewel: 1 }, // شهرزاد
  { skin: 0xb67a4c, nose: 'mid', beard: 'goatee', top: 0xf4efe2, vest: 0x1f5a9c, brow: 0.2, wide: 1, ring: 1, sash: 0xc8322a }, // سندباد
  { skin: 0x6e4328, nose: 'mid', beard: 'full', top: 0x6d6f78, vest: 0x8d1f1f, brow: 0.42, wide: 1.2, metal: 1 }, // عنترة
  { skin: 0xc98f62, nose: 'mid', beard: 'stache', top: 0xf4e9d2, vest: 0x7b2cbf, brow: 0.05, wide: 0.95, fringe: 1 }, // علاء الدين
  { skin: 0xdca47c, nose: 'small', lash: 1, top: 0x1f9fb6, vest: 0xf2c14e, brow: 0.08, wide: 0.86, lips: 0xc44569, fringe: 1 }, // ياسمين
  { skin: 0x4ea8de, nose: 'big', beard: 'curl', top: 0x4ea8de, vest: 0x3a0ca3, brow: 0.38, wide: 1.32, ring: 1, cuffs: 1 }, // المارد
  { skin: 0xb9824f, nose: 'hawk', beard: 'short', top: 0xefe6d0, vest: 0x5a4326, brow: 0.22, wide: 1.06, bird: 1 }, // حمدان
];

// سائق سباق بحجم إنسان حقيقي داخل السيارة المغلقة: بدلة وخوذة بلون المتسابق
export function buildRacer(ch, seat, add, vc) {
  const headG = new THREE.Group(), armsG = new THREE.Group(), E = () => { const g = new THREE.Group(); headG.add(g); return g; }, put = (p, geo, c, x, y, z) => add(tint(geo, c), vc, x, y, z, p);
  const c = new THREE.Color(ch.color), suit = c.clone().multiplyScalar(0.35), stripe = c.getHSL({}).l > 0.6 ? 0x1a1c20 : 0xf1f1ee;
  const t = put(seat, cap(0.17, 0.3, 12), suit, 0, 0.2, -0.02); t.scale.set(1.25, 1, 0.8); t.rotation.x = -0.18; put(seat, cyl(0.07, 0.09, 0.14, 10), 0x15161a, 0, 0.47, -0.08);
  headG.position.set(0, 0.5, -0.07); armsG.position.set(0, 0.36, -0.06);
  const H = put(headG, ball(0.165, 20, 14), c, 0, 0.12, 0); H.scale.set(0.95, 1.04, 1.12); put(headG, new THREE.SphereGeometry(0.168, 16, 6, -0.32, 0.64, 0, 1.35), stripe, 0, 0.122, 0).scale.set(0.95, 1.04, 1.12);
  put(headG, new THREE.SphereGeometry(0.172, 18, 6, 0.35, 2.44, 1.22, 0.56), 0x08090b, 0, 0.12, 0).scale.set(0.95, 1.04, 1.12); // القناع الداكن
  put(headG, box(0.16, 0.07, 0.07), c, 0, 0.0, 0.15);
  for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.x = s * 0.24; g.userData.side = s; g.rotation.order = 'ZYX'; armsG.add(g); const a = put(g, cap(0.052, 0.36, 8), suit, -s * 0.05, -0.08, 0.22); a.rotation.x = 1.25; a.rotation.z = -s * 0.28; put(g, ball(0.06, 8, 6), 0x111215, -s * 0.1, -0.12, 0.42); }
  const mShut = E(), out = { headG, armsG, iris: E(), lids: E(), mShut, mOpen: E(), drape: E() }; return out;
}

// يبني السائق داخل body ويرجع الأجزاء المتحركة
export function buildDriver(ch, index, body, add, m) {
  const k = LOOK[index] || LOOK[0], skin = k.skin, hair = k.hair === undefined ? HAIR : k.hair;
  const headG = new THREE.Group(), armsG = new THREE.Group();
  headG.position.set(0, 1.86, -0.42); armsG.position.set(0, 1.62, -0.42);
  headG.scale.setScalar(1.32);
  const vc = m.vc, vs = m.vcSide;
  const put = (parent, geo, color, x, y, z, mat = vc) => add(tint(geo, color), mat, x, y, z, parent);
  const W = k.wide;

  // الجذع والصدرية والذراعان
  const torso = put(body, cap(0.42, 0.42, 14), k.top, 0, 1.4, -0.45); torso.scale.set(W, 1, 0.85);
  for (const s of [-1, 1]) {
    const vest = put(body, cap(0.25, 0.5, 10), k.vest, s * 0.25 * W, 1.4, -0.43); vest.scale.set(W, 1.02, 1.42);
    put(body, ball(0.2, 12, 8), k.cuffs ? skin : k.vest, s * 0.45 * W, 1.68, -0.45);
    const one = new THREE.Group(), sx = s * 0.48 * W; one.position.x = sx; one.rotation.order = 'ZYX'; one.userData.side = s; armsG.add(one); // ذراع تدور من الكتف
    const arm = put(one, cap(0.125 * (W > 1.15 ? 1.3 : 1), 0.62, 8), k.top, s * 0.44 * W - sx, -0.17, 0.37); arm.rotation.x = 1.1; arm.rotation.z = -s * 0.25;
    put(one, ball(0.15, 10, 8), k.metal ? 0x3a3a40 : skin, s * 0.3 - sx, -0.32, 0.77);
    if (k.cuffs || k.metal) { const c = put(one, cyl(0.17, 0.19, 0.2, 10), 0xf2c14e, s * 0.33 - sx, -0.27, 0.62); c.rotation.x = 1.1; }
  }
  if (k.sash) { const b = put(body, torus(0.41, 0.09, 6, 18), k.sash, 0, 1.2, -0.45); b.rotation.x = Math.PI / 2; b.scale.set(1.05, 0.95, 1); }
  put(body, cyl(0.18, 0.2, 0.3, 10), skin, 0, 1.86, -0.44);

  // الرأس (نصف قطره ٠٫٤٢ ومركزه على ارتفاع ٠٫٣٥)
  const H = 0.36, h = (geo, color, x, y, z, mat) => put(headG, geo, color, x, y + H, z, mat);
  h(ball(0.42, 22, 16), skin, 0, 0, 0).scale.set(1, 1.04, 0.97);
  h(ball(0.3, 16, 12), skin, 0, -0.17, 0.1).scale.set(W > 1.1 ? 1.12 : 0.98, 0.9, 0.98); // الفك
  const covered = ch.wear === 'hijab' || ch.wear === 'tiara' || ch.wear === 'ghutra' || ch.wear === 'shemagh' || ch.wear === 'helm';
  if (!covered) for (const s of [-1, 1]) { const e = h(ball(0.1, 10, 8), skin, s * 0.42, 0, -0.02); e.scale.set(0.55, 1.15, 0.8); if (ch.wear === 'genie') { e.scale.y = 2; e.rotation.z = -s * 0.5; } }
  // الأنف
  if (k.nose === 'small') h(ball(0.055, 8, 6), skin, 0, -0.06, 0.42);
  else if (k.nose === 'hawk') { const n = h(cap(0.06, 0.14, 8), skin, 0, -0.03, 0.43); n.rotation.x = -0.35; h(ball(0.065, 8, 6), skin, 0, -0.1, 0.46); }
  else { const q = k.nose === 'big' ? 1.45 : 1; h(ball(0.08, 10, 8), skin, 0, -0.07, 0.44).scale.set(q, q, q * 1.1); for (const s of [-1, 1]) h(ball(0.045, 8, 6), skin, s * 0.07 * q, -0.1, 0.42); }
  if (k.cheeks) for (const s of [-1, 1]) h(ball(0.09, 8, 6), 0xd9775c, s * 0.24, -0.12, 0.31).scale.z = 0.6;
  // العينان: بياض، وقزحية تتحرك، وجفن يرمش
  const iris = new THREE.Group(), lids = new THREE.Group(); iris.position.set(0, H + 0.07, 0.33); lids.position.set(0, H + 0.07, 0.31); headG.add(iris, lids);
  for (const s of [-1, 1]) {
    h(ball(0.13, 14, 10), 0xffffff, s * 0.165, 0.07, 0.31).scale.set(0.95, 1.12, 0.72);
    put(iris, ball(0.074, 12, 8), index === 8 ? 0xffb01a : k.lash ? 0x3f6b3a : 0x5a3414, s * 0.158, 0, 0.055).scale.z = 0.5;
    put(iris, ball(0.044, 10, 8), 0x080808, s * 0.158, 0, 0.082).scale.z = 0.5;
    put(iris, ball(0.017, 6, 5), 0xffffff, s * 0.158 + 0.025, 0.03, 0.103);
    const lid = put(lids, dome(0.142), skin, s * 0.165, 0, 0); lid.scale.set(0.97, 1.12, 0.78);
    if (k.lash) { const l = put(lids, torus(0.138, 0.016, 5, 14, Math.PI), 0x120a08, s * 0.165, 0, 0); l.rotation.x = Math.PI / 2; l.scale.set(0.98, 0.8, 1); }
    // الحاجب: ميله يعطي طبع الشخصية
    const b = h(cap(k.lash ? 0.022 : k.wide > 1.1 ? 0.05 : 0.036, 0.17, 6), hair, s * 0.18, ch.wear === 'turban' ? 0.225 : 0.27, ch.wear === 'turban' ? 0.415 : 0.375); b.rotation.set(0.1, 0, Math.PI / 2 + s * k.brow);
  }
  // اللحى والشوارب
  const st = (q = 1) => { for (const s of [-1, 1]) { const g = h(cap(0.04 * q, 0.14, 8), hair, s * 0.09, -0.16, 0.41); g.rotation.z = Math.PI / 2 - s * 0.35; } };
  if (k.beard === 'short' || k.beard === 'full') {
    const q = k.beard === 'full'; st(q ? 1.3 : 1);
    const bd = h(new THREE.SphereGeometry(q ? 0.35 : 0.318, 18, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44), hair, 0, q ? -0.16 : -0.15, 0.1); bd.scale.set(W > 1.1 ? 1.1 : 1.0, q ? 1.15 : 0.98, 1.02);
    for (const s of [-1, 1]) h(cap(0.05, 0.2, 6), hair, s * 0.345, -0.08, 0.17);
  } else if (k.beard === 'long') { st(1.5); const b = h(new THREE.ConeGeometry(0.27, 0.72, 14), hair, 0, -0.52, 0.27); b.rotation.x = Math.PI - 0.28; b.scale.z = 0.7; h(ball(0.3, 14, 8), hair, 0, -0.25, 0.13).scale.set(1.05, 0.75, 0.95); } else if (k.beard === 'goatee' || k.beard === 'curl') {
    st(); const b = h(new THREE.ConeGeometry(0.1, k.beard === 'curl' ? 0.42 : 0.24, 10), hair, 0, -0.46, 0.32); b.rotation.x = Math.PI - 0.45;
  } else if (k.beard === 'stache') st(0.75);
  // الفم: مغلق مبتسم، أو مفتوح عند الفرح والألم
  const mShut = put(headG, torus(0.1, k.lips ? 0.026 : 0.02, 6, 14, Math.PI * 0.8), k.lips || 0x6b2a1c, 0, H - 0.17, 0.385); mShut.rotation.set(-0.15, 0, Math.PI * 1.1);
  const mOpen = new THREE.Group(); mOpen.position.set(0, H - 0.24, 0.375); headG.add(mOpen);
  put(mOpen, ball(0.12, 14, 10), 0x3a0a0c, 0, 0, 0).scale.set(1.05, 0.85, 0.4); put(mOpen, box(0.15, 0.04, 0.03), 0xffffff, 0, 0.055, 0.035); put(mOpen, ball(0.06, 8, 6), 0xd4545c, 0, -0.05, 0.02).scale.z = 0.5;
  mOpen.visible = false;

  // غطاء الرأس. drape = القماش المتدلي يرفرف مع السرعة
  const drape = new THREE.Group(); drape.position.set(0, H + 0.12, -0.2); headG.add(drape);
  const cloth = ch.wear === 'shemagh' ? m.cloth : null, GOLD = 0xf2c14e;
  const cl = (geo, x, y, z, parent = headG, two) => cloth ? add(geo, two ? m.clothSide : cloth, x, y + (parent === headG ? H : 0), z, parent) : put(parent, geo, ch.cloth, x, y + (parent === headG ? H : 0), z, two ? vs : vc);
  if (ch.wear === 'ghutra' || ch.wear === 'shemagh') {
    cl(dome(0.5, Math.PI * 0.56), 0, 0.09, -0.1).scale.set(1, 1, 1.02);
    for (const s of [-1, 1]) { const f = cl(cap(0.1, 0.5, 8), s * 0.42, -0.2, 0.02); f.scale.set(0.6, 1, 1.7); f.rotation.z = s * 0.08; }
    cl(new THREE.CylinderGeometry(0.47, 0.72, 1.0, 18, 3, true, Math.PI * 0.42, Math.PI * 1.16), 0, -0.5, 0.06, drape, true);
    for (const y of [0.3, 0.375]) { const a = h(torus(0.425, 0.045, 8, 26), 0x111111, 0, y, -0.1); a.rotation.x = Math.PI / 2 - 0.1; }
  } else if (ch.wear === 'turban') {
    for (let j = 0; j < 4; j++) { const t = h(torus(0.37 - j * 0.065, 0.145, 10, 22), j % 2 ? new THREE.Color(ch.cloth).multiplyScalar(0.88) : ch.cloth, 0, 0.26 + j * 0.13, -0.04); t.rotation.set(Math.PI / 2 + (j % 2 ? 0.14 : -0.1), j % 2 ? 0.12 : -0.12, 0); }
    h(ball(0.24, 12, 8), ch.cloth, 0, 0.66, -0.04);
    h(new THREE.OctahedronGeometry(0.12, 0), index === 4 ? 0xd62839 : 0x1fa89a, 0, 0.36, 0.45); const r = h(torus(0.12, 0.025, 6, 16), GOLD, 0, 0.36, 0.45); r.rotation.x = -0.15;
    if (index === 4) { const f = h(new THREE.ConeGeometry(0.09, 0.62, 8), 0xd62839, 0, 0.78, 0.3); f.rotation.x = -0.35; f.scale.x = 0.5; }
    cl(new THREE.CylinderGeometry(0.16, 0.24, 0.8, 10, 2, true, Math.PI * 0.5, Math.PI), 0, -0.36, -0.1, drape, true); // ذيل العمامة
  } else if (ch.wear === 'fez') {
    h(dome(0.445, Math.PI * 0.5), hair, 0, 0.06, -0.05); h(cyl(0.29, 0.37, 0.44, 20), ch.cloth, 0, 0.52, -0.04);
    const tas = put(drape, cyl(0.02, 0.02, 0.42, 6), 0x111111, 0.22, 0.42, -0.06); tas.rotation.z = 0.6; put(drape, cyl(0.03, 0.06, 0.2, 8), 0xf2c14e, 0.36, 0.2, -0.08);
  } else if (ch.wear === 'genie') {
    h(cyl(0.12, 0.15, 0.16, 12), GOLD, 0, 0.45, -0.06); put(drape, ball(0.17, 12, 8), hair, 0, 0.44, 0.08);
    const t = put(drape, new THREE.ConeGeometry(0.14, 0.95, 10), hair, 0, 0.12, -0.28); t.rotation.x = -2.75;
  } else if (ch.wear === 'helm') {
    // خوذة فارس وزرد
    h(dome(0.475, Math.PI * 0.5), 0x9ea3ad, 0, 0.13, -0.03); h(new THREE.ConeGeometry(0.2, 0.42, 14), 0x9ea3ad, 0, 0.68, -0.03); h(cyl(0.02, 0.035, 0.3, 8), GOLD, 0, 0.98, -0.03);
    const b = h(torus(0.47, 0.055, 8, 26), GOLD, 0, 0.14, -0.03); b.rotation.x = Math.PI / 2; h(rbox(0.09, 0.34, 0.05, 0.02), GOLD, 0, 0.1, 0.465);
    put(drape, new THREE.CylinderGeometry(0.48, 0.62, 0.72, 18, 3, true, Math.PI * 0.4, Math.PI * 1.2), 0x565a63, 0, -0.42, 0.12, vs);
    const pl = h(cap(0.1, 0.6, 8), 0xc8322a, 0, 0.72, -0.3); pl.rotation.x = -0.75; // ريشة حمراء
  } else {
    // حجاب
    cl(dome(0.49, Math.PI * 0.6), 0, 0.05, -0.09).scale.set(0.98, 1.04, 1.02);
    const ring = cl(torus(0.4, 0.085, 8, 26), 0, -0.02, 0.09); ring.scale.set(0.94, 1.08, 1); ring.rotation.x = -0.1;
    cl(cap(0.24, 0.12, 12), 0, -0.44, 0.08).scale.set(1.35, 0.85, 1.1);
    cl(new THREE.CylinderGeometry(0.42, 0.56, 0.95, 16, 3, true, Math.PI * 0.45, Math.PI * 1.1), 0, -0.44, 0.08, drape, true);
    if (k.fringe) for (const s of [-1, 1]) { const f = h(cap(0.05, 0.2, 6), hair, s * 0.13, 0.3, 0.33); f.rotation.set(-0.5, 0, s * 1.05); }
    if (k.goggles) { const g = h(torus(0.47, 0.045, 6, 26), 0x222222, 0, 0.27, -0.03); g.rotation.x = Math.PI / 2 - 0.12; for (const s of [-1, 1]) { const q = h(cyl(0.13, 0.14, 0.1, 14), GOLD, s * 0.155, 0.34, 0.42); q.rotation.x = Math.PI / 2 - 0.3; const w = h(cyl(0.1, 0.1, 0.11, 14), 0x39c6e0, s * 0.155, 0.343, 0.428); w.rotation.x = Math.PI / 2 - 0.3; } }
    if (k.jewel) { const g = h(torus(0.475, 0.03, 6, 26), GOLD, 0, 0.24, -0.04); g.rotation.x = Math.PI / 2 - 0.14; h(new THREE.OctahedronGeometry(0.085, 0), 0x1fc7a8, 0, 0.27, 0.44); for (const s of [-1, 1]) for (let j = 1; j < 3; j++) h(ball(0.03, 6, 5), GOLD, s * 0.13 * j, 0.255, 0.43 - j * 0.03); }
    if (ch.wear === 'tiara') { const g = h(torus(0.45, 0.04, 6, 26), GOLD, 0, 0.3, -0.05); g.rotation.x = Math.PI / 2 - 0.25; for (let j = -2; j <= 2; j++) { const q = h(new THREE.ConeGeometry(0.055, 0.24 - Math.abs(j) * 0.045, 6), GOLD, j * 0.13, 0.46 - Math.abs(j) * 0.02, 0.36 - Math.abs(j) * 0.045); q.rotation.x = -0.2; } h(new THREE.OctahedronGeometry(0.075, 0), 0xff4d8d, 0, 0.36, 0.42); }
  }
  if (k.ring) for (const s of ch.wear === 'genie' ? [-1, 1] : [1]) { const e = h(torus(0.075, 0.02, 6, 14), GOLD, s * 0.45, -0.16, 0); e.rotation.y = Math.PI / 2; }
  if (k.fringe && ch.wear === 'fez') for (let j = -2; j <= 2; j++) { const f = h(cap(0.06, 0.1, 6), hair, j * 0.13, 0.33, 0.33 - Math.abs(j) * 0.035); f.rotation.z = j * 0.3; }

  // صقر حمدان على كتفه
  if (k.bird) {
    const B = (geo, color, x, y, z) => put(body, geo, color, 0.72 + x, 2.06 + y, -0.5 + z);
    B(ball(0.17, 12, 8), 0x7a5230, 0, 0, 0).scale.set(0.9, 1.35, 1); B(ball(0.13, 10, 8), 0xeee0c4, 0, 0, 0.07).scale.set(0.8, 1.3, 0.85); B(ball(0.115, 10, 8), 0x5a3a20, 0, 0.27, 0.03);
    const bk = B(new THREE.ConeGeometry(0.035, 0.11, 6), 0xf2c14e, 0, 0.25, 0.16); bk.rotation.x = 2.0;
    for (const s of [-1, 1]) { B(ball(0.13, 8, 6), 0x4a2f1a, s * 0.13, -0.02, -0.05).scale.set(0.35, 1.5, 0.9); B(ball(0.025, 6, 5), 0x0a0a0a, s * 0.07, 0.3, 0.11); }
    const tl = B(rbox(0.16, 0.05, 0.36, 0.02), 0x4a2f1a, 0, -0.24, -0.16); tl.rotation.x = -0.9;
  }
  return { headG, armsG, iris, lids, mShut, mOpen, drape };
}
