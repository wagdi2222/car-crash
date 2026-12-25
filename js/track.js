// حلبة السباق: منحنى مغلق + الطريق + بيئة المكان وديكوره
import * as THREE from '../lib/three.module.min.js';
import { rng, canvasTex, textTexture, Builder } from './scenery.js';
import { Cut } from './cuts.js';
import { HeightField, roadHeights } from './terrain.js';
import { PLACES } from './places.js';
import { U, kinded, tiered, skyMaterial, waterMat, horizonTerrain } from './gfx.js';

export const ROAD_W = 24;
export const LIMIT = ROAD_W / 2 + 13; // حدود الحلبة الجانبية

// السماء والإضاءة والأرض: مشتركة بين حلبات السباق وساحات المعركة
// مستطيل أو دائرة واسعة في وسطها فراغ. الطبقات الضخمة المتراكبة بفارق سنتيمترات تومض على بعض المعالجات،
// لذلك نفرغ ما تحت الساحة بدل رسم طبقة فوق أخرى. h: {R} أو {x, z0, z1}
export function holedPlane(x, z0, z1, h) {
  const rect = (T, X, a, b) => { const s = new T(); s.moveTo(-X, -b); s.lineTo(X, -b); s.lineTo(X, -a); s.lineTo(-X, -a); s.closePath(); return s; };
  const s = rect(THREE.Shape, x, z0, z1);
  if (h.R) { const c = new THREE.Path(); c.absarc(0, 0, h.R, 0, Math.PI * 2, true); s.holes.push(c); } else s.holes.push(rect(THREE.Path, h.x, h.z0, h.z1));
  return new THREE.ShapeGeometry(s, 48);
}

export function buildEnvironment(group, scene, theme, seed, hole) {
  const s = theme.sky;
  const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), skyMaterial(theme));
  sky.frustumCulled = false;
  sky.renderOrder = 1; // تُرسم بعد الأرض والمباني فلا نحسب ما تحجبه
  sky.userData.h = true;
  group.add(sky);

  scene.fog = new THREE.Fog(theme.fog[0], theme.fog[1], theme.fog[2]);
  // إضاءة بتباين واقعي: شمس قوية وظلال أعمق (وفي الليل قمر أوضح)
  const night = !!s.moon;
  group.add(new THREE.HemisphereLight(theme.hemi[0], theme.hemi[1], theme.hemi[2] * (night ? 1.7 : 0.95)));
  const sun = new THREE.DirectionalLight(theme.sun[0], theme.sun[1] * (night ? 1.7 : 2.0));
  U.uSunDir.value.copy(v3(s.sun)).normalize();
  U.uSunFog.value.setRGB(s.sunCol[0], s.sunCol[1] * 0.8, s.sunCol[2] * 0.5).multiplyScalar(night ? 0.05 : 0.75);
  U.uLeaf.value = night ? 0.03 : 0.2;
  U.uRip.value = theme.dunes && theme.scenery !== 'mountain' && theme.horizon !== 'mountain' ? 1 : 0;
  sun.position.copy(v3(s.sun)).multiplyScalar(500);
  // ظلال تتبع اللاعب (تُفعَّل حسب إعداد الجودة)
  sun.castShadow = true;
  sun.shadow.camera.left = -75; sun.shadow.camera.right = 75;
  sun.shadow.camera.top = 75; sun.shadow.camera.bottom = -75;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 500;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  sun.userData.dir = v3(s.sun).normalize();
  group.add(sun, sun.target);

  const r = rng(seed);
  const gd = theme.ground;
  const groundMat = theme.water ? waterMat(theme.water) : kinded(new THREE.MeshLambertMaterial({ color: gd.base }), 'sand');
  const ground = new THREE.Mesh(hole ? holedPlane(1500, -1500, 1500, hole) : new THREE.PlaneGeometry(3000, 3000, 24, 24), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05; ground.userData.h = true;
  group.add(ground);

  if (theme.dunes) {
    const style = theme.horizon || (theme.scenery === 'canyon' || theme.layout === 'rocks' ? 'canyon' : theme.scenery === 'mountain' ? 'mountain' : 'desert');
    const hz = horizonTerrain(style, theme.dunes, r); hz.userData.h = true;
    group.add(hz);
  }
  return { sky, sun };
}

export class Track {
  constructor(scene, course) {
    this.kind = 'race';
    this.course = course;
    this.theme = course.theme;
    this.scene = scene;
    this.curve = new THREE.CatmullRomCurve3(course.ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
    this.N = 600;
    this.length = this.curve.getLength();
    this.points = []; this.tangents = []; this.rights = [];
    for (let i = 0; i < this.N; i++) {
      const t = i / this.N;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).setY(0).normalize();
      this.points.push(p);
      this.tangents.push(tan);
      this.rights.push(new THREE.Vector3(-tan.z, 0, tan.x));
    }
    this.boxSpots = [];
    this.padSpots = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    const seed = course.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    // التضاريس: ارتفاع الطريق والأرض المحيطة به
    this.H = roadHeights(course.hills, this.N);
    const sc = this.theme.scenery;
    this.cut = new Cut(this, LIMIT); // الممر السري
    this.field = new HeightField(this, this.H, LIMIT + 4, { cut: this.cut.ok ? this.cut : null, dunes: this.theme.rough || (sc === 'desert' ? 3.2 : sc === 'canyon' ? 2.5 : sc === 'mountain' ? 5 : 0), low: this.theme.water ? -2.5 : -1 });
    this.env = buildEnvironment(this.group, scene, this.theme, seed);
    this.sandMat = kinded(new THREE.MeshLambertMaterial({ color: this.theme.ground.base, side: THREE.DoubleSide }), 'sand');
    this.wallGaps = [];
    this.buildRoad();
    this.cut.build(this.group, this.wallGaps);
    this.buildStartGate();
    this.buildFestival();
    this.buildPads();
    this.jumpSpots = [];
    this.buildJumps();
    this.b = new Builder(this.group, rng(seed + 1), this.theme);
    if (PLACES[sc]) PLACES[sc](this);
    else ({ desert: () => this.sceneryDesert(), souq: () => this.scenerySouq(), coast: () => this.sceneryCoast(), canyon: () => this.sceneryCanyon(), mountain: () => this.sceneryMountain() })[this.theme.scenery]();
    this.b.scatter(this.theme, (rr) => this.scatterSpot(rr));
    for (const i of course.boxes) {
      const p = this.points[i], r = this.rights[i];
      for (const lat of [-8, -2.7, 2.7, 8]) this.boxSpots.push(new THREE.Vector3(p.x + r.x * lat, 1.4, p.z + r.z * lat));
    }
    this.raise();
    const land = this.field.mesh(this.sandMat);
    land.userData.h = land.userData.keep = land.userData.noShadow = true;
    this.group.add(land);
  }

  // ارتفاع الأرض عند أي نقطة
  ground(x, z) { return this.field.at(x, z); }

  // رفع الديكور كله إلى مستوى الأرض تحته
  raise() {
    const f = this.field, y = (x, z, r) => Math.max(0, f.low(x, z, r)), e = 13;
    for (const o of this.group.children) {
      if (o.userData.h || o.isLight && !o.isPointLight || o === this.env.sun.target) continue;
      if (o.isInstancedMesh) { const a = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) a[i * 16 + e] += y(a[i * 16 + 12], a[i * 16 + 14], 0.3); o.computeBoundingSphere(); }
      else o.position.y += y(o.position.x, o.position.z, o.userData.r || 3);
    }
    for (const l of this.b.lamps) { l.g = y(l.x, l.z, 3); l.y += l.g; }
  }

  // ---------- واجهة موحّدة يستخدمها الكارت والمقذوفات ----------
  nearest(pos, hint = -1) {
    const N = this.N;
    let best = 0, bd = Infinity;
    const from = hint < 0 ? 0 : -30, to = hint < 0 ? N - 1 : 30;
    for (let k = from; k <= to; k++) {
      const i = hint < 0 ? k : (hint + k + N) % N;
      const p = this.points[i];
      const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    const p = this.points[best], r = this.rights[best];
    const lat = (pos.x - p.x) * r.x + (pos.z - p.z) * r.z;
    return { i: best, lat, dist: Math.sqrt(bd) };
  }

  surface(pos, hint, k) {
    if (k && k.cutJ >= 0) return { i: hint, offroad: false };
    const n = this.nearest(pos, hint);
    return { i: n.i, offroad: Math.abs(n.lat) > ROAD_W / 2 + 2.2 };
  }

  // إبقاء السيارة داخل الحدود
  bound(k) {
    if (k.cutJ >= 0) { const c = this.cut.bound(k); if (c) return c; }
    const n = this.nearest(k.pos, k.idx);
    let wall = false;
    if (Math.abs(n.lat) > LIMIT && !k.bot && this.cut.enter(k)) return this.cut.bound(k) || { i: n.i, wall: false };
    if (Math.abs(n.lat) > LIMIT) {
      const r = this.rights[n.i];
      const over = n.lat - Math.sign(n.lat) * LIMIT;
      k.pos.x -= r.x * over; k.pos.z -= r.z * over;
      // نعدّل الاتجاه فقط إن كانت السيارة متجهة نحو الجدار، وبقدر ما هي متجهة إليه
      const sg = Math.sign(n.lat);
      const into = (Math.sin(k.heading) * r.x + Math.cos(k.heading) * r.z) * sg;
      if (into > 0) {
        k.wallV = into * Math.abs(k.speed);
        const t = this.tangents[n.i];
        const ta = Math.atan2(t.x, t.z);
        let d = ta - k.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI;
        k.heading += d * Math.min(1, 0.1 + into * 0.5);
      }
      wall = true;
    }
    return { i: n.i, wall };
  }

  blocked(pos, obj) {
    const n = this.nearest(pos, obj.idx);
    obj.idx = n.i;
    return Math.abs(n.lat) > LIMIT + 1 && !this.cut.inside(pos.x, pos.z);
  }

  spawn(slot) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const i = (this.N - 6 - row * 4) % this.N;
    const p = this.points[i], r = this.rights[i], t = this.tangents[i];
    const lat = col ? 4.5 : -4.5;
    return { x: p.x + r.x * lat, z: p.z + r.z * lat, h: Math.atan2(t.x, t.z), i };
  }

  distToRoad(x, z) {
    let bd = Infinity;
    for (let i = 0; i < this.N; i += 3) {
      const p = this.points[i];
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) bd = d;
    }
    bd = Math.sqrt(bd);
    // الديكور يبتعد عن الممر السري أيضاً
    return this.cut.ok ? Math.min(bd, this.cut.near(x, z).d + LIMIT - 9) : bd;
  }

  // موضع عشوائي بجانب الطريق (للديكور)
  place(minD, maxD, tries = 40) {
    const r = this.b.r;
    for (let k = 0; k < tries; k++) {
      const i = Math.floor(r() * this.N);
      const p = this.points[i], rt = this.rights[i];
      const s = r() > 0.5 ? 1 : -1;
      const d = minD + r() * (maxD - minD);
      const x = p.x + rt.x * d * s, z = p.z + rt.z * d * s;
      if (this.distToRoad(x, z) > minD - 1) return [x, z, i, s];
    }
    return null;
  }

  // مكان عشوائي للحصى والشجيرات بجانب الطريق
  scatterSpot(rr) {
    const i = Math.floor(rr() * this.N), p = this.points[i], r = this.rights[i], s = rr() > 0.5 ? 1 : -1;
    const near = rr() < 0.3, d = near ? ROAD_W / 2 + 7 + rr() * 5 : LIMIT + 3 + rr() * rr() * 45;
    const x = p.x + r.x * d * s, z = p.z + r.z * d * s;
    return this.distToRoad(x, z) > ROAD_W / 2 + 5 ? [x, z, near ? 0.55 : 1] : null;
  }

  // شريط على طول المسار بين إزاحتين جانبيتين (بارتفاعين مختلفين إن لزم)، مع إحداثيات نسيج بالأمتار
  ribbon(a, b, y, mat, y2 = y, tile = 4, on = null) {
    const N = this.N, pos = [], idx = [], uv = [];
    let v = 0;
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = this.points[k], r = this.rights[k];
      if (i > 0) v += this.points[(i - 1) % N].distanceTo(p) / tile;
      pos.push(p.x + r.x * a, y + this.H[k], p.z + r.z * a, p.x + r.x * b, y2 + this.H[k], p.z + r.z * b);
      uv.push(0, v, 1, v);
      if (i < N && (!on || on(i))) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.userData.h = true;
    this.group.add(m);
    return m;
  }

  buildRoad() {
    const N = this.N, th = this.theme;
    // كتفا الطريق الرمليان حتى الجدار
    // شريط لكل جانب: لو مرّا تحت الطريق لظهر الرمل فوقه عند المنعطفات المائلة
    this.ribbon(-(LIMIT + 1.5), -ROAD_W / 2 + 0.3, -0.03, this.sandMat);
    this.ribbon(ROAD_W / 2 - 0.3, LIMIT + 1.5, -0.03, this.sandMat);
    const roadTex = roadTexture(th);
    const pos = [], uv = [], idx = [];
    let v = 0;
    const hw = ROAD_W / 2;
    for (let i = 0; i <= N; i++) {
      const k = i % N, p = this.points[k], r = this.rights[k];
      if (i > 0) v += this.points[(i - 1) % N].distanceTo(p) / 24;
      pos.push(p.x - r.x * hw, 0.02 + this.H[k], p.z - r.z * hw, p.x + r.x * hw, 0.02 + this.H[k], p.z + r.z * hw);
      uv.push(0, v, 1, v);
      if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const road = new THREE.Mesh(geo, tiered(kinded(new THREE.MeshStandardMaterial({ map: roadTex, roughness: th.scenery === 'souq' ? 0.55 : 0.82, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide }), 'road'), 'medium'));
    road.userData.h = true; this.group.add(road);

    // حواف مخططة مرتفعة قليلاً، بحدود واضحة بين اللونين وآثار إطارات
    const css = (c) => '#' + new THREE.Color(c).getHexString();
    const curbTex = canvasTex(64, 128, (g, w, h) => {
      g.fillStyle = css(th.curb[0]); g.fillRect(0, 0, w, h / 2);
      g.fillStyle = css(th.curb[1]); g.fillRect(0, h / 2, w, h / 2);
      const r = rng(8);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,15,10,${0.04 + r() * 0.1})`; g.fillRect(r() * w, r() * h, 3 + r() * 16, 1 + r() * 2); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 2); g.fillRect(0, h / 2, w, 2); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
    });
    curbTex.wrapS = curbTex.wrapT = THREE.RepeatWrapping;
    const curbMat = kinded(new THREE.MeshLambertMaterial({ map: curbTex, side: THREE.DoubleSide }), 'road');
    this.ribbon(-hw - 1.5, -hw, 0.16, curbMat, 0.04);
    this.ribbon(hw, hw + 1.5, 0.04, curbMat, 0.16);

    // جدران حجرية مجسّمة: وجه داخلي، وسطح علوي ملوّن، ووجه خارجي
    const wallTex = canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = th.wall.base; g.fillRect(0, 0, w, h);
      const r = rng(6), bh = h / 4;
      for (let q = 0; q < 4; q++) for (let x = q % 2 ? -32 : 0; x < w; x += 64) {
        const l = r();
        g.fillStyle = l > 0.5 ? `rgba(255,240,215,${(l - 0.5) * 0.4})` : `rgba(30,15,5,${(0.5 - l) * 0.5})`;
        g.fillRect(x, q * bh, 64, bh);
        g.fillStyle = 'rgba(255,245,225,.2)'; g.fillRect(x + 2, q * bh + 2, 60, 2);
        g.fillStyle = 'rgba(15,8,2,.5)'; g.fillRect(x, q * bh + bh - 3, 64, 3); g.fillRect(x + 61, q * bh, 3, bh);
      }
    });
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    const wallMat = new THREE.MeshLambertMaterial({ map: wallTex, side: THREE.DoubleSide });
    const capMat = new THREE.MeshLambertMaterial({ color: th.wall.top, side: THREE.DoubleSide });
    // فتحتا الممر السري في الجدار
    const gap = (i, s) => { const p = this.points[i % N], r = this.rights[i % N]; return this.cut.ok && this.cut.gap(p.x + r.x * (LIMIT + 1.5) * s, p.z + r.z * (LIMIT + 1.5) * s); };
    for (const s of [-1, 1]) for (let i = 0, from = -1; i <= N; i++) {
      const g = i < N && gap(i, s), W = (k) => { const p = this.points[(k + N) % N], r = this.rights[(k + N) % N]; return new THREE.Vector3(p.x + r.x * (LIMIT + 1.4) * s, 0, p.z + r.z * (LIMIT + 1.4) * s); };
      if (g && from < 0) from = i; else if (!g && from >= 0) { this.wallGaps.push([W(from - 1), W(i)]); from = -1; }
    }
    const solid = (i, s) => !gap(i, s) && !gap(i + 1, s);
    for (const s of [-1, 1]) {
      for (const off of [1, 2.1]) {
        const wp = [], wu = [], wi = [];
        let u = 0;
        for (let i = 0; i <= N; i++) {
          const k = i % N, p = this.points[k], r = this.rights[k];
          if (i > 0) u += this.points[(i - 1) % N].distanceTo(p) / 11;
          const x = p.x + r.x * (LIMIT + off) * s, z = p.z + r.z * (LIMIT + off) * s;
          wp.push(x, this.H[k] - 2.5, z, x, this.H[k] + 1.7, z);
          wu.push(u, -1.47, u, 1);
          if (i < N && solid(i, s)) { const a = i * 2; wi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const wg = new THREE.BufferGeometry();
        wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
        wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2));
        wg.setIndex(wi);
        wg.computeVertexNormals();
        const wm = new THREE.Mesh(wg, wallMat); wm.userData.h = true;
        this.group.add(wm);
      }
      this.ribbon((LIMIT + 0.8) * s, (LIMIT + 2.3) * s, 1.75, capMat, 1.75, 4, (i) => solid(i, s));
    }
  }

  // أعلام ترفرف على جانبي خط الانطلاق، ومدرجات جمهور يشجّع
  buildFestival() {
    const cols = [0xd62828, 0xf2c14e, 0x1aa39a, 0xffffff, 0x3a86ff, 0xff70a6];
    const pole = new THREE.MeshLambertMaterial({ color: 0x3b2a1a });
    const flagGeo = new THREE.PlaneGeometry(3.4, 1.7, 8, 2); flagGeo.translate(1.7, 0, 0);
    const flagMats = cols.map((c) => kinded(new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }), 'flag'));
    let q = 0;
    for (let i = -36; i <= 60; i += 8) {
      const k = (i + this.N) % this.N, p = this.points[k], r = this.rights[k];
      for (const s of [-1, 1]) {
        const x = p.x + r.x * (LIMIT + 1.5) * s, z = p.z + r.z * (LIMIT + 1.5) * s;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 8, 6), pole); m.position.set(x, 4, z); this.group.add(m);
        const f = new THREE.Mesh(flagGeo, flagMats[q++ % cols.length]); f.position.set(x, 7, z); f.rotation.y = 0.6; this.group.add(f);
      }
    }
    // الجمهور: جسم ورأس لكل مشجّع في عملية رسم واحدة لكل جزء
    const rows = this.theme.scenery === 'souq' ? 2 : 4, spots = [], r0 = rng(77);
    const stand = new THREE.MeshLambertMaterial({ color: 0x7a5a3c });
    for (let i = -26; i <= 26; i++) {
      const k = (i + this.N) % this.N, p = this.points[k], r = this.rights[k], t = this.tangents[k];
      if (Math.abs(i) < 3) continue;
      for (const s of [-1, 1]) for (let j = 0; j < rows; j++) {
        const lat = (LIMIT + 3.6 + j * 1.5) * s, y = 1 + j * 0.75;
        const bx = new THREE.Mesh(new THREE.BoxGeometry(1.5, y + 3, 3.1), stand);
        bx.position.set(p.x + r.x * lat, y / 2 - 1.5, p.z + r.z * lat); bx.rotation.y = Math.atan2(t.x, t.z); this.group.add(bx);
        for (const o of [-0.8, 0.5]) if (r0() > 0.18) spots.push([p.x + r.x * lat + t.x * (o + r0() * 0.4), y, p.z + r.z * lat + t.z * (o + r0() * 0.4)]);
      }
    }
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.34, 0.75, 2, 6), kinded(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'crowd'), spots.length);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 6, 5), kinded(new THREE.MeshLambertMaterial({ color: 0xffffff }), 'crowd'), spots.length);
    const m4 = new THREE.Matrix4(), c = new THREE.Color(), wear = [0xffffff, 0xf5efe0, 0xffffff, 0x1b1b1b, 0xd62828, 0x3a86ff, 0xf2c14e, 0x7b2cbf, 0x2a9d8f], skins = [0xc68642, 0xa86b3c, 0xe0ac69, 0x8d5524, 0xffffff];
    spots.forEach((a, i) => {
      m4.makeTranslation(a[0], a[1] + 0.7, a[2]); body.setMatrixAt(i, m4); body.setColorAt(i, c.set(wear[Math.floor(r0() * wear.length)]));
      m4.makeTranslation(a[0], a[1] + 1.55, a[2]); head.setMatrixAt(i, m4); head.setColorAt(i, c.set(skins[Math.floor(r0() * skins.length)]));
    });
    for (const m of [body, head]) { m.userData.keep = true; m.userData.noShadow = true; m.computeBoundingSphere(); this.group.add(m); }
  }

  buildStartGate() {
    const p = this.points[0], t = this.tangents[0], gt = this.theme.gate;
    const chk = canvasTex(256, 32, (g) => {
      for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); }
    });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 3), new THREE.MeshLambertMaterial({ map: chk }));
    line.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.position.set(p.x, 0.08, p.z);
    holder.rotation.y = Math.atan2(t.x, t.z);
    holder.add(line);
    this.group.add(holder);

    const gate = new THREE.Group();
    gate.position.set(p.x, 0, p.z);
    gate.rotation.y = Math.atan2(t.x, t.z);
    const stone = new THREE.MeshLambertMaterial({ color: 0xe8cfa0 });
    const teal = new THREE.MeshLambertMaterial({ color: 0x1aa39a });
    const gold = new THREE.MeshLambertMaterial({ color: 0xf2c14e, emissive: 0x4a3000 });
    for (const s of [-1, 1]) {
      const x = s * (ROAD_W / 2 + 3);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 16, 12), stone); tower.position.set(x, 8, 0); gate.add(tower);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 1, 12), teal); band.position.set(x, 12, 0); gate.add(band);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold);
      dome.position.set(x, 16, 0); dome.scale.y = 1.5; gate.add(dome);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.5, 8), gold); spike.position.set(x, 20.5, 0); gate.add(spike);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W + 6, 5, 1), [stone, stone, stone, stone,
      new THREE.MeshBasicMaterial({ map: textTexture(gt[0], { bg: gt[1] }) }),
      new THREE.MeshBasicMaterial({ map: textTexture(gt[2], { bg: gt[3] }) })]);
    banner.position.set(0, 13, 0);
    gate.add(banner);
    this.group.add(gate);
  }

  buildPads() {
    const mat = new THREE.MeshBasicMaterial({ map: padTexture() });
    for (const [i, lat] of this.course.pads) {
      const p = this.points[i], r = this.rights[i], t = this.tangents[i];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), mat);
      const holder = new THREE.Group();
      holder.position.set(p.x + r.x * lat, 0.1, p.z + r.z * lat);
      holder.rotation.y = Math.atan2(t.x, t.z);
      holder.rotation.order = 'YXZ'; holder.rotation.x = -this.slope(i);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = Math.PI;
      holder.add(m);
      this.group.add(holder);
      this.padSpots.push({ x: holder.position.x, z: holder.position.z });
    }
  }

  // زاوية ميل الطريق عند نقطة
  slope(i) {
    const a = (i - 2 + this.N) % this.N, b = (i + 2) % this.N;
    return Math.atan2(this.H[b] - this.H[a], this.points[a].distanceTo(this.points[b]));
  }

  // منحدرات قفز بعرض الطريق
  buildJumps() {
    const geo = rampGeometry(ROAD_W, 6, 1.3);
    const mat = new THREE.MeshLambertMaterial({ map: rampTexture() });
    for (const i of this.course.jumps || []) {
      const p = this.points[i], t = this.tangents[i];
      const m = new THREE.Mesh(geo, mat);
      m.position.set(p.x, 0.02, p.z);
      m.rotation.order = 'YXZ'; m.rotation.x = -this.slope(i);
      m.rotation.y = Math.atan2(t.x, t.z);
      this.group.add(m);
      this.jumpSpots.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, hw: ROAD_W / 2 + 2, hl: 3 });
    }
  }

  // ---------- ديكور كل مكان ----------
  edgeLanterns(step = 24, h = 5) {
    for (let i = 10; i < this.N; i += step) {
      const p = this.points[i], rt = this.rights[i];
      const s = Math.floor(i / step) % 2 ? 1 : -1;
      this.b.lantern(p.x + rt.x * (ROAD_W / 2 + 4) * s, p.z + rt.z * (ROAD_W / 2 + 4) * s, h);
    }
  }

  sceneryDesert() {
    const b = this.b, r = b.r;
    for (let k = 0; k < 70; k++) { const pt = this.place(LIMIT + 4, LIMIT + 30); if (pt) b.palm(pt[0], pt[1], 7 + r() * 6); }
    // الواحة: أبعد نقطة عن الطريق داخل الحلبة
    let ox = 0, oz = 0, od = 0;
    for (let x = -200; x <= 200; x += 20) for (let z = -150; z <= 250; z += 20) { const d = this.distToRoad(x, z); if (d > od && d < 120) { od = d; ox = x; oz = z; } }
    const orad = Math.min(30, od - LIMIT - 8);
    if (orad > 10) {
      this.field.flatten(ox, oz, orad + 8);
      const oasis = new THREE.Mesh(new THREE.CircleGeometry(orad, 32), waterMat(0x1f9fb0));
      oasis.rotation.x = -Math.PI / 2; oasis.position.set(ox, 0.05, oz); this.group.add(oasis);
      const shore = new THREE.Mesh(new THREE.RingGeometry(orad, orad + 6, 32), new THREE.MeshLambertMaterial({ color: 0x9cbf5a }));
      shore.rotation.x = -Math.PI / 2; shore.position.set(ox, 0.04, oz); this.group.add(shore);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; b.palm(ox + Math.cos(a) * (orad + 4), oz + Math.sin(a) * (orad + 4), 8 + r() * 5); }
    }
    for (let k = 0; k < 26; k++) { const pt = this.place(LIMIT + 14, LIMIT + 60); if (pt) b.house(pt[0], pt[1]); }
    for (let k = 0; k < 6; k++) { const pt = this.place(LIMIT + 22, LIMIT + 70); if (pt) b.minaret(pt[0], pt[1]); }
    for (let k = 0; k < 9; k++) { const pt = this.place(LIMIT + 6, LIMIT + 25); if (pt) b.camel(pt[0], pt[1]); }
    this.edgeLanterns(this.theme.night ? 14 : 24);
    for (let k = 0; k < 40; k++) { const pt = this.place(LIMIT + 3, LIMIT + 45); if (pt) b.rock(pt[0], pt[1]); }
    if (this.theme.night) {
      // نار مخيم وأضواء دافئة في الليل
      for (const i of [0, 120, 240, 360, 480]) {
        const p = this.points[i];
        const l = new THREE.PointLight(0xffa040, 700, 110, 1.6);
        l.position.set(p.x, 10, p.z);
        this.group.add(l);
      }
      for (let k = 0; k < 6; k++) { const pt = this.place(LIMIT + 10, LIMIT + 30); if (pt) b.tent(pt[0], pt[1]); }
    }
  }

  sceneryMountain() {
    const b = this.b, r = b.r;
    const greys = [kinded(new THREE.MeshLambertMaterial({ color: 0x7d7a72 }), 'rock'), kinded(new THREE.MeshLambertMaterial({ color: 0x6a6f68 }), 'rock'), kinded(new THREE.MeshLambertMaterial({ color: 0x8f8778 }), 'rock')];
    for (let k = 0; k < 30; k++) { const pt = this.place(LIMIT + 35, LIMIT + 130); if (pt) b.mesa(pt[0], pt[1], 16 + r() * 26, 40 + r() * 80, greys[k % 3]); }
    for (let k = 0; k < 45; k++) { const pt = this.place(LIMIT + 3, LIMIT + 40); if (pt) b.rock(pt[0], pt[1], 1.5 + r() * 3.5, greys[k % 3]); }
    // بساتين نخيل وقرى طينية بأبراج مراقبة
    for (let k = 0; k < 50; k++) { const pt = this.place(LIMIT + 4, LIMIT + 28); if (pt) b.palm(pt[0], pt[1], 7 + r() * 5); }
    const mud = new THREE.MeshLambertMaterial({ color: 0xb08a5e });
    for (let k = 0; k < 18; k++) { const pt = this.place(LIMIT + 14, LIMIT + 45); if (pt) b.house(pt[0], pt[1], { mat: mud, dome: false }); }
    for (let k = 0; k < 5; k++) {
      const pt = this.place(LIMIT + 20, LIMIT + 50);
      if (!pt) continue;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 14, 12), mud); t.position.set(pt[0], 7, pt[1]); this.group.add(t);
      for (let c = 0; c < 8; c++) { const a = c / 8 * Math.PI * 2; const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.2), mud); m.position.set(pt[0] + Math.cos(a) * 3.8, 14.6, pt[1] + Math.sin(a) * 3.8); this.group.add(m); }
    }
    for (let k = 0; k < 15; k++) { const pt = this.place(LIMIT + 4, LIMIT + 40); if (pt) b.acacia(pt[0], pt[1]); }
    for (let k = 0; k < 6; k++) { const pt = this.place(LIMIT + 6, LIMIT + 25); if (pt) b.camel(pt[0], pt[1]); }
    this.edgeLanterns(30, 5);
  }

  scenerySouq() {
    const b = this.b, r = b.r;
    const walls = [new THREE.MeshLambertMaterial({ color: 0xd8c2a0 }), new THREE.MeshLambertMaterial({ color: 0xc4a27a }), new THREE.MeshLambertMaterial({ color: 0xe6d5b8 })];
    const win = new THREE.MeshLambertMaterial({ color: 0x3a1f0c, emissive: 0x3a2000 });
    // صفوف متلاصقة من البيوت على جانبي الطريق
    for (let i = 0; i < this.N; i += 7) {
      for (const s of [-1, 1]) {
        if (r() < 0.15) continue;
        const p = this.points[i], rt = this.rights[i];
        const d = LIMIT + 9 + r() * 4;
        const x = p.x + rt.x * d * s, z = p.z + rt.z * d * s;
        if (this.distToRoad(x, z) < LIMIT + 5) continue;
        b.house(x, z, { w: 13, d: 10, h: 8 + r() * 12, mat: walls[Math.floor(r() * 3)], windows: true, windowMat: win, dome: r() > 0.7, rot: Math.atan2(-rt.x * s, -rt.z * s) });
      }
    }
    for (let k = 0; k < 24; k++) {
      const pt = this.place(LIMIT + 3, LIMIT + 4);
      if (pt) { const rt = this.rights[pt[2]]; b.stall(pt[0], pt[1], Math.atan2(-rt.x * pt[3], -rt.z * pt[3])); }
    }
    b.mosque(-20, 70, 0.3);
    this.edgeLanterns(12, 4.5);
    // فوانيس معلقة فوق الطريق
    for (const i of [30, 140, 260, 380, 480, 570]) {
      const p = this.points[i], rt = this.rights[i];
      const w = LIMIT + 2;
      b.stringLights({ x: p.x - rt.x * w, z: p.z - rt.z * w }, { x: p.x + rt.x * w, z: p.z + rt.z * w }, 10);
    }
    // أضواء دافئة حقيقية قليلة
    for (const i of [0, 150, 300, 450]) {
      const p = this.points[i];
      const l = new THREE.PointLight(0xffb050, 900, 120, 1.6);
      l.position.set(p.x, 12, p.z);
      this.group.add(l);
    }
  }

  sceneryCoast() {
    const b = this.b, r = b.r;
    for (let k = 0; k < 60; k++) { const pt = this.place(LIMIT + 4, LIMIT + 30); if (pt) b.palm(pt[0], pt[1], 8 + r() * 6); }
    for (let k = 0; k < 20; k++) { const pt = this.place(LIMIT + 6, LIMIT + 38); if (pt) b.umbrella(pt[0], pt[1]); }
    // سفن شراعية في البحر
    for (let k = 0; k < 14; k++) {
      const pt = this.place(LIMIT + 70, LIMIT + 160);
      if (pt) b.dhow(pt[0], pt[1], r() * 6);
    }
    for (let k = 0; k < 5; k++) { const a = r() * 6; b.dhow(60 + Math.cos(a) * 60, 40 + Math.sin(a) * 60, r() * 6); }
    // أبراج المدينة في الأفق
    const glass = [kinded(new THREE.MeshLambertMaterial({ color: 0x9fc9e0, emissive: 0x0a2030 }), 'glass'), kinded(new THREE.MeshLambertMaterial({ color: 0xd8e4ec }), 'glass'), kinded(new THREE.MeshLambertMaterial({ color: 0x6f9fc0 }), 'glass')];
    for (let k = 0; k < 30; k++) {
      const x = 420 + r() * 260, z = -250 + r() * 500;
      b.tower(x, z, 40 + r() * 120, 12 + r() * 14, glass[k % 3]);
    }
    b.spire(520, 50, glass[1]);
    b.sailTower(400, -330, glass[1]);
    b.lighthouse(-330, 150);
    this.edgeLanterns(30, 6);
  }

  sceneryCanyon() {
    const b = this.b, r = b.r;
    const reds = [kinded(new THREE.MeshLambertMaterial({ color: 0xb4502a }), 'rock'), kinded(new THREE.MeshLambertMaterial({ color: 0x9c4024 }), 'rock'), kinded(new THREE.MeshLambertMaterial({ color: 0xc8683a }), 'rock')];
    for (let k = 0; k < 34; k++) {
      const pt = this.place(LIMIT + 30, LIMIT + 120);
      if (pt) b.mesa(pt[0], pt[1], 14 + r() * 22, 30 + r() * 60, reds[k % 3]);
    }
    for (let k = 0; k < 50; k++) { const pt = this.place(LIMIT + 3, LIMIT + 40); if (pt) b.rock(pt[0], pt[1], 1.5 + r() * 4, reds[k % 3]); }
    for (let k = 0; k < 8; k++) { const pt = this.place(LIMIT + 8, LIMIT + 30); if (pt) b.tent(pt[0], pt[1]); }
    for (let k = 0; k < 8; k++) { const pt = this.place(LIMIT + 6, LIMIT + 30); if (pt) b.camel(pt[0], pt[1]); }
    for (let k = 0; k < 25; k++) { const pt = this.place(LIMIT + 4, LIMIT + 50); if (pt) b.acacia(pt[0], pt[1]); }
    // أقواس صخرية فوق الطريق
    for (const i of [110, 400]) {
      const p = this.points[i], t = this.tangents[i];
      const arch = new THREE.Mesh(new THREE.TorusGeometry(LIMIT + 3, 4.5, 6, 18, Math.PI), reds[1]);
      arch.position.set(p.x, 0, p.z);
      arch.rotation.y = Math.atan2(t.x, t.z); // مستوى القوس عمودي على اتجاه الطريق
      arch.scale.y = 0.8;
      this.group.add(arch);
    }
    this.edgeLanterns(30, 5);
  }
}

// منحدر على شكل إسفين: يرتفع من ٠ إلى h على طول len
export function rampGeometry(width, len, h) {
  const sh = new THREE.Shape();
  sh.moveTo(-len / 2, 0); sh.lineTo(len / 2, h); sh.lineTo(len / 2, 0); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false });
  g.translate(0, 0, -width / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

export function rampTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f2c14e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a1f1f';
    for (let k = -w; k < w * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 16, 0); g.lineTo(k + 16 - h, h); g.lineTo(k - h, h); g.fill(); }
  });
}

export function padTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#0e7c74'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7ff7e8';
    for (let k = 0; k < 2; k++) {
      const y = 20 + k * 56;
      g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w - 18, y + 36); g.lineTo(w - 38, y + 36); g.lineTo(w / 2, y + 16); g.lineTo(38, y + 36); g.lineTo(18, y + 36); g.closePath(); g.fill();
    }
    g.strokeStyle = '#f2c14e'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
}

// طريق أسفلتي: خطوط، ومسارات إطارات داكنة، وشقوق مرمّمة، ورمل زاحف من الجانبين (وفي السوق حجارة مرصوفة)
function roadTexture(th) {
  const t = canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(3), souq = th.scenery === 'souq';
    g.fillStyle = th.road.base; g.fillRect(0, 0, w, h);
    if (souq) {
      const n = 26, s = w / n;
      for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) {
        const ox = x * s + (y % 2) * s / 2, l = r();
        g.fillStyle = l > 0.5 ? `rgba(255,235,205,${(l - 0.5) * 0.36})` : `rgba(10,5,0,${(0.5 - l) * 0.5})`;
        g.fillRect(ox, y * s, s, s);
        g.fillStyle = 'rgba(255,245,225,.13)'; g.fillRect(ox + 3, y * s + 3, s - 6, 2);
        g.fillStyle = 'rgba(8,4,0,.6)'; g.fillRect(ox, y * s, s, 3); g.fillRect(ox, y * s, 3, s);
      }
    } else {
      for (let i = 0; i < 26000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,240,.07)' : 'rgba(0,0,0,.11)'; g.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5); }
      // شقوق مرمّمة بالقار
      g.lineCap = 'round'; g.strokeStyle = 'rgba(12,10,8,.26)';
      for (let q = 0; q < 3; q++) {
        let x = 80 + r() * (w - 160), y = 60 + r() * (h - 320); g.lineWidth = 1.5 + r() * 1.5; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 14; k++) { x += (r() - 0.5) * 26; y += 6 + r() * 14; g.lineTo(x, y); } g.stroke();
      }
    }
    // مسارات الإطارات
    for (const c of [0.2, 0.36, 0.64, 0.8]) {
      const lg = g.createLinearGradient((c - 0.05) * w, 0, (c + 0.05) * w, 0);
      lg.addColorStop(0, 'rgba(0,0,0,0)'); lg.addColorStop(0.5, 'rgba(0,0,0,.2)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.fillRect((c - 0.05) * w, 0, 0.1 * w, h);
    }
    // الخطوط: متقطع في الوسط ومتصل على الجانبين، مع تآكل
    g.fillStyle = th.road.line;
    if (!souq) { g.fillRect(w * 0.035, 0, 9, h); g.fillRect(w * 0.965 - 9, 0, 9, h); }
    for (const y of [0, h / 2]) g.fillRect(w / 2 - 6, y, 12, h * 0.27);
    g.fillStyle = th.road.base; g.globalAlpha = 0.6;
    for (let i = 0; i < 900; i++) { const x = [w * 0.035, w * 0.965 - 9, w / 2 - 6][i % 3]; g.fillRect(x + r() * 12, r() * h, 1 + r() * 4, 1 + r() * 6); }
    g.globalAlpha = 1;
    // رمل متجمّع عند الحافتين
    g.fillStyle = th.ground.base;
    for (let i = 0; i < 9000; i++) { const e = Math.pow(r(), 3) * 0.13 * w; g.globalAlpha = 0.1 + r() * 0.35; const x = r() > 0.5 ? e : w - e; g.fillRect(x, r() * h, 1 + r() * 4, 1 + r() * 3); }
    g.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
