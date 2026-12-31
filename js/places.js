// الأماكن الجديدة: المدينة الوردية، والأهرامات، وضباب عسير، وجزيرة دم الأخوين، وثلوج جبل اللوز، ومدينة المستقبل
import * as THREE from '../lib/three.module.min.js';
import { textTexture, canvasTex, rng } from './scenery.js';
import { U, kinded, waterMat } from './gfx.js';
import { LIMIT } from './track.js';

const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const glow = (c, k = 1.8) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
const rock = (c, o) => kinded(L(c, o), 'rock');
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mesh = (g, geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
const box = (g, w, h, d, mat, x, y, z, ry) => mesh(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z, ry);
const cyl = (g, r1, r0, h, mat, x, y, z, seg = 10) => mesh(g, new THREE.CylinderGeometry(r1, r0, h, seg), mat, x, y, z);
const put = (b, g, x, z, rot, r) => { if (r) g.userData.r = r; return b.add(g, x, z, rot); };

// موضع بجانب الطريق لا يتداخل مع مبنى كبير آخر (r = نصف قطر الجسم)
function spot(t, minD, maxD, r = 0) {
  t.occ = t.occ || [];
  for (let k = 0; k < 14; k++) {
    const p = t.place(minD, maxD, 12);
    if (!p || t.occ.some((o) => (o[0] - p[0]) ** 2 + (o[1] - p[1]) ** 2 < (o[2] + r) ** 2)) continue;
    if (r) t.occ.push([p[0], p[1], r]);
    return p;
  }
  return null;
}
const many = (t, n, minD, maxD, r, fn) => { for (let k = 0; k < n; k++) { const p = spot(t, minD, maxD, r); if (p) fn(p[0], p[1], p, k); } };
// زاوية تجعل واجهة المبنى نحو الطريق
const face = (t, p) => { const r = t.rights[p[2]]; return Math.atan2(-r.x * p[3], -r.z * p[3]); };
// موضع محدد عند نقطة من المسار وعلى بعد جانبي
const beside = (t, i, lat) => { const p = t.points[i % t.N], r = t.rights[i % t.N]; return [p.x + r.x * lat, p.z + r.z * lat, i % t.N, Math.sign(lat)]; };
const along = (t, i) => Math.atan2(t.tangents[i % t.N].x, t.tangents[i % t.N].z);

// جزيئات تحيط بالكاميرا دائماً: ثلج، أو أضواء عائمة، أو رذاذ ضباب
function air(t, { n = 500, color = 0xffffff, size = 0.16, fall = 5, wind = 1.5, alpha = 0.85, add = false }) {
  const r = rng(61), a = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) a[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: U.uTime, uC: { value: new THREE.Color(color) }, uS: { value: size }, uV: { value: new THREE.Vector3(wind, -fall, wind * 0.6) }, uA: { value: alpha } },
    vertexShader: `uniform float uTime, uS; uniform vec3 uV; varying float vA;
      void main(){ vec3 b = vec3( 90.0, 44.0, 90.0 );
        vec3 q = position * b + uV * uTime * ( 0.7 + 0.6 * position.x ) + vec3( sin( uTime * 0.9 + position.z * 40.0 ), 0.0, cos( uTime * 0.7 + position.x * 40.0 ) ) * 0.9;
        q = mod( q - cameraPosition, b ) - b * 0.5 + cameraPosition;
        vec4 mv = viewMatrix * vec4( q, 1.0 ); float d = -mv.z;
        vA = smoothstep( 1.5, 4.0, d ) * smoothstep( 45.0, 30.0, d );
        gl_PointSize = clamp( uS * 700.0 / max( d, 0.5 ), 1.0, 14.0 ); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; varying float vA;
      void main(){ float a = smoothstep( 0.5, 0.15, length( gl_PointCoord - 0.5 ) ) * vA * uA; if ( a < 0.01 ) discard; gl_FragColor = vec4( uC, a );
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.userData.h = true; p.renderOrder = 3;
  t.group.add(p);
}

// جرف صخري متصل على جانب الطريق (السيق): وجه متعرّج وقمة وظهر
function cliff(t, i0, i1, side, h, mat, seed = 1) {
  const pos = [], idx = [], rows = 9, st = 2, n = Math.floor((i1 - i0) / st);
  const wave = (a, b) => Math.sin(a * 0.31 + seed) * 0.5 + Math.sin(a * 0.83 + b * 2.1 + seed * 2.3) * 0.32 + Math.sin(a * 1.9 - b * 5.0 + seed) * 0.2;
  let ok = 0;
  for (let q = 0; q <= n; q++) {
    const i = (i0 + q * st) % t.N, p = t.points[i], r = t.rights[i], end = sm(0, 7, q) * sm(0, 7, n - q);
    const top = h * (0.35 + 0.65 * end) * (0.85 + wave(q * 1.3, 3) * 0.22);
    const back = beside(t, i, side * (LIMIT + 26)), clear = t.distToRoad(back[0], back[1]) > LIMIT + 22;
    for (let j = 0; j <= rows + 2; j++) {
      const f = Math.min(1, j / rows), out = j > rows ? (j - rows) * 9 : 0;
      const d = side * (LIMIT + 3.2 + 2.6 * (1 + wave(q, f * 3)) + Math.sin(f * 9 + seed) * 0.7 + f * 1.5 + out);
      pos.push(p.x + r.x * d, t.H[i] - 3 + (top + 3) * (j <= rows ? f : j === rows + 1 ? 0.96 : 0), p.z + r.z * d);
    }
    if (clear) ok++; else ok = 0;
    if (q && ok > 1) for (let j = 0; j < rows + 2; j++) { const a = (q - 1) * (rows + 3) + j, c = a + rows + 3; idx.push(a, a + 1, c, c, a + 1, c + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.userData.h = true; t.group.add(m);
}

// واجهة منحوتة في الصخر: طابقان من الأعمدة وقبة مخروطية وباب غائر
function tomb(b, x, z, rot, m, grand) {
  const g = new THREE.Group(), w = grand ? 30 : 20, h1 = grand ? 15 : 12, n = grand ? 6 : 4;
  const tri = (tw, th, d, mat, ty, tz) => { const s = new THREE.Shape(); s.moveTo(-tw / 2, 0); s.lineTo(tw / 2, 0); s.lineTo(0, th); s.closePath(); return mesh(g, new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), mat, 0, ty, tz); };
  // كتلة الجبل التي نُحتت فيها
  const H = grand ? 44 : 27;
  box(g, w + 22, H, 14, m.rock, 0, H / 2 - 2, -9.5);
  for (const s of [-1, 1]) { const k = mesh(g, b.rocks[s > 0 ? 1 : 2], m.rock, s * (w / 2 + 12), H * 0.35, -7, s); k.scale.set(11, H * 0.52, 10); }
  const bk = mesh(g, b.rocks[3], m.rock, 0, H * 0.3, -15, 0.4); bk.scale.set(w * 0.8, H * 0.62, 9);
  const k = mesh(g, b.rocks[0], m.rock, 0, H - 3, -11); k.scale.set(w * 0.75, 9, 9);
  box(g, w, 1.6, 7, m.b, 0, 0.8, 0.4); box(g, w - 2, 0.9, 5.6, m.a, 0, 2, 0.4);
  const story = (y, h, ww, cols, zz) => {
    box(g, ww - 1, h, 1, m.b, 0, y + h / 2, -2.3);
    for (let i = 0; i < cols; i++) {
      const cx = (i / (cols - 1) - 0.5) * (ww - 3);
      cyl(g, 0.75, 0.9, h - 1.8, m.a, cx, y + h / 2 - 0.2, zz, 12);
      box(g, 2.3, 0.9, 2.3, m.a, cx, y + h - 0.85, zz); box(g, 2.2, 0.7, 2.2, m.a, cx, y + 0.35, zz);
    }
    box(g, ww + 0.6, 1.7, 5, m.a, 0, y + h + 0.6, -0.4); box(g, ww + 1.8, 0.5, 5.8, m.b, 0, y + h + 1.6, -0.4);
  };
  story(2.4, h1 - 3, w - 3, n, 0.9);
  box(g, 4.4, h1 * 0.56, 0.8, m.dark, 0, 2.4 + h1 * 0.28, -1.7); box(g, 5.6, 0.7, 1, m.a, 0, 2.7 + h1 * 0.56, -1.6);
  const y2 = h1 + 1.2;
  if (grand) {
    tri(w * 0.52, 4, 4.6, m.a, y2, -2.8);
    // الطابق العلوي: برج دائري بين جناحين
    for (const s of [-1, 1]) {
      box(g, 8, 10, 3, m.b, s * 9.3, y2 + 5, -2.4);
      for (const o of [-3, 3]) cyl(g, 0.55, 0.65, 8.6, m.a, s * 9.3 + o, y2 + 4.6, 0, 10);
      box(g, 9, 1.3, 4.6, m.a, s * 9.3, y2 + 9.6, -1.4);
      const p = tri(9, 3, 3.6, m.a, y2 + 10.2, -3); p.position.x = s * 9.3;
    }
    cyl(g, 3.4, 3.4, 10, m.b, 0, y2 + 6, -1.6, 16);
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2.2; cyl(g, 0.45, 0.5, 9, m.a, Math.sin(a) * 4.2, y2 + 5.4, -1.6 + Math.cos(a) * 4.2, 8); }
    cyl(g, 5, 5, 1.3, m.a, 0, y2 + 10.4, -1.6, 18); mesh(g, new THREE.ConeGeometry(4.6, 4.6, 18), m.b, 0, y2 + 13.3, -1.6);
    mesh(g, new THREE.SphereGeometry(1.2, 10, 8), m.a, 0, y2 + 16.4, -1.6);
  } else {
    // درجات متقابلة كتاج القبور النبطية
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(g, w * 0.09, 1.5 * (i + 1), 2.4, m.a, s * (w * 0.09 * (i + 0.7) + 0.6), y2 + 0.9 + 0.75 * (i + 1), -2);
  }
  return put(b, g, x, z, rot, 8);
}

export function pyramid(b, x, z, size, m, rot = 0) {
  const g = new THREE.Group(), n = Math.min(24, Math.round(size / 4.2)), h = size * 0.62;
  box(g, size, 8, size, m.a, 0, -4, 0);
  for (let i = 0; i < n; i++) { const s = size * (1 - i / n); box(g, s, h / n + 0.02, s, i % 3 ? m.a : m.b, 0, (i + 0.5) * h / n, 0); }
  // بقايا الكساء الأملس عند القمة
  const cap = mesh(g, new THREE.CylinderGeometry(0, size * 0.18 * 0.7071, h * 0.2, 4), m.cap, 0, h * 0.915, 0, Math.PI / 4); cap.scale.set(1.12, 1.05, 1.12);
  return put(b, g, x, z, rot, size * 0.4);
}

// رموز زخرفية على الحجر (أشكال بسيطة: عين، وشمس، وموج، وطائر، وزهرة)
function glyphTex(base, ink, cols, rows) {
  return canvasTex(256, 512, (g, w, h) => {
    const r = rng(31), cw = w / cols, ch = h / rows;
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < rows; y++) {
      const band = y % 4 === 3;
      if (band) { g.fillStyle = ['#1f7f8f', '#b5472a', '#d6a02c'][Math.floor(y / 4) % 3]; g.fillRect(0, y * ch + 2, w, ch - 4); }
      g.strokeStyle = g.fillStyle = band ? '#f6e6b8' : ink; g.lineWidth = 3;
      for (let x = 0; x < cols; x++) {
        const cx = (x + 0.5) * cw, cy = (y + 0.5) * ch, s = Math.min(cw, ch) * 0.34;
        g.beginPath();
        switch (Math.floor(r() * 6)) {
          case 0: g.ellipse(cx, cy, s, s * 0.5, 0, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, s * 0.25, 0, 7); g.fill(); break;
          case 1: g.arc(cx, cy, s * 0.7, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, s * 0.2, 0, 7); g.fill(); break;
          case 2: for (let q = -2; q <= 2; q++) g.lineTo(cx + q * s * 0.5, cy + (q % 2 ? s * 0.35 : -s * 0.35)); g.stroke(); break;
          case 3: g.moveTo(cx - s, cy + s * 0.4); g.quadraticCurveTo(cx, cy - s * 1.5, cx + s, cy - s * 0.2); g.lineTo(cx, cy + s * 0.5); g.fill(); break;
          case 4: g.moveTo(cx, cy + s); g.lineTo(cx, cy - s * 0.2); g.stroke(); g.beginPath(); g.arc(cx, cy - s * 0.3, s * 0.6, Math.PI, 0); g.fill(); break;
          default: g.rect(cx - s * 0.6, cy - s * 0.6, s * 1.2, s * 1.2); g.stroke();
        }
      }
    }
  });
}
export function nileMats() {
  const col = glyphTex('#d9b77e', 'rgba(96,58,22,.75)', 6, 12), wall = glyphTex('#cfa76a', 'rgba(96,58,22,.6)', 7, 12);
  return { a: L(0xd8b274), b: L(0xc79d5c), cap: L(0xf4e6c4), col: L(0xffffff, { map: col }), wall: L(0xffffff, { map: wall }), teal: L(0x1f7f8f), red: L(0xb5472a), gold: kinded(new THREE.MeshStandardMaterial({ color: 0xf0b73c, roughness: 0.34, metalness: 0.75, emissive: 0x3a2400 }), 'plain'), dark: L(0x2a1a0c) };
}
export function obelisk(b, x, z, h, m) {
  const g = new THREE.Group(), r = h * 0.075;
  box(g, r * 3, 1.4, r * 3, m.b, 0, 0.7, 0); box(g, r * 2.4, 1, r * 2.4, m.a, 0, 1.9, 0);
  mesh(g, new THREE.CylinderGeometry(r * 0.72, r * 1.05, h, 4), m.wall, 0, h / 2 + 2.4, 0, Math.PI / 4);
  mesh(g, new THREE.ConeGeometry(r * 0.72, r * 1.5, 4), m.gold, 0, h + 2.4 + r * 0.75, 0, Math.PI / 4);
  return put(b, g, x, z, 0);
}
// عمود بتاج على شكل زهرة متفتحة
export function lotus(b, x, z, h, r, m) {
  const g = new THREE.Group();
  cyl(g, r * 1.35, r * 1.45, 0.9, m.b, 0, 0.45, 0, 14); cyl(g, r * 0.88, r, h * 0.8, m.col, 0, h * 0.4 + 0.6, 0, 14);
  cyl(g, r * 0.98, r * 0.98, h * 0.03, m.red, 0, h * 0.8 + 0.5, 0, 14);
  cyl(g, r * 1.75, r * 0.86, h * 0.17, m.teal, 0, h * 0.9, 0, 14); cyl(g, r * 1.8, r * 1.75, h * 0.02, m.gold, 0, h * 0.993, 0, 14);
  box(g, r * 1.9, h * 0.06, r * 1.9, m.a, 0, h * 1.03, 0);
  return put(b, g, x, z, 0);
}
// بوابة معبد فوق الطريق: برجان مائلان وعتب وأعلام
export function pylon(b, x, z, rot, gap, m, h = 24) {
  const g = new THREE.Group(), w = 17;
  for (const s of [-1, 1]) {
    const c = s * (gap / 2 + w / 2), t = mesh(g, new THREE.CylinderGeometry(w * 0.6, w * 0.7071, h, 4, 1), m.wall, 0, h / 2, 0, Math.PI / 4);
    t.geometry.rotateY(Math.PI / 4); t.rotation.y = 0; t.scale.z = 0.5; t.position.x = c;
    box(g, w * 0.9, 1.6, 8, m.teal, c, h + 0.5, 0); box(g, w * 0.98, 0.8, 9, m.a, c, h + 1.6, 0);
    for (const o of [-4, 4]) { cyl(g, 0.16, 0.22, h + 9, b.m.pole, c + o, (h + 9) / 2, 6); const f = box(g, 0.12, 1.6, 4, o > 0 ? m.red : m.teal, c + o, h + 7.6, 8); f.rotation.x = 0.08; }
  }
  box(g, gap + 6, 4, 5, m.wall, 0, h * 0.7, 0); box(g, gap + 7, 1, 6.4, m.teal, 0, h * 0.7 + 2.5, 0);
  // قرص شمس بجناحين
  const sun = mesh(g, new THREE.SphereGeometry(2, 14, 10), m.gold, 0, h * 0.7 + 0.2, 2.8); sun.scale.z = 0.4;
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const f = box(g, 5.5 - k * 1.2, 0.55, 0.5, m.gold, s * (4.4 - k * 0.5), h * 0.7 + 0.9 - k * 0.7, 2.7); f.rotation.z = s * 0.1; }
  return put(b, g, x, z, rot);
}
// حارس حجري: جسد أسد رابض برأس مغطى
export function guardian(b, x, z, rot, s, m) {
  const g = new THREE.Group(), i = new THREE.Group(), v = (r) => new THREE.SphereGeometry(r, 14, 10);
  box(i, 6.4, 1.4, 15, m.b, 0, 0.7, 0);
  const body = mesh(i, new THREE.CapsuleGeometry(1.9, 6.5, 4, 12), m.a, 0, 3.5, -1); body.rotation.x = Math.PI / 2;
  for (const q of [-1, 1]) { mesh(i, v(1.9), m.a, q * 1.5, 3, -4.4).scale.set(0.8, 1, 1.35); box(i, 1.3, 1.3, 6, m.a, q * 1.4, 2.1, 5); mesh(i, v(0.85), m.a, q * 1.4, 2.1, 7.9); }
  mesh(i, v(2.1), m.a, 0, 4.7, 2.4).scale.set(0.95, 1.25, 0.9);
  const hood = mesh(i, new THREE.CylinderGeometry(1.2, 2.7, 4.2, 10), m.col, 0, 6.9, 2.4); hood.scale.z = 0.72;
  mesh(i, v(1.32), m.a, 0, 7.6, 3.2).scale.set(0.9, 1.12, 0.95); mesh(i, v(0.35), m.gold, 0, 9, 3.9);
  i.scale.setScalar(s); g.add(i);
  return put(b, g, x, z, rot, 5 * s);
}

// عرعر: طبقات خضراء كثيفة حول جذع مائل
function juniper(b, x, z, h, m) {
  const g = new THREE.Group(), v = b.v, lean = (v() - 0.5) * 0.12;
  cyl(g, h * 0.022, h * 0.045, h * 0.5, b.m.trunk, 0, h * 0.24, 0, 6);
  for (let k = 0; k < 5; k++) {
    const t = k / 4, r = h * (0.25 - t * 0.17) * (0.9 + v() * 0.25);
    const c = mesh(g, b.rocks[k % 4], m[k % m.length], (v() - 0.5) * r * 0.5 + lean * h * t, h * (0.27 + t * 0.62), (v() - 0.5) * r * 0.5, v() * 6); c.scale.set(r, r * 0.95, r);
  }
  return put(b, g, x, z, 0);
}
// شجرة مزهرة بأزهار تغطي أغصانها
function bloomTree(b, x, z, mats) {
  const g = new THREE.Group(), v = b.v, h = 6 + v() * 3;
  cyl(g, 0.22, 0.42, h * 0.6, b.m.trunk, 0, h * 0.3, 0, 6);
  for (let k = 0; k < 7; k++) {
    const a = k / 6 * Math.PI * 2, d = k === 6 ? 0 : h * 0.26, s = h * (k === 6 ? 0.3 : 0.2 + v() * 0.07);
    mesh(g, b.rocks[k % 4], mats[k % mats.length], Math.cos(a) * d, h * (k === 6 ? 0.86 : 0.7) + v() * 0.6, Math.sin(a) * d, v() * 6).scale.set(s, s * 0.72, s);
    if (k < 6 && k % 2) { const q = cyl(g, 0.07, 0.15, h * 0.42, b.m.trunk, Math.cos(a) * d * 0.5, h * 0.58, Math.sin(a) * d * 0.5, 5); q.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
  }
  return put(b, g, x, z, 0);
}
// بيت حجري عسيري: جدران مائلة وصفوف مرو أبيض ونوافذ ملونة
function stoneHouse(b, x, z, rot, m) {
  const g = new THREE.Group(), v = b.v, w = 9 + v() * 4, h = 10 + v() * 9, k = 0.86;
  const t = mesh(g, new THREE.CylinderGeometry(w * k * 0.7071, w * 0.7071, h, 4), m.stone[Math.floor(v() * m.stone.length)], 0, h / 2, 0); t.geometry.rotateY(Math.PI / 4);
  const at = (y) => w * (1 - (1 - k) * y / h);
  for (let y = 3; y < h - 0.6; y += 3.3) { const s = at(y) + 0.24; box(g, s, 0.42, s, m.white, 0, y, 0); }
  const s = at(h) + 0.5; box(g, s, 0.7, s, m.white, 0, h, 0);
  for (const a of [-1, 1]) for (const c of [-1, 1]) mesh(g, new THREE.ConeGeometry(0.7, 1.7, 4), m.white, a * (s / 2 - 0.6), h + 1.1, c * (s / 2 - 0.6), Math.PI / 4);
  for (let y = 4.7; y < h - 1.6; y += 3.3) for (let q = 0; q < 4; q++) {
    const a = q * Math.PI / 2, o = at(y) / 2, c = m.paint[Math.floor(v() * m.paint.length)];
    for (const u of [-w * 0.2, w * 0.2]) { box(g, 1.5, 1.9, 0.24, c, Math.sin(a) * o + Math.cos(a) * u, y, Math.cos(a) * o - Math.sin(a) * u, a); box(g, 0.85, 1.25, 0.3, b.m.glass, Math.sin(a) * o + Math.cos(a) * u, y, Math.cos(a) * o - Math.sin(a) * u, a); }
  }
  const d = at(1.3) / 2; box(g, 2, 2.6, 0.3, m.paint[0], 0, 1.3, d); box(g, 2.6, 0.4, 0.5, m.white, 0, 2.8, d);
  return put(b, g, x, z, rot, w * 0.6);
}
// خط معلّق بين نقطتين: أعمدة حيث لا يمر الطريق، وعربات أو قطار
function skyline(t, a, c, h, step, pole, car) {
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len, ry = Math.atan2(ux, uz), g = new THREE.Group();
  g.userData.h = true;
  const top = Math.max(...t.H) + h;
  for (let d = 0; d <= len; d += step) { const x = a[0] + ux * d, z = a[1] + uz * d; if (t.distToRoad(x, z) > LIMIT + 5) pole(g, x, z, top, ry, t.field.at(x, z)); }
  car(g, (d) => [a[0] + ux * d, a[1] + uz * d], top, ry, len);
  t.group.add(g);
}

// شجرة دم الأخوين: جذع قصير وأغصان متشعبة ومظلة مسطحة كثيفة
function dragonTree(b, x, z, h, m) {
  const g = new THREE.Group(), v = b.v, R = h * (0.52 + v() * 0.14);
  cyl(g, h * 0.05, h * 0.085, h * 0.5, m.bark, 0, h * 0.25, 0, 8);
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2 + v() * 0.3, d = R * (k % 3 ? 0.62 : 0.3), l = Math.hypot(d, h * 0.33), q = mesh(g, new THREE.CylinderGeometry(h * 0.014, h * 0.035, l, 5), m.bark, Math.cos(a) * d / 2, h * 0.645, Math.sin(a) * d / 2);
    q.rotation.set(Math.sin(a) * Math.atan2(d, h * 0.33), 0, -Math.cos(a) * Math.atan2(d, h * 0.33));
  }
  // قبة من وسائد خضراء متلاصقة، وبطنها أفتح
  const dome = mesh(g, new THREE.SphereGeometry(R, 18, 5, 0, Math.PI * 2, 0, Math.PI / 2), m.leaf[0], 0, h * 0.8, 0); dome.scale.y = 0.34;
  mesh(g, new THREE.CylinderGeometry(R, R * 0.55, h * 0.07, 18, 1, true), m.under, 0, h * 0.768, 0);
  for (let k = 0; k < 10; k++) { const a = k / 9 * Math.PI * 2, d = k === 9 ? 0 : R * 0.72, s = R * (0.27 + v() * 0.07); mesh(g, b.rocks[k % 4], m.leaf[k % 2], Math.cos(a) * d, h * 0.8 + (k === 9 ? R * 0.26 : R * 0.1), Math.sin(a) * d, v() * 6).scale.set(s, s * 0.5, s); }
  return put(b, g, x, z, 0);
}
// وردة الصحراء: جذع منتفخ كالقارورة وأزهار وردية
function bottleTree(b, x, z, h, m) {
  const g = new THREE.Group(), v = b.v;
  cyl(g, h * 0.12, h * 0.24, h * 0.4, m.fat, 0, h * 0.2, 0, 10); cyl(g, h * 0.05, h * 0.12, h * 0.22, m.fat, 0, h * 0.5, 0, 8);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2, d = h * 0.2, q = cyl(g, h * 0.02, h * 0.045, h * 0.4, m.fat, Math.cos(a) * d * 0.5, h * 0.73, Math.sin(a) * d * 0.5, 5); q.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    const s = h * (0.09 + v() * 0.04); mesh(g, b.rocks[k % 4], k % 3 === 2 ? m.leaf[1] : m.pink, Math.cos(a) * d, h * 0.93, Math.sin(a) * d).scale.set(s, s * 0.8, s);
  }
  return put(b, g, x, z, 0);
}

function snowPine(b, x, z, h, m) {
  const g = new THREE.Group();
  cyl(g, h * 0.03, h * 0.045, h * 0.3, b.m.trunk, 0, h * 0.15, 0, 6);
  for (let k = 0; k < 4; k++) {
    const r = h * (0.25 - k * 0.05), y = h * (0.3 + k * 0.19), q = b.v() * 6;
    mesh(g, new THREE.ConeGeometry(r, h * 0.3, 9), m.pine, 0, y, 0, q); mesh(g, new THREE.ConeGeometry(r * 0.8, h * 0.23, 9), m.snow, 0, y + h * 0.047, 0, q);
  }
  return put(b, g, x, z, 0);
}
// رجل ثلج بغترة وعقال
function snowman(b, x, z, rot, m) {
  const g = new THREE.Group(), v = (r, seg = 14) => new THREE.SphereGeometry(r, seg, 10);
  mesh(g, v(1.5), m.snow, 0, 1.2, 0); mesh(g, v(1.05), m.snow, 0, 3, 0); mesh(g, v(0.75), m.snow, 0, 4.4, 0);
  const n = mesh(g, new THREE.ConeGeometry(0.14, 0.9, 8), m.carrot, 0, 4.4, 1); n.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { mesh(g, v(0.1, 6), b.m.dark, s * 0.26, 4.6, 0.68); const a = cyl(g, 0.05, 0.08, 1.9, b.m.pole, s * 1.6, 3.4, 0, 5); a.rotation.z = -s * 1.1; }
  for (let k = 0; k < 3; k++) mesh(g, v(0.11, 6), b.m.dark, 0, 2.6 + k * 0.4, 1.03 - Math.abs(k - 1) * 0.06);
  mesh(g, new THREE.SphereGeometry(0.86, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), b.m.rug, 0, 4.46, -0.06);
  const c = mesh(g, new THREE.CylinderGeometry(0.72, 1.1, 1.5, 12, 1, true, Math.PI * 0.5, Math.PI), m.cloth, 0, 3.9, -0.1); c.scale.z = 0.8;
  for (const y of [4.86, 5.02]) { const r = mesh(g, new THREE.TorusGeometry(0.72, 0.09, 6, 18), b.m.dark, 0, y, -0.06); r.rotation.x = Math.PI / 2; }
  return put(b, g, x, z, rot);
}
function campfire(t, x, z) {
  const g = new THREE.Group(), b = t.b;
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, l = cyl(g, 0.16, 0.2, 2.2, b.m.trunk, Math.cos(a) * 0.5, 0.6, Math.sin(a) * 0.5, 6); l.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); }
  for (const [r, h, c] of [[0.8, 2.6, 0xff7a1a], [0.45, 1.8, 0xffd24a]]) mesh(g, new THREE.ConeGeometry(r, h, 7), t.fire[c] || (t.fire[c] = glow(c, 2)), 0, h / 2 + 0.2, 0);
  put(b, g, x, z, 0); b.lamps.push({ x, y: 2, z });
}

const facet = (g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
// برج مضاء: كتلة بنوافذ متوهجة وحواف نيون
export function cityTower(b, x, z, h, w, m, k) {
  const g = new THREE.Group(), c = m.glow[k % m.glow.length], body = m.body[k % m.body.length], kind = k % 4;
  if (kind === 0) { box(g, w, h, w, body, 0, h / 2, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) box(g, 0.5, h, 0.5, c, s * w / 2, h / 2, q * w / 2); box(g, w + 1, 0.6, w + 1, c, 0, h, 0); }
  else if (kind === 1) for (let i = 0, y = 0; i < 4; i++) { const s = w * (1.1 - i * 0.22), hh = h * [0.4, 0.27, 0.2, 0.13][i]; box(g, s, hh, s, body, 0, y + hh / 2, 0, i * 0.2); y += hh; box(g, s + 0.5, 0.6, s + 0.5, c, 0, y, 0, i * 0.2); }
  else if (kind === 2) { mesh(g, facet(new THREE.CylinderGeometry(w * 0.42, w * 0.6, h, 10)), body, 0, h / 2, 0); for (const f of [0.35, 0.7, 1]) { const r = mesh(g, new THREE.TorusGeometry(w * (0.6 - 0.18 * f) + 0.3, 0.35, 6, 24), c, 0, h * f, 0); r.rotation.x = Math.PI / 2; } cyl(g, 0.15, 0.4, h * 0.25, c, 0, h * 1.12, 0, 6); }
  else { box(g, w * 0.7, h, w, body, 0, h / 2, 0); box(g, w * 0.7, h * 0.82, w, body, w * 0.9, h * 0.41, 0); box(g, w * 0.75, 2, w * 0.5, c, w * 0.45, h * 0.6, 0); box(g, 0.5, h, 0.5, c, -w * 0.35, h / 2, w / 2); box(g, 0.5, h * 0.82, 0.5, c, w * 1.25, h * 0.41, w / 2); }
  return put(b, g, x, z, b.v() * 6);
}
export function cityMats() {
  return { glow: [glow(0x24e0e8, 1.5), glow(0xff3fa4, 1.5), glow(0xffb03a, 1.4), glow(0x8a5cff, 1.6)], body: [0x2b3050, 0x352a4e, 0x24384c].map((c) => kinded(L(c), 'city')), white: L(0xdfe4ff), dark: L(0x232640) };
}
export const billboard = (g, x, y, z, ry, w, text, bg, edge) => {
  mesh(g, new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: textTexture(text, { bg, border: edge, color: '#ffffff' }), side: THREE.DoubleSide }), x, y, z, ry);
};

// ---------- ديكور كل مكان ----------
export const PLACES = {
  // المدينة الوردية: سيق ضيق وواجهات منحوتة وخيام
  petra(t) {
    const b = t.b, r = b.r, rocks = [rock(0xc67c70), rock(0xae6058), rock(0xd89c8c)];
    const m = { rock: rocks[0], a: L(0xeab09c), b: L(0xcf8a7a), dark: L(0x24100c) };
    const cm = rock(0xbe7266, { side: THREE.DoubleSide });
    // السيق: جرفان متقابلان على طول المنعطفات
    for (const [i0, i1] of [[70, 142], [376, 436]]) { cliff(t, i0, i1, 1, 34, cm, i0); cliff(t, i0, i1, -1, 38, cm, i0 + 3); }
    // صخرة عالقة فوق السيق
    for (const i of [100, 404]) { const p = t.points[i], k = mesh(t.group, b.rocks[1], rocks[1], p.x, 27, p.z, along(t, i)); k.scale.set(LIMIT + 12, 5, 8); }
    // الخزنة الكبرى عند مخرج السيق، وقبور منحوتة حول الطريق
    t.occ = [];
    for (const [i, s, big] of [[154, 1, 1], [262, 1, 1], [446, -1, 1], [30, 1, 0], [215, -1, 0], [310, 1, 0], [345, 1, 0], [500, 1, 0], [535, 1, 0], [560, -1, 0], [52, -1, 0], [470, 1, 0]]) {
      for (const side of [s, -s]) {
        const p = beside(t, i, side * (LIMIT + 14)), q = beside(t, i, side * (LIMIT + 30));
        if (t.distToRoad(p[0], p[1]) < LIMIT + 11 || t.distToRoad(q[0], q[1]) < LIMIT + 18 || t.occ.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < o[2] + 20)) continue;
        tomb(b, p[0], p[1], face(t, p), m, big); t.occ.push([p[0], p[1], big ? 26 : 20]); break;
      }
    }
    many(t, 34, LIMIT + 42, LIMIT + 125, 16, (x, z, p, k) => b.mesa(x, z, 14 + r() * 18, 34 + r() * 46, rocks[k % 3]));
    many(t, 46, LIMIT + 4, LIMIT + 38, 2, (x, z, p, k) => b.rock(x, z, 1.4 + r() * 3.4, rocks[k % 3]));
    many(t, 9, LIMIT + 8, LIMIT + 28, 6, (x, z) => b.tent(x, z));
    many(t, 10, LIMIT + 5, LIMIT + 26, 4, (x, z) => b.camel(x, z));
    many(t, 24, LIMIT + 4, LIMIT + 40, 3, (x, z) => b.acacia(x, z));
    // بقايا طريق الأعمدة
    for (let i = 575; i < 625; i += 6) for (const s of [-1, 1]) { const p = beside(t, i, s * (LIMIT + 11)), h = 4 + r() * 8, g = new THREE.Group(); cyl(g, 0.9, 1, h, m.a, 0, h / 2, 0, 12); box(g, 2.8, 0.8, 2.8, m.b, 0, 0.4, 0); put(b, g, p[0], p[1], 0); }
    t.edgeLanterns(22, 5);
  },

  nile(t) {
    const b = t.b, r = b.r, m = nileMats();
    t.occ = [];
    // أهرامات كبيرة خلف الطريق وأصغر منها قربه
    many(t, 4, 112, 150, 78, (x, z) => pyramid(b, x, z, 118 + r() * 34, m, 0.2));
    many(t, 6, 70, 125, 42, (x, z) => pyramid(b, x, z, 48 + r() * 18, m, 0.2));
    // بركة من النيل داخل الحلبة وعليها المراكب
    let ox = 0, oz = 0, od = 0;
    for (let x = -200; x <= 200; x += 16) for (let z = -140; z <= 220; z += 16) { const d = t.distToRoad(x, z); if (d > od && t.points.some((p) => p.z > z + 20) && t.points.some((p) => p.z < z - 20) && t.points.some((p) => p.x > x + 20) && t.points.some((p) => p.x < x - 20)) { od = d; ox = x; oz = z; } }
    const R = Math.min(44, od - LIMIT - 10);
    if (R > 12) {
      t.field.flatten(ox, oz, R + 8); t.occ.push([ox, oz, R + 8]);
      const w = mesh(t.group, new THREE.CircleGeometry(R, 40), waterMat(0x1f8fa0), ox, 0.05, oz); w.rotation.x = -Math.PI / 2;
      const s = mesh(t.group, new THREE.RingGeometry(R, R + 6, 40), L(0x8fb04a), ox, 0.04, oz); s.rotation.x = -Math.PI / 2;
      for (let k = 0; k < 3; k++) { const a = k * 2.1; b.dhow(ox + Math.cos(a) * R * 0.5, oz + Math.sin(a) * R * 0.5, r() * 6); }
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; b.palm(ox + Math.cos(a) * (R + 4), oz + Math.sin(a) * (R + 4), 8 + r() * 5); }
    }
    // بوابات المعابد فوق الطريق
    for (const i of [92, 300, 480]) { const p = t.points[i]; pylon(b, p.x, p.z, along(t, i), LIMIT * 2 + 7, m); }
    // صفوف الأعمدة والحراس على جانبي الطريق
    for (const [i0, i1] of [[106, 138], [306, 352], [492, 524]]) for (let i = i0; i <= i1; i += 5) for (const s of [-1, 1]) { const p = beside(t, i, s * (LIMIT + 7)); if (t.distToRoad(p[0], p[1]) > LIMIT + 4) lotus(b, p[0], p[1], 15, 1.5, m); }
    for (const i of [30, 40, 50, 60, 540, 550, 560, 570]) for (const s of [-1, 1]) { const p = beside(t, i, s * (LIMIT + 9)); if (t.distToRoad(p[0], p[1]) > LIMIT + 6) guardian(b, p[0], p[1], face(t, p), 0.85, m); }
    for (const i of [84, 292, 472]) for (const s of [-1, 1]) { const p = beside(t, i, s * (LIMIT + 7)); if (t.distToRoad(p[0], p[1]) > LIMIT + 4) obelisk(b, p[0], p[1], 22, m); }
    const g0 = spot(t, LIMIT + 32, LIMIT + 50, 20); if (g0) guardian(b, g0[0], g0[1], face(t, g0), 3.4, m);
    many(t, 60, LIMIT + 4, LIMIT + 34, 2, (x, z) => b.palm(x, z, 8 + r() * 6));
    many(t, 14, LIMIT + 14, LIMIT + 55, 9, (x, z, p) => b.house(x, z, { mat: r() > 0.5 ? m.a : m.b, dome: r() > 0.7, rot: face(t, p) }));
    many(t, 10, LIMIT + 6, LIMIT + 26, 4, (x, z) => b.camel(x, z));
    many(t, 30, LIMIT + 3, LIMIT + 45, 2, (x, z) => b.rock(x, z, 1 + r() * 2.4));
    t.edgeLanterns(28, 5);
  },

  asir(t) {
    const b = t.b, r = b.r, leaf = (c) => kinded(L(c), 'leaf');
    const green = [leaf(0x3f6b34), leaf(0x4f7d3c), leaf(0x35603a)], purple = [leaf(0x8a63c8), leaf(0xa57ad8), leaf(0x7650b0)], grey = [rock(0x76786f), rock(0x646a60), rock(0x868478)];
    const m = { stone: [L(0x8d8272), L(0x7d776c), L(0x9a8b76)], white: L(0xf2efe6), paint: [0x2f7fc0, 0xe0a52a, 0x2f9a6a, 0xc8402f].map((c) => L(c)) };
    t.occ = [];
    many(t, 24, LIMIT + 42, LIMIT + 130, 18, (x, z, p, k) => b.mesa(x, z, 16 + r() * 20, 30 + r() * 50, grey[k % 3]));
    // قرية حجرية عند كل منعطف
    many(t, 30, LIMIT + 10, LIMIT + 44, 8.5, (x, z, p) => stoneHouse(b, x, z, face(t, p), m));
    many(t, 34, LIMIT + 4, LIMIT + 22, 3.5, (x, z) => bloomTree(b, x, z, purple));
    many(t, 150, LIMIT + 4, LIMIT + 75, 2.4, (x, z) => juniper(b, x, z, 7 + r() * 8, green));
    many(t, 34, LIMIT + 3, LIMIT + 40, 2, (x, z, p, k) => b.rock(x, z, 1.2 + r() * 3, grey[k % 3]));
    // زهور برية بألوان متفرقة
    const n = 420, fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 0), L(0xffffff), n), m4 = new THREE.Matrix4(), c = new THREE.Color(), rr = rng(77), cols = [0xffd84a, 0xffffff, 0xd070e0, 0xff7a9a];
    let k = 0;
    for (let q = 0; q < n; q++) { const s = t.scatterSpot(rr); if (!s) continue; const z = 0.7 + rr() * 0.9; m4.makeScale(z, z, z).setPosition(s[0], 0.35, s[1]); fl.setMatrixAt(k, m4); fl.setColorAt(k++, c.set(cols[Math.floor(rr() * 4)])); }
    fl.count = k; fl.userData.keep = fl.userData.noShadow = true; t.group.add(fl);
    // عربات معلّقة فوق الوادي
    const steel = L(0x5a6068), red = L(0xc8402f), yel = L(0xf0b83a);
    skyline(t, [-300, 250], [290, -40], 20, 84, (g, x, z, top, ry, gy) => { cyl(g, 0.6, 1.1, top - gy + 3, steel, x, (top + gy) / 2, z, 8); box(g, 7, 0.6, 0.8, steel, x, top + 1, z, ry); },
      (g, at, top, ry, len) => {
        const [x, z] = at(len / 2);
        for (const s of [-3, 3]) { const w = box(g, 0.14, 0.14, len, steel, x + Math.cos(ry) * s, top + 1.4, z - Math.sin(ry) * s, ry); w.userData.noShadow = true; }
        for (let d = 30, q = 0; d < len - 20; d += 58, q++) { const s = q % 2 ? 3 : -3, [cx, cz] = at(d), px = cx + Math.cos(ry) * s, pz = cz - Math.sin(ry) * s; cyl(g, 0.08, 0.08, 3, steel, px, top - 0.2, pz, 5); box(g, 2.4, 2.4, 3.2, q % 3 ? red : yel, px, top - 2.8, pz, ry); box(g, 2.5, 1, 2.6, b.m.glass, px, top - 2.4, pz, ry); }
      });
    air(t, { n: 130, color: 0xeaf4f2, size: 0.12, fall: 0.35, wind: 1.6, alpha: 0.35 });
    t.edgeLanterns(30, 5);
  },

  socotra(t) {
    const b = t.b, r = b.r, leaf = (c, o) => kinded(L(c, o), 'leaf');
    const m = { bark: L(0x8a7a68), leaf: [leaf(0x4c7a34), leaf(0x5f8f3c)], under: leaf(0x7a8a4a, { side: THREE.DoubleSide }), fat: L(0xb09a86), pink: leaf(0xf07aa8) }, pale = [rock(0xc9bfae), rock(0xb5a998), rock(0xd8cfbe)];
    t.occ = [];
    many(t, 64, LIMIT + 6, LIMIT + 48, 6, (x, z) => dragonTree(b, x, z, 8 + r() * 7, m));
    many(t, 26, LIMIT + 4, LIMIT + 24, 3, (x, z) => bottleTree(b, x, z, 4 + r() * 3.5, m));
    many(t, 13, LIMIT + 38, LIMIT + 74, 16, (x, z, p, k) => b.mesa(x, z, 12 + r() * 12, 24 + r() * 44, pale[k % 3]));
    many(t, 44, LIMIT + 3, LIMIT + 50, 2, (x, z, p, k) => b.rock(x, z, 1.2 + r() * 3.4, pale[k % 3]));
    many(t, 18, LIMIT + 4, LIMIT + 30, 3, (x, z) => b.palm(x, z, 7 + r() * 5));
    many(t, 8, LIMIT + 8, LIMIT + 26, 5, (x, z) => b.umbrella(x, z));
    for (let k = 0; k < 12; k++) { const p = t.place(LIMIT + 105, LIMIT + 190); if (p) b.dhow(p[0], p[1], r() * 6); }
    // قمم جرانيتية بعيدة وسط البحر
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + r() * 0.4, d = 520 + r() * 160; b.mesa(Math.cos(a) * d, Math.sin(a) * d, 50 + r() * 50, 70 + r() * 110, pale[k % 3]); }
    // أقواس صخرية فوق الطريق
    for (const i of [120, 325]) { const p = t.points[i], a = mesh(t.group, new THREE.TorusGeometry(LIMIT + 4, 4.6, 7, 20, Math.PI), pale[1], p.x, 0, p.z, along(t, i)); a.scale.y = 0.85; }
    t.edgeLanterns(30, 5);
  },

  snow(t) {
    const b = t.b, r = b.r, grey = [rock(0x7a6a64), rock(0x6a5f60), rock(0x8a7a70)];
    const m = { snow: L(0xf6faff), pine: kinded(L(0x2f5a48), 'leaf'), carrot: L(0xf0782a), cloth: L(0xf6f2ee, { side: THREE.DoubleSide }) }, icy = kinded(L(0xeaf4f4, { map: b.m.leaf.map, alphaTest: 0.35, side: THREE.DoubleSide }), 'leaf');
    t.occ = []; t.fire = {};
    // بحيرة متجمدة في أوسع مكان
    let ox = 0, oz = 0, od = 0;
    for (let x = -170; x <= 170; x += 14) for (let z = -110; z <= 190; z += 14) { const d = t.distToRoad(x, z); if (d > od && d < 110) { od = d; ox = x; oz = z; } }
    const R = Math.min(40, od - LIMIT - 8);
    if (R > 10) {
      t.field.flatten(ox, oz, R + 8); t.occ.push([ox, oz, R + 5]);
      const w = mesh(t.group, new THREE.CircleGeometry(R, 40), kinded(new THREE.MeshStandardMaterial({ color: 0xa8d0e6, roughness: 0.12, metalness: 0.1 }), 'plain'), ox, 0.07, oz); w.rotation.x = -Math.PI / 2;
      for (let k = 0; k < 5; k++) { const a = k * 1.3; snowPine(b, ox + Math.cos(a) * (R + 5), oz + Math.sin(a) * (R + 5), 9 + r() * 5, m); }
    }
    many(t, 26, LIMIT + 40, LIMIT + 130, 18, (x, z, p, k) => {
      const rad = 15 + r() * 22, h = 34 + r() * 60, g = b.mesa(x, z, rad, h, grey[k % 3]);
      for (const [o, s] of [[0, 0.76], [0.3, 0.52]]) { const c = mesh(g, b.rocks[k % 4], m.snow, o * rad, h * 0.99, o * rad * 0.6, k); c.scale.set(rad * s, h * 0.09 + 2, rad * s); }
    });
    many(t, 110, LIMIT + 4, LIMIT + 62, 2.8, (x, z) => snowPine(b, x, z, 8 + r() * 8, m));
    many(t, 22, LIMIT + 4, LIMIT + 26, 3, (x, z) => b.palm(x, z, 7 + r() * 4, icy));
    many(t, 44, LIMIT + 3, LIMIT + 42, 2.4, (x, z, p, k) => { const s = 1.4 + r() * 3; b.rock(x, z, s, grey[k % 3]); const c = b.rock(x, z, s * 0.9, m.snow); c.position.y += s * 0.42; c.scale.y *= 0.62; });
    many(t, 9, LIMIT + 9, LIMIT + 24, 7, (x, z) => { b.tent(x, z); campfire(t, x + 6.5, z + 1); });
    many(t, 13, LIMIT + 4, LIMIT + 11, 3, (x, z, p) => snowman(b, x, z, face(t, p), m));
    many(t, 14, LIMIT + 13, LIMIT + 40, 9, (x, z, p) => { const h = 6 + r() * 3, g = b.house(x, z, { w: 11, d: 10, h, dome: false, mat: grey[2], rot: face(t, p) }); box(g, 11.9, 1, 10.9, m.snow, 0, h + 0.6, 0); });
    many(t, 7, LIMIT + 6, LIMIT + 24, 4, (x, z) => b.camel(x, z));
    air(t, { n: 620, size: 0.17, fall: 5.5, wind: 2.4 });
    t.edgeLanterns(20, 5);
  },

  neon(t) {
    const b = t.b, r = b.r, m = cityMats(), [cy, pk, am, vi] = m.glow;
    t.occ = [];
    // خطوط ضوء على الجدارين وحافتي الطريق
    t.ribbon(LIMIT + 0.95, LIMIT + 1.5, 1.86, cy); t.ribbon(-LIMIT - 1.5, -LIMIT - 0.95, 1.86, pk);
    t.ribbon(13.6, 14, 0.2, pk); t.ribbon(-14, -13.6, 0.2, cy);
    // نفق من حلقات الضوء، وحلقات متفرقة
    const ring = (i, c, R) => { const p = t.points[i % t.N], k = mesh(t.group, new THREE.TorusGeometry(R, 0.42, 8, 40), c, p.x, 6, p.z, along(t, i)); k.userData.noShadow = true; k.userData.r = 1; };
    for (let i = 395, q = 0; i <= 443; i += 4, q++) ring(i, m.glow[q % 4], LIMIT + 5);
    for (const i of [100, 210, 290, 520]) ring(i, i % 20 ? pk : cy, LIMIT + 6);
    // أبراج: قريبة على الطريق وشاهقة خلفها وأفق المدينة
    many(t, 46, LIMIT + 17, LIMIT + 55, 12, (x, z, p, k) => cityTower(b, x, z, 26 + r() * 50, 11 + r() * 6, m, k));
    many(t, 34, LIMIT + 58, LIMIT + 150, 17, (x, z, p, k) => cityTower(b, x, z, 80 + r() * 110, 17 + r() * 10, m, k + 1));
    for (let k = 0; k < 44; k++) { const a = k / 44 * 6.283 + r() * 0.1, d = 500 + r() * 200; cityTower(b, Math.cos(a) * d, Math.sin(a) * d, 70 + r() * 170, 24 + r() * 16, m, k); }
    b.spire(-420, 330, m.body[2]); b.sailTower(430, 260, m.body[0]);
    many(t, 40, LIMIT + 4, LIMIT + 12, 3, (x, z) => b.palm(x, z, 8 + r() * 4));
    // لوحات مضيئة بجانب الطريق
    const ads = [['رالي الرمال', '#2a1a6a', '#24e0e8'], ['المستقبل هنا', '#6a1048', '#ffb03a'], ['انطلق!', '#0e4a5a', '#ff3fa4'], ['السوق الرقمي', '#3a1a5a', '#24e0e8'], ['قهوة الفضاء ☕', '#5a2a10', '#ffd24a']];
    [20, 140, 255, 350, 470, 560].forEach((i, q) => {
      const p = beside(t, i, (q % 2 ? -1 : 1) * (LIMIT + 9)), g = new THREE.Group(), a = ads[q % ads.length];
      if (t.distToRoad(p[0], p[1]) < LIMIT + 6) return;
      for (const s of [-7, 7]) cyl(g, 0.35, 0.45, 12, m.dark, s, 6, 0, 8);
      box(g, 21, 5.8, 0.6, m.dark, 0, 13, -0.4); billboard(g, 0, 13, 0, 0, 20, a[0], a[1], a[2]); box(g, 21, 0.3, 0.8, q % 2 ? pk : cy, 0, 16, -0.3);
      put(b, g, p[0], p[1], face(t, p) + (q % 2 ? 0.5 : -0.5));
    });
    // قطار معلّق يعبر المدينة
    skyline(t, [-420, 60], [420, -10], 22, 46, (g, x, z, top, ry, gy) => { cyl(g, 1.2, 1.6, top - gy, m.white, x, (top + gy) / 2, z, 10); box(g, 9, 1.4, 2.4, m.white, x, top - 0.4, z, ry); },
      (g, at, top, ry, len) => {
        const [x, z] = at(len / 2); box(g, 3, 1.4, len, m.dark, x, top + 0.8, z, ry);
        for (const s of [-1.7, 1.7]) box(g, 0.25, 0.4, len, cy, x + Math.cos(ry) * s, top + 1, z - Math.sin(ry) * s, ry);
        for (let q = 0; q < 6; q++) { const [cx, cz] = at(len * 0.5 - 30 + q * 11.4); box(g, 3.6, 3.6, 10.8, m.white, cx, top + 3.6, cz, ry); box(g, 3.75, 1.3, 9.6, am, cx, top + 4.1, cz, ry); box(g, 3.75, 0.25, 10.8, vi, cx, top + 2.4, cz, ry); }
      });
    // مسجد أبيض مضاء
    const s0 = spot(t, LIMIT + 34, LIMIT + 60, 26); if (s0) b.mosque(s0[0], s0[1], face(t, s0));
    air(t, { n: 140, color: 0x9ad8ff, size: 0.13, fall: -0.7, wind: 0.6, alpha: 0.7, add: true });
    t.edgeLanterns(18, 6);
    for (const [i, c] of [[0, 0x8ab8ff], [170, 0xff70c0], [330, 0x60e8ff], [480, 0xff90d0]]) { const p = t.points[i], l = new THREE.PointLight(c, 900, 130, 1.6); l.position.set(p.x, 13, p.z); t.group.add(l); }
  },
};

export { glow, L, rock, mesh, box, cyl, put, spot, many, face, beside, along, air };
