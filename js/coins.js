// دنانير ذهبية على الطريق: كل دينار يزيد سرعتك قليلاً، ويُضاف إلى رصيدك في المرآب
import * as THREE from '../lib/three.module.min.js';
import { FXG } from './fx.js';

function coinTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(50, 44, 6, 64, 64, 64);
  r.addColorStop(0, '#fff3b8'); r.addColorStop(0.5, '#ffc93c'); r.addColorStop(1, '#c67a06');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8f5200'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke();
  g.translate(64, 64); g.fillStyle = '#9a5b04'; g.beginPath(); // نجمة ثمانية في الوسط
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, q = i % 2 ? 19 : 32; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath(); g.fill(); g.fillStyle = '#ffe07a'; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let TEX = null;

export class Coins {
  constructor(scene, track) {
    this.scene = scene; this.list = [];
    this.rest = track.coinSpots ? 240 : 9; // في العالم المفتوح تعود الدنانير بعد مدة أطول
    for (const [x, z] of track.coinSpots || []) this.list.push({ x, z, y: FXG.at(x, z) + 1.15, t: 0, s: 1 });
    if (track.kind === 'race') {
      // صفوف من خمسة دنانير بين صفوف الصناديق، بمنحنى يدعوك لخط القيادة الأفضل
      const N = track.N, taken = [...track.course.boxes, ...(track.course.jumps || []), 0];
      const far = (i) => taken.every((b) => { const d = Math.abs(i - b); return Math.min(d, N - d) > 16; });
      let n = 0;
      for (let i = 28; i < N - 30; i += 12) {
        if (!far(i) || !far(i + 12)) continue;
        const s = [-6, 5, 0, -3, 7][n % 5], e = [-1, 7, 5, -7, 1][n % 5]; n++;
        for (let k = 0; k < 5; k++) {
          const q = (i + k * 3) % N, p = track.points[q], r = track.rights[q], l = s + (e - s) * k / 4;
          const x = p.x + r.x * l, z = p.z + r.z * l;
          this.list.push({ x, z, y: FXG.at(x, z) + 1.15, t: 0, s: 1 });
        }
        i += 40;
      }
    }
    // دنانير الممر السري: مكافأة لمن يعرفه
    if (track.cut && track.cut.ok) for (const [x, z] of track.cut.coins) this.list.push({ x, z, y: FXG.at(x, z) + 1.15, t: 0, s: 1 });
    TEX = TEX || coinTexture();
    const side = new THREE.MeshStandardMaterial({ color: 0xffb81f, metalness: 0.85, roughness: 0.28, emissive: 0x5a3200 });
    const face = new THREE.MeshStandardMaterial({ map: TEX, metalness: 0.55, roughness: 0.3, emissive: 0x4a2a00 });
    const geo = new THREE.CylinderGeometry(0.82, 0.82, 0.16, 24); geo.rotateX(Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, [side, face, face], Math.max(1, this.list.length));
    this.mesh.count = this.list.length; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.mats = [side, face];
    scene.add(this.mesh);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.v = new THREE.Vector3();
    this.t = 0; this.update(0);
  }
  update(dt) {
    this.t += dt;
    this.list.forEach((c, i) => {
      if (c.t > 0) { c.t -= dt; c.s = 0; } else if (c.s < 1) c.s = Math.min(1, c.s + dt * 4);
      this.m.compose(this.p.set(c.x, c.y + Math.sin(this.t * 3 + i * 0.6) * 0.12, c.z), this.q.setFromEuler(this.e.set(0, this.t * 3.4 + i * 0.35, 0)), this.v.setScalar(Math.max(0.0001, c.s)));
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  // الدنانير التي تلمسها السيارة
  take(k) {
    if (k.y > 2.6) return null;
    for (const c of this.list) if (c.t <= 0 && c.s > 0.5 && (c.x - k.pos.x) ** 2 + (c.z - k.pos.z) ** 2 < 5.2) { c.t = this.rest; return c; }
    return null;
  }
  reset() { for (const c of this.list) { c.t = 0; c.s = 1; } }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mats.forEach((m) => m.dispose()); this.mesh.dispose(); }
}
