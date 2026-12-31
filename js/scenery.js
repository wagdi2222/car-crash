// عناصر الديكور المشتركة بين الحلبات
import * as THREE from '../lib/three.module.min.js';
import { kinded } from './gfx.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

// نجمة ثمانية (نقش إسلامي)
export function star8(g, cx, cy, r, fill, stroke) {
  g.save();
  g.translate(cx, cy);
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r * 0.62;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = r * 0.12; g.stroke(); }
  g.restore();
}

export function textTexture(text, opts = {}) {
  const w = opts.w || 1024, h = opts.h || 256;
  return canvasTex(w, h, (g) => {
    g.fillStyle = opts.bg || '#7a1f1f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = opts.border || '#f2c14e';
    g.lineWidth = 14;
    g.strokeRect(10, 10, w - 20, h - 20);
    for (let x = 60; x < w; x += 140) star8(g, x, h / 2, 26, null, opts.border || '#f2c14e');
    g.fillStyle = opts.color || '#ffe8a3';
    g.font = `bold ${opts.size || 130}px Lalezar, "Reem Kufi", Cairo, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'rtl';
    g.shadowColor = 'rgba(0,0,0,.5)';
    g.shadowBlur = 12;
    g.fillText(text, w / 2, h / 2 + 8);
  });
}

// تحرير ذاكرة مجموعة كاملة عند تغيير الحلبة
export function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const k of ['map', 'emissiveMap']) if (m[k]) m[k].dispose();
      m.dispose();
      if (m.userData && m.userData.lo) m.userData.lo.dispose();
    }
    if (o.userData.hiMat) o.userData.hiMat.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}

const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

// سعفة نخيل بأوراق مشقوقة (نسيج شفاف الأطراف)
function frondTexture() {
  return canvasTex(256, 512, (g, w, h) => {
    const r = rng(5);
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let k = 0; k < 46; k++) {
      const t = k / 45, y = h - 14 - t * (h - 50), len = Math.sin(Math.min(1, 0.12 + t * 1.05) * Math.PI * 0.93) * w * 0.47 + 10;
      for (const s of [-1, 1]) {
        const l = 26 + r() * 20;
        g.strokeStyle = `hsl(${74 + r() * 24}, ${42 + r() * 16}%, ${l}%)`;
        g.lineWidth = 7.5 - t * 3;
        g.beginPath(); g.moveTo(w / 2, y);
        g.quadraticCurveTo(w / 2 + s * len * 0.55, y - 22, w / 2 + s * len, y - 8 - r() * 26); g.stroke();
      }
    }
    g.strokeStyle = '#a9a25a'; g.lineWidth = 8; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 26); g.stroke();
  });
}
// خصلة عشب جاف
function tuftTexture(green) {
  return canvasTex(128, 128, (g, w, h) => {
    const r = rng(12);
    g.lineCap = 'round';
    for (let k = 0; k < 42; k++) {
      const a = (r() - 0.5) * 2.1, l = 50 + r() * 70, x = w / 2 + (r() - 0.5) * 26;
      g.strokeStyle = `hsl(${(green ? 70 : 42) + r() * 18}, ${32 + r() * 20}%, ${30 + r() * 30}%)`; g.lineWidth = 2 + r() * 2.5;
      g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + Math.sin(a) * l * 0.4, h - l * 0.7, x + Math.sin(a) * l, h - Math.cos(a) * l); g.stroke();
    }
  });
}
const WIN_F = new THREE.PlaneGeometry(1.35, 2), WIN_G = new THREE.PlaneGeometry(0.95, 1.6);
// صخرة طبيعية: كرة مشوّهة بحواف غير منتظمة
function rockGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, v = new THREE.Vector3(), r = rng(seed);
  const cuts = [];
  for (let k = 0; k < 9; k++) cuts.push([new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), 0.62 + r() * 0.25]);
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    let m = 1.05 + Math.sin(v.x * 5 + seed) * Math.cos(v.y * 4.3) * 0.08 + Math.sin(v.z * 7.7 + seed) * 0.05;
    for (const [n, d] of cuts) { const q = v.dot(n); if (q * m > d) m = d / q; } // وجوه مقطوعة كالصخر المكسور
    v.multiplyScalar(m); a.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export class Builder {
  constructor(group, r, theme = {}) {
    this.g = group; this.r = r; this.theme = theme;
    this.v = rng(4242); // عشوائية بصرية منفصلة: لا تغيّر أماكن العوائق
    this.lamps = [];
    this.cache = new Map();
    this.m = {
      trunk: L(0x8f6a40), leaf: kinded(L(0xffffff, { map: frondTexture(), alphaTest: 0.35, side: THREE.DoubleSide }), 'leaf'), date: L(0xb5651d),
      wall: L(0xf1e2c4), wall2: L(0xd8b98a), door: L(0x5a2d0c), trim: L(0xe9d8b4),
      teal: new THREE.MeshStandardMaterial({ color: 0x1aa39a, roughness: 0.35 }), gold: kinded(new THREE.MeshStandardMaterial({ color: 0xf0b73c, roughness: 0.34, metalness: 0.75, emissive: 0x2a1a00 }), 'plain'), blue: new THREE.MeshStandardMaterial({ color: 0x2e5aa8, roughness: 0.35 }),
      camel: L(0xc08a4f), rug: L(0xb02e2e), pole: L(0x3b2a1a), glass: kinded(new THREE.MeshStandardMaterial({ color: 0x1b2a33, roughness: 0.15, metalness: 0.2 }), 'plain'),
      lit: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb04a).multiplyScalar(1.5) }),
      lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc85a).multiplyScalar(2.2) }), cap: L(0xc9962c),
      rock: kinded(L(0xa8683a), 'rock'), dark: L(0x222222), white: L(0xffffff),
    };
    // سعفة مقوّسة ومطوية قليلاً من الوسط
    const lg = new THREE.PlaneGeometry(2.5, 6.6, 2, 3);
    const a = lg.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i) + 3.3, x = a.getX(i);
      a.setXYZ(i, x * 0.92, y * (1 - y * 0.018), -(y * y) * 0.085 - Math.abs(x) * 0.34);
    }
    lg.computeVertexNormals();
    this.leafGeo = lg;
    this.rocks = [11, 23, 37, 52].map(rockGeometry);
  }

  // مادة واحدة لكل لون: يقلّل عمليات الرسم
  c(color, o) {
    const key = color + (o ? JSON.stringify(o) : '');
    if (!this.cache.has(key)) this.cache.set(key, L(color, o));
    return this.cache.get(key);
  }

  // حصى وأعشاب متناثرة، كلها في عمليات رسم قليلة
  scatter(theme, spot) {
    const r = rng(909), green = theme.green || theme.scenery === 'mountain' || theme.layout === 'oasis';
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
    const fill = (mesh, n, place) => {
      let k = 0;
      for (let i = 0; i < n * 2 && k < n; i++) { const s = spot(r); if (!s) continue; place(k++, s); }
      mesh.count = k; mesh.userData.full = k; mesh.userData.keep = true; mesh.userData.noShadow = true;
      mesh.computeBoundingSphere();
      this.g.add(mesh);
    };
    const base = new THREE.Color(theme.ground.base);
    const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), kinded(L(0xffffff), 'rock'), 360);
    fill(stones, 360, (k, s) => {
      const z = (0.12 + r() * r() * 0.6) * s[2];
      m4.compose(p.set(s[0], z * 0.25, s[1]), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), sc.set(z, z * (0.6 + r() * 0.4), z));
      stones.setMatrixAt(k, m4); stones.setColorAt(k, c.copy(base).multiplyScalar(0.55 + r() * 0.45));
    });
    if (theme.scenery === 'souq' || theme.bare) return;
    const tg = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], idx = [];
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * Math.PI, x = Math.cos(a) * 0.6, z = Math.sin(a) * 0.6, o = pos.length / 3;
      pos.push(-x, 0, -z, x, 0, z, -x, 1, -z, x, 1, z); uv.push(0, 0, 1, 0, 0, 1, 1, 1);
      for (let j = 0; j < 4; j++) nor.push(0, 1, 0);
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tg.setIndex(idx);
    const tufts = new THREE.InstancedMesh(tg, kinded(L(0xffffff, { map: tuftTexture(green), alphaTest: 0.35, side: THREE.DoubleSide }), 'leaf'), 420);
    fill(tufts, 420, (k, s) => {
      const z = (0.6 + r() * 0.9) * s[2];
      m4.compose(p.set(s[0], -0.03, s[1]), q.setFromEuler(e.set(0, r() * 6, 0)), sc.set(z * 1.3, z, z * 1.3));
      tufts.setMatrixAt(k, m4);
    });
  }

  add(o, x, z, rotY) {
    o.position.set(x, o.position.y, z);
    if (rotY !== undefined) o.rotation.y = rotY;
    this.g.add(o);
    return o;
  }

  palm(x, z, h = 9, leafMat) {
    const r = this.r, g = new THREE.Group();
    const segs = 9, lean = (r() - 0.5) * 0.5, v = this.v;
    // جذع بحلقات متراكبة
    for (let k = 0; k < segs; k++) {
      const t = k / segs, s = new THREE.Mesh(new THREE.CylinderGeometry(0.46 - t * 0.14, 0.34 - t * 0.1, h / segs * 1.08, 6, 1, true), this.m.trunk);
      s.position.set(Math.sin(lean) * h * 0.5 * t * t, (k + 0.5) * h / segs, 0);
      s.rotation.z = -Math.sin(lean) * t;
      g.add(s);
    }
    const top = new THREE.Group();
    top.position.set(Math.sin(lean) * h * 0.5, h, 0);
    for (let k = 0; k < 13; k++) {
      const l = new THREE.Mesh(this.leafGeo, leafMat || this.m.leaf), up = k >= 9;
      const j0 = k < 8 ? r() : v();
      l.rotation.set(-(up ? 0.3 : 0.75) - j0 * 0.45, (k / (up ? 6 : 9)) * Math.PI * 2 + (up ? 0.4 : 0) + v() * 0.3, 0, 'YXZ');
      l.scale.setScalar((up ? 0.75 : 0.92) + v() * 0.2);
      l.position.y = up ? 0.15 : 0;
      top.add(l);
    }
    for (let k = 0; k < 4; k++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 5), this.m.date);
      d.position.set(Math.cos(k * 1.6) * 0.5, -0.4, Math.sin(k * 1.6) * 0.5);
      top.add(d);
    }
    g.add(top);
    return this.add(g, x, z, r() * Math.PI * 2);
  }

  house(x, z, opts = {}) {
    const r = this.r, g = new THREE.Group();
    const w = opts.w || 8 + r() * 8, d = opts.d || 8 + r() * 8, h = opts.h || 5 + r() * 6;
    const wm = opts.mat || (r() > 0.5 ? this.m.wall : this.m.wall2);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm);
    b.position.y = h / 2; g.add(b);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2, 3.2, 0.3), this.m.door);
    door.position.set(0, 1.6, d / 2); g.add(door);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 12, 1, false, 0, Math.PI), this.m.door);
    arch.rotation.set(Math.PI / 2, 0, Math.PI / 2); arch.position.set(0, 3.2, d / 2); g.add(arch);
    // سترة السطح وشرفاته، ونوافذ مقوسة على الجهات الأربع، وعوارض خشبية بارزة
    const v = this.v, trim = this.m.trim, box = (bw, bh, bd2, mat, x2, y2, z2) => { const q = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd2), mat); q.position.set(x2, y2, z2); g.add(q); return q; };
    box(w + 0.5, 0.35, d + 0.5, trim, 0, h - 0.7, 0);
    for (const s of [-1, 1]) { box(w + 0.3, 0.7, 0.35, wm, 0, h + 0.3, s * (d / 2)); box(0.35, 0.7, d + 0.3, wm, s * (w / 2), h + 0.3, 0); }
    if (w < 24) for (const s of [-1, 1]) for (const c of [-1, 1]) box(0.7, 1.3, 0.7, trim, s * w / 2, h + 0.55, c * d / 2);
    box(2.6, 0.3, 0.5, trim, 0, 4.5, d / 2 + 0.05); for (const s of [-1, 1]) box(0.3, 4.4, 0.5, trim, s * 1.25, 2.2, d / 2 + 0.05);
    for (let q = -Math.floor(w / 3.4) / 2; q <= Math.floor(w / 3.4) / 2; q++) box(0.22, 0.22, 0.9, this.m.pole, q * 3, h - 1.25, d / 2 + 0.3);
    const lit = this.theme.night;
    for (let y = 3.4; y < h - 1.6; y += 4) for (let side = 0; side < 4; side++) {
      const span = side % 2 ? d : w, off = (side % 2 ? w : d) / 2, n = Math.max(1, Math.min(6, Math.floor(span / 4.5)));
      for (let q = 0; q < n; q++) {
        const u = (q - (n - 1) / 2) * (span / n);
        if (side === 0 && (opts.windows ? y > 4 : Math.abs(u) < 2.4 && y < 5)) continue;
        const a = side * Math.PI / 2, wx = Math.sin(a) * (off + 0.03) + Math.cos(a) * u, wz = Math.cos(a) * (off + 0.03) - Math.sin(a) * u;
        const f = new THREE.Mesh(WIN_F, trim), gl = new THREE.Mesh(WIN_G, lit && v() > 0.45 ? this.m.lit : this.m.glass);
        f.position.set(wx, y + 0.4, wz); gl.position.set(wx + Math.sin(a) * 0.05, y + 0.4, wz + Math.cos(a) * 0.05);
        f.rotation.y = gl.rotation.y = a; f.userData.noShadow = gl.userData.noShadow = true; g.add(f, gl);
      }
    }
    if (opts.windows) {
      // مشربيات خشبية
      const mm = opts.windowMat || this.m.door;
      for (let y = 5; y < h - 1.5; y += 4) {
        for (const s of [-1, 1]) {
          box(2, 2.4, 0.9, mm, s * w * 0.27, y, d / 2 + 0.35);
          box(2.3, 0.2, 1.2, this.m.pole, s * w * 0.27, y + 1.3, d / 2 + 0.4); box(2.2, 0.25, 1.1, this.m.pole, s * w * 0.27, y - 1.3, d / 2 + 0.4);
          const back = lit ? this.m.lit : this.m.glass;
          for (const o of [-0.5, 0.5]) for (const o2 of [-0.55, 0.55]) { const q = new THREE.Mesh(WIN_G, back); q.scale.set(0.65, 0.5, 1); q.position.set(s * w * 0.27 + o, y + o2, d / 2 + 0.82); q.userData.noShadow = true; g.add(q); }
        }
      }
    }
    if (opts.dome !== false && r() > 0.35) {
      const dr = Math.min(w, d) * 0.38;
      const dm = [this.m.teal, this.m.gold, this.m.blue][Math.floor(r() * 3)];
      const dome = new THREE.Mesh(new THREE.SphereGeometry(dr, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), dm);
      dome.position.y = h; dome.scale.y = 1.25; g.add(dome);
    }
    g.userData.r = Math.max(w, d) * 0.55;
    return this.add(g, x, z, opts.rot !== undefined ? opts.rot : r() * Math.PI * 2);
  }

  minaret(x, z, h) {
    const r = this.r, g = new THREE.Group();
    h = h || 24 + r() * 10;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, h, 10), this.m.wall); t.position.y = h / 2; g.add(t);
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.4, 1, 10), this.m.teal); bal.position.y = h * 0.72; g.add(bal);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 4, 10), this.m.wall); top.position.y = h + 2; g.add(top);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5, 10), this.m.gold); cone.position.y = h + 6.5; g.add(cone);
    const cres = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.18, 6, 16, Math.PI * 1.4), this.m.gold);
    cres.position.y = h + 10; cres.rotation.z = Math.PI * 0.3; g.add(cres);
    return this.add(g, x, z);
  }

  mosque(x, z, rot = 0) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 30), this.m.wall); b.position.y = 6; g.add(b);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 4, 20), this.m.wall); drum.position.y = 14; g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.m.gold);
    dome.position.y = 16; dome.scale.y = 1.3; g.add(dome);
    g.userData.r = 15;
    this.g.add(g);
    g.position.set(x, 0, z); g.rotation.y = rot;
    for (const [dx, dz] of [[-16, -16], [16, 16]]) {
      const c = Math.cos(rot), s = Math.sin(rot);
      this.minaret(x + dx * c + dz * s, z - dx * s + dz * c, 38);
    }
    return g;
  }

  camel(x, z) {
    const g = new THREE.Group(), m = this.m.camel;
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), m); body.scale.set(1.1, 0.9, 2); body.position.y = 3.2; g.add(body);
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), m); hump.position.set(0, 4, 0); hump.scale.y = 1.1; g.add(hump);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 1.6), this.m.rug); rug.position.set(0, 3.95, 0.9); g.add(rug);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 2.4, 8), m); neck.position.set(0, 4.1, 2.2); neck.rotation.x = 0.6; g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 1.3), m); head.position.set(0, 5.2, 2.9); g.add(head);
    for (const [lx, lz] of [[-0.5, 1.2], [0.5, 1.2], [-0.5, -1.2], [0.5, -1.2]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 2.6, 6), m); leg.position.set(lx, 1.3, lz); g.add(leg);
    }
    return this.add(g, x, z, this.r() * Math.PI * 2);
  }

  lantern(x, z, h = 5) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, h, 6), this.m.pole); pole.position.y = h / 2; g.add(pole);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), this.m.lamp); lamp.position.y = h + 0.5; lamp.scale.y = 1.4; g.add(lamp);
    this.lamps.push({ x, y: h + 0.5, z });
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 8), this.m.cap); cap.position.y = h + 1.6; g.add(cap);
    return this.add(g, x, z);
  }

  rock(x, z, size, mat) {
    const r = this.r;
    const sz = size || 1.5 + r() * 3;
    const m = new THREE.Mesh(this.rocks[Math.floor(this.v() * 4)], mat || this.m.rock);
    m.scale.setScalar(sz);
    m.position.y = 0.5; m.scale.y = sz * (0.6 + r() * 0.6); m.rotation.set(r(), r(), r());
    return this.add(m, x, z);
  }

  // كتلة صخرية مسطحة القمة (وادي رم)
  mesa(x, z, rad, h, mat) {
    const r = this.r, g = new THREE.Group();
    let sx = 0;
    for (let k = 0; k < 3; k++) { r(); sx += 0.8 + r() * 0.5; }
    // جرف بطبقات: حواف بارزة وأخاديد عمودية ناتجة عن التعرية
    const A = 30, H = 13, pos = [], idx = [], v = this.v, p1 = v() * 6, p2 = v() * 6, p3 = v() * 6;
    const ledge = []; for (let j = 0; j <= H; j++) ledge.push((v() - 0.5) * 0.09);
    for (let j = 0; j <= H; j++) for (let i = 0; i < A; i++) {
      const a = i / A * Math.PI * 2, t = j / H;
      const groove = Math.sin(a * 3 + p1) * 0.08 + Math.sin(a * 7 + p2) * 0.055 + Math.sin(a * 13 + p3 + t * 2) * 0.035;
      const talus = Math.pow(1 - t, 5) * 0.28; // ركام عند القاعدة
      const q = rad * (0.92 - t * 0.2 + groove + ledge[j] + talus);
      const cap = j === H ? 0.82 : 1;
      pos.push(Math.cos(a) * q * cap, h * (j === H ? 1 : t * 0.985) + (j > H - 2 ? Math.sin(a * 5 + p2) * h * 0.015 : 0), Math.sin(a) * q * cap);
      if (j < H) { const n = j * A + i, n1 = j * A + (i + 1) % A; idx.push(n, n + A, n1, n1, n + A, n1 + A); }
    }
    const c0 = pos.length / 3; pos.push(0, h * 1.01, 0);
    for (let i = 0; i < A; i++) idx.push(H * A + i, c0, H * A + (i + 1) % A);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.scale.x = Math.min(1.12, sx / 3); g.add(m);
    g.userData.r = rad * 0.7;
    return this.add(g, x, z, r() * Math.PI);
  }

  tent(x, z) {
    const g = new THREE.Group();
    const cloth = this.c(0x2b2420, { side: THREE.DoubleSide });
    const geo = new THREE.CylinderGeometry(0.01, 5, 3.5, 4, 1, true);
    const t = new THREE.Mesh(geo, cloth); t.scale.set(1.6, 1, 1); t.position.y = 1.75; t.rotation.y = Math.PI / 4; g.add(t);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), this.c(0xb02e2e)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.05, 5); g.add(rug);
    return this.add(g, x, z, this.r() * Math.PI * 2);
  }

  acacia(x, z) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 4, 6), this.m.trunk); t.position.y = 2; t.rotation.z = 0.15; g.add(t);
    const leaf = this.acaciaLeaf || (this.acaciaLeaf = kinded(L(0x75843a), 'leaf')), v = this.v;
    for (let k = 0; k < 6; k++) {
      const a = k / 5 * Math.PI * 2, d = k === 5 ? 0 : 1.9 + v() * 0.7, s = k === 5 ? 2.3 : 1.3 + v() * 0.7;
      const c = new THREE.Mesh(this.rocks[k % 4], leaf); c.scale.set(s, s * 0.42, s); c.position.set(Math.cos(a) * d, 4.2 + v() * 0.6 + (k === 5 ? 0.6 : 0), Math.sin(a) * d); g.add(c);
      if (k < 5) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.6, 5), this.m.trunk); b.position.set(Math.cos(a) * d * 0.5, 3.4, Math.sin(a) * d * 0.5); b.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8); g.add(b); }
    }
    return this.add(g, x, z, this.r() * 6);
  }

  stall(x, z, rot) {
    const r = this.r, g = new THREE.Group();
    const cols = [0xd62828, 0x1aa39a, 0xf2c14e, 0x7b2cbf, 0xf77f00];
    const table = new THREE.Mesh(new THREE.BoxGeometry(5, 1.2, 2.5), this.m.door); table.position.y = 0.6; g.add(table);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.15, 3.2), this.c(cols[Math.floor(r() * cols.length)]));
    aw.position.set(0, 3.6, 0.3); aw.rotation.x = 0.2; g.add(aw);
    for (const o of [-2, 0, 2]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.17, 3.22), this.m.white); st.position.set(o, 3.605, 0.3); st.rotation.x = 0.2; g.add(st); }
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 5), this.m.pole); p.position.set(s * 2.6, 1.8, 1.5); g.add(p);
    }
    for (let k = 0; k < 4; k++) {
      const jar = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), this.c(cols[Math.floor(r() * cols.length)]));
      jar.position.set(-1.8 + k * 1.2, 1.5, 0); g.add(jar);
    }
    return this.add(g, x, z, rot);
  }

  dhow(x, z, rot) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.2, 12, 8, 1, false, 0, Math.PI), this.c(0x7a4a22, { side: THREE.DoubleSide }));
    // نصف أسطوانة مقلوبة: محورها على x وجانبها المفتوح للأعلى
    hull.rotation.set(0, 0, -Math.PI / 2);
    hull.position.y = 1.2;
    g.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 11, 6), this.m.pole); mast.position.set(0, 6, 0); g.add(mast);
    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([1, 11, 0, -5, 2.5, 0, 5, 3, 0], 3));
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, this.c(0xfff3d6, { side: THREE.DoubleSide })); g.add(sail);
    return this.add(g, x, z, rot);
  }

  tower(x, z, h, w, mat) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat); b.position.y = h / 2; g.add(b);
    return this.add(g, x, z, this.r() * 3);
  }

  // برج حلزوني متدرج يشبه أبراج الخليج الشاهقة
  spire(x, z, mat) {
    const g = new THREE.Group();
    let y = 0;
    for (let k = 0; k < 7; k++) {
      const h = 40 - k * 3, rad = 14 - k * 1.8;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad, h, 6), mat); m.position.y = y + h / 2; g.add(m);
      y += h;
    }
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.2, 60, 6), mat); tip.position.y = y + 30; g.add(tip);
    return this.add(g, x, z);
  }

  // برج على شكل شراع
  sailTower(x, z, mat) {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.quadraticCurveTo(38, 90, 0, 180); shape.lineTo(-6, 180); shape.lineTo(-6, 0); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 22, bevelEnabled: false });
    geo.translate(0, 0, -11);
    g.add(new THREE.Mesh(geo, mat));
    return this.add(g, x, z, this.r() * 6);
  }

  lighthouse(x, z) {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(2.6 - k * 0.3, 3 - k * 0.3, 6, 12), k % 2 ? this.m.white : this.c(0xd62828));
      s.position.y = 3 + k * 6; g.add(s);
    }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), this.m.lamp); lamp.position.y = 32; g.add(lamp);
    return this.add(g, x, z);
  }

  umbrella(x, z) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 5), this.m.white); p.position.y = 1.5; g.add(p);
    const top = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.8, 10), this.c(this.r() > 0.5 ? 0xd62828 : 0x1aa39a)); top.position.y = 3.2; g.add(top);
    return this.add(g, x, z);
  }

  // سلسلة فوانيس معلّقة فوق الطريق
  stringLights(a, b, h = 9) {
    const n = 14;
    const glow = (c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2) });
    const mats = this.bulbs || (this.bulbs = [glow(0xffc85a), glow(0xff6b4a), glow(0x7ff7e8)]);
    const geo = new THREE.OctahedronGeometry(0.4, 0);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const m = new THREE.Mesh(geo, mats[k % 3]);
      m.position.set(a.x + (b.x - a.x) * t, h - Math.sin(t * Math.PI) * 2.2, a.z + (b.z - a.z) * t);
      m.scale.y = 1.5;
      this.g.add(m);
      if (k % 3 === 1) this.lamps.push({ x: m.position.x, y: m.position.y, z: m.position.z });
    }
    for (const p of [a, b]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, h, 6), this.m.pole);
      pole.position.set(p.x, h / 2, p.z); this.g.add(pole);
    }
  }
}

// دمج الأجسام الثابتة ذات المادة نفسها في جسم واحد لتقليل عدد عمليات الرسم
// (مهم جداً للساحات الكبيرة وللجوال)
// ---------- الجمهور: أشخاص بثياب وأغطية رأس، يلوّحون ويصفّقون ----------
// spots: [س، ص، ع، زاوية النظر]. ست عمليات رسم للجمهور كله
export function crowd(group, spots, r, wear) {
  const part = (list) => {
    const P = [], N = []; for (const [g, x, y, z, rx = 0, rz = 0] of list) { const q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1))); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
  };
  const tube = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n, 1, true), robe = () => { const g = new THREE.LatheGeometry([[0.3, 0], [0.25, 0.75], [0.27, 1.3], [0.22, 1.52], [0.08, 1.6]].map((p) => new THREE.Vector2(p[0], p[1])), 7); g.scale(1, 1, 0.72); return g; };
  const ball = (q, a = 7, b = 5) => new THREE.SphereGeometry(q, a, b);
  const S = Math.sin, C = Math.cos, arm = (s, a) => [tube(0.055, 0.08, 0.6, 5), s * (0.24 + S(a) * 0.3), 1.46 + C(a) * 0.3, 0, 0, -s * a], hand = (s, a) => [ball(0.065, 5, 3), s * (0.24 + S(a) * 0.64), 1.46 + C(a) * 0.64, 0];
  const clap = (s) => [tube(0.055, 0.08, 0.52, 5), s * 0.17, 1.22, 0.24, 1.35, s * 0.3], face = [[ball(0.17), 0, 1.79, 0.02], [tube(0.07, 0.08, 0.14, 5), 0, 1.62, 0]];
  const geos = [
    [part([[robe(), 0, 0, 0], arm(1, 0.42), arm(-1, 0.42)]), part([...face, hand(1, 0.42), hand(-1, 0.42)])], // يلوّح بيديه
    [part([[robe(), 0, 0, 0], clap(1), clap(-1)]), part([...face, [ball(0.07, 5, 3), 0.06, 1.24, 0.5], [ball(0.07, 5, 3), -0.06, 1.24, 0.5]])], // يصفّق
  ];
  const drape = part([[new THREE.SphereGeometry(0.2, 8, 4, 0, 6.2832, 0, 1.35), 0, 1.8, -0.01], [new THREE.CylinderGeometry(0.19, 0.27, 0.36, 8, 1, true, 1.75, 2.8), 0, 1.64, -0.03]]);
  const wrap = part([[new THREE.SphereGeometry(0.195, 8, 4, 0, 6.2832, 0, 1.1), 0, 1.81, 0], [new THREE.TorusGeometry(0.15, 0.05, 4, 8), 0, 1.89, 0, Math.PI / 2]]);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = spots[i]; spots[i] = spots[j]; spots[j] = t; } // ترتيب عشوائي حتى تخفّ الأعداد بالتساوي
  const skins = [0xc68642, 0xa86b3c, 0xe0ac69, 0x8d5524, 0xd8a070], hats = [0xffffff, 0xf7f3ea, 0xc43a3a, 0xffffff, 0x1c1c20, 0x2a5a8a, 0x6d3a7a], c = new THREE.Color(), o = new THREE.Object3D(), half = Math.floor(spots.length / 2);
  const all = [[0, half], [half, spots.length]].map(([a, b], n) => { const L = spots.slice(a, b); return { L, m: [...geos[n], n ? wrap : drape].map((g) => new THREE.InstancedMesh(g, null, L.length)) }; });
  const mats = [0, 1, 2].map((k) => kinded(new THREE.MeshLambertMaterial({ color: 0xffffff, side: k === 2 ? THREE.DoubleSide : THREE.FrontSide }), 'crowd'));
  for (const { L, m } of all) {
    L.forEach((p, i) => { const s = 1.12 + r() * 0.2; o.position.set(p[0], p[1], p[2]); o.rotation.set(0, p[3] + (r() - 0.5) * 0.7, 0); o.scale.set(s, s, s); o.updateMatrix(); const col = [wear[Math.floor(r() * wear.length)], skins[Math.floor(r() * skins.length)], hats[Math.floor(r() * hats.length)]]; m.forEach((q, k) => { q.setMatrixAt(i, o.matrix); q.setColorAt(i, c.set(col[k])); }); });
    m.forEach((q, k) => { q.material = mats[k]; q.userData.keep = q.userData.noShadow = true; q.userData.full = L.length; q.computeBoundingSphere(); group.add(q); });
  }
}

export function mergeStatic(group, cellSize = 0) {
  group.updateMatrixWorld(true);
  const buckets = new Map(), wp = new THREE.Vector3();
  const victims = [];
  group.traverse((o) => {
    if (!o.isMesh || o.userData.keep) return;
    const m = o.material;
    if (Array.isArray(m) || m.isShaderMaterial || m.transparent) return;
    // تقسيم مكاني: ما هو خارج مجال الرؤية لا يُرسم أصلاً
    let cell = '';
    if (cellSize) { wp.setFromMatrixPosition(o.matrixWorld); cell = Math.floor(wp.x / cellSize) + ',' + Math.floor(wp.z / cellSize); }
    const key = m.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + cell;
    if (!buckets.has(key)) buckets.set(key, { mat: m, cast: o.castShadow, recv: o.receiveShadow, list: [] });
    buckets.get(key).list.push(o);
    victims.push(o);
  });
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  for (const b of buckets.values()) {
    if (b.list.length < 2) { victims.splice(victims.indexOf(b.list[0]), 1); continue; }
    let count = 0;
    const parts = b.list.map((o) => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!g.attributes.normal) g.computeVertexNormals();
      count += g.attributes.position.count;
      return g;
    });
    const useColor = !!b.mat.vertexColors;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    const col = useColor ? new Float32Array(count * 3) : null;
    let off = 0;
    for (const g of parts) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      nor.set(g.attributes.normal.array, off * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
      if (col) { if (g.attributes.color) col.set(g.attributes.color.array, off * 3); else col.fill(1, off * 3, (off + n) * 3); }
      off += n;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    mesh.userData.keep = true;
    group.add(mesh);
  }
  for (const o of victims) { o.parent.remove(o); o.geometry.dispose(); }
}
