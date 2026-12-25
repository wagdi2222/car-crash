// ساحات المعركة: مساحات واسعة بممرات وأسوار وعوائق ومنحدرات قفز
import * as THREE from '../lib/three.module.min.js';
import { rng, canvasTex, star8, textTexture, Builder } from './scenery.js';
import { kinded, tiered, waterMat } from './gfx.js';
import { buildEnvironment, holedPlane, padTexture, rampGeometry, rampTexture } from './track.js';
import { talesLayout } from './tales.js';
import { nileMats, obelisk, lotus, pylon, guardian, pyramid, cityTower, cityMats, billboard } from './places.js';

const KR = 1.4; // نصف قطر السيارة للتصادم
const L = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

export class Arena {
  constructor(scene, course) {
    this.kind = 'arena';
    this.course = course;
    this.theme = course.theme;
    this.shape = course.shape;
    this.R = course.R || 0;
    this.hw = course.hw || this.R;
    this.hd = course.hd || this.R;
    // العوائق: دوائر، مستطيلات محاذية للمحاور، وجدران (قطع مستقيمة)
    this.circles = []; this.rects = []; this.segs = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    const seed = course.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    this.env = buildEnvironment(this.group, scene, this.theme, seed, course.layout === 'harbor' ? { x: this.hw + 119, z0: -this.hd - 238, z1: this.hd } : this.shape === 'circle' ? { R: this.R + 1 } : { x: this.hw + 1, z0: -this.hd - 1, z1: this.hd + 1 });
    this.b = new Builder(this.group, rng(seed + 1), this.theme);
    this.r = rng(seed + 2);
    this.boxSpots = []; this.padSpots = []; this.jumpSpots = [];
    this.padMat = new THREE.MeshBasicMaterial({ map: padTexture() });
    this.rampGeo = rampGeometry(10, 6, 1.4);
    this.rampMat = new THREE.MeshLambertMaterial({ map: rampTexture() });
    LAYOUTS[course.layout](this);
    if (!this.noBoxes) this.autoBoxes();
    // حصى وشجيرات في الساحات الرملية
    if (course.layout === 'oasis' || course.layout === 'rocks') this.b.scatter(this.theme, (rr) => {
      const t = rr() * Math.PI * 2, d = Math.sqrt(rr()) * (this.R + 30), x = Math.cos(t) * d, z = Math.sin(t) * d;
      if (this.solidAt(x, z, 1)) return null;
      return [x, z, d < this.R ? 0.6 : 1];
    });
    this.mapBounds = { minX: -this.hw, maxX: this.hw, minZ: -this.hd, maxZ: this.hd };
  }

  // ---------- تسجيل العوائق ----------
  circle(x, z, r) { this.circles.push({ x, z, r }); }
  rect(x, z, hw, hd) { this.rects.push({ x, z, hw, hd }); }
  seg(ax, az, bx, bz, r) { this.segs.push({ ax, az, bx, bz, r }); }

  inside(x, z, m = 0) {
    if (this.shape === 'circle') return Math.hypot(x, z) < this.R - m;
    return Math.abs(x) < this.hw - m && Math.abs(z) < this.hd - m;
  }

  solidAt(x, z, m = 0) {
    if (!this.inside(x, z, m)) return true;
    for (const c of this.circles) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + m) ** 2) return true;
    for (const q of this.rects) if (Math.abs(x - q.x) < q.hw + m && Math.abs(z - q.z) < q.hd + m) return true;
    for (const s of this.segs) if (segDist(x, z, s) < s.r + m) return true;
    return false;
  }

  ground() { return 0; }
  surface() { return { i: 0, offroad: false }; }

  // الاصطدام بالجدار: n = الاتجاه من الساحة نحو العائق
  // السيارة تنزلق بمحاذاة الجدار بدل أن تنقلب فجأة. الاصطدام المباشر = ارتداد قصير للخلف دون دوران
  reflect(k, nx, nz) {
    const sp = k.speed;
    const fx = Math.sin(k.heading) * sp, fz = Math.cos(k.heading) * sp;
    const d = fx * nx + fz * nz;
    if (d <= 0) return;
    k.wallV = Math.max(k.wallV || 0, d); // شدة الصدمة
    const tx = fx - d * nx, tz = fz - d * nz;
    const tlen = Math.hypot(tx, tz);
    if (tlen < Math.abs(sp) * 0.35) {
      k.speed = -Math.sign(sp) * Math.min(8, d * 0.3);
    } else {
      const want = sp >= 0 ? Math.atan2(tx, tz) : Math.atan2(-tx, -tz);
      let dh = want - k.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      k.heading += Math.max(-0.25, Math.min(0.25, dh));
      k.speed = Math.sign(sp) * tlen * 0.92;
    }
    k.vlat = (k.vlat || 0) * 0.2;
    k.drifting = false;
  }

  bound(k) {
    let wall = false;
    const p = k.pos;
    const hit = (px, pz, nx, nz) => { p.x = px; p.z = pz; this.reflect(k, nx, nz); wall = true; };
    if (this.shape === 'circle') {
      const lim = this.R - 1.6, d = Math.hypot(p.x, p.z);
      if (d > lim) hit(p.x / d * lim, p.z / d * lim, p.x / d, p.z / d);
    } else {
      const lx = this.hw - 1.6, lz = this.hd - 1.6;
      if (p.x > lx) hit(lx, p.z, 1, 0); else if (p.x < -lx) hit(-lx, p.z, -1, 0);
      if (p.z > lz) hit(p.x, lz, 0, 1); else if (p.z < -lz) hit(p.x, -lz, 0, -1);
    }
    for (const c of this.circles) {
      const dx = p.x - c.x, dz = p.z - c.z, dd = Math.hypot(dx, dz), min = c.r + KR;
      if (dd < min && dd > 1e-4) hit(c.x + dx / dd * min, c.z + dz / dd * min, -dx / dd, -dz / dd);
    }
    for (const q of this.rects) {
      const cx = Math.max(q.x - q.hw, Math.min(p.x, q.x + q.hw)), cz = Math.max(q.z - q.hd, Math.min(p.z, q.z + q.hd));
      let dx = p.x - cx, dz = p.z - cz, dd = Math.hypot(dx, dz);
      if (dd < KR) {
        if (dd < 1e-4) {
          // داخل المستطيل: ادفع عبر أقرب حافة
          const ex = q.hw - Math.abs(p.x - q.x), ez = q.hd - Math.abs(p.z - q.z);
          if (ex < ez) { dx = Math.sign(p.x - q.x) || 1; dz = 0; } else { dz = Math.sign(p.z - q.z) || 1; dx = 0; }
          hit(dx ? q.x + dx * (q.hw + KR) : p.x, dz ? q.z + dz * (q.hd + KR) : p.z, -dx, -dz);
        } else hit(cx + dx / dd * KR, cz + dz / dd * KR, -dx / dd, -dz / dd);
      }
    }
    for (const s of this.segs) {
      const [cx, cz] = segClosest(p.x, p.z, s);
      const dx = p.x - cx, dz = p.z - cz, dd = Math.hypot(dx, dz), min = s.r + KR;
      if (dd < min && dd > 1e-4) hit(cx + dx / dd * min, cz + dz / dd * min, -dx / dd, -dz / dd);
    }
    return { i: 0, wall };
  }

  blocked(pos) { return this.solidAt(pos.x, pos.z, 0.3); }

  spawn(slot, total) {
    const n = Math.max(2, total);
    const a = (slot / n) * Math.PI * 2 + 0.3;
    for (let f = 0.6; f > 0.1; f -= 0.04) {
      const x = Math.cos(a) * this.hw * f, z = Math.sin(a) * this.hd * f;
      if (!this.solidAt(x, z, 5)) return { x, z, h: this.openHeading(x, z), i: 0 };
    }
    return { x: 0, z: 0, h: 0, i: 0 };
  }

  // أقرب نقطة فارغة (بهامش m) من نقطة معيّنة: بحث حلزوني
  freeNear(x, z, m = 8) {
    for (let r = 0; r < 200; r += 6) {
      for (let k = 0; k < Math.max(1, r); k++) {
        const t = k / Math.max(1, r) * Math.PI * 2;
        const px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r;
        if (!this.solidAt(px, pz, m)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  // قاعدتا الفريقين على جانبين متقابلين، والراية في الوسط
  flagSpots() {
    const ax = this.hw * 0.85;
    return { bases: [this.freeNear(-ax, 0, 10), this.freeNear(ax, 0, 10)], flag: this.freeNear(0, 0, 6) };
  }

  // أوسع اتجاه مفتوح من نقطة (مع تفضيل التوجه نحو الوسط)
  openHeading(x, z) {
    const toC = Math.atan2(-x, -z);
    let best = toC, bs = -Infinity;
    for (let k = 0; k < 24; k++) {
      const ang = k / 24 * Math.PI * 2;
      let d = 4;
      while (d < 90 && !this.solidAt(x + Math.sin(ang) * d, z + Math.cos(ang) * d, 2.5)) d += 4;
      const score = d + 25 * Math.cos(ang - toC);
      if (score > bs) { bs = score; best = ang; }
    }
    return best;
  }

  // صناديق ؟ موزعة على شبكة في الأماكن الفارغة
  autoBoxes() {
    const pts = [];
    const step = 26;
    for (let x = -this.hw + 18; x < this.hw - 18; x += step) {
      for (let z = -this.hd + 18; z < this.hd - 18; z += step) {
        const jx = x + (this.r() - 0.5) * 8, jz = z + (this.r() - 0.5) * 8;
        if (!this.solidAt(jx, jz, 5)) pts.push([jx, jz]);
      }
    }
    // اختيار متباعد: كل صندوق يبعد ٤٠ وحدة على الأقل عن غيره
    const chosen = [];
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const area = this.shape === 'circle' ? Math.PI * this.R * this.R : 4 * this.hw * this.hd;
    const maxBoxes = Math.min(60, Math.round(area / 3500));
    for (const p of pts) {
      if (chosen.length >= maxBoxes) break;
      if (chosen.every((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) > 40)) chosen.push(p);
    }
    // صناديق متجاورة (صف من ثلاثة) في بعض النقاط مثل كراش
    for (const [x, z] of chosen) {
      this.boxSpots.push(new THREE.Vector3(x, 1.4, z));
      if (this.r() < 0.3 && !this.solidAt(x + 4, z, 3) && !this.solidAt(x - 4, z, 3)) {
        this.boxSpots.push(new THREE.Vector3(x + 4, 1.4, z), new THREE.Vector3(x - 4, 1.4, z));
      }
    }
  }

  pad(x, z, rot) {
    const holder = new THREE.Group();
    holder.position.set(x, 0.12, z);
    holder.rotation.y = rot;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), this.padMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI;
    holder.add(m);
    this.group.add(holder);
    this.padSpots.push({ x, z });
  }

  jump(x, z, rot) {
    const m = new THREE.Mesh(this.rampGeo, this.rampMat);
    m.position.set(x, 0.02, z);
    m.rotation.y = rot;
    this.group.add(m);
    this.jumpSpots.push({ x, z, tx: Math.sin(rot), tz: Math.cos(rot), hw: 6, hl: 3 });
  }

  floor(tex, rep, kind = 'road') {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rep, rep);
    const geo = this.shape === 'circle' ? new THREE.CircleGeometry(this.R + 2, 96) : new THREE.PlaneGeometry(this.hw * 2 + 4, this.hd * 2 + 4);
    // نسخ إحداثيات UV بحيث يتكرر النسيج بشكل متساوٍ
    const f = new THREE.Mesh(geo, kind === 'sand' ? kinded(new THREE.MeshLambertMaterial({ map: tex }), 'sand') : tiered(kinded(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, metalness: 0, envMapIntensity: 0.5 }), 'road'), 'medium'));
    f.rotation.x = -Math.PI / 2; f.position.y = 0.02;
    this.group.add(f);
    return f;
  }

  // ---------- الخريطة المصغرة ----------
  drawMap(g, T, s) {
    g.fillStyle = 'rgba(242,216,167,.55)'; g.strokeStyle = 'rgba(40,20,5,.75)'; g.lineWidth = 3;
    g.beginPath();
    if (this.shape === 'circle') { const [cx, cy] = T(0, 0); g.arc(cx, cy, this.R * s, 0, Math.PI * 2); }
    else { const [x0, y0] = T(this.hw, -this.hd); g.rect(x0, y0, this.hw * 2 * s, this.hd * 2 * s); }
    g.fill(); g.stroke();
    for (const [x, z, r, c] of this.zones || []) { const [a, b] = T(x, z); g.globalAlpha = 0.5; g.fillStyle = c; g.beginPath(); g.arc(a, b, r * s * 0.7, 0, 7); g.fill(); g.globalAlpha = 1; }
    g.fillStyle = 'rgba(60,35,15,.85)';
    for (const c of this.circles) { if (this.course.hidden && c.r < 4) continue; const [x, y] = T(c.x, c.z); g.beginPath(); g.arc(x, y, Math.max(1.5, c.r * s), 0, Math.PI * 2); g.fill(); }
    for (const q of this.rects) { const [x, y] = T(q.x + q.hw, q.z - q.hd); g.fillRect(x, y, q.hw * 2 * s, q.hd * 2 * s); }
    g.strokeStyle = 'rgba(60,35,15,.85)'; g.lineCap = 'round';
    for (const q of this.segs) { const [x1, y1] = T(q.ax, q.az), [x2, y2] = T(q.bx, q.bz); g.lineWidth = Math.max(2, q.r * 2 * s); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    g.fillStyle = '#5ce1e6';
    for (const j of this.jumpSpots) { const [x, y] = T(j.x, j.z); g.fillRect(x - 2, y - 2, 4, 4); }
  }
}

function segClosest(x, z, s) {
  const vx = s.bx - s.ax, vz = s.bz - s.az;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / (vx * vx + vz * vz)));
  return [s.ax + vx * t, s.az + vz * t];
}
function segDist(x, z, s) { const [cx, cz] = segClosest(x, z, s); return Math.hypot(x - cx, z - cz); }

// جدار مرئي على قطعة مستقيمة
function wallMesh(a, ax, az, bx, bz, thick, h, mat) {
  const len = Math.hypot(bx - ax, bz - az);
  const m = new THREE.Mesh(new THREE.BoxGeometry(thick, h, len), mat);
  m.position.set((ax + bx) / 2, h / 2, (az + bz) / 2);
  m.rotation.y = Math.atan2(bx - ax, bz - az);
  a.group.add(m);
  a.seg(ax, az, bx, bz, thick / 2);
  return m;
}

function stoneTex(base, line, size = 48) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(9), s = size * 2 * (w / 512) >= 90 ? w / 5 : w / 8;
    for (let y = 0; y < h - 1; y += s) for (let x = 0; x < w - 1; x += s) {
      const l = r();
      g.fillStyle = l > 0.5 ? `rgba(255,240,210,${(l - 0.5) * 0.4})` : `rgba(60,35,12,${(0.5 - l) * 0.5})`;
      g.fillRect(x, y, s, s);
      g.fillStyle = 'rgba(255,248,230,.16)'; g.fillRect(x + 3, y + 3, s - 6, 2); g.fillRect(x + 3, y + 3, 2, s - 6);
      g.fillStyle = line; g.fillRect(x, y, s, 3); g.fillRect(x, y, 3, s);
    }
    for (let i = 0; i < 7000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,235,.07)' : 'rgba(30,18,5,.1)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
  });
}

function sandTex(base) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 4000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,245,210,0.18)' : 'rgba(120,80,30,0.12)'; g.fillRect(r() * w, r() * h, 3, 2); }
  });
}

// ---------- المخططات ----------
// كل مخطط يُبنى بنسبة k من حجمه الأساسي، فتتسع المسافات ويزيد عدد العوائق مع المساحة
const LAYOUTS = {
  // عالم جولة المغامرات
  tales(a) { talesLayout(a, { sandTex, stoneTex, wallMesh, L }); },
  // ساحة القلعة: سور خارجي، حلقتا أسوار ببوابات، نافورة، أعمدة وصناديق
  fort(a) {
    const R = a.R, b = a.b, r = b.r, k = R / 150;
    a.floor(stoneTex('#c9a77a', 'rgba(80,50,25,0.35)'), R / 12);
    const deco = new THREE.Mesh(new THREE.CircleGeometry(56, 64), new THREE.MeshLambertMaterial({
      map: canvasTex(512, 512, (g, w, h) => {
        g.fillStyle = '#d8b88a'; g.fillRect(0, 0, w, h);
        g.lineWidth = 8;
        for (let q = 0; q < 4; q++) star8(g, w / 2, h / 2, 240 - q * 55, null, q % 2 ? '#1aa39a' : '#8a5a2b');
      }),
    }));
    deco.rotation.x = -Math.PI / 2; deco.position.y = 0.04; a.group.add(deco);
    const stone = L(0xb9935f), teal = b.m.teal, wallM = L(0xc9a273);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(R + 1, R + 1, 12, 128, 1, true), L(0xb9935f, { side: THREE.DoubleSide }));
    outer.position.y = 6; a.group.add(outer);
    const cren = new THREE.BoxGeometry(3, 2.2, 2);
    const nc = Math.round(120 * k);
    for (let q = 0; q < nc; q++) { const t = q / nc * Math.PI * 2; const m = new THREE.Mesh(cren, stone); m.position.set(Math.cos(t) * (R + 1), 13, Math.sin(t) * (R + 1)); m.rotation.y = -t; a.group.add(m); }
    for (let q = 0; q < 10; q++) {
      const t = q / 10 * Math.PI * 2 + 0.3;
      const x = Math.cos(t) * (R + 4), z = Math.sin(t) * (R + 4);
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 26, 16), stone); tw.position.set(x, 13, z); a.group.add(tw);
      const d = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), teal); d.position.set(x, 26, z); d.scale.y = 1.3; a.group.add(d);
    }
    // حلقة من الأسوار ببوابات وأبراج صغيرة عند كل بوابة
    const ring = (ir, n, gap, steps) => {
      for (let q = 0; q < n; q++) {
        const t0 = q / n * Math.PI * 2 + gap, t1 = (q + 1) / n * Math.PI * 2 - gap;
        for (let j = 0; j < steps; j++) {
          const u0 = t0 + (t1 - t0) * j / steps, u1 = t0 + (t1 - t0) * (j + 1) / steps;
          wallMesh(a, Math.cos(u0) * ir, Math.sin(u0) * ir, Math.cos(u1) * ir, Math.sin(u1) * ir, 3, 6, wallM);
        }
        const tg = (q + 1) / n * Math.PI * 2;
        for (const sg of [-1, 1]) {
          const u = tg + sg * gap * 0.9;
          const x = Math.cos(u) * ir, z = Math.sin(u) * ir;
          const p = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 9, 10), stone); p.position.set(x, 4.5, z); a.group.add(p);
          const c = new THREE.Mesh(new THREE.ConeGeometry(3.6, 3, 10), teal); c.position.set(x, 10.5, z); a.group.add(c);
          a.circle(x, z, 3.2);
        }
      }
    };
    ring(70 * k, 8, 0.13, 4);
    ring(118 * k, 12, 0.09, 3);
    // النافورة والأعمدة
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(12, 12.5, 1.8, 40), b.m.wall); basin.position.y = 0.9; a.group.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(11.3, 40), waterMat(0x1f9fb0)); water.rotation.x = -Math.PI / 2; water.position.y = 1.7; a.group.add(water);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, 6, 12), b.m.wall); col.position.y = 3.5; a.group.add(col);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), b.m.gold); bowl.position.y = 6.8; a.group.add(bowl);
    a.circle(0, 0, 12.5);
    for (let q = 0; q < 10; q++) {
      const t = q / 10 * Math.PI * 2;
      const x = Math.cos(t) * 38 * k, z = Math.sin(t) * 38 * k;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 10, 12), b.m.wall); p.position.set(x, 5, z); a.group.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 6), teal); cap.position.set(x, 10.4, z); a.group.add(cap);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), b.m.lamp); lamp.position.set(x, 12, z); lamp.scale.y = 1.4; a.group.add(lamp);
      a.circle(x, z, 2.6);
    }
    // أكوام صناديق في الحلقات الخارجية
    const crate = L(0x8a5a2b);
    for (const [d, n, off] of [[95 * k, 8, 0.4], [138 * k, 16, 0.1]]) {
      for (let q = 0; q < n; q++) {
        const t = q / n * Math.PI * 2 + off;
        const x = Math.cos(t) * d, z = Math.sin(t) * d;
        if (a.solidAt(x, z, 6)) continue;
        const hh = 4 + Math.floor(r() * 2) * 3;
        const m = new THREE.Mesh(new THREE.BoxGeometry(6, hh, 6), crate); m.position.set(x, hh / 2, z); a.group.add(m);
        a.rect(x, z, 3, 3);
      }
    }
    // منحدرات ومنصّات تسارع (باتجاه الدوران حول الساحة)
    const tang = (t) => Math.atan2(-Math.sin(t), Math.cos(t));
    for (let q = 0; q < 5; q++) { const t = q / 5 * Math.PI * 2 + 0.6; a.jump(Math.cos(t) * 52 * k, Math.sin(t) * 52 * k, tang(t)); }
    for (let q = 0; q < 8; q++) { const t = q / 8 * Math.PI * 2 + 0.2; a.jump(Math.cos(t) * 95 * k, Math.sin(t) * 95 * k, tang(t)); }
    for (let q = 0; q < 6; q++) { const t = q / 6 * Math.PI * 2; a.pad(Math.cos(t) * 135 * k, Math.sin(t) * 135 * k, tang(t)); }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(40, 9), new THREE.MeshBasicMaterial({ map: textTexture('ساحة القلعة', { bg: '#4a2c1a' }), side: THREE.DoubleSide }));
    banner.position.set(0, 18, -R + 1); a.group.add(banner);
    for (let q = 0; q < 40; q++) { const t = r() * Math.PI * 2, d = R + 20 + r() * 70; b.palm(Math.cos(t) * d, Math.sin(t) * d, 10 + r() * 6); }
  },

  // واحة المعركة: بِرك وبساتين نخيل وكثبان
  oasis(a) {
    const R = a.R, b = a.b, r = b.r, k = R / 165;
    a.floor(sandTex('#e8c17c'), R / 10, 'sand');
    const pond = (x, z, rad) => {
      const w = new THREE.Mesh(new THREE.CircleGeometry(rad - 1, 40), waterMat(0x1f9fb0)); w.rotation.x = -Math.PI / 2; w.position.set(x, 0.08, z); a.group.add(w);
      const sh = new THREE.Mesh(new THREE.RingGeometry(rad - 1, rad + 3, 40), L(0x9cbf5a)); sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.06, z); a.group.add(sh);
      a.circle(x, z, rad);
    };
    pond(0, 0, 32);
    for (let q = 0; q < 5; q++) { const t = q / 5 * Math.PI * 2 + 0.5; pond(Math.cos(t) * 110 * k, Math.sin(t) * 110 * k, 14); }
    for (let q = 0; q < 24; q++) {
      const t = q / 24 * Math.PI * 2 + 0.25, d = (q % 3 === 0 ? 55 : q % 3 === 1 ? 95 : 140) * k;
      const cx = Math.cos(t) * d, cz = Math.sin(t) * d;
      const n = 4 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const x = cx + (r() - 0.5) * 18, z = cz + (r() - 0.5) * 18;
        if (a.solidAt(x, z, 4)) continue;
        b.palm(x, z, 9 + r() * 5);
        a.circle(x, z, 1.4);
      }
    }
    const dune = kinded(L(0xdcae6a), 'sand');
    const tang = (t) => Math.atan2(-Math.sin(t), Math.cos(t));
    for (let q = 0; q < 10; q++) {
      const t = q / 10 * Math.PI * 2 + 1.1, d = (q % 2 ? 75 : 125) * k;
      const x = Math.cos(t) * d, z = Math.sin(t) * d;
      if (a.solidAt(x, z, 10)) continue;
      const m = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), dune); m.position.set(x, 0, z); m.scale.y = 0.6; a.group.add(m);
      a.circle(x, z, 8.5);
      a.jump(Math.cos(t + 0.18) * d, Math.sin(t + 0.18) * d, tang(t));
    }
    for (let q = 0; q < 6; q++) { const t = q / 6 * Math.PI * 2; a.pad(Math.cos(t) * 40 * k, Math.sin(t) * 40 * k, tang(t)); }
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 3, 128, 1, true), L(0xb9824a, { side: THREE.DoubleSide })); wall.position.y = 1.5; a.group.add(wall);
    const top = new THREE.Mesh(new THREE.TorusGeometry(R, 0.5, 6, 128), b.m.teal); top.rotation.x = Math.PI / 2; top.position.y = 3; a.group.add(top);
    for (let q = 0; q < 70; q++) { const t = q / 70 * Math.PI * 2 + r() * 0.1, d = R + 8 + r() * 50; b.palm(Math.cos(t) * d, Math.sin(t) * d, 8 + r() * 7); }
    for (let q = 0; q < 8; q++) { const t = r() * Math.PI * 2, d = R + 25 + r() * 40; b.camel(Math.cos(t) * d, Math.sin(t) * d); }
    for (let q = 0; q < 24; q++) { const t = q / 24 * Math.PI * 2; b.lantern(Math.cos(t) * (R + 3), Math.sin(t) * (R + 3), 4); }
  },

  // متاهة البازار: شبكة شوارع بين كتل البيوت وساحة في الوسط
  bazaar(a) {
    const b = a.b, r = b.r, hw = a.hw, hd = a.hd;
    a.floor(stoneTex('#6e6258', 'rgba(20,10,5,0.35)', 32), hw / 5);
    const walls = [L(0xd8c2a0), L(0xc4a27a), L(0xe6d5b8)];
    const win = L(0x3a1f0c, { emissive: 0x3a2000 });
    const step = 80, B = 28; // المسافة بين مراكز الكتل ونصف عرض الكتلة
    const centers = [];
    for (let c = -hw + 50; c <= hw - 50 + 1; c += step) centers.push(c);
    for (const cx of centers) {
      for (const cz of centers) {
        if (Math.abs(cx) < 60 && Math.abs(cz) < 60) continue; // الساحة الوسطى
        // بعض الكتل أصغر لتتنوع عروض الأزقّة
        const bw = B - (r() < 0.3 ? 8 : 0), bd = B - (r() < 0.3 ? 8 : 0);
        b.house(cx, cz, { w: bw * 2, d: bd * 2, h: 9 + r() * 12, mat: walls[Math.floor(r() * 3)], windows: true, windowMat: win, dome: r() > 0.6, rot: 0 });
        a.rect(cx, cz, bw, bd);
        if (r() < 0.5) b.stall(cx, cz + bd + 2.5, 0);
      }
    }
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.5, 1.6, 32), b.m.wall); basin.position.y = 0.8; a.group.add(basin);
    const water = new THREE.Mesh(new THREE.CircleGeometry(8.3, 32), waterMat(0x1f9fb0)); water.rotation.x = -Math.PI / 2; water.position.y = 1.55; a.group.add(water);
    a.circle(0, 0, 9.5);
    for (const [x, z] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) { b.lantern(x, z, 6); a.circle(x, z, 0.8); }
    // شوارع: بين الكتل عند منتصف المسافة
    const streets = [];
    for (let i = 0; i < centers.length - 1; i++) streets.push((centers[i] + centers[i + 1]) / 2);
    for (const s of streets) {
      for (const c of centers) {
        if (r() < 0.5) continue;
        b.stringLights({ x: c - 20, z: s }, { x: c + 20, z: s }, 11);
      }
    }
    for (const s of [streets[1], streets[streets.length - 2]]) for (const c of [streets[1], streets[streets.length - 2]]) {
      const l = new THREE.PointLight(0xffb050, 1100, 180, 1.5); l.position.set(c, 15, s); a.group.add(l);
    }
    const l0 = new THREE.PointLight(0xffb050, 1100, 180, 1.5); l0.position.set(0, 15, 0); a.group.add(l0);
    // منحدرات ومنصّات في الشوارع الطويلة
    for (const s of streets) {
      if (r() < 0.5) a.jump(s, (r() - 0.5) * hd, r() < 0.5 ? 0 : Math.PI);
      else a.jump((r() - 0.5) * hw, s, r() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
      a.pad(s, (r() - 0.5) * hd * 1.2, r() < 0.5 ? 0 : Math.PI);
    }
    for (let t = -hw; t <= hw; t += 34) {
      for (const [x, z, rot] of [[t, hd + 12, Math.PI], [t, -hd - 12, 0], [hw + 12, t, -Math.PI / 2], [-hw - 12, t, Math.PI / 2]]) {
        b.house(x, z, { w: 32, d: 20, h: 14 + r() * 16, mat: walls[Math.floor(r() * 3)], dome: r() > 0.8, rot });
      }
    }
    b.mosque(0, -hd - 60, 0);
    b.mosque(hw + 70, 60, Math.PI / 2);
  },

  // ميناء الداو: رصيف ومخازن وأكوام صناديق والبحر شمالاً
  harbor(a) {
    const b = a.b, r = b.r, hw = a.hw, hd = a.hd;
    a.floor(canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#b89a6a'; g.fillRect(0, 0, w, h);
      const rr = rng(4);
      for (let y = 0; y < h; y += 32) { g.fillStyle = rr() > 0.5 ? 'rgba(90,60,30,0.15)' : 'rgba(255,240,200,0.1)'; g.fillRect(0, y, w, 30); g.fillStyle = 'rgba(50,30,15,0.5)'; g.fillRect(0, y + 30, w, 2); }
    }), hw / 6);
    const land = new THREE.Mesh(holedPlane(hw + 120, -hd - 239.5, hd + 0.5, { x: hw + 1, z0: -hd - 1, z1: hd }), L(0xc9b68e));
    land.rotation.x = -Math.PI / 2; a.group.add(land);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 4, 1.2, 2), L(0x6a5a48)); edge.position.set(0, 0.6, hd + 1); a.group.add(edge);
    for (let x = -hw + 10; x < hw; x += 20) { const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, 1.6, 10), L(0x222222)); bl.position.set(x, 0.8, hd - 1.5); a.group.add(bl); }
    const ware = [L(0xd8d2c4), L(0xb8a48a), L(0x9fb3c0)];
    for (let x = -hw; x <= hw; x += 40) b.house(x, -hd - 14, { w: 38, d: 24, h: 14 + r() * 6, mat: ware[Math.floor(r() * 3)], dome: false, rot: 0 });
    for (const sg of [-1, 1]) for (let z = -hd; z <= hd; z += 40) b.house(sg * (hw + 14), z, { w: 24, d: 38, h: 12 + r() * 6, mat: ware[Math.floor(r() * 3)], dome: false, rot: -sg * Math.PI / 2 });
    // مخازن داخلية تصنع ممرات
    for (const [x, z, w2, d2] of [[-hw * 0.55, -hd * 0.5, 26, 14], [hw * 0.55, -hd * 0.5, 26, 14], [0, -hd * 0.1, 34, 12], [-hw * 0.6, hd * 0.25, 18, 18], [hw * 0.6, hd * 0.25, 18, 18], [0, -hd * 0.72, 20, 10]]) {
      b.house(x, z, { w: w2 * 2, d: d2 * 2, h: 12, mat: ware[Math.floor(r() * 3)], dome: false, rot: 0 });
      a.rect(x, z, w2, d2);
    }
    const cols = [0xd62828, 0x1d70b8, 0x2a9d8f, 0xf2c14e, 0xf77f00];
    const paints = cols.map((c) => kinded(L(c), 'container'));
    let placed = 0;
    for (let q = 0; q < 160 && placed < 48; q++) {
      const x = (r() - 0.5) * (hw * 2 - 40), z = (r() - 0.5) * (hd * 2 - 40);
      const big = r() > 0.5;
      const w2 = big ? 7 : 4, d2 = big ? 3.5 : 4;
      if (a.solidAt(x, z, Math.max(w2, d2) + 12)) continue;
      const hgt = big ? 6 : 4 + Math.floor(r() * 2) * 4;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w2 * 2, hgt, d2 * 2), paints[q % cols.length]);
      m.position.set(x, hgt / 2, z); a.group.add(m);
      a.rect(x, z, w2, d2);
      placed++;
    }
    for (let q = 0; q < 9; q++) b.dhow(-hw + 30 + q * (hw * 2 - 60) / 8, hd + 22 + r() * 30, Math.PI / 2 + (r() - 0.5) * 0.3);
    b.lighthouse(hw - 20, hd - 20); a.circle(hw - 20, hd - 20, 3.5);
    for (let q = 0; q < 8; q++) {
      const x = (r() - 0.5) * hw * 1.6, z = (r() - 0.5) * hd * 1.6;
      if (!a.solidAt(x, z, 10)) a.jump(x, z, Math.floor(r() * 4) * Math.PI / 2);
    }
    for (let q = 0; q < 6; q++) {
      const x = (r() - 0.5) * hw * 1.6, z = (r() - 0.5) * hd * 1.6;
      if (!a.solidAt(x, z, 8)) a.pad(x, z, Math.floor(r() * 4) * Math.PI / 2);
    }
    for (let q = 0; q < 14; q++) b.lantern(-hw + 20 + q * (hw * 2 - 40) / 13, hd - 4, 6);
  },

  // معبد الأعمدة: بهو أعمدة عملاقة حول مسلّة، وساحات بأسوار وبوابات
  temple(a) {
    const b = a.b, r = b.r, hw = a.hw, hd = a.hd, m = nileMats();
    a.floor(stoneTex('#d3b27c', 'rgba(90,60,25,0.35)'), hw / 6);
    // السور الخارجي
    for (const [ax, az, bx, bz] of [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]]) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 40), ry = Math.atan2(bx - ax, bz - az);
      for (let q = 0; q < n; q++) {
        const t = (q + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ox = Math.sign(x) * (Math.abs(x) >= hw - 1 ? 2.5 : 0), oz = Math.sign(z) * (Math.abs(z) >= hd - 1 ? 2.5 : 0);
        const w = new THREE.Mesh(new THREE.BoxGeometry(5, 13, len / n), m.wall); w.position.set(x + ox, 6.5, z + oz); w.rotation.y = ry; a.group.add(w);
        const c = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.4, len / n), m.teal); c.position.set(x + ox, 13.6, z + oz); c.rotation.y = ry; a.group.add(c);
      }
    }
    // البهو الأوسط: أعمدة عملاقة تحمل عوارض
    const H = 24, step = 30;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const x = i * step, z = j * step;
      if (Math.abs(i) < 2 && Math.abs(j) < 2 || i === 0 || j === 0) continue;
      lotus(b, x, z, H, 3, m); a.circle(x, z, 4.2);
      if (i < 3 && i !== -1) { const q = new THREE.Mesh(new THREE.BoxGeometry(step + 3, 2.6, 4), m.wall); q.position.set(x + step / 2, H + 2.4, z); a.group.add(q); }
    }
    obelisk(b, 0, 0, 40, m); a.circle(0, 0, 6.8);
    // بوابات في الجهات الأربع، تمر السيارات من تحتها
    for (const [x, z, rot] of [[0, -150, 0], [0, 150, Math.PI], [-160, 0, Math.PI / 2], [160, 0, -Math.PI / 2]]) {
      pylon(b, x, z, rot, 26, m, 22);
      for (const s of [-1, 1]) { const o = s * (13 + 8.5); if (rot % Math.PI === 0) a.rect(x + o, z, 8.6, 4.4); else a.rect(x, z + o, 4.4, 8.6); }
    }
    // حراس حجريون يحفّون الطرق الأربعة
    for (const s of [-1, 1]) for (const o of [185, 215]) {
      for (const q of [-1, 1]) { guardian(b, q * 17, s * o, s > 0 ? Math.PI : 0, 0.9, m); a.rect(q * 17, s * o, 3, 7); }
      if (o === 185) for (const q of [-1, 1]) { guardian(b, s * 205, q * 17, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0.9, m); a.rect(s * 205, q * 17, 7, 3); }
    }
    // أربع ساحات في الأركان: مسلّة وأسوار قصيرة وبركة أو كتل حجرية
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = sx * 172, cz = sz * 160;
      if (sx === sz) {
        const p = new THREE.Mesh(new THREE.CircleGeometry(20, 40), waterMat(0x1f8fa0)); p.rotation.x = -Math.PI / 2; p.position.set(cx, 0.3, cz); a.group.add(p);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(20.5, 1, 6, 40), m.a); rim.rotation.x = Math.PI / 2; rim.position.set(cx, 0.3, cz); a.group.add(rim); a.circle(cx, cz, 21);
        for (let q = 0; q < 6; q++) { const t = q / 6 * 6.283; b.palm(cx + Math.cos(t) * 25, cz + Math.sin(t) * 25, 10 + r() * 4); a.circle(cx + Math.cos(t) * 25, cz + Math.sin(t) * 25, 1.2); }
      } else { pyramid(b, cx, cz, 38, m); a.rect(cx, cz, 19.5, 19.5); }
      wallMesh(a, cx - sx * 45, cz + 12, cx - sx * 45, cz + 42 * sz, 3, 6, m.wall);
      obelisk(b, cx + sx * 45, cz - sz * 46, 20, m); a.circle(cx + sx * 45, cz - sz * 46, 3.4);
    }
    let n = 0;
    for (let q = 0; q < 200 && n < 26; q++) {
      const x = (r() - 0.5) * (hw * 2 - 40), z = (r() - 0.5) * (hd * 2 - 40);
      if (Math.abs(x) < 110 && Math.abs(z) < 110 || a.solidAt(x, z, 15)) continue;
      // أعمدة مكسورة وكتل ساقطة
      if (n % 3) { const h = 3 + r() * 6, c = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, h, 14), m.col); c.position.set(x, h / 2, z); a.group.add(c); a.circle(x, z, 2.4); }
      else { const c = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 7), m.wall); c.position.set(x, 2.25, z); a.group.add(c); a.rect(x, z, 3.5, 3.5); }
      n++;
    }
    for (const [x, z, rot] of [[0, -112, 0], [0, 112, Math.PI], [-118, 0, Math.PI / 2], [118, 0, -Math.PI / 2], [105, -115, 2.36], [-105, 115, -0.79], [230, -60, 0], [-230, 60, Math.PI]]) if (!a.solidAt(x, z, 6)) a.jump(x, z, rot);
    for (const [x, z, rot] of [[60, 0, Math.PI / 2], [-60, 0, -Math.PI / 2], [0, 60, 0], [0, -60, Math.PI], [120, -200, Math.PI / 2], [-120, 200, -Math.PI / 2]]) if (!a.solidAt(x, z, 6)) a.pad(x, z, rot);
    for (const [x, z] of [[-60, -110], [60, -110], [-60, 110], [60, 110], [-125, -60], [125, -60], [-125, 60], [125, 60]]) if (!a.solidAt(x, z, 3)) { b.lantern(x, z, 7); a.circle(x, z, 0.8); }
    // الأهرامات والنخيل خارج السور
    pyramid(b, -170, -hd - 170, 190, m, 0.2); pyramid(b, 60, -hd - 240, 230, m, 0.2); pyramid(b, 270, -hd - 150, 130, m, 0.2); pyramid(b, hw + 200, 120, 150, m, 0.2);
    for (let q = 0; q < 44; q++) { const s = q % 4, u = (r() - 0.5) * 2 * hw, d = 14 + r() * 40; b.palm(s < 2 ? u : (s === 2 ? -1 : 1) * (hw + d), s < 2 ? (s ? 1 : -1) * (hd + d) : u, 10 + r() * 6); }
  },

  // ساحة الأضواء: منصة نيون بين الأبراج
  lights(a) {
    const R = a.R, b = a.b, r = b.r, m = cityMats(), [cy, pk, am, vi] = m.glow, tang = (t) => Math.atan2(-Math.sin(t), Math.cos(t));
    a.floor(canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#2c2f48'; g.fillRect(0, 0, w, h);
      const rr = rng(9);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `rgba(${rr() > 0.5 ? '190,200,255' : '0,0,20'},${0.04 + rr() * 0.1})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); }
      g.strokeStyle = '#2aa8c0'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
      g.strokeStyle = 'rgba(200,90,200,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
      star8(g, w / 2, h / 2, 46, null, 'rgba(255,190,90,.6)');
    }), R / 16);
    const flat = (geo, mat, y) => { const q = new THREE.Mesh(geo, mat); q.rotation.x = -Math.PI / 2; q.position.y = y; q.userData.noShadow = true; a.group.add(q); };
    for (const [d, mat] of [[60, am], [122, cy], [186, pk]]) flat(new THREE.RingGeometry(d - 0.5, d + 0.5, 96), mat, 0.06);
    // السور: لوح داكن بثلاثة خطوط ضوء
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R + 1, R + 1, 9, 96, 1, true), L(0x2a2c48, { side: THREE.DoubleSide })); wall.position.y = 4.5; a.group.add(wall);
    for (const [y, mat] of [[1.4, pk], [5, vi], [9, cy]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.6, 0.35, 6, 128), mat); t.rotation.x = Math.PI / 2; t.position.y = y; a.group.add(t); }
    // النجمة الثمانية الدوّارة في الوسط (مجسّم ضوئي فوق قاعدة)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, 3, 8), m.dark); base.position.y = 1.5; a.group.add(base); a.circle(0, 0, 11);
    for (const [q, mat] of [[0, cy], [Math.PI / 4, am]]) { const s = new THREE.Mesh(new THREE.TorusGeometry(10, 0.7, 6, 4), mat); s.position.y = 19; s.rotation.z = q; a.group.add(s); const s2 = s.clone(); s2.rotation.set(0, Math.PI / 2, q); a.group.add(s2); }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 26, 8), vi); beam.position.y = 14; a.group.add(beam);
    // حواجز ضوئية مقوّسة بفتحات واسعة
    const arc = (rad, n, gap, mat) => {
      for (let q = 0; q < n; q++) for (let j = 0; j < 4; j++) {
        const t0 = q / n * 6.283 + gap, t1 = (q + 1) / n * 6.283 - gap, u0 = t0 + (t1 - t0) * j / 4, u1 = t0 + (t1 - t0) * (j + 1) / 4;
        const w = wallMesh(a, Math.cos(u0) * rad, Math.sin(u0) * rad, Math.cos(u1) * rad, Math.sin(u1) * rad, 2.4, 4.6, m.dark);
        const len = w.geometry.parameters.depth;
        for (const y of [4.8, 1.6]) { const e = new THREE.Mesh(new THREE.BoxGeometry(y > 2 ? 2.6 : 2.7, 0.35, len), mat); e.position.set(w.position.x, y, w.position.z); e.rotation.y = w.rotation.y; a.group.add(e); }
        if (!j) for (const t of [t0, t1]) { const x = Math.cos(t) * rad, z = Math.sin(t) * rad, p = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 8, 8), m.dark), l = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), mat); p.position.set(x, 4, z); l.position.set(x, 9.6, z); a.group.add(p, l); a.circle(x, z, 2); }
      }
    };
    arc(92, 6, 0.24, cy); arc(168, 9, 0.17, pk);
    // أبراج صغيرة وصناديق مضيئة للاختباء
    let n = 0;
    for (let q = 0; q < 300 && n < 34; q++) {
      const t = r() * 6.283, d = 40 + r() * (R - 60), x = Math.cos(t) * d, z = Math.sin(t) * d, w = 3.5 + r() * 2.5;
      if (a.solidAt(x, z, w + 13)) continue;
      const h = n % 4 ? 4 + r() * 4 : 16 + r() * 12, e = m.glow[n % 4];
      const c = new THREE.Mesh(new THREE.BoxGeometry(w * 2, h, w * 2), n % 4 ? m.dark : m.body[n % 3]); c.position.set(x, h / 2, z); a.group.add(c);
      for (const y of n % 4 ? [h] : [h, h * 0.5]) { const s = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.4, 0.4, w * 2 + 0.4), e); s.position.set(x, y, z); a.group.add(s); }
      a.rect(x, z, w, w); n++;
    }
    for (let q = 0; q < 6; q++) { const t = q / 6 * 6.283 + 0.52; a.jump(Math.cos(t) * 62, Math.sin(t) * 62, tang(t)); }
    for (let q = 0; q < 9; q++) { const t = q / 9 * 6.283 + 0.35, x = Math.cos(t) * 130, z = Math.sin(t) * 130; if (!a.solidAt(x, z, 7)) a.jump(x, z, tang(t)); }
    for (let q = 0; q < 8; q++) { const t = q / 8 * 6.283, x = Math.cos(t) * 214, z = Math.sin(t) * 214; if (!a.solidAt(x, z, 6)) a.pad(x, z, tang(t)); }
    for (let q = 0; q < 4; q++) { const t = q / 4 * 6.283 + 0.785, l = new THREE.PointLight([0x60e8ff, 0xff70c0][q % 2], 1000, 190, 1.5); l.position.set(Math.cos(t) * 130, 16, Math.sin(t) * 130); a.group.add(l); }
    for (let q = 0; q < 20; q++) { const t = q / 20 * 6.283; b.lamps.push({ x: Math.cos(t) * (R - 3), y: 5, z: Math.sin(t) * (R - 3) }); }
    // المدينة حول المنصة ولوحاتها
    for (let q = 0; q < 34; q++) { const t = q / 34 * 6.283 + r() * 0.1, d = R + 34 + r() * 46; cityTower(b, Math.cos(t) * d, Math.sin(t) * d, 40 + r() * 80, 15 + r() * 9, m, q); }
    for (let q = 0; q < 34; q++) { const t = q / 34 * 6.283, d = R + 130 + r() * 200; cityTower(b, Math.cos(t) * d, Math.sin(t) * d, 100 + r() * 160, 24 + r() * 14, m, q + 1); }
    ['ساحة الأضواء', 'رالي الرمال', 'المستقبل هنا', 'انطلق!'].forEach((s, q) => { const t = q / 4 * 6.283 + 0.4; billboard(a.group, Math.cos(t) * (R + 4), 17, Math.sin(t) * (R + 4), -t - Math.PI / 2, 40, s, ['#2a1a6a', '#6a1048', '#0e4a5a', '#3a1a5a'][q], ['#24e0e8', '#ffb03a', '#ff3fa4', '#24e0e8'][q]); });
  },

  // ملعب كرة السيارات: عشب بخطوط، ومرميان، ومدرجات
  pitch(a) {
    const b = a.b, X = a.hw, Z = a.hd, GW = a.goalW = 21, white = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const tex = canvasTex(2048, 1280, (g, w, h) => {
      const sx = w / (X * 2 + 4), r = rng(4);
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#5f8f45' : '#527f3b'; g.fillRect(i * w / 16, 0, w / 16 + 1, h); }
      for (let i = 0; i < 30000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(210,225,140,.12)' : 'rgba(8,40,8,.12)'; g.fillRect(r() * w, r() * h, 2, 3); }
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 9; g.strokeRect(14, 14, w - 28, h - 28);
      g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2, h - 14); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 26 * sx, 0, 7); g.stroke();
      g.save(); g.translate(w / 2, h / 2); star8(g, 0, 0, 9 * sx, null, 'rgba(255,255,255,.85)'); g.restore();
      for (const s of [0, 1]) { const x0 = s ? w - 14 - 34 * sx : 14; g.strokeRect(x0, h / 2 - 34 * sx, 34 * sx, 68 * sx); g.fillStyle = s ? 'rgba(60,130,255,.2)' : 'rgba(230,57,70,.2)'; g.fillRect(x0, h / 2 - 34 * sx, 34 * sx, 68 * sx); }
    });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 + 4, Z * 2 + 4), new THREE.MeshLambertMaterial({ map: tex })); f.rotation.x = -Math.PI / 2; f.position.y = 0.02; a.group.add(f);
    // سور منخفض بلونين، وفتحتا المرميين
    const cols = [L(0xf4ead4), L(0x1aa39a)], wall = (x, z, w, d, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, d), m); q.position.set(x, 1.7, z); a.group.add(q); };
    for (let i = 0, n = Math.round(X / 5); i < n; i++) for (const s of [-1, 1]) wall(-X + (i + 0.5) * 2 * X / n, s * (Z + 1), 2 * X / n, 2, cols[i % 2]);
    for (let i = 0, n = Math.round((Z - GW) / 5); i < n; i++) for (const s of [-1, 1]) for (const e of [-1, 1]) wall(s * (X + 1), e * (GW + (i + 0.5) * (Z - GW) / n), 2, (Z - GW) / n, cols[i % 2]);
    // المرميان: قائمان وعارضة وشبكة
    const net = canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } });
    net.wrapS = net.wrapT = THREE.RepeatWrapping; net.repeat.set(5, 2);
    const nm = new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false }), GH = a.goalH = 14;
    for (const s of [-1, 1]) {
      const c = new THREE.MeshLambertMaterial({ color: s < 0 ? 0xe63946 : 0x3a86ff, emissive: s < 0 ? 0x5a0c12 : 0x0c2a5a }), x = s * (X + 0.5);
      for (const e of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, GH, 14), c); p.position.set(x, GH / 2, e * GW); a.group.add(p); const sn = new THREE.Mesh(new THREE.PlaneGeometry(12, GH), nm); sn.position.set(x + s * 6, GH / 2, e * GW); a.group.add(sn); }
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, GW * 2 + 1.8, 14), c); t.rotation.x = Math.PI / 2; t.position.set(x, GH, 0); a.group.add(t);
      const bk = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2, GH), nm); bk.rotation.y = Math.PI / 2; bk.position.set(x + s * 12, GH / 2, 0); a.group.add(bk);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(12, GW * 2), nm); top.rotation.x = -Math.PI / 2; top.position.set(x + s * 6, GH, 0); a.group.add(top);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(13, GW * 2), c); fl.rotation.x = -Math.PI / 2; fl.position.set(x + s * 6.5, 0.04, 0); a.group.add(fl);
    }
    // مدرجات مزدحمة، وأبراج إضاءة، ونخيل خلفها
    const stand = L(0xc9a273), seats = [], r = b.r;
    for (const s of [-1, 1]) for (let j = 0; j < 5; j++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(X * 2, 2 + j * 1.8, 3.4), stand); m.position.set(0, 1 + j * 0.9, s * (Z + 7 + j * 3.4)); a.group.add(m);
      for (let x = -X + 2; x < X - 2; x += 2.3) if (r() > 0.22) seats.push([x + r() * 0.8, 2 + j * 1.8, s * (Z + 7 + j * 3.4)]);
    }
    const bd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 0.9, 1, 5), kinded(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'crowd'), seats.length), hd = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 5, 4), kinded(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'crowd'), seats.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color(), wear = [0xe63946, 0xffffff, 0x3a86ff, 0xffffff, 0xf2c14e, 0x1b1b1b], skins = [0xc68642, 0xa86b3c, 0xe0ac69, 0x8d5524];
    seats.forEach((q, i) => { bd.setMatrixAt(i, m4.makeTranslation(q[0], q[1] + 0.8, q[2])); bd.setColorAt(i, c.set(wear[Math.floor(r() * 6)])); hd.setMatrixAt(i, m4.makeTranslation(q[0], q[1] + 1.8, q[2])); hd.setColorAt(i, c.set(skins[Math.floor(r() * 4)])); });
    for (const m of [bd, hd]) { m.userData.keep = m.userData.noShadow = true; m.computeBoundingSphere(); a.group.add(m); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (X + 14), z = sz * (Z + 16), p = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.3, 40, 10), L(0x8a8f98)); p.position.set(x, 20, z); a.group.add(p);
      const h = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 1.4), new THREE.MeshBasicMaterial({ color: 0xfff6dd })); h.position.set(x, 41, z); h.rotation.y = Math.atan2(-x, -z); a.group.add(h);
    }
    for (let q = 0; q < 40; q++) { const t = q / 40 * 6.283, d = X + 62 + r() * 40; b.palm(Math.cos(t) * d, Math.sin(t) * d, 9 + r() * 6); }
    for (const s of [-1, 1]) for (const e of [-1, 1]) { a.pad(s * X * 0.45, e * Z * 0.72, s > 0 ? -Math.PI / 2 : Math.PI / 2); a.boxSpots.push(new THREE.Vector3(s * X * 0.62, 1.4, e * Z * 0.35), new THREE.Vector3(s * X * 0.25, 1.4, e * Z * 0.6), new THREE.Vector3(s * X * 0.88, 1.4, e * Z * 0.8)); }
    a.boxSpots.push(new THREE.Vector3(0, 1.4, Z * 0.82), new THREE.Vector3(0, 1.4, -Z * 0.82));
    a.noBoxes = true;
  },

  // وادي الأعمدة: أعمدة صخرية وهضاب داخل جرف دائري
  rocks(a) {
    const R = a.R, b = a.b, r = b.r, k = R / 170;
    a.floor(sandTex('#cf8256'), R / 10, 'sand');
    const reds = [kinded(L(0xb4502a), 'rock'), kinded(L(0x9c4024), 'rock'), kinded(L(0xc8683a), 'rock')];
    const cliffGeo = new THREE.CylinderGeometry(R + 6, R + 22, 50, 96, 3, true);
    const pos = cliffGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) { const f = 1 + (Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.04; pos.setX(i, pos.getX(i) * f); pos.setZ(i, pos.getZ(i) * f); }
    cliffGeo.computeVertexNormals();
    const cliff = new THREE.Mesh(cliffGeo, kinded(L(0xa84a28, { side: THREE.DoubleSide }), 'rock')); cliff.position.y = 24; a.group.add(cliff);
    for (const [x, z, rad] of [[60, 40, 22], [-70, -50, 26], [-40, 90, 18], [90, -80, 20], [150, 60, 20], [-150, 40, 22], [20, -160, 24], [-20, 170, 18]]) {
      b.mesa(x * k, z * k, rad, 30 + r() * 20, reds[Math.floor(r() * 3)]);
      a.circle(x * k, z * k, rad * 0.95);
    }
    let n = 0;
    for (let q = 0; q < 200 && n < 50; q++) {
      const x = (r() - 0.5) * R * 1.8, z = (r() - 0.5) * R * 1.8;
      const rad = 3 + r() * 5;
      if (a.solidAt(x, z, rad + 14) || Math.hypot(x, z) < 26) continue;
      const hgt = 14 + r() * 22;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.7, rad, hgt, 7), reds[q % 3]);
      m.position.set(x, hgt / 2, z); m.rotation.y = r() * 3; a.group.add(m);
      a.circle(x, z, rad);
      n++;
    }
    for (const [x, z, rot] of [[0, 0, 0], [0, 110 * k, Math.PI / 2]]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(16, 3.5, 6, 18, Math.PI), reds[1]);
      arch.position.set(x, 0, z); arch.rotation.y = rot; arch.scale.y = 1.1; a.group.add(arch);
      const cx = Math.cos(rot) * 16, cz = -Math.sin(rot) * 16;
      a.circle(x + cx, z + cz, 3.5); a.circle(x - cx, z - cz, 3.5);
    }
    const tang = (t) => Math.atan2(-Math.sin(t), Math.cos(t));
    for (let q = 0; q < 10; q++) { const t = q / 10 * Math.PI * 2 + 0.3, d = (q % 2 ? 80 : 130) * k; const x = Math.cos(t) * d, z = Math.sin(t) * d; if (!a.solidAt(x, z, 8)) a.jump(x, z, tang(t)); }
    for (let q = 0; q < 6; q++) { const t = q / 6 * Math.PI * 2 + 0.8; const x = Math.cos(t) * 100 * k, z = Math.sin(t) * 100 * k; if (!a.solidAt(x, z, 6)) a.pad(x, z, tang(t)); }
    for (let q = 0; q < 8; q++) { const t = r() * Math.PI * 2, d = R - 25; const x = Math.cos(t) * d, z = Math.sin(t) * d; if (!a.solidAt(x, z, 8)) { b.tent(x, z); a.circle(x, z, 4.5); } }
    for (let q = 0; q < 16; q++) { const t = r() * Math.PI * 2, d = 30 + r() * (R - 50); const x = Math.cos(t) * d, z = Math.sin(t) * d; if (!a.solidAt(x, z, 6)) { b.acacia(x, z); a.circle(x, z, 0.6); } }
  },
};
