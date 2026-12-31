// الممرات السرية: طريق ضيق خلف باب خشبي في جدار الحلبة، أقصر لكنه أصعب
import * as THREE from '../lib/three.module.min.js';
import { canvasTex, rng } from './scenery.js';
import { kinded } from './gfx.js';

export const CUT_W = 6.5; // نصف عرض الممر
// بداية الممر ونهايته على المسار (من ٦٠٠ نقطة)، وجهة كل طرف
const CUTS = {
  desert: [231, 361, 1, 1], souq: [376, 516, 1, 1], coast: [221, 316, 1, 1], canyon: [86, 186, -1, -1], night: [446, 556, 1, 1], hajar: [126, 226, 1, 1],
  petra: [216, 311, 1, 1], nile: [161, 231, -1, -1], asir: [396, 486, 1, 1], socotra: [171, 266, 1, 1], snow: [121, 206, -1, -1], neon: [241, 316, 1, 1],
  shibam: [391, 476, 1, 1], marsh: [66, 141, 1, 1], blue: [286, 376, 1, 1],
};
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ang = (d) => Math.atan2(Math.sin(d), Math.cos(d));

export class Cut {
  constructor(track, limit) {
    const c = CUTS[track.course.id]; if (!c) return;
    const [i0, i1, s0, s1] = c, P = track.points, T = track.tangents, R = track.rights;
    this.t = track; this.L = limit; this.open = true; this.i0 = i0; this.i1 = i1;
    const A = P[i0].clone().addScaledVector(R[i0], s0 * 12), B = P[i1].clone().addScaledVector(R[i1], s1 * 12), h = A.distanceTo(B) * 0.36;
    const cv = new THREE.CubicBezierCurve3(A, A.clone().addScaledVector(T[i0], h * 0.75).addScaledVector(R[i0], s0 * h * 0.65), B.clone().addScaledVector(T[i1], -h * 0.75).addScaledVector(R[i1], s1 * h * 0.65), B);
    this.len = cv.getLength(); const n = this.n = Math.ceil(this.len / 2.5);
    this.p = []; this.tan = []; this.side = [];
    for (let q = 0; q <= n; q++) { const p = cv.getPointAt(q / n), t = cv.getTangentAt(q / n).setY(0).normalize(); this.p.push(p); this.tan.push(t); this.side.push(new THREE.Vector3(-t.z, 0, t.x)); }
    // أين يعبر الممر جدار الطريق
    const road = this.p.map((p) => { const a = track.nearest(p, -1); return { i: a.i, lat: a.lat, d: a.dist }; });
    this.a = road.findIndex((r) => r.d > limit + 1); this.b = n - [...road].reverse().findIndex((r) => r.d > limit + 1);
    this.ia = road[this.a].i; this.ib = road[this.b].i; this.sa = s0; this.sb = s1;
    this.ha = track.H[this.ia]; this.hb = track.H[this.ib];
    // عوائق متبادلة: لا بد من التعرّج بينها
    this.rocks = [];
    for (let q = this.a + 15, s = 1; q < this.b - 11; q += 14, s = -s) { const p = this.p[q], r = this.side[q], l = s * 3.6; this.rocks.push({ x: p.x + r.x * l, z: p.z + r.z * l, r: 1.35 }); }
    this.coins = [];
    for (let q = this.a + 8, s = -1; q < this.b - 4; q += 7, s = -s) { const p = this.p[q], r = this.side[q], l = this.coins.length % 2 ? s * 1.5 : 0; this.coins.push([p.x + r.x * l, p.z + r.z * l]); }
    this.doorT = [0, 0];
  }
  get ok() { return !!this.p; }
  // المدخلان أوسع من الممر حتى يسهل الدخول بسرعة
  w(q) { return CUT_W + 2.6 * Math.max(0, 1 - Math.min(Math.abs(q - this.a), Math.abs(q - this.b)) / 7); }
  // ارتفاع أرض الممر عند خطوة منه
  h(q) { return this.ha + (this.hb - this.ha) * sm(this.a, this.b, q); }
  // أقرب نقطة: q الخطوة، lat البعد الجانبي، d المسافة
  near(x, z, hint = -1) {
    let b = 0, bd = Infinity; const lo = hint < 0 ? 0 : Math.max(0, hint - 8), hi = hint < 0 ? this.n : Math.min(this.n, hint + 8);
    for (let q = lo; q <= hi; q++) { const p = this.p[q], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = q; } }
    const p = this.p[b], r = this.side[b];
    return { q: b, lat: (x - p.x) * r.x + (z - p.z) * r.z, d: Math.sqrt(bd) };
  }
  inside(x, z) { if (!this.ok) return false; const e = this.near(x, z); return e.d < this.w(e.q) + 1; }

  // حدود الممر لسيارة داخله. يرجع null إذا عادت إلى الطريق
  bound(k) {
    const t = this.t, e = this.near(k.pos.x, k.pos.z, k.cutJ), r = this.side[e.q]; k.cutJ = e.q;
    const first = e.q < (this.a + this.b) / 2, rd = t.nearest(k.pos, first ? this.ia : this.ib);
    if (Math.abs(rd.lat) < this.L - 0.6 && (e.q <= this.a + 5 || e.q >= this.b - 5)) { k.cutJ = -1; return null; }
    let wall = false; const lim = this.w(e.q) - 1.2;
    if (Math.abs(e.lat) > lim) {
      const over = e.lat - Math.sign(e.lat) * lim, sg = Math.sign(e.lat); k.pos.x -= r.x * over; k.pos.z -= r.z * over; wall = true;
      const into = (Math.sin(k.heading) * r.x + Math.cos(k.heading) * r.z) * sg;
      if (into > 0) { const tn = this.tan[e.q]; let d = ang(Math.atan2(tn.x, tn.z) - k.heading); if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; k.heading += d * Math.min(1, 0.1 + into * 0.5); k.wallV = into * Math.abs(k.speed); }
    }
    for (const o of this.rocks) {
      const dx = k.pos.x - o.x, dz = k.pos.z - o.z, d = Math.hypot(dx, dz), m = o.r + 1.3;
      if (d < m && d > 1e-3 && k.y < 1.6) { k.pos.x = o.x + dx / d * m; k.pos.z = o.z + dz / d * m; const v = -(Math.sin(k.heading) * dx + Math.cos(k.heading) * dz) / d; if (v > 0) { k.wallV = v * Math.abs(k.speed); k.speed *= 1 - v * 0.55; k.heading += ang(Math.atan2(dx, dz) - k.heading) * 0.12; } wall = true; }
    }
    const u = (e.q - this.a) / (this.b - this.a);
    return { i: Math.round(this.ia + (this.ib - this.ia) * Math.max(0, Math.min(1, u))) % t.N, wall };
  }
  // هل تدخل السيارة من الفتحة؟
  enter(k) {
    if (!this.ok || !this.open) return false;
    const e = this.near(k.pos.x, k.pos.z);
    if (Math.abs(e.lat) > this.w(e.q) - 0.6 || e.d > this.w(e.q) || e.q < this.a - 4 || e.q > this.b + 4) return false;
    k.cutJ = e.q; return true;
  }
  // نقطة يقود نحوها من هو داخل الممر، متفادياً العوائق
  guide(k, look = 7) {
    const f = Math.sin(k.heading) * this.tan[k.cutJ].x + Math.cos(k.heading) * this.tan[k.cutJ].z > -0.4 ? 1 : -1, q = Math.max(0, Math.min(this.n, k.cutJ + look * f)), p = this.p[q], r = this.side[q]; let l = 0;
    for (const o of this.rocks) { const e = (o.x - p.x) * r.x + (o.z - p.z) * r.z, a = Math.abs((o.x - p.x) * this.tan[q].x + (o.z - p.z) * this.tan[q].z); if (a < 9) l = -Math.sign(e) * 2.6; }
    return { x: p.x + r.x * l, z: p.z + r.z * l };
  }

  // هل يقع مقطع الجدار (النقطة i في الجهة s) عند الفتحة؟
  gap(x, z) { const e = this.near(x, z); return e.d < this.w(e.q) + 0.7 && e.q > this.a - 9 && e.q < this.b + 9; }

  build(g, gapEnds) {
    if (!this.ok) return;
    const t = this.t, th = t.theme, { a, b } = this, W = CUT_W, at = (x, z) => t.field.at(x, z);
    // أرض الممر: تراب ممهّد بآثار عجلات
    const dirt = canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#' + new THREE.Color(th.ground.base).lerp(new THREE.Color(0x5a4028), 0.42).getHexString(); c.fillRect(0, 0, w, h);
      const r = rng(5); for (const x of [78, 178]) { c.fillStyle = 'rgba(30,18,8,.28)'; c.fillRect(x - 13, 0, 26, h); }
      for (let i = 0; i < 1500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,235,200,.14)' : 'rgba(25,15,5,.2)'; c.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3); }
    });
    dirt.wrapS = dirt.wrapT = THREE.RepeatWrapping;
    const strip = (cols, i0, i1, mat, tile) => {
      const pos = [], uv = [], idx = [], m = cols.length;
      for (let q = i0; q <= i1; q++) { const p = this.p[q], r = this.side[q]; const wq = this.w(q) / CUT_W; cols.forEach(([l0, y, u, abs]) => { const l = l0 * wq, x = p.x + r.x * l, z = p.z + r.z * l; pos.push(x, (abs ? this.h(q) : at(x, z)) + y, z); uv.push(u, q * 2.5 / tile); }); }
      for (let q = 0; q < i1 - i0; q++) for (let j = 0; j < m - 1; j++) { const o = q * m + j; idx.push(o, o + m, o + 1, o + 1, o + m, o + m + 1); }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeVertexNormals();
      const me = new THREE.Mesh(ge, mat); me.userData.h = true; g.add(me); return me;
    };
    strip([-1, -0.5, 0, 0.5, 1].map((u) => [u * (W + 1), 0.1, u * 0.5 + 0.5]), Math.max(0, a - 3), Math.min(this.n, b + 3), kinded(new THREE.MeshLambertMaterial({ map: dirt, side: THREE.DoubleSide }), 'road'), 13);
    // جانبا الممر: سور من الصخور المتراصة
    const rock = kinded(new THREE.MeshLambertMaterial({ color: new THREE.Color(th.wall.base).lerp(new THREE.Color(0x6a5642), 0.45) }), 'rock'), rg = new THREE.DodecahedronGeometry(1.5, 0), r = rng(31), list = [];
    for (let q = a + 1; q < b; q++) for (const s of [-1, 1]) { const p = this.p[q], sd = this.side[q], l = s * (this.w(q) + 1.3 + r() * 0.4), x = p.x + sd.x * l, z = p.z + sd.z * l; if (t.nearest({ x, z }, -1).dist > this.L + 2.6) list.push([x, at(x, z) + 0.7, z, 0.85 + r() * 0.5]); }
    const im = new THREE.InstancedMesh(rg, rock, list.length + this.rocks.length), m4 = new THREE.Matrix4(), e = new THREE.Euler(), qt = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    [...list, ...this.rocks.map((o) => [o.x, at(o.x, o.z) + 0.75, o.z, 0.98])].forEach((o, i) => im.setMatrixAt(i, m4.compose(v.set(o[0], o[1], o[2]), qt.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), sc.set(o[3], o[3] * 1.15, o[3]))));
    im.userData.h = im.userData.keep = true; im.computeBoundingSphere(); g.add(im);
    // الباب: ألواح قديمة عليها نجمة باهتة. من يعرف السر يخترقه
    const wood = canvasTex(256, 128, (c, w, h) => {
      const k = rng(12); for (let x = 0; x < 8; x++) { const l = 60 + k() * 26; c.fillStyle = `rgb(${l + 46},${l + 12},${l - 22})`; c.fillRect(x * 32, 0, 32, h); c.fillStyle = 'rgba(20,10,4,.7)'; c.fillRect(x * 32, 0, 3, h); for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(25,12,5,.22)'; c.fillRect(x * 32 + 4 + k() * 24, k() * h, 1.5, 10 + k() * 34); } }
      c.fillStyle = 'rgba(28,18,10,.85)'; c.fillRect(0, 20, w, 9); c.fillRect(0, 98, w, 9);
      c.translate(128, 64); c.fillStyle = 'rgba(242,193,78,.62)'; c.beginPath(); for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2, d = i % 2 ? 13 : 25; c.lineTo(Math.cos(q) * d, Math.sin(q) * d); } c.closePath(); c.fill();
    });
    const wm = new THREE.MeshLambertMaterial({ map: wood, side: THREE.DoubleSide }); this.doors = [];
    for (const [p, q] of gapEnds) {
      const w = p.distanceTo(q), d = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 2.5, 0.35), wm), y = Math.min(at(p.x, p.z), at(q.x, q.z));
      d.position.set((p.x + q.x) / 2, y + 0.95, (p.z + q.z) / 2); d.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x); d.userData.h = d.userData.keep = true; g.add(d);
      this.doors.push({ m: d, a: p, b: q, t: 0 });
    }
  }
  // كسر الباب عند العبور، ثم يعود بعد ثوانٍ. onBreak(الموضع، السيارة)
  update(dt, karts, onBreak) {
    if (!this.doors) return;
    for (const d of this.doors) {
      if (d.t > 0) { d.t -= dt; if (d.t <= 0) { d.m.visible = true; } continue; }
      if (!this.open) continue;
      for (const k of karts) {
        if (k.out) continue;
        const px = k.pos.x, pz = k.pos.z, vx = d.b.x - d.a.x, vz = d.b.z - d.a.z, l2 = vx * vx + vz * vz, u = ((px - d.a.x) * vx + (pz - d.a.z) * vz) / l2;
        if (u < 0.02 || u > 0.98 || Math.abs((px - d.a.x) * vz - (pz - d.a.z) * vx) / Math.sqrt(l2) > 3 || !this.inside(px, pz)) continue;
        d.t = 7; d.m.visible = false; onBreak(d.m.position, k); break;
      }
    }
  }
}
