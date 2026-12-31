// أماكن كأس الرحّالة: مدينة الطين شبام، وأهوار العراق، والمدينة الزرقاء في جبال المغرب
import * as THREE from '../lib/three.module.min.js';
import { canvasTex, rng } from './scenery.js';
import { kinded, waterMat } from './gfx.js';
import { LIMIT, ROAD_W } from './track.js';
import { MODELS } from './hazards.js';
import { L, rock, glow, mesh, box, cyl, put, spot, many, face, beside, along, air } from './places.js';

const v3 = (...p) => new THREE.Vector3(...p);
// صندوق يتكرر نسيج واجهته كل tw متراً عرضاً و th متراً ارتفاعاً (الأسطح بلا نوافذ)
function wallBox(g, w, h, d, mat, x, y, z, tw, th, ry = 0) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / 4), n = Math.max(1, Math.round((f < 2 ? d : w) / tw));
    if (f === 2 || f === 3) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, uv.getX(i) * n, uv.getY(i) * Math.max(1, Math.round(h / th)));
  }
  return mesh(g, geo, mat, x, y, z, ry);
}
// سور بشرفات مسنّنة حول سطح
function crenels(g, w, d, y, mat, s = 0.9, h = 1.1) {
  for (const [len, off, r] of [[w, d / 2, 0], [d, w / 2, 1]]) for (const q of [-1, 1]) {
    const n = Math.max(3, Math.round(len / (s * 2.1)));
    for (let k = 0; k < n; k++) { const u = (k / (n - 1) - 0.5) * (len - s); box(g, r ? s * 0.6 : s, h, r ? s : s * 0.6, mat, r ? q * (off - s * 0.3) : u, y + h / 2, r ? u : q * (off - s * 0.3)); }
  }
}
// عقد فوق الطريق: برجان بينهما قوس حدوة، يُرسم وجهه بنسيج أو بلون
function gateArch(b, x, z, rot, gap, h, wall, trim, top) {
  const g = new THREE.Group(), w = 9, R = gap / 2, s = new THREE.Shape(), H = h * 0.42;
  s.moveTo(-R - 0.1, 0); s.lineTo(-R - 0.1, h); s.lineTo(R + 0.1, h); s.lineTo(R + 0.1, 0); s.lineTo(R, 0); s.lineTo(R, H);
  for (let k = 1; k <= 20; k++) { const a = k / 20 * Math.PI; s.lineTo(Math.cos(a) * R, H + Math.pow(Math.sin(a), 0.85) * (h - H - 3)); }
  s.lineTo(-R, 0);
  const a = mesh(g, new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false }), wall, 0, 0, -2.5); a.userData.h = 1;
  for (const q of [-1, 1]) { box(g, w, h + 5, 8, wall, q * (R + w / 2 - 0.4), (h + 5) / 2, 0); box(g, w + 0.9, 1, 8.9, trim, q * (R + w / 2 - 0.4), h + 5, 0); const t = new THREE.Group(); crenels(t, w, 8, 0, top); t.position.set(q * (R + w / 2 - 0.4), h + 5.4, 0); g.add(t); for (const y of [h * 0.35, h * 0.72]) box(g, 2.4, 3.2, 8.3, trim, q * (R + w / 2 - 0.4), y, 0); }
  // حلية تتبع القوس
  for (let k = 0; k < 20; k++) { const p = (q) => { const t = q / 20 * Math.PI; return [Math.cos(t) * R, H + Math.pow(Math.sin(t), 0.85) * (h - H - 3)]; }, [x0, y0] = p(k), [x1, y1] = p(k + 1), m = box(g, Math.hypot(x1 - x0, y1 - y0) + 0.55, 0.7, 5.8, trim, (x0 + x1) / 2, (y0 + y1) / 2 + 0.2, 0); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); }
  box(g, gap + 1, 0.8, 6, trim, 0, h, 0);
  return put(b, g, x, z, rot);
}
// أوسع مكان خالٍ داخل الحلبة
function middle(t, max = 130) {
  let ox = 0, oz = 0, od = 0; const P = t.points;
  for (let x = -260; x <= 270; x += 12) for (let z = -160; z <= 300; z += 12) {
    const d = t.distToRoad(x, z); if (d <= od || d > max) continue;
    // داخل المضلّع؟
    let c = false; for (let i = 0, j = P.length - 6; i < P.length; j = i, i += 6) if ((P[i].z > z) !== (P[j].z > z) && x < (P[j].x - P[i].x) * (z - P[i].z) / (P[j].z - P[i].z) + P[i].x) c = !c;
    if (c) { od = d; ox = x; oz = z; }
  }
  return [ox, oz, od];
}

// ---------- مدينة الطين ----------
const mudFacade = () => canvasTex(256, 256, (g, w, h) => {
  const r = rng(88); g.fillStyle = '#d9b184'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 9) { g.fillStyle = `rgba(110,66,26,${0.05 + r() * 0.09})`; g.fillRect(0, y, w, 2); }
  for (let k = 0; k < 420; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,232,190,.16)' : 'rgba(90,50,20,.13)'; g.fillRect(r() * w, r() * h, 3 + r() * 16, 2 + r() * 5); }
  for (const x of [w * 0.25, w * 0.75]) {
    // نافذة خشبية بإطار جصّي أبيض وعقد صغير
    g.fillStyle = '#f6eddb'; g.fillRect(x - 29, 66, 58, 122); g.beginPath(); g.arc(x, 66, 29, Math.PI, 0); g.fill();
    g.fillStyle = '#5a3216'; g.fillRect(x - 21, 72, 42, 108); g.fillStyle = '#2a1608';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.fillRect(x - 17 + i * 19, 78 + j * 34, 15, 27);
    g.strokeStyle = '#a8703a'; g.lineWidth = 2; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(x - 17 + i * 19, 78 + j * 34); g.lineTo(x - 2 + i * 19, 105 + j * 34); g.moveTo(x - 2 + i * 19, 78 + j * 34); g.lineTo(x - 17 + i * 19, 105 + j * 34); g.stroke(); }
  }
  g.fillStyle = 'rgba(80,44,16,.28)'; g.fillRect(0, h - 5, w, 5);
}, [1, 1]);
// بيت برجي من الطين: طوابق كثيرة، وأعلاه مطلي بالجص الأبيض
function mudTower(b, x, z, rot, w, h, m) {
  const g = new THREE.Group(), v = b.v, body = m.mud[Math.floor(v() * m.mud.length)], d = w * (0.8 + v() * 0.35), up = h * (0.16 + v() * 0.1), low = h - up;
  box(g, w + 1.6, 2.4, d + 1.6, m.plain, 0, 0, 0);
  wallBox(g, w, low, d, body, 0, low / 2, 0, 5.4, 4.6);
  box(g, w + 0.35, 0.4, d + 0.35, m.white, 0, low, 0);
  wallBox(g, w * 0.94, up, d * 0.94, m.lime, 0, low + up / 2, 0, 5.4, 4.6);
  crenels(g, w * 0.98, d * 0.98, h, m.white, 1, 1);
  if (v() > 0.5) { box(g, w * 0.4, 3.4, d * 0.4, m.white, w * 0.2, h + 1.7, -d * 0.18); }
  const o = d / 2; box(g, 3.2, 4.4, 0.4, m.white, 0, 2.2, o + 0.05); box(g, 2.2, 3.7, 0.5, b.m.door, 0, 1.85, o + 0.1); for (const q of [-0.5, 0.5]) mesh(g, new THREE.SphereGeometry(0.13, 6, 5), b.m.gold, q, 1.9, o + 0.4);
  // ميازيب خشبية
  for (const q of [-1, 1]) for (const s of [-1, 1]) { const p = cyl(g, 0.12, 0.12, 1.8, b.m.pole, q * w * 0.3, low - 0.9, s * (d / 2 + 0.7), 5); p.rotation.x = Math.PI / 2; }
  return put(b, g, x, z, rot, w * 0.6);
}

// ---------- الأهوار ----------
const reedTex = () => canvasTex(256, 256, (g, w, h) => {
  const r = rng(51); g.clearRect(0, 0, w, h);
  for (let k = 0; k < 34; k++) {
    const x = 14 + r() * (w - 28), top = 14 + r() * 90, lean = (r() - 0.5) * 46;
    g.strokeStyle = ['#7f9a3c', '#a3b04c', '#5f8034', '#c2b060'][k % 4]; g.lineWidth = 3 + r() * 3.5; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + lean * 0.2, h * 0.5, x + lean, top); g.stroke();
    if (k % 3 === 0) { g.strokeStyle = k % 2 ? '#d9c48c' : '#8a5a34'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + lean, top); g.lineTo(x + lean * 1.12, top + 26); g.stroke(); g.lineCap = 'butt'; }
  }
});
const matTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#c9a45c'; g.fillRect(0, 0, w, h); const r = rng(17);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.save(); g.translate(x * 16 + 8, y * 16 + 8); if ((x + y) % 2) g.rotate(Math.PI / 2); for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,232,170' : '110,72,24'},${0.14 + r() * 0.2})`; g.fillRect(-8, -8 + k * 4, 16, 3); } g.restore(); }
}, [1, 1]);
// المضيف: قاعة من القصب بأقواس متتالية وواجهة مشبّكة وأعمدة حزم
function mudhif(b, x, z, rot, R, len, m) {
  const g = new THREE.Group(), h = R * 1.25;
  const shell = new THREE.CylinderGeometry(R, R, len, 20, 1, true, -Math.PI / 2, Math.PI), uv = shell.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * len / 3);
  const s = mesh(g, shell, m.mat, 0, 0, 0); s.rotation.x = -Math.PI / 2; s.scale.set(1, 1, h / R);
  for (let k = 0; k <= Math.round(len / 3.2); k++) { const a = mesh(g, new THREE.TorusGeometry(R + 0.15, 0.36, 6, 20, Math.PI), m.reed, 0, 0, -len / 2 + k * len / Math.round(len / 3.2)); a.scale.y = h / R; }
  for (const q of [-1, 1]) {
    const e = mesh(g, new THREE.CircleGeometry(R, 20, 0, Math.PI), m.dark, 0, 0, q * (len / 2 - 0.5)); e.scale.y = h / R;
    for (let k = -4; k <= 4; k++) { const u = k * R / 5, hh = h * Math.sqrt(Math.max(0.05, 1 - (u / R) ** 2)); if (k || q < 0) box(g, 0.26, hh, 0.26, m.reed, u, hh / 2, q * (len / 2 - 0.3)); }
    for (let k = 1; k < 6; k++) { const y = k * h / 6, hw = R * Math.sqrt(1 - (y / h) ** 2); if (y > h * 0.45 || q < 0) box(g, hw * 2, 0.22, 0.22, m.reed, 0, y, q * (len / 2 - 0.25)); }
    for (const c of [-1, 1]) { const p = cyl(g, 0.3, 0.75, h * 1.35, m.reed, c * R * 0.52, h * 0.67, q * (len / 2 + 0.5), 8); p.rotation.z = c * 0.03; for (const y of [0.4, 0.75, 1.1]) cyl(g, 0.72 - y * 0.25, 0.76 - y * 0.25, 0.3, m.rope, c * R * 0.52, h * y, q * (len / 2 + 0.5), 8); }
  }
  return put(b, g, x, z, rot, R + 2);
}
// مشحوف: قارب طويل نحيل بمقدمة مرفوعة، وصاحبه واقف بالمجداف
function mashuf(b, x, z, rot, m, man = true) {
  const g = new THREE.Group(), n = 14, P = [], I = [];
  for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, w = 0.95 * Math.pow(1 - u * u, 0.6) + 0.03, y = Math.pow(Math.abs(u), 3) * 1.7; for (const [s, yy] of [[-1, 0.75], [-0.55, 0.05], [0.55, 0.05], [1, 0.75]]) P.push(s * w, y + yy, u * 5.6); if (i) for (let k = 0; k < 3; k++) { const a = (i - 1) * 4 + k; I.push(a, a + 1, a + 4, a + 4, a + 1, a + 5); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); q.setIndex(I); q.computeVertexNormals(); mesh(g, q, m.hull);
  if (man) {
    const c = m.robes[Math.floor(b.v() * m.robes.length)]; cyl(g, 0.26, 0.46, 1.5, c, 0, 0.95, -2.6, 10); mesh(g, new THREE.SphereGeometry(0.22, 8, 6), m.skin, 0, 1.92, -2.6); mesh(g, new THREE.SphereGeometry(0.27, 8, 5, 0, 6.3, 0, 1.5), m.scarf, 0, 1.96, -2.64);
    const p = cyl(g, 0.05, 0.05, 5.2, b.m.pole, 0.55, 1.5, -2.3, 5); p.rotation.x = 0.22; p.rotation.z = -0.12; const a = cyl(g, 0.08, 0.1, 0.8, c, 0.3, 1.45, -2.45, 5); a.rotation.z = 1.2;
  }
  mesh(g, b.rocks[1], m.hay, 0, 0.75, 0.9).scale.set(0.75, 0.6, 1.7);
  return put(b, g, x, z, rot);
}

// ---------- المدينة الزرقاء ----------
const blueFacade = (hi, lo) => canvasTex(256, 256, (g, w, h) => {
  const r = rng(140); g.fillStyle = hi; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(20,60,150,.1)'; g.fillRect(r() * w, r() * h, 6 + r() * 26, 3 + r() * 10); }
  g.fillStyle = lo; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.86 + Math.sin(x * 0.0491) * 5); g.lineTo(w, h); g.fill();
  const x = w / 2; // نافذة بعقد حدوة وشبّاك حديد وأصيص تحتها
  g.fillStyle = '#ffffff'; g.fillRect(x - 40, 82, 80, 96); g.beginPath(); g.arc(x, 84, 42, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  g.fillStyle = '#123a86'; g.fillRect(x - 27, 88, 54, 82); g.beginPath(); g.arc(x, 88, 29, Math.PI * 0.95, Math.PI * 2.05); g.fill();
  g.strokeStyle = '#8fc4f2'; g.lineWidth = 3; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 11, 64); g.lineTo(x + k * 11, 170); g.stroke(); } for (const y of [100, 126, 152]) { g.beginPath(); g.moveTo(x - 27, y); g.lineTo(x + 27, y); g.stroke(); }
  g.fillStyle = '#b5532a'; g.fillRect(x - 34, 178, 68, 15); for (let k = 0; k < 16; k++) { g.fillStyle = ['#3f8a3a', '#e8335a', '#ff9ac0', '#5fa044'][k % 4]; g.beginPath(); g.arc(x - 32 + k * 4.3, 172 + (k * 7) % 9, 6, 0, 7); g.fill(); }
}, [1, 1]);
function blueHouse(b, x, z, rot, m) {
  const g = new THREE.Group(), v = b.v, w = 8 + v() * 5, d = 8 + v() * 4, h = 5 + Math.floor(v() * 3) * 4.4, c = m.blue[Math.floor(v() * m.blue.length)];
  wallBox(g, w, h, d, c, 0, h / 2, 0, 4.6, 4.6);
  box(g, w + 1, 2.6, d + 1, m.deep, 0, -0.6, 0);
  if (v() > 0.42) { // قرميد
    const r = mesh(g, new THREE.CylinderGeometry(0.02, 0.7071, 1, 4, 1).rotateY(Math.PI / 4), m.tile, 0, h + 1.3, 0); r.scale.set(w + 1.8, 2.6, d + 1.8);
  } else { box(g, w + 0.5, 0.45, d + 0.5, m.white, 0, h, 0); wallBox(g, w * 0.5, 3.6, d * 0.55, c, -w * 0.2, h + 1.8, -d * 0.15, 4.6, 4.6); box(g, w * 0.55, 0.35, d * 0.6, m.white, -w * 0.2, h + 3.7, -d * 0.15); for (let k = 0; k < 3; k++) { cyl(g, 0.34, 0.24, 0.6, m.pots[k], w * (0.1 + k * 0.14), h + 0.5, d * 0.38, 8); mesh(g, b.rocks[k], m.leaf, w * (0.1 + k * 0.14), h + 1.1, d * 0.38).scale.setScalar(0.55); } }
  // باب بعقد حدوة وعتبة ومصباح
  const o = d / 2, dx = w * 0.24; box(g, 2.9, 3.6, 0.35, m.white, dx, 1.8, o); const a = mesh(g, new THREE.CylinderGeometry(1.45, 1.45, 0.35, 16), m.white, dx, 3.5, o); a.rotation.x = Math.PI / 2;
  box(g, 2, 3.3, 0.45, m.door, dx, 1.65, o + 0.05); const q = mesh(g, new THREE.CylinderGeometry(1.06, 1.06, 0.45, 16), m.door, dx, 3.4, o + 0.05); q.rotation.x = Math.PI / 2; box(g, 3.4, 0.5, 1.5, m.deep, dx, 0.2, o + 0.7);
  for (const s of [-1, 1]) { cyl(g, 0.42, 0.28, 0.75, m.pots[s > 0 ? 0 : 2], dx + s * 2, 0.5, o + 0.7, 8); mesh(g, b.rocks[1], s > 0 ? m.red : m.pink, dx + s * 2, 1.25, o + 0.7).scale.setScalar(0.7); }
  return put(b, g, x, z, rot, Math.max(w, d) * 0.55);
}
function cypress(b, x, z, h, m) { const g = new THREE.Group(); cyl(g, 0.16, 0.22, h * 0.2, b.m.trunk, 0, h * 0.1, 0, 6); for (let k = 0; k < 4; k++) mesh(g, b.rocks[k], m.dark, 0, h * (0.26 + k * 0.2), 0, k * 1.7).scale.set(h * (0.105 - k * 0.018), h * 0.19, h * (0.105 - k * 0.018)); return put(b, g, x, z, 0); }
function orangeTree(b, x, z, m) {
  const g = new THREE.Group(), v = b.v, h = 4 + v() * 1.6; cyl(g, 0.2, 0.3, h * 0.55, b.m.trunk, 0, h * 0.27, 0, 6);
  for (let k = 0; k < 4; k++) { const a = k * 2.1, d = k ? h * 0.17 : 0; mesh(g, b.rocks[k], m.leaf, Math.cos(a) * d, h * (k ? 0.72 : 0.9), Math.sin(a) * d).scale.setScalar(h * 0.27); }
  for (let k = 0; k < 14; k++) { const a = k * 2.4, y = v(), q = h * (0.36 - Math.abs(y - 0.45) * 0.2); mesh(g, m.fruit, m.orange, Math.cos(a) * q, h * (0.56 + y * 0.45), Math.sin(a) * q); }
  return put(b, g, x, z, 0);
}
// مئذنة مربعة بزخارف وبلاط أخضر
function squareMinaret(b, x, z, rot, h, m) {
  const g = new THREE.Group(), w = h * 0.2; wallBox(g, w, h, w, m.blue[0], 0, h / 2, 0, w, h / 4); box(g, w + 0.8, 0.8, w + 0.8, m.green, 0, h * 0.98, 0); crenels(g, w, w, h + 0.3, m.white, 0.8, 1.2);
  box(g, w * 0.5, h * 0.2, w * 0.5, m.white, 0, h * 1.1, 0); const r = mesh(g, new THREE.ConeGeometry(w * 0.46, h * 0.1, 4), m.green, 0, h * 1.25, 0, Math.PI / 4); r.scale.y = 1; for (let k = 0; k < 3; k++) mesh(g, new THREE.SphereGeometry(0.5 - k * 0.12, 8, 6), b.m.gold, 0, h * 1.31 + k * 0.8, 0);
  return put(b, g, x, z, rot, w);
}

// صف متلاصق من البيوت على جانبي الطريق بين نقطتين
function row(t, i0, i1, step, lat, rad, make) {
  for (let i = i0; i < i1; i += step) for (const s of [-1, 1]) {
    const p = beside(t, i, s * lat); if (t.distToRoad(p[0], p[1]) < lat - 1.5 || t.occ.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < o[2] + rad)) continue;
    t.occ.push([p[0], p[1], rad]); make(p[0], p[1], p);
  }
}
// نباتات أو أصص كثيرة في عملية رسم واحدة
function sprinkle(t, geo, mat, n, seed, at, col) {
  const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), r = rng(seed), c = new THREE.Color(); let k = 0;
  for (let q = 0; q < n * 2 && k < n; q++) { const s = at(r, k); if (!s) continue; o.position.set(s[0], s[4] || 0, s[1]); o.rotation.set(0, r() * 6.3, 0); o.scale.set(s[2], s[3] || s[2], s[2]); o.updateMatrix(); m.setMatrixAt(k, o.matrix); if (col) m.setColorAt(k, c.set(col[Math.floor(r() * col.length)])); k++; }
  m.count = m.userData.full = k; m.userData.keep = m.userData.noShadow = true; t.group.add(m); return m;
}

export const CITIES = {
  // شبام: أبراج من الطين وسط الوادي، وواحات نخيل، وجروف عالية
  shibam(t) {
    const b = t.b, r = b.r, tex = mudFacade(), cliffs = [rock(0xb98558), rock(0xa4703f), rock(0xcc9c6c)];
    const m = { mud: [0xffffff, 0xf0d9c0, 0xe2c2a0].map((c) => L(c, { map: tex })), lime: L(0xfff8ea, { map: tex, emissive: 0x2a2620 }), white: L(0xf6eedd), plain: L(0xb98a58) };
    t.occ = [];
    for (const i of [70, 215, 440]) { const p = t.points[i]; gateArch(b, p.x, p.z, along(t, i), LIMIT * 2 + 4, 19, m.plain, m.white, m.white); for (const s of [-1, 1]) { const q = beside(t, i, s * (LIMIT + 8)); t.occ.push([q[0], q[1], 7]); } }
    // المدينة القديمة: أبراج متلاصقة على ربوة داخل الحلبة
    const [ox, oz, od] = middle(t), R = Math.min(78, od - LIMIT - 8);
    if (R > 14) {
      t.field.flatten(ox, oz, R + 3); t.occ.push([ox, oz, R + 6]);
      for (let gx = -R; gx <= R; gx += 14.5) for (let gz = -R; gz <= R; gz += 15) { const d = Math.hypot(gx, gz); if (d > R - 5) continue; mudTower(b, ox + gx + (r() - 0.5) * 2, oz + gz + (r() - 0.5) * 2, Math.floor(r() * 4) * Math.PI / 2 + (r() - 0.5) * 0.12, 9.5 + r() * 2.5, 20 + r() * 12 + (1 - d / R) * 10, m); }
    }
    for (const [a, c] of [[28, 66], [150, 212], [330, 384], [500, 560]]) row(t, a, c, 4, LIMIT + 12, 6, (x, z, p) => mudTower(b, x, z, face(t, p) + (r() - 0.5) * 0.15, 9 + r() * 3, 15 + r() * 15, m));
    many(t, 40, LIMIT + 11, LIMIT + 40, 9, (x, z, p) => mudTower(b, x, z, face(t, p), 9 + r() * 4, 15 + r() * 17, m));
    many(t, 34, LIMIT + 48, LIMIT + 135, 19, (x, z, p, k) => b.mesa(x, z, 18 + r() * 22, 36 + r() * 50, cliffs[k % 3]));
    many(t, 120, LIMIT + 4, LIMIT + 36, 2.6, (x, z) => b.palm(x, z, 8 + r() * 6));
    many(t, 10, LIMIT + 8, LIMIT + 30, 6, (x, z, p) => b.house(x, z, { w: 9, d: 9, h: 5, mat: m.white, dome: true, rot: face(t, p) }));
    many(t, 9, LIMIT + 5, LIMIT + 24, 4, (x, z) => b.camel(x, z));
    many(t, 18, LIMIT + 4, LIMIT + 34, 3, (x, z) => b.acacia(x, z));
    many(t, 34, LIMIT + 3, LIMIT + 42, 2, (x, z, p, k) => b.rock(x, z, 1.1 + r() * 2.8, cliffs[k % 3]));
    // جرار فخارية على جانبي الطريق
    const jar = new THREE.LatheGeometry([[0, 0], [0.42, 0.02], [0.72, 0.55], [0.66, 1.05], [0.3, 1.45], [0.28, 1.6], [0.42, 1.75]].map((p) => new THREE.Vector2(...p)), 10);
    sprinkle(t, jar, L(0xffffff, { side: THREE.DoubleSide }), 110, 9, (q) => { const p = beside(t, Math.floor(q() * t.N), (q() > 0.5 ? 1 : -1) * (LIMIT + 1.25)); return t.distToRoad(p[0], p[1]) > LIMIT + 1 ? [p[0], p[1], 0.7 + q() * 0.4, 0, 1.85] : null; }, [0xb5623a, 0xc98a5a, 0x8f4a2a, 0xd8b088]);
    air(t, { n: 150, color: 0xffd9a0, size: 0.09, fall: -0.15, wind: 1.2, alpha: 0.5 });
    t.edgeLanterns(24, 5);
  },

  // الأهوار: ماء وقصب ومضايف وجواميس عند الفجر
  marsh(t) {
    const b = t.b, r = b.r;
    const m = { mat: L(0xffffff, { map: matTex(), side: THREE.DoubleSide }), reed: L(0xd2aa5a), rope: L(0x7a5426), dark: L(0x3a2612, { side: THREE.DoubleSide }), hull: L(0x3a2a20, { side: THREE.DoubleSide }), robes: [L(0xf2ede0), L(0x2a5a7a), L(0x7a3a2a), L(0x4a4a4a)], skin: L(0xa86b3c), scarf: L(0xf6f2ea), hay: kinded(L(0x8fa044), 'leaf') };
    t.occ = [];
    // برك واسعة داخل الحلبة وحولها
    const water = waterMat(t.theme.water), shore = L(0x6f7d3c), pond = (x, z, R) => {
      const y = t.field.flatten(x, z, R + 6), w = mesh(t.group, new THREE.CircleGeometry(R, 44), water, x, y + 0.06, z), s = mesh(t.group, new THREE.RingGeometry(R - 0.5, R + 3.5, 44), shore, x, y + 0.05, z);
      for (const q of [w, s]) { q.rotation.x = -Math.PI / 2; q.userData.h = true; } t.occ.push([x, z, R + 3]);
      const n = Math.round(R / 7);
      for (let k = 0; k < n; k++) { const a = k * 2.4 + r(), d = R * (0.25 + r() * 0.5); mashuf(b, x + Math.cos(a) * d, z + Math.sin(a) * d, r() * 6.3, m, k % 2 === 0); }
      t.pond.push([x, z, R]);
    };
    t.pond = [];
    const [ox, oz, od] = middle(t); if (od > LIMIT + 26) pond(ox, oz, Math.min(62, od - LIMIT - 9));
    many(t, 9, LIMIT + 30, LIMIT + 62, 24, (x, z) => pond(x, z, Math.min(21, t.distToRoad(x, z) - LIMIT - 8)));
    row(t, 60, 560, 38, LIMIT + 16, 14, (x, z, p) => mudhif(b, x, z, face(t, p) + (r() - 0.5) * 0.5, 6 + r() * 1.5, 19 + r() * 6, m));
    many(t, 12, LIMIT + 14, LIMIT + 46, 14, (x, z, p) => mudhif(b, x, z, face(t, p), 5.5 + r() * 2.5, 20 + r() * 10, m));
    many(t, 16, LIMIT + 8, LIMIT + 30, 6, (x, z, p) => mudhif(b, x, z, face(t, p) + (r() - 0.5), 3, 8 + r() * 3, m));
    many(t, 115, LIMIT + 4, LIMIT + 44, 2.6, (x, z) => b.palm(x, z, 8 + r() * 6));
    // جواميس ترعى
    const bm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    many(t, 15, LIMIT + 5, LIMIT + 28, 4, (x, z) => { const o = MODELS.buffalo(bm); put(b, o.g, x, z, r() * 6.3); });
    // قوارب على الماء البعيد
    for (let k = 0; k < 20; k++) { const p = t.place(LIMIT + 112, LIMIT + 190); if (p) (k % 3 ? mashuf(b, p[0], p[1], r() * 6.3, m) : b.dhow(p[0], p[1], r() * 6.3)); }
    // قصب كثيف: مستويان متقاطعان لكل حزمة
    const A = new THREE.PlaneGeometry(1.9, 3.4), geo = new THREE.BufferGeometry(), P = [], U = [], N = []; A.translate(0, 1.6, 0);
    for (let k = 0; k < 3; k++) { const q = A.clone().rotateY(k * Math.PI / 3).toNonIndexed(); P.push(...q.attributes.position.array); U.push(...q.attributes.uv.array); for (let i = 0; i < 6; i++) N.push(0, 1, 0); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    const reeds = kinded(L(0xffffff, { map: reedTex(), alphaTest: 0.35, side: THREE.DoubleSide }), 'leaf');
    sprinkle(t, geo, reeds, 2400, 21, (q, k) => {
      if (k % 4 === 0 && t.pond.length) { const o = t.pond[Math.floor(q() * t.pond.length)], a = q() * 6.3, d = o[2] + (q() - 0.35) * 5; const x = o[0] + Math.cos(a) * d, z = o[1] + Math.sin(a) * d; return t.distToRoad(x, z) > LIMIT + 3 ? [x, z, 1 + q() * 0.8] : null; }
      const p = beside(t, Math.floor(q() * t.N), (q() > 0.5 ? 1 : -1) * (LIMIT + 2.6 + q() * q() * q() * 60)); return t.distToRoad(p[0], p[1]) > LIMIT + 2 ? [p[0], p[1], 0.9 + q() * 0.7, 1.1 + q() * 0.9] : null;
    }, [0xffffff, 0xf0e0b0, 0xd8f0b8]);
    // جسور خشبية فوق كل مرتفع: دعائم ودرابزين حبال
    const wood = L(0x7a5630), H = t.H;
    for (let i = 4; i < t.N; i += 5) if (H[i] > 2.5) for (const s of [-1, 1]) { const p = beside(t, i, s * (ROAD_W / 2 + 3.2)), g = new THREE.Group(); cyl(g, 0.17, 0.2, 1.9, wood, 0, 0.9, 0, 6); mesh(g, new THREE.SphereGeometry(0.26, 7, 5), m.reed, 0, 1.95, 0); put(b, g, p[0], p[1], 0, 0.3); }
    air(t, { n: 160, color: 0xfff0c0, size: 0.1, fall: -0.2, wind: 0.5, alpha: 0.55, add: true });
    t.edgeLanterns(26, 5);
  },

  // المدينة الزرقاء: بيوت بكل درجات الأزرق وأصص زهور وأشجار برتقال
  blue(t) {
    const b = t.b, r = b.r, hills = [rock(0x7d8a66), rock(0x6a7a5c), rock(0x93987a)], leaf = (c) => kinded(L(c), 'leaf');
    const m = { blue: [['#9cc9f4', '#4a8ad8'], ['#6fa8ea', '#2f66c0'], ['#cfe6fb', '#6aa4e4'], ['#4f8adf', '#2450a4']].map(([a, c]) => L(0xffffff, { map: blueFacade(a, c) })), deep: L(0x3a72c4), white: L(0xf4f8fd), door: L(0x173f94), tile: L(0xc2603a), pots: [0xd8502e, 0xf0b83a, 0x2f9a8a, 0xe06a9a].map((c) => L(c)), leaf: leaf(0x4c8a3a), dark: leaf(0x2f5a36), red: leaf(0xe03a5a), pink: leaf(0xff8ac0), orange: L(0xff8a1a, { emissive: 0x401800 }), green: L(0x2a8a5a), fruit: new THREE.SphereGeometry(0.24, 7, 5), kasbah: L(0xb8744a), kasbah2: L(0xd29a6a) };
    t.occ = []; const gate = L(0x5a94e0);
    for (const i of [60, 250, 455]) { const p = t.points[i]; gateArch(b, p.x, p.z, along(t, i), LIMIT * 2 + 4, 18, gate, m.white, m.white); for (const s of [-1, 1]) { const q = beside(t, i, s * (LIMIT + 8)); t.occ.push([q[0], q[1], 7]); } }
    // القصبة الحمراء وسط المدينة
    const [ox, oz, od] = middle(t);
    if (od > LIMIT + 24) {
      const g = new THREE.Group(), S = Math.min(26, od - LIMIT - 12), w = S * 1.25; t.field.flatten(ox, oz, S + 4); t.occ.push([ox, oz, S + 4]);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const q = new THREE.Group(); box(q, w, 9, 2.4, m.kasbah, 0, 4.5, w / 2); for (let j = 0; j < 9; j++) box(q, 1.3, 1.4, 1.2, m.kasbah2, (j / 8 - 0.5) * (w - 4), 9.6, w / 2 + 0.4); q.rotation.y = a; g.add(q); const x = Math.cos(a + 0.785) * w * 0.7071, z = Math.sin(a + 0.785) * w * 0.7071; box(g, 7, 15, 7, m.kasbah, x, 7.5, z); const c = new THREE.Group(); crenels(c, 7.4, 7.4, 0, m.kasbah2, 1.1, 1.4); c.position.set(x, 15, z); g.add(c); for (const y of [5, 10]) for (let j = 0; j < 4; j++) box(g, j % 2 ? 7.2 : 0.9, 2, j % 2 ? 0.9 : 7.2, b.m.dark, x, y, z); }
      box(g, 12, 21, 12, m.kasbah, 0, 10.5, 0); const c = new THREE.Group(); crenels(c, 12.4, 12.4, 0, m.kasbah2, 1.3, 1.6); c.position.y = 21; g.add(c); for (let y = 6; y < 20; y += 5) { box(g, 1.2, 2.4, 12.3, b.m.dark, 2.6, y, 0); box(g, 1.2, 2.4, 12.3, b.m.dark, -2.6, y, 0); box(g, 12.3, 2.4, 1.2, b.m.dark, 0, y, 0); }
      put(b, g, ox, oz, 0.3, S * 0.7);
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; orangeTree(b, ox + Math.cos(a) * (S + 1), oz + Math.sin(a) * (S + 1), m); }
    }
    many(t, 4, LIMIT + 16, LIMIT + 46, 9, (x, z, p) => squareMinaret(b, x, z, face(t, p), 25 + r() * 8, m));
    for (const [a, c] of [[24, 56], [66, 104], [150, 240], [258, 345], [372, 448], [462, 560]]) row(t, a, c, 4, LIMIT + 10.5, 5.6, (x, z, p) => blueHouse(b, x, z, face(t, p) + (r() - 0.5) * 0.12, m));
    many(t, 80, LIMIT + 24, LIMIT + 58, 7.4, (x, z, p) => blueHouse(b, x, z, face(t, p) + (r() - 0.5) * 0.2, m));
    many(t, 30, LIMIT + 62, LIMIT + 145, 20, (x, z, p, k) => b.mesa(x, z, 34 + r() * 30, 26 + r() * 34, hills[k % 3]));
    many(t, 52, LIMIT + 4, LIMIT + 60, 2, (x, z) => cypress(b, x, z, 8 + r() * 6, m));
    many(t, 46, LIMIT + 4, LIMIT + 26, 2.6, (x, z) => orangeTree(b, x, z, m));
    many(t, 16, LIMIT + 4, LIMIT + 12, 4, (x, z, p) => b.stall(x, z, face(t, p)));
    // أصص ملونة وزهور على طول الطريق
    const pot = new THREE.CylinderGeometry(0.62, 0.42, 0.95, 9); pot.translate(0, 0.45, 0); const fl = new THREE.BufferGeometry(), F = [], G = [];
    for (let k = 0; k < 7; k++) { const a = k * 1.05, d = k < 6 ? 0.42 : 0, q = new THREE.IcosahedronGeometry(0.27, 0).translate(Math.cos(a) * d, 1.12 + (k % 2) * 0.16 + (k < 6 ? 0 : 0.28), Math.sin(a) * d); F.push(...q.attributes.position.array); G.push(...q.attributes.normal.array); }
    fl.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); fl.setAttribute('normal', new THREE.Float32BufferAttribute(G, 3));
    const at = (q) => { const p = beside(t, Math.floor(q() * t.N), (q() > 0.5 ? 1 : -1) * (LIMIT + 1.25)); return t.distToRoad(p[0], p[1]) > LIMIT + 1 ? [p[0], p[1], 0.75 + q() * 0.35, 0, 1.82] : null; };
    sprinkle(t, pot, L(0xffffff), 260, 33, at, [0xd8502e, 0xf0b83a, 0x2f9a8a, 0x2f66c0, 0xe06a9a, 0xffffff]); sprinkle(t, fl, kinded(L(0xffffff), 'leaf'), 260, 33, at, [0xff5a7a, 0xffa0c8, 0xffd84a, 0x5a9a3c, 0xc070e0, 0xffffff]);
    // زينة معلّقة فوق الأزقة
    for (const i of [100, 160, 300, 350, 400, 520]) { const P = t.points[i], R = t.rights[i], D = ROAD_W / 2 + 3; b.stringLights({ x: P.x - R.x * D, z: P.z - R.z * D }, { x: P.x + R.x * D, z: P.z + R.z * D }, 10); }
    air(t, { n: 110, color: 0xffb0d0, size: 0.13, fall: 0.7, wind: 1.1, alpha: 0.75 });
    t.edgeLanterns(24, 5);
  },
};
