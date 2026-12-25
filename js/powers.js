// القدرات الخاصة: لكل متسابق قدرة، تُشحن بالانجراف والإصابات والحيل ثم تُطلق
import * as THREE from '../lib/three.module.min.js';

// t: مدة العمل بالثواني (٠ = لحظية)
export const POWERS = [
  { icon: '🦅', name: 'انقضاضة الصقر', desc: 'تنقضّ بسرعة البرق وتطيح بمن تلمسه', t: 2.2 },
  { icon: '💃', name: 'رقصة الريح', desc: 'زوبعة حولك تدفع الخصوم وتمحو أسلحتهم', t: 2.8 },
  { icon: '🎭', name: 'مقالب جحا', desc: 'تنثر خلفك خمسة صناديق مزيفة', t: 0 },
  { icon: '📖', name: 'حكاية ما قبل النوم', desc: 'ينعس كل من حولك فتبطؤ سياراتهم', t: 0 },
  { icon: '🌊', name: 'موجة البحر', desc: 'موجة عالية تجرف كل من أمامك', t: 0 },
  { icon: '📣', name: 'صيحة عنترة', desc: 'صيحة تطيح بكل من هو قريب منك', t: 0 },
  { icon: '🧞', name: 'رحلة البساط', desc: 'تحلّق فوق الجميع بأمان خمس ثوانٍ', t: 5 },
  { icon: '🪞', name: 'مرآة ياسمين', desc: 'ترتد كل ضربة على من أطلقها ست ثوانٍ', t: 6 },
  { icon: '🏋️', name: 'غضب المارد', desc: 'تكبر سيارتك وتدفع كل من في طريقها', t: 6 },
  { icon: '🪶', name: 'سرب الصقور', desc: 'ثلاثة صقور تطارد أقرب ثلاثة خصوم', t: 0 },
];
const SHOUT_R = 22, SLEEP_R = 48;

export class Powers {
  // G: ما تحتاجه القدرات من اللعبة
  constructor(G) { this.G = G; this.on = true; }

  gain(k, v) {
    if (!this.on || !k || !k.owned || k.powT > 0 || k.ghoul || k.finished || k.out) return;
    const was = k.pow; k.pow = Math.min(1, k.pow + v);
    if (was < 1 && k.pow >= 1 && k === this.G.S.me) { this.G.toast(`${POWERS[k.char].icon} قدرتك جاهزة: ${POWERS[k.char].name}!`, 2200); this.G.audio.play('genie'); }
  }

  // شحن من أحداث القيادة
  drive(k, ev, dt) {
    if (!this.on) return;
    this.gain(k, dt * (k.drifting ? 0.1 : 0.013));
    if (ev.driftBoost) this.gain(k, [0, 0.1, 0.18, 0.28][ev.driftBoost]);
    if (ev.trick) this.gain(k, 0.12);
  }

  // هل يُطلق المنافس الآلي قدرته الآن؟
  bot(k, dt) {
    if (!this.on || k.pow < 1 || k.spinT > 0 || k.ghoul) return;
    k.powWait = (k.powWait === undefined ? 1.5 + Math.random() * 5 : k.powWait) - dt;
    if (k.powWait > 0) return;
    let near = Infinity, ahead = Infinity;
    for (const o of this.G.S.karts.values()) {
      if (o === k || o.out || this.G.sameTeam(k, o)) continue;
      const dx = o.pos.x - k.pos.x, dz = o.pos.z - k.pos.z, d = Math.hypot(dx, dz);
      near = Math.min(near, d); if (dx * Math.sin(k.heading) + dz * Math.cos(k.heading) > d * 0.7) ahead = Math.min(ahead, d);
    }
    const c = k.char, go = c === 5 ? near < SHOUT_R - 4 : c === 3 ? near < 34 : c === 1 ? near < 14 : c === 4 ? ahead < 55 : c === 0 || c === 8 ? ahead < 45 || k.powWait < -5 : c === 9 ? near < 110 : k.powWait < -1;
    if (go || k.powWait < -14) this.use(k);
  }

  use(k) {
    const { S, audio, showMsg, rsend, stat, isBattle } = this.G, c = k.char, p = POWERS[c], me = k === S.me;
    if (!this.on || k.pow < 1 || k.spinT > 0 || k.out || k.finished || k.ghoul) return false;
    k.pow = 0; k.powWait = undefined; k.powT = p.t;
    if (me) { showMsg(`${p.icon} ${p.name}!`, 'item'); S.camShake = 0.3; k.cheer = 0.8; stat('pow'); }
    const f = k.fwd, at = (d, s = 0) => ({ x: k.pos.x + f.x * d - f.z * s, z: k.pos.z + f.z * d + f.x * s });
    if (c === 0) k.boost(2.2);
    else if (c === 1) k.boost(1);
    else if (c === 2) [[-4.5, 0], [-6.5, -4], [-6.5, 4], [-9, -8], [-9, 8]].forEach(([d, s]) => { const q = at(d, s); this.G.spawnProj({ type: 'fake', owner: k.id, x: q.x, z: q.z, h: 0 }); });
    else if (c === 4) { const q = at(5); this.G.spawnProj({ type: 'wave', owner: k.id, x: q.x, z: q.z, h: k.heading }); }
    else if (c === 6) { k.carpetT = 0; k.boost(0.8); }
    else if (c === 7) k.amuletT = p.t;
    else if (c === 9) {
      const foes = [...S.karts.values()].filter((o) => o !== k && !o.out && o.cloakT <= 0 && !this.G.sameTeam(k, o) && (isBattle() || o.prog > k.prog - 20))
        .sort((a, b) => Math.hypot(a.pos.x - k.pos.x, a.pos.z - k.pos.z) - Math.hypot(b.pos.x - k.pos.x, b.pos.z - k.pos.z));
      for (let i = 0; i < 3; i++) { const o = foes[i % Math.max(1, foes.length)], h = k.heading + (i - 1) * 0.5; this.G.spawnProj({ type: 'missile', owner: k.id, x: k.pos.x + Math.sin(h) * 2, z: k.pos.z + Math.cos(h) * 2, h, target: o ? o.id : null }); }
    }
    this.burst(k.id, c, k.pos.x, k.pos.z);
    rsend({ t: 'ev', k: 'pow', id: k.id, x: +k.pos.x.toFixed(1), z: +k.pos.z.toFixed(1) });
    if (me) audio.play(c === 4 ? 'storm' : c === 9 ? 'fire' : c === 0 || c === 6 ? 'boost' : 'genie');
    return true;
  }

  // أثر القدرة على من حول صاحبها: كل جهاز يحسبه لسياراته فقط
  burst(id, c, x, z) {
    const { S, fx, audio, sameTeam, showMsg, onHit, rsend } = this.G, src = S.karts.get(id), p = new THREE.Vector3(x, 1, z);
    const loud = S.me && !S.demo && Math.hypot(S.me.pos.x - x, S.me.pos.z - z) < 90;
    if (c === 5) { fx.ring(p, 0xffa030, SHOUT_R); fx.ring(p, 0xff5020, SHOUT_R * 0.6); if (loud) audio.play('boom', 0, 0.8); }
    else if (c === 3) { fx.ring(p, 0x9060ff, SLEEP_R); for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, d = Math.random() * SLEEP_R; fx.glow.add(x + Math.cos(a) * d, 0.5 + Math.random() * 3, z + Math.sin(a) * d, 0, 1.5, 0, i % 2 ? 0xb48cff : 0xffd98a, 1.4, 0.7, { lum: 1.5 }); } if (loud) audio.play('genie'); }
    else if (c === 8) { fx.ring(p, 0x4ea8ff, 12); if (loud) audio.play('land'); }
    else if (c === 1) fx.ring(p, 0xff70c8, 14);
    if (c !== 3 && c !== 5) return;
    for (const k of S.karts.values()) {
      if (!k.owned || k.id === id || k.out || k.finished || sameTeam(k, src)) continue;
      const d = Math.hypot(k.pos.x - x, k.pos.z - z);
      if (c === 5 && d < SHOUT_R) { if (k.hit('shout')) { onHit(k, id, 'shout'); rsend({ t: 'ev', k: 'hit', v: k.id, by: id, real: true, w: 'shout' }); } else if (k === S.me) audio.play('shield'); }
      if (c === 3 && d < SLEEP_R && !k.safe) { if (k.shieldT > 0) { k.shieldT = 0; continue; } k.sleepT = 3.2; if (k === S.me) showMsg('💤 أنعستك حكاية شهرزاد', 'hit'); }
    }
  }

  // رقصة الريح: تدفع من يقترب وتمحو المقذوفات القريبة
  update(dt) {
    const { S, projs, sameTeam, fx } = this.G;
    for (const w of S.karts.values()) {
      if (w.char !== 1 || w.powT <= 0 || w.out) continue;
      for (const k of S.karts.values()) {
        if (k === w || !k.owned || k.out || k.ghoul || sameTeam(k, w)) continue;
        const dx = k.pos.x - w.pos.x, dz = k.pos.z - w.pos.z, d = Math.hypot(dx, dz) || 1;
        if (d < 11 && !k.safe) { const v = 150 * dt * (1.3 - d / 11); k.px += dx / d * v; k.pz += dz / d * v; k.speed *= Math.pow(0.45, dt); }
      }
      for (const p of [...projs.list.values()]) if (p.owner !== w.id && p.pos.y < 6 && Math.hypot(p.pos.x - w.pos.x, p.pos.z - w.pos.z) < 9) { fx.ring(p.pos, 0xff70c8, 4); projs.remove(p.id, false); }
    }
  }
}

// ---------- التعابير السريعة ----------
export const EMOTES = ['يلا! 🔥', 'حظ أوفر 😜', 'هههههه 😂', 'أحسنت! 👏', 'آسف 🙏', 'انتبه! ⚠️'];
const tex = new Map();
function bubble(i) {
  if (tex.has(i)) return tex.get(i);
  const c = document.createElement('canvas'); c.width = 384; c.height = 144; const g = c.getContext('2d');
  g.beginPath(); const r = 44, w = 376, h = 104, x = 4, y = 4;
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(212, y + h); g.lineTo(192, 140); g.lineTo(172, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#c97d10'; g.stroke();
  g.fillStyle = '#2b1a0e'; g.font = 'bold 54px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(EMOTES[i], 192, 58, 344);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; tex.set(i, t); return t;
}
// فقاعات الكلام فوق السيارات. لها مواضعها في المشهد، فلا تكبر مع السيارة ولا تُحذف معها
export class Emotes {
  constructor(scene) { this.scene = scene; this.list = []; }
  show(k, i) {
    if (!k || k.out || !(i >= 0 && i < EMOTES.length)) return false;
    if (k.emoT > performance.now()) return false;
    k.emoT = performance.now() + 900;
    this.list = this.list.filter((e) => { if (e.k !== k) return true; this.drop(e); return false; });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubble(i), depthTest: false, transparent: true, toneMapped: false, fog: false })); s.renderOrder = 22; s.center.set(0.5, 0);
    this.scene.add(s); this.list.push({ k, s, t: 0 }); return true;
  }
  drop(e) { this.scene.remove(e.s); e.s.material.dispose(); }
  update(dt, cam, me) {
    this.list = this.list.filter((e) => {
      e.t += dt; if (e.t > 2.8 || e.k.out) { this.drop(e); return false; }
      const p = e.k.mesh.position, d = cam.position.distanceTo(p), a = Math.min(1, e.t * 6), z = 1 + Math.sin(Math.min(1, e.t * 4) * Math.PI) * 0.25;
      const w = Math.max(4.4, Math.min(26, d * 0.26)) * a * z;
      e.s.scale.set(w, w * 0.375, 1); e.s.position.set(p.x, p.y + 2.6 * (e.k.sizeVis || 1) + (e.k.label ? 1.6 : 0), p.z); e.s.material.opacity = Math.min(1, (2.8 - e.t) * 3); return true;
    });
  }
  clear() { this.list.forEach((e) => this.drop(e)); this.list = []; }
}
