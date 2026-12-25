// نمطان جديدان للساحات: كرة السيارات، والوحش
import * as THREE from '../lib/three.module.min.js';
import { TEAMS } from './kart.js';

const AR = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
export const GOALS_TO_WIN = 5;
const R = 4.6, G = 24; // نصف قطر الكرة والجاذبية

function ballTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 512, 256);
  const star = (x, y, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = i % 2 ? r * 0.72 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = (i + (j % 2) * 0.5) * 85.3 + 21, y = 44 + j * 84; for (const o of [-512, 0, 512]) { star(x + o, y, 27); g.fillStyle = j % 2 ? '#c1121f' : '#14746f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d99a1e'; g.stroke(); star(x + o, y, 11); g.fillStyle = '#f2c14e'; g.fill(); } }
  g.strokeStyle = 'rgba(60,40,20,.35)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 85.3 + 64, 0); g.lineTo(i * 85.3 + 64, 256); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- كرة السيارات ----------
export class Ball {
  constructor(L) {
    this.L = L; this.score = [0, 0]; this.over = false; this.last = null; this.wait = 0; this.sendT = 0; this.gold = false;
    this.p = new THREE.Vector3(0, R, 0); this.v = new THREE.Vector3(); this.fix = new THREE.Vector3();
    this.group = new THREE.Group();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.38, metalness: 0.02 })); this.mesh.castShadow = true;
    this.spot = new THREE.Mesh(new THREE.RingGeometry(R * 0.55, R * 0.75, 32), new THREE.MeshBasicMaterial({ color: 0x1a1208, transparent: true, opacity: 0.4, depthWrite: false })); this.spot.rotation.x = -Math.PI / 2; this.spot.position.y = 0.12;
    this.group.add(this.mesh, this.spot); L.scene.add(this.group); this.q = new THREE.Quaternion(); this.ax = new THREE.Vector3();
    this.kickoff(true);
  }
  dispose() { this.L.scene.remove(this.group); this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
  // كل فريق في نصفه متجهاً إلى الكرة
  kickoff(all) {
    this.p.set(0, R, 0); this.v.set(0, 0, 0); this.fix.set(0, 0, 0);
    const n = [0, 0], t = this.L.track(), spots = [[0.42, 0], [0.55, 0.42], [0.55, -0.42], [0.8, 0]];
    for (const k of this.L.S.karts.values()) {
      if (k.team < 0) continue;
      const [a, b] = spots[n[k.team]++ % 4], s = k.team ? 1 : -1; if (!k.owned && !all) continue;
      k.pos.set(s * t.hw * a, 0, t.hd * b); k.heading = Math.atan2(-k.pos.x, -k.pos.z); k.speed = k.vlat = k.y = k.vy = 0; k.drifting = false; k.spinT = 0; k.spinAng = 0; k.boostT = 0; k.px = k.pz = 0;
      if (k.target) Object.assign(k.target, { x: k.pos.x, z: k.pos.z, h: k.heading });
      k.syncMesh(0);
    }
  }
  kick(dx, dz, up, by) { this.v.x += dx; this.v.z += dz; this.v.y = Math.max(this.v.y, up); if (by) this.last = by; }
  // دفعة دائرية من قدرة خاصة
  blast(x, z, r, f, by) { const dx = this.p.x - x, dz = this.p.z - z, d = Math.hypot(dx, dz) || 1; if (d < r + R) this.kick(dx / d * f, dz / d * f, 9, by); }

  update(dt) {
    const { S, auth, fx, audio, projs, rsend, soundAt } = this.L, t = this.L.track(), p = this.p, v = this.v;
    if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0 && !S.ended) { this.kickoff(false); if (S.me && !S.demo) audio.play('go'); this.send(); } }
    const live = this.wait <= 0 && !S.ended;
    v.y -= G * dt; const drag = Math.exp(-(p.y < R + 0.2 ? 0.42 : 0.1) * dt); v.x *= drag; v.z *= drag;
    const sp = Math.hypot(v.x, v.z); if (sp > 62) { v.x *= 62 / sp; v.z *= 62 / sp; }
    p.addScaledVector(v, dt); p.addScaledVector(this.fix, Math.min(1, dt * 7)); this.fix.multiplyScalar(1 - Math.min(1, dt * 7));
    if (p.y < R) { p.y = R; if (v.y < -4) { soundAt(p, 'land'); v.y *= -0.55; } else v.y = 0; }
    // الجدران: ارتداد، وميل خفيف نحو الداخل حتى لا تلتصق الكرة بها، وزوايا مستديرة
    const X = t.hw - R, Z = t.hd - R, inGoal = Math.abs(p.z) < t.goalW - R * 0.6 && p.y < t.goalH - R * 0.4, bump = (n) => { if (n > 7) soundAt(p, 'wall'); };
    if (Math.abs(p.z) > Z) { bump(Math.abs(v.z)); p.z = Math.sign(p.z) * Z; if (v.z * p.z > 0) v.z *= -0.78; }
    if (Math.abs(p.x) > X && !inGoal) { if (Math.abs(p.x) < X + R) { bump(Math.abs(v.x)); p.x = Math.sign(p.x) * X; if (v.x * p.x > 0) v.x *= -0.78; } }
    if (Math.abs(p.x) > X + R * 0.4 && Math.abs(p.z) > t.goalW - R) { p.z = Math.sign(p.z) * (t.goalW - R); v.z *= -0.5; }
    if (Math.abs(p.x) > X + R + 9) { p.x = Math.sign(p.x) * (X + R + 9); v.x *= -0.25; }
    if (!inGoal) { if (Math.abs(p.x) > X - 7) v.x -= Math.sign(p.x) * 11 * dt; }
    if (Math.abs(p.z) > Z - 7) v.z -= Math.sign(p.z) * 11 * dt;
    const C = 26, cx = Math.abs(p.x) - (X - C), cz = Math.abs(p.z) - (Z - C), cd = Math.hypot(cx, cz);
    if (cx > 0 && cz > 0 && cd > C) { const nx = Math.sign(p.x) * cx / cd, nz = Math.sign(p.z) * cz / cd, vn = v.x * nx + v.z * nz; p.x -= nx * (cd - C); p.z -= nz * (cd - C); if (vn > 0) { bump(vn); v.x -= nx * vn * 1.75; v.z -= nz * vn * 1.75; } }
    // السيارات تدفعها، والأسلحة تقذفها
    if (live) for (const k of S.karts.values()) {
      if (k.out) continue;
      const f = k.fwd, big = k.size || 1;
      let best = null, bd = 1e9; for (const q of [-1.7, 0, 1.7]) { const dx = p.x - k.pos.x - f.x * q * big, dy = p.y - k.y - 0.9, dz = p.z - k.pos.z - f.z * q * big, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; best = [dx, dz]; } }
      const min = R + 1.25 * big; if (bd > min * min) continue;
      const h = Math.hypot(best[0], best[1]) || 1, nx = best[0] / h, nz = best[1] / h, r = k.right, kx = f.x * k.speed + r.x * k.vlat, kz = f.z * k.speed + r.z * k.vlat, rel = (kx - v.x) * nx + (kz - v.z) * nz;
      p.x += nx * (min - Math.sqrt(bd)); p.z += nz * (min - Math.sqrt(bd));
      if (rel <= 0) continue;
      const pow = (k.boostT > 0 ? 1.75 : 1.5) * (big > 1 ? 1.4 : 1); v.x += nx * rel * pow; v.z += nz * rel * pow; v.y = Math.max(v.y, rel * 0.32); this.last = k.id;
      if (k.owned) k.speed *= 1 - Math.min(0.3, rel * 0.008);
      if (rel > 5) { soundAt(p, 'bump'); if (k === S.me) S.camShake = Math.min(0.3, rel * 0.012); }
      if (k === S.me && auth() === false) this.mineT = 0.35;
    }
    if (live) for (const q of [...projs.list.values()]) {
      if (q.type === 'oil' || q.type === 'fake' || q.pos.y > 9 || q.hitBall) continue;
      const w = q.type === 'wave', dx = p.x - q.pos.x, dz = p.z - q.pos.z; if (Math.hypot(dx, dz) > R + (w ? 6 : 1.4) || p.y > R + 6) continue;
      const F = w ? 40 : q.type === 'meteor' ? 52 : 34; this.kick(Math.sin(q.h) * F, Math.cos(q.h) * F, 11, q.owner); q.hitBall = true;
      if (!w && auth()) { projs.remove(q.id, true); rsend({ t: 'ev', k: 'hit', pid: q.id, real: false }); }
      soundAt(p, 'boom'); fx.ring(p, 0xffe0a0, 9);
    }
    // هدف! المضيف وحده يحكم
    if (live && S.started && auth() && Math.abs(p.x) > t.hw + R * 0.7) { const team = p.x > 0 ? 0 : 1; this.score[team]++; this.goal(team, this.last); this.send(team); }
    if (auth()) { this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 1 / 12; this.send(); } }
    // دوران الكرة مع حركتها
    const m = Math.hypot(v.x, v.z); if (m > 0.1) { this.ax.set(v.z / m, 0, -v.x / m); this.mesh.quaternion.premultiply(this.q.setFromAxisAngle(this.ax, m * dt / R)); }
    this.mesh.position.copy(p); this.spot.position.x = p.x; this.spot.position.z = p.z; this.spot.scale.setScalar(1 + (p.y - R) * 0.03);
    if (m > 34 && Math.random() < 0.7) fx.trail(p.clone().setY(p.y - R * 0.5), 0xffb347);
  }
  goal(team, by) {
    const { S, fx, showMsg, audio, stat } = this.L, k = S.karts.get(by); this.wait = 2.6;
    if (k && k.team === team) { k.caps++; if (k === S.me) stat('goal'); }
    fx.explode(this.p.clone(), TEAMS[team].color); fx.confetti(this.p.clone());
    if (!S.me || S.demo) return;
    const own = k && k.team !== team, us = team === S.me.team; S.camShake = 0.4;
    showMsg(own ? `هدف في مرماه! 😅 (${k.name})` : us ? `هدف! ⚽ ${k ? k.name : ''}` : `سجّل فريق ${TEAMS[team].name}`, us ? 'go' : 'hit'); audio.play(us ? 'win' : 'hit'); audio.cheer(2.5);
  }
  send(g) { const f = (n) => +n.toFixed(2), { p, v } = this; this.L.rsend({ t: 'ball', p: [f(p.x), f(p.y), f(p.z), f(v.x), f(v.y), f(v.z)], s: this.score, w: f(this.wait), b: f(this.L.S.battleT), o: this.gold, e: this.over, g: g === undefined ? undefined : [g, this.last] }); }
  receive(m, dt = 1 / 12) {
    if (!Array.isArray(m.p) || m.p.length !== 6 || !m.p.every(Number.isFinite) || !Array.isArray(m.s)) return;
    if (Array.isArray(m.g)) { this.p.set(m.p[0], m.p[1], m.p[2]); this.goal(m.g[0] ? 1 : 0, m.g[1]); }
    this.score = [m.s[0] | 0, m.s[1] | 0]; this.gold = !!m.o; this.over = !!m.e; if (m.b >= 0) this.L.S.battleT = +m.b;
    if (this.mineT > 0) { this.mineT -= dt; return; } // ركلتي الآن: أصدّق جهازي حتى يصل خبرها للمضيف
    const e = this.fix.set(m.p[0] - this.p.x, m.p[1] - this.p.y, m.p[2] - this.p.z); if (e.lengthSq() > 400) { this.p.add(e); e.set(0, 0, 0); }
    this.v.set(m.p[3], m.p[4], m.p[5]);
  }
  // هدف الآلي: يلتف خلف الكرة ثم يدفعها نحو المرمى، وواحد من كل فريق يحرس
  botGoal(k) {
    const t = this.L.track(), s = k.team ? -1 : 1, p = this.p, px = p.x + this.v.x * 0.5, pz = p.z + this.v.z * 0.5, mates = [...this.L.S.karts.values()].filter((o) => o.team === k.team);
    if (mates.length > 1 && mates[mates.length - 1] === k && p.x * s > -t.hw * 0.15) return { x: -s * t.hw * 0.72, z: Math.max(-24, Math.min(24, pz * 0.5)) };
    const gx = s * (t.hw + 6), dx = gx - px, dz = -pz * 0.9, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, bx = k.pos.x - px, bz = k.pos.z - pz, along = bx * ux + bz * uz, side = bx * uz - bz * ux;
    // خلف الكرة وعلى خطها: اندفع عبرها. وإلا التف حولها
    if (along < -2 && Math.abs(side) < 5 - along * 0.35) return { x: px + ux * 14, z: pz + uz * 14 };
    const back = R + 11, w = along > -3 ? Math.sign(side || 1) * (R + 7) : 0;
    return { x: Math.max(-t.hw + 4, Math.min(t.hw - 4, px - ux * back + uz * w)), z: Math.max(-t.hd + 4, Math.min(t.hd - 4, pz - uz * back - ux * w)) };
  }
}

// ---------- الوحش ----------
export const GHOUL_HP = 8;
export class Monster {
  constructor(L) {
    this.L = L; const ids = [...L.S.karts.keys()], n = Math.max(1, ids.length);
    this.turn = Math.max(24, Math.min(40, Math.round(180 / n))); this.total = Math.max(n, Math.round(180 / this.turn / n) * n);
    this.order = ids; this.i = -1; this.id = null; this.hp = GHOUL_HP; this.t = 0; this.sendT = 0; this.over = false; this.gap = 0; this.safe = new Set();
    if (L.auth()) { for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } this.next(); }
  }
  get time() { return this.total * this.turn; }
  dispose() { this.setGhoul(null); }
  get ghoul() { return this.id && this.L.S.karts.get(this.id); }
  next() {
    if (this.i >= 0) this.reward();
    let g = 0; do { this.i++; g++; } while (g < 20 && this.i < this.total && !this.L.S.karts.has(this.order[this.i % this.order.length]));
    if (this.i >= this.total) { this.over = true; this.setGhoul(null); this.send(); return; }
    this.t = this.turn; this.hp = GHOUL_HP; this.setGhoul(this.order[this.i % this.order.length]); this.send();
  }
  // من نجا الدور كله دون أن يمسكه الوحش يكسب نقطتين
  reward() { for (const k of this.L.S.karts.values()) if (k.owned && !k.ghoul && this.safe.has(k.id)) { k.hits += 2; if (k === this.L.S.me) this.L.toast('نجوت من الوحش! +٢ 🏃'); } }
  setGhoul(id) {
    const { S, fx } = this.L, old = this.ghoul;
    if (old) { old.ghoul = false; old.mesh.remove(old.horns); if (old.horns) old.horns.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); old.horns = null; old.invT = Math.max(old.invT, 2); }
    this.id = id; const k = this.ghoul; this.safe = new Set([...S.karts.keys()].filter((q) => q !== id)); if (!k) return;
    k.ghoul = true; k.item = null; k.rolling = 0; k.itemCount = 0; k.shieldT = k.orbit = k.genieT = k.cloakT = k.powT = k.sleepT = 0; k.spinT = 0; k.spinAng = 0; k.horns = horns(); k.mesh.add(k.horns);
    fx.explode(k.pos.clone().setY(1.5), 0x4cff6a); this.gap = 2.2;
    if (this.hi) this.tell(k);
  }
  tell(k) {
    const { S, showMsg, audio } = this.L; if (!S.me || S.demo) return;
    showMsg(k === S.me ? '👹 أنت الوحش! أمسك الجميع' : `👹 ${k.name} هو الوحش! اهرب`, k === S.me ? 'go' : 'hit'); audio.play('storm'); audio.play('genie');
  }
  send() { this.L.rsend({ t: 'mon', g: this.id, hp: this.hp, tl: +this.t.toFixed(1), i: this.i, end: this.over }); }
  receive(m) {
    if (!Number.isInteger(m.i)) return;
    if (m.i !== this.i) { if (this.i >= 0) this.reward(); this.i = m.i; this.setGhoul(this.L.S.karts.has(m.g) ? m.g : null); }
    this.hp = Math.max(0, Math.min(GHOUL_HP, m.hp | 0)); this.t = +m.tl || 0; this.over = !!m.end;
  }
  // إصابة حقيقية: نقطة لمن يصيب الوحش، ونقطتان للوحش حين يمسك أحداً. mine: صاحب الإصابة سيارة نديرها
  score(att, v, mine) {
    const { S, stat } = this.L; if (!att || !v || att === v) return;
    if (v.ghoul) {
      if (mine) att.hits++; if (att === S.me) stat('slay');
      if (this.L.auth() && this.hp > 0) { this.hp--; if (this.hp <= 0) { this.beat(att); this.L.rsend({ t: 'ev', k: 'beat', id: att.id }); this.t = Math.min(this.t, 0.01); } this.send(); }
    } else if (att.ghoul) { if (mine) att.hits += 2; this.safe.delete(v.id); if (att === S.me) stat('catch'); }
  }
  beat(k) { const { S, showMsg, audio } = this.L; if (!k) return; if (k.owned) k.hits += 3; if (S.me && !S.demo) { showMsg(k === S.me ? 'هزمت الوحش! +٣ 🏆' : `${k.name} هزم الوحش!`, 'go'); audio.play('lap'); } }
  update(dt) {
    const { S, fx } = this.L, k = this.ghoul; if (!S.started || S.ended) return;
    if (!this.hi) { this.hi = true; if (k) this.tell(k); }
    this.t = Math.max(0, this.t - dt); this.gap -= dt;
    if (k && Math.random() < 0.5) fx.glow.add(k.pos.x + (Math.random() - 0.5) * 5, 0.6 + Math.random() * 3, k.pos.z + (Math.random() - 0.5) * 5, 0, 2.4, 0, 0x4cff5a, 0.6, 0.8, { lum: 1.4 });
    if (!this.L.auth()) return;
    if (this.t <= 0 || !k) { this.next(); return; }
    this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 1; this.send(); }
  }
  // هدف الآلي: الوحش يطارد أقرب ناجٍ، والناجون يهربون أو يهاجمون
  botGoal(k, track) {
    const g = this.ghoul; if (!g) return null;
    if (k === g) {
      let b = null, bd = 1e9; for (const o of this.L.S.karts.values()) { if (o === k || o.out || o.cloakT > 0) continue; const d = Math.hypot(o.pos.x - k.pos.x, o.pos.z - k.pos.z) + (o.invT > 0 ? 90 : 0); if (d < bd) { bd = d; b = o; } }
      return b && { x: b.pos.x + b.fwd.x * b.speed * Math.min(1.2, bd / 40), z: b.pos.z + b.fwd.z * b.speed * Math.min(1.2, bd / 40) };
    }
    const dx = k.pos.x - g.pos.x, dz = k.pos.z - g.pos.z, d = Math.hypot(dx, dz) || 1; if (d > 42) return null;
    // يهرب بعيداً، وينحرف حين يقترب من السور
    let a = Math.atan2(dx, dz); for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) if (!track.solidAt(k.pos.x + Math.sin(a + o) * 26, k.pos.z + Math.cos(a + o) * 26, 3)) { a += o; break; }
    return { x: k.pos.x + Math.sin(a) * 40, z: k.pos.z + Math.cos(a) * 40 };
  }
}
// قرون وأنياب وعينان متوهجتان على السيارة الضخمة
function horns() {
  const g = new THREE.Group(), bone = new THREE.MeshStandardMaterial({ color: 0xc9b083, roughness: 0.5, emissive: 0x2a1206 }), eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3a1a).multiplyScalar(2) });
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0.35, 1.35, 0.1], [0.95, 1.65, 0.05], [1.25, 2.2, 0.25], [1.05, 2.75, 0.6]].map((p) => new THREE.Vector3(p[0] * s, p[1], p[2]))), t = new THREE.TubeGeometry(c, 14, 0.2, 9), a = t.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i <= 14; i++) { c.getPointAt(i / 14, o); for (let j = 0; j <= 9; j++) { const q = i * 10 + j; v.fromBufferAttribute(a, q).sub(o).multiplyScalar(1.15 - i / 14).add(o); a.setXYZ(q, v.x, v.y, v.z); } }
    t.computeVertexNormals(); g.add(new THREE.Mesh(t, bone));
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), eye); e.position.set(s * 0.5, 0.98, 1.95); e.scale.set(1.5, 0.7, 0.8); g.add(e);
    for (const x of [0.22, 0.6]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 8), bone); f.position.set(s * x, 0.36, 2.42); f.rotation.x = Math.PI; g.add(f); }
  }
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5 - i * 0.06, 8), bone); f.position.set(0, 1.5 - i * 0.1, -0.3 - i * 0.5); f.rotation.x = -0.45; g.add(f); }
  g.scale.setScalar(1.12); return g;
}
