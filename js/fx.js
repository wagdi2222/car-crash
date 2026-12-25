// نظام المؤثرات: دخان وغبار وشرر ولهب وانفجارات وآثار إطارات وعاصفة رملية
import * as THREE from '../lib/three.module.min.js';
import { U } from './gfx.js';

// أشكال الجزيئات: ٠ وهج ناعم، ١ دخان، ٢ شرارة ممدودة باتجاه حركتها، ٣ لهب، ٤ قصاصة ورق
const GLOW = 0, SMOKE = 1, STREAK = 2, FIRE = 3, PAPER = 4;

// ارتفاع الأرض (تضبطه اللعبة مع كل حلبة)
export const FXG = { at: () => 0 };

class Pool {
  constructor(scene, max, additive) {
    this.max = max;
    this.n = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.info = new Float32Array(max * 3); // الشكل، رقم عشوائي، العمر النسبي
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grow = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.op = new Float32Array(max);
    this.fl = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    const attr = (name, arr, n) => g.setAttribute(name, new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage));
    attr('position', this.pos, 3); attr('pcolor', this.col, 3); attr('psize', this.size, 1); attr('palpha', this.alpha, 1); attr('pvel', this.vel, 3); attr('pinfo', this.info, 3);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 400 }, uNoise: U.uNoise },
      vertexShader: `attribute vec3 pcolor, pvel, pinfo; attribute float psize, palpha; uniform float uScale;
        varying vec3 vC, vI; varying float vA; varying vec2 vD;
        void main(){ vC = pcolor; vA = palpha; vI = pinfo; vec4 mv = modelViewMatrix * vec4( position, 1. );
          vec4 mv2 = modelViewMatrix * vec4( position + pvel * 0.03, 1. );
          vec2 d = mv2.xy / -mv2.z - mv.xy / -mv.z; vD = length( d ) > 1e-5 ? normalize( d ) : vec2( 1., 0. );
          gl_PointSize = min( psize * uScale / max( 0.1, -mv.z ), uScale * 0.9 ); gl_Position = projectionMatrix * mv;
          vA *= smoothstep( 0.6, 2.5, -mv.z ); }`,
      fragmentShader: `varying vec3 vC, vI; varying float vA; varying vec2 vD; uniform sampler2D uNoise;
        void main(){
          vec2 p = vec2( gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y ); float a; vec3 c = vC;
          if ( vI.x < 0.5 ) { a = smoothstep( 0.5, 0.0, length( p ) ); a *= a; }
          else if ( vI.x < 1.5 || ( vI.x > 2.5 && vI.x < 3.5 ) ) {
            float w = vI.y * 6.28 + vI.z * ( vI.y - 0.5 ) * 2.5, s = sin( w ), k = cos( w ); vec2 q = mat2( k, s, -s, k ) * p;
            vec4 n = texture2D( uNoise, q * 0.42 + vI.y * 7.3 );
            float d = length( p ) + ( n.a - 0.5 ) * 0.42;
            if ( vI.x < 1.5 ) { a = smoothstep( 0.48, 0.12, d ); a *= smoothstep( vI.z * 0.75 - 0.1, vI.z * 0.75 + 0.35, n.a + 0.12 ); c *= 0.72 + 0.5 * smoothstep( -0.35, 0.4, p.y + ( n.g - 0.5 ) * 0.5 ); }
            else { a = smoothstep( 0.46, 0.05, d + vI.z * 0.12 ); c = mix( c, vec3( 2.2, 1.7, 0.8 ), a * a * ( 1.0 - vI.z ) ); }
          }
          else if ( vI.x < 2.5 ) { float u = dot( p, vD ), v = dot( p, vec2( -vD.y, vD.x ) ); a = smoothstep( 0.5, 0.1, abs( u ) ) * smoothstep( 0.075, 0.0, abs( v ) ); c *= 1.6; }
          else { float w = vI.y * 6.28 + vI.z * 9.0, f = abs( sin( vI.z * 22.0 + vI.y * 9.0 ) ); vec2 q = mat2( cos( w ), sin( w ), -sin( w ), cos( w ) ) * p; a = step( abs( q.x ), 0.32 ) * step( abs( q.y ), 0.2 * f + 0.03 ); c *= 0.6 + 0.5 * f; }
          a *= vA; if ( a < 0.004 ) discard;
          gl_FragColor = vec4( c, a );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.tmp = new THREE.Color();
  }

  add(x, y, z, vx, vy, vz, color, life, size, o = {}) {
    if (this.n >= this.max) return;
    const i = this.n++, j = i * 3;
    const g0 = this.fl[i] = FXG.at(x, z);
    this.pos[j] = x; this.pos[j + 1] = y + g0; this.pos[j + 2] = z;
    this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.tmp.set(color); const m = o.lum || 1;
    this.col[j] = this.tmp.r * m; this.col[j + 1] = this.tmp.g * m; this.col[j + 2] = this.tmp.b * m;
    this.info[j] = o.kind || GLOW; this.info[j + 1] = Math.random(); this.info[j + 2] = 0;
    this.size[i] = size; this.life[i] = life; this.maxLife[i] = life;
    this.grow[i] = o.grow || 0; this.grav[i] = o.grav || 0; this.drag[i] = o.drag || 0; this.op[i] = o.op === undefined ? 1 : o.op;
    this.alpha[i] = this.op[i];
  }

  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] -= dt;
      const a = i * 3;
      if (this.life[i] <= 0) {
        // نقل آخر عنصر مكانه
        const j = --this.n;
        if (i !== j) {
          for (const v of [this.pos, this.vel, this.col, this.info]) for (let k = 0; k < 3; k++) v[a + k] = v[j * 3 + k];
          for (const v of [this.size, this.alpha, this.life, this.maxLife, this.grow, this.grav, this.drag, this.op, this.fl]) v[i] = v[j];
        }
        continue;
      }
      if (this.drag[i]) { const q = Math.exp(-this.drag[i] * dt); this.vel[a] *= q; this.vel[a + 1] *= q; this.vel[a + 2] *= q; }
      this.vel[a + 1] -= this.grav[i] * dt;
      this.pos[a] += this.vel[a] * dt; this.pos[a + 1] += this.vel[a + 1] * dt; this.pos[a + 2] += this.vel[a + 2] * dt;
      if (this.grav[i] && this.pos[a + 1] < this.fl[i] + 0.08) { this.pos[a + 1] = this.fl[i] + 0.08; this.vel[a + 1] *= -0.35; this.vel[a] *= 0.7; this.vel[a + 2] *= 0.7; }
      this.size[i] = Math.max(0, this.size[i] + this.grow[i] * dt);
      const t = 1 - this.life[i] / this.maxLife[i];
      this.info[a + 2] = t;
      this.alpha[i] = this.op[i] * Math.min(1, (1 - t) * 1.6) * Math.min(1, t * 12 + 0.25);
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    if (this.n) for (const k of ['position', 'pcolor', 'psize', 'palpha', 'pvel', 'pinfo']) this.geo.attributes[k].needsUpdate = true;
  }
}

const rnd = (a) => (Math.random() - 0.5) * a;
const SKIDS = 900, SKID_LIFE = 9;

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.glow = new Pool(scene, 2200, true);
    this.norm = new Pool(scene, 1500, false);
    this.t = 0;
    this.buildSkids();
    this.buildDebris();
    // حلقات الصدمة على الأرض
    this.rings = [];
    const rg = new THREE.PlaneGeometry(2, 2); rg.rotateX(-Math.PI / 2);
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(rg, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() } },
        vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
        fragmentShader: 'varying vec2 vQ; uniform float t; uniform vec3 c; void main(){ float r = length( vQ ); float a = smoothstep( 0.62, 0.92, r ) * smoothstep( 1.0, 0.94, r ) + 0.35 * smoothstep( 1.0, 0.0, r ) * ( 1.0 - t ); gl_FragColor = vec4( c * a * ( 1.0 - t ) * ( 1.0 - t ), 1.0 ); }',
      }));
      m.visible = false; m.renderOrder = 4; scene.add(m);
      this.rings.push({ m, t: 1 });
    }
  }
  setScale(h) { this.glow.mat.uniforms.uScale.value = h * 0.6; this.norm.mat.uniforms.uScale.value = h * 0.6; }

  // ---------- آثار الإطارات ----------
  buildSkids() {
    const pos = new Float32Array(SKIDS * 4 * 3), info = new Float32Array(SKIDS * 4 * 3).fill(-99), idx = [];
    for (let i = 0; i < SKIDS; i++) { const a = i * 4; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('info', new THREE.BufferAttribute(info, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { t: { value: 0 }, uNoise: U.uNoise },
      vertexShader: 'attribute vec3 info; varying vec3 vI; varying vec2 vW; void main(){ vI = info; vW = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
      fragmentShader: `varying vec3 vI; varying vec2 vW; uniform float t; uniform sampler2D uNoise;
        void main(){ float a = clamp( 1.0 - ( t - vI.x ) / ${SKID_LIFE.toFixed(1)}, 0.0, 1.0 ); float e = 1.0 - abs( vI.y );
          a *= smoothstep( 0.0, 0.3, e ) * ( 0.55 + 0.45 * texture2D( uNoise, vW * 0.7 ).r ) * ( 0.75 + 0.25 * step( 0.3, fract( abs( vI.y ) * 2.5 ) ) );
          if ( a < 0.01 ) discard; gl_FragColor = vec4( vec3( 0.02, 0.015, 0.01 ), a * vI.z ); }`,
    });
    this.skids = { geo: g, mat, pos, info, i: 0, last: new Map(), dirty: false };
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1;
    this.scene.add(m);
  }
  skid(key, x, z, rx, rz, soft) {
    const s = this.skids, w = 0.24, p = s.last.get(key), y = FXG.at(x, z) + 0.1;
    const cur = [x - rx * w, z - rz * w, x + rx * w, z + rz * w, x, z, y];
    if (p) {
      const d = Math.hypot(x - p[4], z - p[5]);
      if (d < 0.45) return;
      if (d < 6) {
        const o = s.i * 12; s.i = (s.i + 1) % SKIDS;
        s.pos.set([p[0], p[6], p[1], p[2], p[6], p[3], cur[0], y, cur[1], cur[2], y, cur[3]], o);
        const a = soft ? 0.32 : 0.62;
        s.info.set([this.t, -1, a, this.t, 1, a, this.t, -1, a, this.t, 1, a], o);
        s.dirty = true;
      }
    }
    s.last.set(key, cur);
  }
  skidEnd(id) { this.skids.last.delete(id + 'r'); this.skids.last.delete(id + 'l'); }

  // ---------- شظايا متطايرة ----------
  buildDebris() {
    this.bits = [];
    this.debris = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.24, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), 90);
    this.debris.count = 0; this.debris.frustumCulled = false; this.debris.castShadow = true;
    this.debris.setColorAt(0, new THREE.Color(1, 1, 1));
    this.debris.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.debris);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
  }

  spark(p, color, f) {
    const bx = f ? -f.x * 5 : 0, bz = f ? -f.z * 5 : 0;
    this.glow.add(p.x, p.y, p.z, bx + rnd(5), 2.5 + Math.random() * 3.5, bz + rnd(5), color, 0.35, 0.95, { kind: STREAK, grav: 16, lum: 1.5 });
    if (Math.random() < 0.35) this.glow.add(p.x, p.y, p.z, 0, 0.5, 0, color, 0.14, 1.1, { op: 0.5 });
  }
  dust(p) { this.norm.add(p.x + rnd(1.8), p.y, p.z + rnd(1.8), rnd(2.4), 0.8 + Math.random() * 1.4, rnd(2.4), 0xd0a673, 0.9 + Math.random() * 0.5, 1.1, { kind: SMOKE, grow: 3.2, drag: 1.2, op: 0.5 }); }
  smoke(x, y, z, f) { this.norm.add(x + rnd(0.4), y, z + rnd(0.4), f.x * 3 + rnd(1.5), 0.6 + Math.random() * 0.9, f.z * 3 + rnd(1.5), 0xd9d4cc, 0.65 + Math.random() * 0.4, 0.7, { kind: SMOKE, grow: 3.6, drag: 2, op: 0.42 }); }
  flame(p, f, c = [0xff6a14, 0x3d8bff]) {
    this.glow.add(p.x + rnd(0.1), p.y + rnd(0.1), p.z + rnd(0.1), -f.x * 5 + rnd(1), 0.3, -f.z * 5 + rnd(1), Math.random() > 0.3 ? c[0] : c[1], 0.13 + Math.random() * 0.07, 0.85, { kind: FIRE, grow: -2.5, lum: 1.3 });
    if (Math.random() < 0.25) this.glow.add(p.x, p.y, p.z, -f.x * 9 + rnd(3), 1 + Math.random() * 2, -f.z * 9 + rnd(3), 0xffa030, 0.35, 0.7, { kind: STREAK, grav: 10, lum: 1.6 });
  }
  // هواء منساب حول السيارة عند السحب خلف منافس
  wind(p, f, k) { for (const s of [-1, 1]) this.glow.add(p.x + f.x * 3 + f.z * s * (1.6 + Math.random() * 0.6), 0.5 + Math.random() * 1.7, p.z + f.z * 3 - f.x * s * (1.6 + Math.random() * 0.6), -f.x * 26, 0, -f.z * 26, 0xcfefff, 0.26, 0.9 + k, { kind: STREAK, op: 0.25 + k * 0.4 }); }
  coin(p) { for (let i = 0; i < 9; i++) this.glow.add(p.x, 1.2, p.z, rnd(7), 2 + Math.random() * 5, rnd(7), 0xffd24a, 0.4, 0.8, { kind: STREAK, grav: 12, lum: 1.6 }); }
  // تناثر الدنانير عند الإصابة
  spill(p, n) { for (let i = 0; i < n * 4; i++) this.norm.add(p.x, 1.4, p.z, rnd(13), 6 + Math.random() * 6, rnd(13), i % 2 ? 0xffc93c : 0xfff0a8, 0.9, 0.55, { kind: PAPER, grav: 20 }); }
  land(p) { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28; this.norm.add(p.x + Math.cos(a), 0.25, p.z + Math.sin(a), Math.cos(a) * 7, 0.7, Math.sin(a) * 7, 0xcdb898, 0.5, 0.9, { kind: SMOKE, grow: 2.4, drag: 3, op: 0.55 }); } }
  sparkle(p) { this.glow.add(p.x + rnd(3), p.y, p.z + rnd(3), rnd(1), 1.5, rnd(1), Math.random() > 0.5 ? 0xffd166 : 0xc77dff, 0.6, 0.5, { lum: 1.6 }); }
  trail(p, color) {
    this.glow.add(p.x, p.y, p.z, rnd(1), rnd(1), rnd(1), color, 0.28, 1.0, { kind: FIRE, grow: -1.5, lum: 1.4 });
    this.norm.add(p.x, p.y, p.z, rnd(0.8), 0.7, rnd(0.8), 0x9a948c, 0.9, 0.7, { kind: SMOKE, grow: 1.8, op: 0.5 });
  }

  explode(p, color = 0xff8c1a) {
    const G = this.glow, N = this.norm;
    this.boom = { x: p.x, z: p.z };
    G.add(p.x, p.y + 0.5, p.z, 0, 0, 0, 0xffc27a, 0.14, 9, { lum: 1.5 });
    for (let i = 0; i < 20; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 7; (i % 2 ? G : N).add(p.x + rnd(1.5), p.y + Math.random(), p.z + rnd(1.5), Math.cos(a) * v, 1 + Math.random() * 6, Math.sin(a) * v, Math.random() > 0.35 ? color : 0xffb030, 0.35 + Math.random() * 0.35, 2.2 + Math.random() * 1.6, { kind: FIRE, grow: 2.5, drag: 3, lum: 1.5 }); }
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, v = 7 + Math.random() * 15; G.add(p.x, p.y, p.z, Math.cos(a) * v, 3 + Math.random() * 11, Math.sin(a) * v, Math.random() > 0.4 ? 0xffc060 : color, 0.5 + Math.random() * 0.5, 1.2, { kind: STREAK, grav: 20, lum: 1.8 }); }
    for (let i = 0; i < 15; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 5; N.add(p.x + rnd(1.5), p.y + 0.3 + Math.random(), p.z + rnd(1.5), Math.cos(a) * v, 1.5 + Math.random() * 3.5, Math.sin(a) * v, i % 3 ? 0x4a4038 : 0x7a6a58, 1.0 + Math.random() * 0.7, 1.8, { kind: SMOKE, grow: 2.6, drag: 1.6, op: 0.62 }); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; N.add(p.x, 0.4, p.z, Math.cos(a) * 11, 0.4, Math.sin(a) * 11, 0xc9a273, 0.7, 1.2, { kind: SMOKE, grow: 3, drag: 3, op: 0.4 }); }
    for (let i = 0; i < 12 && this.bits.length < 90; i++) this.bits.push({ g: FXG.at(p.x, p.z), x: p.x, y: p.y, z: p.z, vx: rnd(18), vy: 5 + Math.random() * 9, vz: rnd(18), a: Math.random() * 6, w: rnd(24), s: 0.5 + Math.random() * 1.1, t: 1.6 + Math.random(), c: i % 3 ? 0x2c2622 : color });
    this.ring(p, color, 8);
  }
  // قطع تتطاير من السيارة المصابة بلون طلائها
  scrap(p, color, n = 5) { for (let i = 0; i < n && this.bits.length < 90; i++) this.bits.push({ g: FXG.at(p.x, p.z), x: p.x, y: 1.1 + (p.y || 0), z: p.z, vx: rnd(15), vy: 5 + Math.random() * 7, vz: rnd(15), a: Math.random() * 6, w: rnd(24), s: 0.4 + Math.random() * 0.7, t: 1.8 + Math.random(), c: i % 3 ? color : 0x2c2622 }); }
  ring(p, color, size) {
    const r = this.rings.reduce((a, b) => (b.t > a.t ? b : a));
    r.t = 0; r.size = size; r.m.position.set(p.x, FXG.at(p.x, p.z) + 0.3, p.z); r.m.material.uniforms.c.value.set(color).multiplyScalar(1.8); r.m.visible = true;
  }

  // قصاصات احتفالية ملونة
  confetti(p) {
    const cols = [0xf2c14e, 0xe63946, 0x1aa39a, 0x3a86ff, 0xffffff, 0xff70a6];
    for (let i = 0; i < 130; i++) this.norm.add(p.x + rnd(9), p.y + 3 + Math.random() * 4, p.z + rnd(9), rnd(9), 3 + Math.random() * 8, rnd(9), cols[i % cols.length], 3 + Math.random() * 1.5, 0.42, { kind: PAPER, grav: 5, drag: 0.9 });
  }

  // سحابة جراد تنتشر حول نقطة
  swarm(p) {
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * Math.PI * 2, sp = 10 + Math.random() * 22;
      this.norm.add(p.x + rnd(3), p.y + Math.random() * 3, p.z + rnd(3), Math.cos(a) * sp, 1 + Math.random() * 4, Math.sin(a) * sp, Math.random() > 0.5 ? 0x4a5a1a : 0x6b4a1a, 1.2, 0.5, { kind: PAPER });
    }
  }
  pickup(p) {
    for (let i = 0; i < 26; i++) this.glow.add(p.x, p.y, p.z, rnd(13), 2 + Math.random() * 8, rnd(13), Math.random() > 0.5 ? 0xf2c14e : 0x5ce1e6, 0.5, 1, { kind: STREAK, grav: 14, lum: 1.4 });
    this.glow.add(p.x, p.y, p.z, 0, 0, 0, 0xffdf8a, 0.2, 5);
  }
  splash(p) { for (let i = 0; i < 30; i++) this.norm.add(p.x, p.y, p.z, rnd(8), Math.random() * 5, rnd(8), 0x1d1208, 0.8, 0.6, { grav: 12 }); }

  // عاصفة رملية حول الكاميرا
  storm(cam) {
    const c = { x: cam.x, y: cam.y - FXG.at(cam.x, cam.z), z: cam.z };
    for (let i = 0; i < 7; i++) this.norm.add(c.x + rnd(50), c.y + rnd(10), c.z + rnd(50), 18 + rnd(6), rnd(2), 8 + rnd(6), Math.random() > 0.5 ? 0xd9a35f : 0xc48b4a, 1.2, 4.5 + Math.random() * 3, { kind: SMOKE, grow: 2.5, op: 0.55 });
    for (let i = 0; i < 5; i++) this.norm.add(c.x + rnd(26), c.y + rnd(7), c.z + rnd(26), 30, rnd(2), 14, 0xf0cf98, 0.6, 0.7, { kind: STREAK, op: 0.7 });
  }

  update(dt) {
    this.t += dt;
    this.glow.update(dt);
    this.norm.update(dt);
    const s = this.skids;
    s.mat.uniforms.t.value = this.t;
    if (s.dirty) { s.geo.attributes.position.needsUpdate = true; s.geo.attributes.info.needsUpdate = true; s.dirty = false; }
    for (const r of this.rings) {
      if (r.t >= 1) continue;
      r.t += dt / 0.45;
      const e = 1 - Math.pow(1 - Math.min(1, r.t), 3);
      r.m.scale.setScalar(1 + e * r.size); r.m.material.uniforms.t.value = Math.min(1, r.t);
      if (r.t >= 1) r.m.visible = false;
    }
    if (this.bits.length || this.debris.count) {
      let n = 0;
      for (let i = this.bits.length - 1; i >= 0; i--) {
        const b = this.bits[i];
        b.t -= dt; if (b.t <= 0) { this.bits.splice(i, 1); continue; }
        b.vy -= 24 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.w * dt;
        if (b.y < 0.15) { b.y = 0.15; b.vy *= -0.4; b.vx *= 0.6; b.vz *= 0.6; b.w *= 0.6; }
      }
      for (const b of this.bits) {
        const k = b.s * Math.min(1, b.t * 3);
        this.debris.setMatrixAt(n, this.m4.compose(this.p.set(b.x, b.y + b.g, b.z), this.q.setFromEuler(this.e.set(b.a, b.a * 0.7, 0)), this.s.set(k, k * 0.5, k * 1.3)));
        this.debris.setColorAt(n++, this.c.set(b.c));
      }
      this.debris.count = n;
      this.debris.instanceMatrix.needsUpdate = true; this.debris.instanceColor.needsUpdate = true;
    }
  }

  // تنظيف عند بدء سباق جديد
  clear() {
    this.glow.n = this.norm.n = 0; this.bits.length = 0;
    this.skids.info.fill(-99); this.skids.last.clear(); this.skids.dirty = true;
  }
}
