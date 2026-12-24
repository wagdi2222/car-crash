// المشاهد خارج السباق: المرآب في القائمة، اللقطة الافتتاحية للحلبة، ومنصّة التتويج
import * as THREE from '../lib/three.module.min.js';
import { Kart } from './kart.js';
import { textTexture } from './scenery.js';

const ease = (t) => t * t * (3 - 2 * t);

export class Stage {
  constructor(scene, camera, fx) { this.scene = scene; this.camera = camera; this.fx = fx; this.mode = null; this.t = 0; this.karts = []; this.look = new THREE.Vector3(); }

  clear() {
    for (const k of this.karts) k.dispose(this.scene);
    this.karts = [];
    if (this.props) { this.scene.remove(this.props); this.props.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { if (m.map) m.map.dispose(); m.dispose(); } }); this.props = null; }
    this.mode = null;
    this.shift(0, 0);
  }
  // إزاحة الصورة حتى لا تغطي لوحة القائمة السيارة
  shift(x, y) {
    const w = innerWidth, h = innerHeight, key = x || y ? `${x},${y},${w},${h}` : '';
    if (key === this.sk) return;
    this.sk = key;
    if (key) this.camera.setViewOffset(w, h, w * x, h * y, w, h); else this.camera.clearViewOffset();
  }

  // ---------- المرآب ----------
  garage(track, char, skin) {
    const keep = this.mode === 'garage' && this.track === track;
    const old = this.karts[0], turn = keep && old ? old.heading - this.base : 0;
    this.clear();
    this.mode = 'garage'; this.track = track; if (!keep) this.t = 0;
    const i = 13, p = track.points[i], t = track.tangents[i];
    this.p = p; this.fwd = t; this.right = track.rights[i]; this.base = Math.atan2(t.x, t.z);
    const k = new Kart(this.scene, { id: 'show', name: '', char, owned: true, bot: false, skin });
    k.pos.set(p.x, 0, p.z); k.heading = this.base + turn; k.syncMesh(0);
    this.karts = [k];
  }
  // ---------- التتويج: أول ثلاثة على المنصّة ----------
  podium(track, top) {
    this.clear();
    this.mode = 'podium'; this.track = track; this.t = 0;
    const i = 13, p = track.points[i], t = track.tangents[i], r = track.rights[i];
    this.p = p; this.fwd = t; this.right = r; this.base = Math.atan2(t.x, t.z);
    const g = this.props = new THREE.Group(), gy = track.ground(p.x, p.z);
    g.position.set(p.x, gy, p.z); g.rotation.y = this.base;
    const cols = [0xffc93c, 0xcfd6de, 0xcd7f42], H = [2.6, 1.7, 1.1];
    top.slice(0, 3).forEach((e, n) => {
      const x = [0, 5.6, -5.6][n], y = H[n];
      const side = new THREE.MeshStandardMaterial({ color: 0xf3e6cc, roughness: 0.6 }), rim = new THREE.MeshStandardMaterial({ color: cols[n], metalness: 0.85, roughness: 0.25 });
      const num = new THREE.MeshStandardMaterial({ map: textTexture(['١', '٢', '٣'][n], { w: 512, h: 256, bg: '#4a1f56', size: 210 }), roughness: 0.6 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, y, 7), [side, side, side, side, num, side]); b.position.set(x, y / 2, 0); b.castShadow = b.receiveShadow = true; g.add(b);
      const q = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.22, 7.3), rim); q.position.set(x, y + 0.02, 0); q.receiveShadow = true; g.add(q);
      const k = new Kart(this.scene, { id: 'pod' + n, name: e.name, char: e.char, owned: true, bot: true, skin: e.skin });
      // يمين المشهد هو المحور x السالب للمجموعة
      k.pos.set(p.x + Math.cos(this.base) * x, 0, p.z - Math.sin(this.base) * x); k.heading = this.base; k.y = y + 0.12;
      if (k.label) { k.label.position.y = 3.5; k.label.scale.set(5, 1.25, 1); }
      this.karts.push(k);
    });
    // كأس كبيرة أمام المنصّة
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc02e, metalness: 1, roughness: 0.18, emissive: 0x3a2200 }), cup = this.cup = new THREE.Group();
    const prof = [[0, 0], [0.75, 0], [0.75, 0.22], [0.3, 0.4], [0.2, 0.95], [0.42, 1.15], [0.95, 1.75], [1.08, 2.6], [0.98, 2.6], [0.85, 1.85], [0, 1.4]];
    cup.add(new THREE.Mesh(new THREE.LatheGeometry(prof.map((a) => new THREE.Vector2(a[0], a[1])), 32), gold));
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.09, 8, 20, Math.PI * 1.25), gold); h.position.set(s * 1.08, 1.95, 0); h.rotation.z = s > 0 ? -Math.PI * 0.62 : Math.PI * 0.38; cup.add(h); }
    cup.position.set(0, 0.02, 6.2); cup.scale.setScalar(0.85); cup.traverse((o) => { o.castShadow = true; }); g.add(cup);
    this.scene.add(g);
  }

  update(dt) {
    if (!this.mode) return;
    this.t += dt;
    const c = this.camera, portrait = c.aspect < 0.9, p = this.p, f = this.fwd, r = this.right, gy = this.track.ground(p.x, p.z), t = this.t;
    if (this.mode === 'garage') {
      const k = this.karts[0];
      k.heading = this.base - 0.5 + Math.sin(t * 0.45) * 0.55; k.syncMesh(dt, Math.sin(t * 0.8) * 0.8);
      const e = ease(Math.min(1, t / 1.6)), d = (portrait ? 14.5 : 8.4) + (1 - e) * 5, h = 2.7 + (1 - e) * 3;
      c.position.set(p.x + f.x * d + r.x * 1.2, gy + h, p.z + f.z * d + r.z * 1.2);
      this.look.set(p.x, gy + 1.15, p.z);
      c.fov = 46;
      if (portrait) this.shift(0, 0.17); else this.shift(c.aspect > 1.2 ? 0.2 : 0, 0);
    } else {
      const a = Math.sin(t * 0.35) * 0.5, d = (portrait ? 25 : 17) + 9 * (1 - ease(Math.min(1, t / 2.5)));
      for (const k of this.karts) { k.cheer = 1; k.syncMesh(dt, Math.sin(t * 2 + k.pos.x) * 0.5); k.shadow.visible = false; }
      this.cup.rotation.y = t * 0.9;
      const fx = f.x * Math.cos(a) + r.x * Math.sin(a), fz = f.z * Math.cos(a) + r.z * Math.sin(a);
      c.position.set(p.x + fx * d, gy + 5 + Math.sin(t * 0.3), p.z + fz * d);
      this.look.set(p.x, gy + 3.1, p.z);
      c.fov = 52;
      if (portrait) this.shift(0, 0.12); else this.shift(0, 0.1);
      this.conf = (this.conf || 0) - dt;
      if (this.conf <= 0) { this.conf = 1.3; this.fx.confetti(new THREE.Vector3(p.x + r.x * (Math.random() - 0.5) * 14 + f.x * 3, 3, p.z + r.z * (Math.random() - 0.5) * 14 + f.z * 3)); }
    }
    c.lookAt(this.look); c.updateProjectionMatrix();
  }

  // ---------- اللقطة الافتتاحية: u من ٠ إلى ١ ----------
  intro(track, u) {
    const c = this.camera, L = this.look;
    if (track.kind === 'arena') {
      const e = ease(u), a = 0.6 + e * 1.5, R = track.hw * (0.85 - e * 0.2);
      c.position.set(Math.sin(a) * R, 58 - e * 26, Math.cos(a) * R * track.hd / track.hw); L.set(0, 4, 0);
    } else if (u < 0.58) {
      // طيران فوق أجمل مقطع من الحلبة
      const e = u / 0.58, N = track.N, i = 300 + e * 70, at = (q, lat, h, o) => { const a = Math.floor(q) % N, b = (a + 1) % N, s = q - Math.floor(q), r = track.rights[a], P = track.points[a], Q = track.points[b]; o.set(P.x + (Q.x - P.x) * s + r.x * lat, 0, P.z + (Q.z - P.z) * s + r.z * lat); o.y = Math.max(track.ground(o.x, o.z), track.H[a]) + h; };
      at(i, 9 - e * 14, 15 - e * 7, c.position); at(i + 30, 0, 2, L);
    } else {
      // خط البداية والمتسابقون في أماكنهم
      const e = ease((u - 0.58) / 0.42), i = Math.floor(20 - e * 6), p = track.points[i], r = track.rights[i], l = 11 - e * 8, z = track.points[track.N - 7];
      c.position.set(p.x + r.x * l, track.ground(p.x, p.z) + 7.5 - e * 3.2, p.z + r.z * l); L.set(z.x, track.ground(z.x, z.z) + 2.5, z.z);
    }
    c.fov = 60; c.lookAt(L); c.updateProjectionMatrix();
  }
}
