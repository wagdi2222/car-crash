// أرض الحكايات: عالم مفتوح واسع لجولة المغامرات. ساحة في الوسط وستة أماكن حولها تصلها طرق مرصوفة
import * as THREE from '../lib/three.module.min.js';
import { kinded, waterMat } from './gfx.js';
import { nileMats, obelisk, lotus, guardian, pyramid } from './places.js';

const P = (deg, d) => [Math.sin(deg * Math.PI / 180) * d, Math.cos(deg * Math.PI / 180) * d];
// الأماكن حول الساحة (الزاوية بالدرجات)
export const REGIONS = { oasis: 0, camp: 55, cave: 90, ruins: 125, village: 180, port: 235, rocks: 305 };
// موضع كل شخصية، وتُترك حوله مساحة خالية
export const NPC_AT = { pages: [24, 48], donkey: P(180, 205), parcel: P(235, 222), gates: P(338, 235), falcon: P(55, 215), gang: P(305, 215), storm: P(125, 215), ghoul: P(90, 300) };

export function talesLayout(a, { sandTex, stoneTex, wallMesh, L }) {
  const R = a.R, b = a.b, r = b.r, tau = Math.PI * 2;
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; a.group.add(m); return m; };
  const flat = (geo, mat, x, y, z) => { const m = add(geo, mat, x, y, z); m.rotation.x = -Math.PI / 2; m.userData.noShadow = true; return m; };
  a.floor(sandTex('#e6bd7b'), R / 10, 'sand');
  // مساحات محجوزة: حول الشخصيات وعلى الطرق
  const keep = Object.values(NPC_AT).map(([x, z]) => [x, z, 17]);
  const roads = [REGIONS.oasis, REGIONS.camp, REGIONS.cave, REGIONS.ruins, REGIONS.village, REGIONS.port, REGIONS.rocks];
  const onRoad = (x, z, m) => roads.some((q) => { const [ux, uz] = P(q, 1), t = x * ux + z * uz; return t > 0 && Math.abs(x * uz - z * ux) < 8 + m; });
  const free = (x, z, m = 3) => !a.solidAt(x, z, m) && !onRoad(x, z, m) && Math.hypot(x, z) > 56 + m && keep.every(([kx, kz, d]) => Math.hypot(x - kx, z - kz) > d + m);
  // نقاط عشوائية حول مركز، يُستدعى f لكل نقطة خالية
  const around = (deg, d, spread, n, m, f) => { const [cx, cz] = P(deg, d); for (let q = 0, k = 0; q < n * 6 && k < n; q++) { const t = r() * tau, e = Math.sqrt(r()) * spread, x = cx + Math.cos(t) * e, z = cz + Math.sin(t) * e; if (free(x, z, m)) { f(x, z, k); k++; } } };

  // ---------- الساحة: برج الفوانيس في الوسط ----------
  const pave = new THREE.MeshLambertMaterial({ map: stoneTex('#c9a77a', 'rgba(80,50,25,0.35)') }); pave.map.wrapS = pave.map.wrapT = THREE.RepeatWrapping; pave.map.repeat.set(7, 7);
  flat(new THREE.CircleGeometry(58, 64), pave, 0, 0.05, 0);
  const rim = add(new THREE.TorusGeometry(58, 0.45, 6, 96), b.m.teal, 0, 0.02, 0); rim.rotation.x = Math.PI / 2;
  const stone = L(0xd9bd92), stone2 = L(0xb9935f);
  add(new THREE.CylinderGeometry(9, 10, 1.4, 8), stone2, 0, 0.7, 0); add(new THREE.CylinderGeometry(6.2, 7, 1.4, 8), stone, 0, 2, 0);
  add(new THREE.CylinderGeometry(3, 4, 14, 8), stone, 0, 9, 0); add(new THREE.CylinderGeometry(4.6, 3.2, 1.6, 8), b.m.teal, 0, 16.6, 0);
  for (let q = 0; q < 8; q++) { const t = q / 8 * tau; add(new THREE.CylinderGeometry(0.35, 0.35, 5, 6), b.m.gold, Math.cos(t) * 3.4, 19.8, Math.sin(t) * 3.4); }
  add(new THREE.SphereGeometry(4.4, 20, 10, 0, tau, 0, Math.PI / 2), b.m.teal, 0, 22.2, 0).scale.y = 1.35; add(new THREE.ConeGeometry(0.5, 3, 8), b.m.gold, 0, 29.4, 0);
  a.circle(0, 0, 10);
  // طرق مرصوفة
  const len = 250, way = new THREE.MeshLambertMaterial({ map: stoneTex('#bd9a6c', 'rgba(80,50,25,0.4)') }); way.map.wrapS = way.map.wrapT = THREE.RepeatWrapping; way.map.repeat.set(1.6, 26);
  for (const q of roads) { const [ux, uz] = P(q, 57 + len / 2), h = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(15, len), way); m.rotation.x = -Math.PI / 2; m.userData.noShadow = true; h.add(m); h.position.set(ux, 0.045, uz); h.rotation.y = q * Math.PI / 180; a.group.add(h); }
  for (const q of roads) for (const d of [66, 108, 150]) for (const s of [-1, 1]) { const [x, z] = P(q, d), [ox, oz] = P(q + 90, s * 9.5); b.lantern(x + ox, z + oz, 5); a.circle(x + ox, z + oz, 0.6); }

  // لون الأرض يميّز كل منطقة: خضرة الواحة وحمرة الوادي وظلمة المغارة
  a.zones = [[0, 250, 125, '#6fae4a'], [305, 245, 135, '#b4502a'], [90, 300, 125, '#5a4468'], [235, 285, 105, '#3f9fb0'], [125, 250, 110, '#c99a4a']].map(([q, d, rad, c]) => [...P(q, d), rad, c]);
  const fade = document.createElement('canvas'); fade.width = fade.height = 128;
  { const g = fade.getContext('2d'), k = g.createRadialGradient(64, 64, 8, 64, 64, 64); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.55, 'rgba(255,255,255,.75)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }
  const ft = new THREE.CanvasTexture(fade);
  a.zones.forEach(([x, z, rad, c], i) => { const e = flat(new THREE.CircleGeometry(rad, 40), new THREE.MeshLambertMaterial({ color: c, map: ft, transparent: true, opacity: 0.5, depthWrite: false }), x, 0.032 + i * 0.001, z); e.renderOrder = -1; });

  // ---------- القرية (جنوباً) ----------
  const walls = [L(0xe6d5b8), L(0xd8c2a0), L(0xf0e4cf)];
  for (const [dx, dz, w, d, h, rot] of [[-34, 6, 18, 16, 9, 0], [34, 2, 20, 16, 11, 0], [-38, 44, 18, 20, 12, 0], [36, 40, 18, 18, 8, 0], [-34, -34, 16, 16, 8, 0], [34, -36, 18, 16, 10, 0], [-68, 22, 20, 18, 10, 0], [68, 24, 18, 20, 12, 0], [-66, -16, 18, 16, 7, 0], [66, -14, 16, 18, 9, 0]]) {
    const [cx, cz] = P(180, 230), x = cx + dx, z = cz + dz;
    b.house(x, z, { w, d, h, mat: walls[Math.floor(r() * 3)], windows: true, rot }); a.rect(x, z, w / 2 + 0.6, d / 2 + 1);
  }
  { const [cx, cz] = P(180, 318); b.mosque(cx, cz, 0); a.rect(cx, cz, 15.5, 15.5); b.minaret(cx + 24, cz - 6, 26); a.circle(cx + 24, cz - 6, 2.6); }
  for (const s of [-1, 1]) for (const d of [120, 138]) { const [x, z] = P(180, d); b.stall(x + s * 17, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); a.rect(x + s * 17, z, 1.8, 3.2); }

  // ---------- الواحة (شمالاً) ----------
  const pond = (x, z, rad) => { flat(new THREE.CircleGeometry(rad - 1, 40), waterMat(0x1f9fb0), x, 0.09, z); flat(new THREE.RingGeometry(rad - 1, rad + 4, 40), L(0x9cbf5a), x, 0.07, z); a.circle(x, z, rad); };
  { const [x, z] = P(0, 300); pond(x, z, 30); const [x2, z2] = P(-15, 180); pond(x2, z2, 13); const [x3, z3] = P(17, 215); pond(x3, z3, 16); }
  around(2, 245, 105, 46, 3.5, (x, z) => { b.palm(x, z, 9 + r() * 6); a.circle(x, z, 1.3); });

  // ---------- مخيّم البادية ----------
  around(58, 225, 75, 11, 8, (x, z) => { b.tent(x, z); a.circle(x, z, 4.6); });
  around(58, 235, 85, 7, 6, (x, z) => { b.camel(x, z); a.circle(x, z, 2); });
  around(52, 250, 90, 10, 4, (x, z) => { b.acacia(x, z); a.circle(x, z, 0.7); });

  // ---------- الآثار ----------
  const m = nileMats();
  { const [cx, cz] = P(125, 262), rot = (q) => q; void rot;
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) { const x = cx + i * 17, z = cz + s * 20; if (keep.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < 15)) continue; lotus(b, x, z, 17, 2.1, m); a.circle(x, z, 3); }
    const [px, pz] = P(138, 318); pyramid(b, px, pz, 46, m, 0); a.rect(px, pz, 23.5, 23.5);
    for (const [q, d] of [[112, 180], [138, 180], [108, 250], [146, 236]]) { const [x, z] = P(q, d); if (!free(x, z, 4)) continue; obelisk(b, x, z, 18, m); a.circle(x, z, 3); }
    for (const s of [-1, 1]) { const [x, z] = P(125, 128), [ox, oz] = P(215, s * 16); guardian(b, x + ox, z + oz, Math.atan2(-x, -z), 0.85, m); a.circle(x + ox, z + oz, 5.5); }
  }
  around(125, 230, 90, 12, 5, (x, z, k) => { if (k % 3) { const h = 3 + r() * 5; add(new THREE.CylinderGeometry(1.8, 2, h, 12), m.col, x, h / 2, z); a.circle(x, z, 2.2); } else { add(new THREE.BoxGeometry(6, 4, 6), m.wall, x, 2, z); a.rect(x, z, 3, 3); } });

  // ---------- المرسى (سفن على بحيرة) ----------
  { const [x, z] = P(235, 318); pond(x, z, 48); for (let q = 0; q < 4; q++) { const t = q / 4 * tau + 0.5; b.dhow(x + Math.cos(t) * 24, z + Math.sin(t) * 24, t); } }
  const crate = L(0x8a5a2b);
  around(235, 215, 70, 16, 5, (x, z) => { const h = r() > 0.6 ? 6 : 3.4; add(new THREE.BoxGeometry(4.4, h, 4.4), crate, x, h / 2, z); a.rect(x, z, 2.2, 2.2); });

  // ---------- الوادي الصخري ----------
  const reds = [kinded(L(0xb4602f), 'rock'), kinded(L(0xa04e28), 'rock'), kinded(L(0xc8783f), 'rock')];
  for (const [q, d, rad] of [[285, 292, 22], [322, 290, 24], [303, 330, 26], [280, 200, 15], [326, 178, 14]]) { const [x, z] = P(q, d); b.mesa(x, z, rad, 26 + r() * 18, reds[Math.floor(r() * 3)]); a.circle(x, z, rad * 0.95); }
  around(303, 225, 95, 20, 7, (x, z) => { const rad = 2.4 + r() * 3.2, h = 9 + r() * 14, c = add(new THREE.CylinderGeometry(rad * 0.7, rad, h, 7), reds[Math.floor(r() * 3)], x, h / 2, z, r() * 3); void c; a.circle(x, z, rad); });

  // ---------- مغارة الغول (شرقاً) ----------
  const dark = kinded(L(0x4a3a4e), 'rock'), dark2 = kinded(L(0x382c3e), 'rock');
  { const [x, z] = P(90, 366);
    for (const [ox, oz, s] of [[0, -26, 19], [0, 26, 19], [14, 0, 24], [-12, -40, 12], [-12, 40, 12]]) { const g = add(new THREE.DodecahedronGeometry(s, 1), ox ? dark2 : dark, x + ox, s * 0.45, z + oz, s); g.scale.y = 1.25; a.circle(x + ox, z + oz, s * 0.86); }
    const mouth = add(new THREE.CircleGeometry(9, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x140a1c }), x - 11, 0, z, -Math.PI / 2); mouth.userData.noShadow = true;
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb04cff).multiplyScalar(1.8) });
    for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(1.1, 10, 8), glow, x - 13.5, 13, z + s * 4.5); e.scale.set(0.5, 0.7, 1.5); add(new THREE.ConeGeometry(1.4, 9, 8), b.m.white, x - 11.5, 5, z + s * 9.4).rotation.z = 0.12; }
  }
  around(90, 230, 90, 9, 6, (x, z) => { const h = 7 + r() * 6, t = add(new THREE.CylinderGeometry(0.3, 0.8, h, 6), dark2, x, h / 2, z); t.rotation.z = (r() - 0.5) * 0.3; for (let k = 0; k < 4; k++) { const br = add(new THREE.CylinderGeometry(0.1, 0.28, h * 0.5, 5), dark2, x + Math.cos(k * 1.6) * h * 0.16, h * (0.6 + k * 0.08), z + Math.sin(k * 1.6) * h * 0.16); br.rotation.set(Math.sin(k * 1.6) * 0.8, 0, -Math.cos(k * 1.6) * 0.8); } a.circle(x, z, 1); });

  // ---------- كثبان وقفزات ونباتات في الفراغات ----------
  const dune = kinded(L(0xdcae6a), 'sand');
  for (const [q, d] of [[340, 165], [330, 262], [352, 175], [28, 150], [78, 150], [155, 170], [205, 160], [262, 170], [262, 262], [208, 290]]) {
    const [x, z] = P(q, d); if (!free(x, z, 10)) continue;
    add(new THREE.SphereGeometry(8.5, 18, 8, 0, tau, 0, Math.PI / 2), dune, x, 0, z).scale.y = 0.5; a.circle(x, z, 8);
  }
  for (const [q, d, h] of [[330, 130, 0], [12, 120, 1], [38, 175, 0], [72, 200, 1], [105, 160, 0], [150, 200, 1], [160, 130, 0], [210, 200, 1], [222, 140, 0], [255, 215, 1], [275, 140, 0], [318, 232, 1], [346, 285, 0], [185, 95, 1]]) {
    const [x, z] = P(q, d); if (free(x, z, 7)) a.jump(x, z, q * Math.PI / 180 + (h ? Math.PI / 2 : 0));
  }
  for (const q of roads) for (const [d, s] of [[88, 0], [178, 1]]) { const [x, z] = P(q, d); a.pad(x, z, q * Math.PI / 180 + (s ? Math.PI : 0)); }
  let n = 0;
  for (let q = 0; q < 260 && n < 40; q++) { const t = r() * tau, d = 70 + r() * (R - 90), x = Math.cos(t) * d, z = Math.sin(t) * d; if (!free(x, z, 9)) continue; if (n % 2) { b.acacia(x, z); a.circle(x, z, 0.7); } else { b.rock(x, z, 1.4 + r() * 1.6); a.circle(x, z, 2.4); } n++; }

  // ---------- السور الخارجي ----------
  add(new THREE.CylinderGeometry(R, R, 5, 128, 1, true), L(0xb9824a, { side: THREE.DoubleSide }), 0, 2.5, 0);
  const top = add(new THREE.TorusGeometry(R, 0.6, 6, 128), b.m.teal, 0, 5, 0); top.rotation.x = Math.PI / 2;
  for (let q = 0; q < 70; q++) { const t = q / 70 * tau + r() * 0.1, d = R + 10 + r() * 60; b.palm(Math.cos(t) * d, Math.sin(t) * d, 9 + r() * 7); }
  void wallMesh;

  // صناديق ؟ لمهمات القتال قرب الوادي والمغارة
  for (const [q, d] of [[298, 150], [312, 178], [290, 215], [308, 258], [80, 250], [100, 250], [84, 205], [98, 205], [74, 285], [106, 285]]) { const [x, z] = P(q, d), f = a.freeNear(x, z, 5); a.boxSpots.push(new THREE.Vector3(f.x, 1.4, f.z)); }
  // دنانير على الطرق وكنوز مخفية
  a.coinSpots = [];
  for (const q of roads) for (const d of [74, 122, 164]) for (let k = 0; k < 4; k++) { const [x, z] = P(q, d + k * 5.5), [ox, oz] = P(q + 90, (d === 122 ? -1 : 1) * 3); a.coinSpots.push([x + ox, z + oz]); }
  for (let q = 0; q < 8; q++) for (let k = 0; k < 3; k++) { const [x, z] = P(q * 45 + 22 + k * 3, 44); a.coinSpots.push([x, z]); }
  a.chestSpots = [[14, 335], [345, 345], [62, 330], [38, 100], [112, 340], [152, 345], [196, 350], [214, 345], [268, 335], [316, 340], [254, 110], [80, 320]].map(([q, d]) => { const [x, z] = P(q, d), f = a.freeNear(x, z, 3.2); return [f.x, f.z]; });
}
