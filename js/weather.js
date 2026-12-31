// طقس يتغير أثناء السباق: مطر، أو عاصفة رملية، أو عاصفة ثلجية. يغيّر الرؤية وتماسك الإطارات
import * as THREE from '../lib/three.module.min.js';
import { U } from './gfx.js';

const KINDS = {
  rain: { icon: '🌧️', on: 'بدأ المطر! الطريق زلق', off: 'توقف المطر ☀️', grip: 0.6, fog: 0.42, col: 0x6f7c8a, night: 0x1a2230, expo: 0.72, tint: 'rgba(60,80,105,.28)' },
  sand: { icon: '🌪️', on: 'عاصفة رملية! انتبه للطريق', off: 'هدأت العاصفة ☀️', grip: 0.8, fog: 0.2, col: 0xc08a50, night: 0x3a2818, expo: 0.92, tint: 'rgba(196,136,70,.34)' },
  snow: { icon: '🌨️', on: 'عاصفة ثلجية! الطريق متجمد', off: 'هدأت العاصفة ☀️', grip: 0.62, fog: 0.26, col: 0xd5dfe8, night: 0x2a3442, expo: 0.95, tint: 'rgba(225,235,245,.26)' },
};
const PLACE = { desert: 'sand', night: 'sand', canyon: 'sand', petra: 'sand', nile: 'sand', souq: 'rain', coast: 'rain', hajar: 'rain', asir: 'rain', socotra: 'rain', neon: 'rain', snow: 'snow', shibam: 'sand', marsh: 'rain', blue: 'rain' };
export const wxIcon = (id) => (PLACE[id] ? KINDS[PLACE[id]].icon : '');

// موعد العاصفة: يختاره المضيف ويرسله للجميع
export const rollWeather = (chance = 0.7) => (Math.random() < chance ? { at: Math.round(18 + Math.random() * 30), d: Math.round(34 + Math.random() * 16) } : null);
export const cleanWeather = (w) => (w && w.at >= 0 && w.at < 600 && w.d > 0 && w.d < 200 ? { at: +w.at, d: +w.d } : null);

const N = 1500;
export class Weather {
  constructor(scene, renderer) {
    this.scene = scene; this.rd = renderer; this.expo = renderer.toneMappingExposure; this.k = 0; this.plan = null; this.flash = 0;
    const p = new Float32Array(N * 6), e = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    // خطوط تحيط بالكاميرا دائماً، وتمتد في اتجاه سقوطها
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uV: { value: new THREE.Vector3() }, uL: { value: 0.03 }, uC: { value: new THREE.Color() }, uA: { value: 0 } },
      vertexShader: `attribute float e; uniform float uTime, uL; uniform vec3 uV; varying float vA;
        void main(){ vec3 b = vec3( 70.0, 34.0, 70.0 ); float s = 0.75 + 0.5 * fract( position.x * 37.0 );
          vec3 q = position * b + uV * s * uTime; q = mod( q - cameraPosition, b ) - b * 0.5 + cameraPosition;
          q += uV * s * uL * e; vec4 mv = viewMatrix * vec4( q, 1.0 ); float d = -mv.z;
          vA = smoothstep( 1.0, 5.0, d ) * smoothstep( 36.0, 18.0, d ) * ( 0.35 + 0.65 * e ); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uC; uniform float uA; varying float vA; void main(){ gl_FragColor = vec4( uC, vA * uA ); }`,
    });
    this.m = new THREE.LineSegments(g, this.mat); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 6; scene.add(this.m);
    this.el = document.getElementById('wx');
  }
  // plan: { at, d } أو null
  start(track, plan) {
    this.stop(); const kd = track && track.kind === 'race' && PLACE[track.course.id];
    if (!plan || !kd) return;
    this.track = track; this.plan = plan; this.name = kd; this.c = KINDS[kd]; const night = !!track.theme.night, f = this.scene.fog;
    this.base = { near: f.near, far: f.far, col: f.color.clone() }; this.col = new THREE.Color(night ? this.c.night : this.c.col);
    const a = track.length % 6.28, w = kd === 'rain' ? [5, -46] : kd === 'snow' ? [17, -11] : [44, -2.5];
    this.mat.uniforms.uV.value.set(Math.cos(a) * w[0], w[1], Math.sin(a) * w[0]); this.mat.uniforms.uL.value = kd === 'rain' ? 0.032 : kd === 'snow' ? 0.012 : 0.05;
    this.mat.uniforms.uC.value.set(kd === 'rain' ? 0xb8cbe0 : kd === 'snow' ? 0xffffff : 0xe8bd84).multiplyScalar(night ? 0.55 : 1); this.el.style.background = this.c.tint; this.said = 0; this.boltT = 5;
  }
  stop() {
    if (this.base && this.scene.fog) { this.scene.fog.near = this.base.near; this.scene.fog.far = this.base.far; this.scene.fog.color.copy(this.base.col); }
    this.base = null; this.plan = null; this.k = 0; this.m.visible = false; this.rd.toneMappingExposure = this.expo; this.el.style.opacity = 0; U.uWet.value = 0;
  }
  get grip() { return this.k ? 1 - (1 - this.c.grip) * this.k : 1; }
  // t: زمن السباق. say(النص، بداية؟)
  update(t, dt, low, say) {
    if (!this.plan) return;
    const { at, d } = this.plan, want = t > at && t < at + d ? 1 : 0;
    if (want && !this.said) { this.said = 1; this.seen = true; say(`${this.c.icon} ${this.c.on}`, true); }
    if (!want && this.said === 1 && t > at + d) { this.said = 2; say(this.c.off, false); }
    this.k = Math.max(0, Math.min(1, this.k + (want ? dt : -dt) / 5));
    const k = this.k, f = this.scene.fog, b = this.base;
    this.m.visible = k > 0.02; this.m.geometry.setDrawRange(0, (low ? 500 : N) * 2);
    this.mat.uniforms.uA.value = k * (this.name === 'rain' ? 0.8 : 0.65);
    f.near = b.near * (1 - k * 0.85); f.far = b.far + (Math.max(170, b.far * this.c.fog) - b.far) * k; f.color.copy(b.col).lerp(this.col, k);
    this.flash = Math.max(0, this.flash - dt * 3);
    if (this.name === 'rain' && k > 0.8) { this.boltT -= dt; if (this.boltT <= 0) { this.boltT = 7 + Math.random() * 9; this.flash = 1; say('', 'bolt'); } }
    this.rd.toneMappingExposure = this.expo * (1 + (this.c.expo - 1) * k) * (1 + this.flash * 0.9);
    this.el.style.opacity = k; U.uWet.value = this.name === 'rain' ? k : 0;
  }
}
