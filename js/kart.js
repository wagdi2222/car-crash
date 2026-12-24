// السيارات: الشكل والفيزياء
import * as THREE from '../lib/three.module.min.js';
import { mergeStatic } from './scenery.js';
import { glowTexture } from './gfx.js';

// st = [السرعة، التسارع، التحكم] من ١ إلى ٥
export const CHARS = [
  { name: 'صقر', color: 0xd62828, trim: 0xf2c14e, wear: 'ghutra', cloth: 0xffffff, desc: 'سريع كالصقر', st: [5, 3, 2] },
  { name: 'ليلى', color: 0x7b2cbf, trim: 0xffd166, wear: 'hijab', cloth: 0xff70a6, desc: 'ملكة الانجراف', st: [3, 3, 5] },
  { name: 'جحا', color: 0x2a9d8f, trim: 0xf4e285, wear: 'turban', cloth: 0xf4e285, desc: 'ماكر وظريف', st: [2, 5, 4] },
  { name: 'شهرزاد', color: 0xe9a23b, trim: 0x9b2226, wear: 'hijab', cloth: 0x9b2226, desc: 'ألف حكاية وحكاية', st: [3, 4, 3] },
  { name: 'سندباد', color: 0x1d70b8, trim: 0xffffff, wear: 'turban', cloth: 0xffffff, desc: 'بحّار الصحراء', st: [4, 3, 3] },
  { name: 'عنترة', color: 0x333333, trim: 0xf77f00, wear: 'ghutra', cloth: 0xd62828, desc: 'فارس لا يُهزم', st: [4, 4, 2] },
  { name: 'علاء الدين', color: 0xff006e, trim: 0xffd166, wear: 'fez', cloth: 0xc1121f, shirt: 0x7b2cbf, desc: 'صاحب المصباح', st: [3, 5, 3] },
  { name: 'ياسمين', color: 0x00b4d8, trim: 0xf2c14e, wear: 'tiara', cloth: 0x48cae4, shirt: 0x48cae4, desc: 'أميرة سريعة البديهة', st: [2, 4, 5] },
  { name: 'المارد', color: 0x3a0ca3, trim: 0xf2c14e, wear: 'genie', cloth: 0xf2c14e, skin: 0x4ea8de, shirt: 0x3a0ca3, desc: 'قوة خارقة وسرعة هائلة', st: [5, 2, 3] },
  { name: 'حمدان', color: 0x80b918, trim: 0x111111, wear: 'shemagh', cloth: 0xd62828, desc: 'صقّار من البادية', st: [4, 2, 4] },
];

export const MAX_SPEED = 46;
const ACC = 26, BRAKE = 55, REV = -14;

export const F = { DRIFT: 1, DLEFT: 2, SPIN: 4, SHIELD: 8, BOOST: 16, GENIE: 32, CARPET: 64, STORM: 128, FIN: 256, AIR: 512, OUT: 1024, CLOAK: 2048, AMULET: 4096, INV: 8192, TRICK: 16384 };

// هل الظلال الحقيقية مفعّلة؟ (تُضبط من إعداد الجودة)
export const KART_GFX = { realShadows: false, night: false, ground: () => 0 };
// ألوان الطلاء ولهب العوادم (تُفتح بالدنانير من المرآب). الأول = لون المتسابق الأصلي
export const PAINTS = [
  { name: 'الأصلي', price: 0 }, { name: 'لؤلؤي', c: 0xf4f1ea, m: 0.35, price: 60 }, { name: 'ليموني', c: 0xc6f135, price: 60 }, { name: 'مرجاني', c: 0xff6f59, price: 90 },
  { name: 'فيروزي', c: 0x12d6c5, price: 90 }, { name: 'ليلكي', c: 0xb388ff, price: 120 }, { name: 'أسود مطفي', c: 0x17181c, m: 0.1, r: 0.62, price: 160 }, { name: 'كروم', c: 0xdfe5ec, m: 1, r: 0.08, price: 300 }, { name: 'ذهب خالص', c: 0xffc02e, m: 1, r: 0.16, price: 500 },
];
export const FLAMES = [
  { name: 'ناري', c: [0xff6a14, 0x3d8bff], price: 0 }, { name: 'أزرق', c: [0x35a7ff, 0xbfe6ff], price: 80 }, { name: 'أخضر', c: [0x37ff7a, 0xd6ff5c], price: 80 }, { name: 'بنفسجي', c: [0xc255ff, 0xff66c4], price: 120 }, { name: 'ذهبي', c: [0xffc400, 0xfff2b0], price: 200 },
];
export const MAX_COINS = 10;
// معامل سرعة المباراة (سرعة اللعبة × إبطاء إضافي في المعارك)، تضبطه اللعبة عند البدء
export const KART_TUNE = { speed: 1 };
export const TEAMS = [
  { name: 'الصقور', color: 0xe63946, css: '#e63946', icon: '🔴' },
  { name: 'الفهود', color: 0x3a86ff, css: '#3a86ff', icon: '🔵' },
];

const STD = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0, ...o });

function checkerTex(a, b) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = b; g.lineWidth = 3;
  for (let i = -64; i < 128; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
  return t;
}

// جسم الكارت: مقطع جانبي منحني يُمدّ بالعرض
function bodyGeometry() {
  const sh = new THREE.Shape();
  sh.moveTo(-1.9, 0.3);
  sh.lineTo(-1.9, 0.95);
  sh.quadraticCurveTo(-1.6, 1.18, -1.1, 1.08);
  sh.lineTo(-0.85, 0.82);
  sh.lineTo(0.45, 0.82);
  sh.quadraticCurveTo(1.0, 1.12, 1.6, 0.98);
  sh.lineTo(2.85, 0.62);
  sh.quadraticCurveTo(3.15, 0.48, 2.85, 0.33);
  sh.lineTo(-1.9, 0.3);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 3, curveSegments: 10 });
  geo.translate(0, 0, -0.8);
  geo.rotateY(-Math.PI / 2);
  return geo;
}
let BODY_GEO = null, TIRE_GEO = null, SHADOW_TEX = null;
// إطار عريض بمداس محزّز
function tireGeometry() {
  const p = [[0.33, -0.2], [0.42, -0.25], [0.54, -0.24], [0.6, -0.17], [0.615, -0.06], [0.58, -0.05], [0.58, 0.05], [0.615, 0.06], [0.6, 0.17], [0.54, 0.24], [0.42, 0.25], [0.33, 0.2]];
  const g = new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q[0], q[1])), 28);
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { // نتوءات المداس
    const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z);
    if (r > 0.59) { const k = Math.floor(i / p.length) % 2 ? 0.955 : 1.02; a.setX(i, x * k); a.setZ(i, z * k); }
  }
  g.computeVertexNormals(); g.rotateZ(Math.PI / 2);
  return g;
}
// ظل ناعم تحت السيارة
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function buildModel(ch, pt = PAINTS[0]) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const paint = STD(pt.c === undefined ? ch.color : pt.c, { roughness: pt.r === undefined ? 0.2 : pt.r, metalness: pt.m === undefined ? 0.3 : pt.m, envMapIntensity: 1.25 });
  const carbon = STD(0x15161a, { roughness: 0.42, metalness: 0.35 });
  const rubber = STD(0x131313, { roughness: 0.92 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x1a0d08 });
  const trim = STD(ch.trim, { roughness: 0.3, metalness: 0.8 });
  const dark = STD(0x1b1b1b, { roughness: 0.85 });
  const chrome = STD(0xb9bcc2, { roughness: 0.24, metalness: 1 });
  const skin = STD(ch.skin || 0xc68642, { roughness: 0.7 });
  const cloth = ch.wear === 'shemagh' ? STD(0xffffff, { map: checkerTex('#ffffff', '#c1121f'), roughness: 0.9 }) : STD(ch.cloth, { roughness: 0.9 });
  const shirt = STD(ch.shirt || 0xf5f0e6, { roughness: 0.9 });
  const add = (geo, mat, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  BODY_GEO = BODY_GEO || bodyGeometry();
  add(BODY_GEO, paint, 0, 0, 0);
  // جوانب انسيابية
  for (const s of [-1, 1]) {
    const pod = add(new THREE.CapsuleGeometry(0.3, 1.7, 4, 10), paint, s * 1.12, 0.52, 0.1);
    pod.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.08, 0.12, 1.9), trim, s * 1.43, 0.55, 0.1);
  }
  // الجناح الأمامي
  add(new THREE.BoxGeometry(2.7, 0.08, 0.6), carbon, 0, 0.3, 3.0);
  add(new THREE.BoxGeometry(2.5, 0.06, 0.28), trim, 0, 0.44, 2.86).rotation.x = -0.25;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.07, 0.4, 0.75), paint, s * 1.36, 0.44, 2.95);
  // خطوط السباق على الغطاء
  for (const s of [-1, 1]) {
    const st = add(new THREE.BoxGeometry(0.2, 0.03, 1.35), trim, s * 0.32, 0.985, 2.22); st.rotation.x = 0.285;
  }
  // أرضية وجوانب من ألياف الكربون
  add(new THREE.BoxGeometry(2.15, 0.1, 4.3), carbon, 0, 0.24, 0.35);
  for (const s of [-1, 1]) {
    const inlet = add(new THREE.BoxGeometry(0.34, 0.3, 0.16), carbon, s * 1.12, 0.56, 1.2); inlet.rotation.x = 0.2;
  }
  // الجناح الخلفي: شفرتان وحوامل
  const wing = add(new THREE.BoxGeometry(2.5, 0.08, 0.62), trim, 0, 1.9, -1.8); wing.rotation.x = -0.16;
  const wing2 = add(new THREE.BoxGeometry(2.5, 0.07, 0.34), paint, 0, 2.06, -2.08); wing2.rotation.x = -0.5;
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.07, 0.62, 0.95), paint, s * 1.27, 1.86, -1.88);
    const sup = add(new THREE.BoxGeometry(0.08, 0.95, 0.24), carbon, s * 0.55, 1.42, -1.72); sup.rotation.x = 0.14;
  }
  // المحرك الظاهر: كتلة وأغطية وأنابيب سحب
  add(new THREE.BoxGeometry(0.85, 0.42, 0.75), carbon, 0, 1.14, -1.5);
  for (const s of [-1, 1]) {
    const v = add(new THREE.BoxGeometry(0.28, 0.2, 0.7), chrome, s * 0.3, 1.38, -1.5); v.rotation.z = -s * 0.5;
    for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(0.06, 0.09, 0.2, 8), chrome, s * 0.13, 1.5, -1.28 - k * 0.22);
  }
  // الخلفية: لوحة داكنة وشبك تهوية وناشر هواء
  add(new THREE.BoxGeometry(1.62, 0.46, 0.08), carbon, 0, 0.72, -2.06);
  for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.62, 0.035, 0.05), chrome, 0, 0.64 + k * 0.09, -2.12);
  const diff = add(new THREE.BoxGeometry(1.7, 0.06, 0.6), carbon, 0, 0.3, -2.1); diff.rotation.x = 0.35;
  for (const x of [-0.75, -0.38, 0, 0.38, 0.75]) add(new THREE.BoxGeometry(0.04, 0.24, 0.5), carbon, x, 0.32, -2.12);
  // عوادم مزدوجة مجوّفة
  for (const s of [-1, 1]) {
    const ex = add(new THREE.CylinderGeometry(0.17, 0.14, 0.7, 14, 1, true), chrome, s * 0.4, 0.5, -2.2); ex.rotation.x = Math.PI / 2 + 0.12;
    const ring = add(new THREE.TorusGeometry(0.165, 0.028, 6, 16), chrome, s * 0.4, 0.542, -2.545); ring.rotation.x = 0.12;
    const inn = add(new THREE.CircleGeometry(0.15, 14), glow, s * 0.4, 0.53, -2.46); inn.rotation.y = Math.PI;
  }
  // أضواء أمامية وخلفية (تتوهج مع تأثير الإضاءة)
  const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(2.2) });
  const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1a14).multiplyScalar(0.9) });
  for (const s of [-1, 1]) {
    const hs = add(new THREE.SphereGeometry(0.16, 12, 8), chrome, s * 0.55, 0.64, 2.86); hs.scale.z = 0.7;
    add(new THREE.SphereGeometry(0.115, 10, 8), head, s * 0.55, 0.64, 2.94);
    add(new THREE.BoxGeometry(0.42, 0.1, 0.05), tail, s * 0.56, 0.86, -2.11);
    add(new THREE.BoxGeometry(0.1, 0.2, 0.05), tail, s * 0.72, 0.78, -2.11);
  }
  // قوس حماية ومرآتان وأذرع تعليق
  const hoop = add(new THREE.TorusGeometry(0.5, 0.055, 8, 18, Math.PI), chrome, 0, 1.55, -1.06); hoop.scale.y = 1.5;
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.26, 0.16, 0.1), paint, s * 0.98, 1.2, 0.62);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 5), carbon, s * 0.85, 1.06, 0.6);
    for (const [z, y] of [[2.12, 0.42], [1.85, 0.42], [1.98, 0.68], [-1.1, 0.5], [-1.42, 0.5]]) {
      const arm = add(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 5), chrome, s * 0.95, y, z); arm.rotation.z = Math.PI / 2;
    }
  }
  // نجمة على المقدمة
  const star = add(new THREE.OctahedronGeometry(0.32, 0), trim, 0, 1.07, 1.45);
  star.scale.set(1, 0.35, 1);
  // المقعد
  add(new THREE.BoxGeometry(1.1, 0.9, 0.25), dark, 0, 1.2, -0.95);

  // السائق
  const headG = new THREE.Group(), armsG = new THREE.Group(); headG.position.set(0, 1.73, -0.42); armsG.position.set(0, 1.62, -0.42);
  const torso = add(new THREE.CapsuleGeometry(0.4, 0.45, 4, 10), shirt, 0, 1.4, -0.45);
  torso.scale.z = 0.85;
  for (const s of [-1, 1]) {
    const arm = add(new THREE.CapsuleGeometry(0.11, 0.65, 3, 6), shirt, s * 0.42, 1.45 - 1.62, -0.05 + 0.42, armsG);
    arm.rotation.x = 1.1; arm.rotation.z = -s * 0.25;
    add(new THREE.SphereGeometry(0.12, 8, 6), skin, s * 0.3, 1.3 - 1.62, 0.35 + 0.42, armsG);
  }
  const hy = 2.08, hz = -0.42;
  const hadd = (geo, mat, x, y, z) => add(geo, mat, x, y - headG.position.y, z - hz, headG);
  hadd(new THREE.SphereGeometry(0.42, 18, 14), skin, 0, hy, hz);
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff }), eyeB = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const s of [-1, 1]) {
    hadd(new THREE.SphereGeometry(0.085, 8, 6), eyeW, s * 0.15, hy + 0.06, hz + 0.36);
    hadd(new THREE.SphereGeometry(0.045, 6, 6), eyeB, s * 0.15, hy + 0.06, hz + 0.43);
  }
  hadd(new THREE.SphereGeometry(0.07, 6, 6), skin, 0, hy - 0.05, hz + 0.42);
  if (ch.wear === 'ghutra' || ch.wear === 'shemagh') {
    // الغطاء مزاح للخلف فيبقى الوجه مكشوفاً
    hadd(new THREE.SphereGeometry(0.5, 20, 14), cloth, 0, hy + 0.05, hz - 0.17);
    const drape = hadd(new THREE.CylinderGeometry(0.5, 0.78, 0.95, 14, 1, true, Math.PI * 0.35, Math.PI * 1.3), cloth, 0, hy - 0.42, hz - 0.14);
    drape.material = cloth.clone(); drape.material.side = THREE.DoubleSide;
    const agal = hadd(new THREE.TorusGeometry(0.42, 0.07, 8, 20), dark, 0, hy + 0.32, hz - 0.15);
    agal.rotation.x = Math.PI / 2;
  } else if (ch.wear === 'turban') {
    for (let k = 0; k < 3; k++) {
      const t = hadd(new THREE.TorusGeometry(0.38 - k * 0.08, 0.15, 10, 18), cloth, 0, hy + 0.25 + k * 0.17, hz);
      t.rotation.x = Math.PI / 2;
    }
    hadd(new THREE.OctahedronGeometry(0.12, 0), trim, 0, hy + 0.32, hz + 0.4);
  } else if (ch.wear === 'fez') {
    hadd(new THREE.CylinderGeometry(0.28, 0.36, 0.42, 16), cloth, 0, hy + 0.48, hz);
    const tas = hadd(new THREE.CylinderGeometry(0.03, 0.05, 0.35, 5), dark, 0.18, hy + 0.55, hz - 0.2);
    tas.rotation.z = 0.5;
    // شارب
    const ms = hadd(new THREE.TorusGeometry(0.12, 0.035, 5, 10, Math.PI), dark, 0, hy - 0.14, hz + 0.39);
    ms.rotation.z = Math.PI;
  } else if (ch.wear === 'genie') {
    // المارد: قمة شعر مربوطة وأقراط ذهبية
    hadd(new THREE.SphereGeometry(0.16, 8, 6), dark, 0, hy + 0.42, hz - 0.05);
    const tail = hadd(new THREE.ConeGeometry(0.12, 0.7, 8), dark, 0, hy + 0.35, hz - 0.45);
    tail.rotation.x = -2.2;
    for (const s of [-1, 1]) { const e = hadd(new THREE.TorusGeometry(0.09, 0.025, 6, 12), trim, s * 0.42, hy - 0.15, hz); e.rotation.y = Math.PI / 2; }
  } else {
    // حجاب (ومع تاج لياسمين)
    const hij = hadd(new THREE.SphereGeometry(0.5, 20, 14), cloth, 0, hy + 0.03, hz - 0.17);
    hij.scale.y = 1.04;
    const back = hadd(new THREE.CylinderGeometry(0.48, 0.64, 0.82, 14, 1, true, Math.PI * 0.4, Math.PI * 1.2), cloth, 0, hy - 0.44, hz - 0.14);
    back.material = cloth.clone(); back.material.side = THREE.DoubleSide;
    if (ch.wear === 'tiara') {
      const crown = hadd(new THREE.TorusGeometry(0.4, 0.05, 6, 20), trim, 0, hy + 0.36, hz - 0.12);
      crown.rotation.x = Math.PI / 2 - 0.3;
      hadd(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xff4d8d }), 0, hy + 0.5, hz + 0.24);
    }
  }
  // المقود
  const sw = add(new THREE.TorusGeometry(0.27, 0.05, 6, 14), dark, 0, 1.38, 0.38);
  sw.rotation.x = -0.6;

  // العجلات
  const wheels = [];
  TIRE_GEO = TIRE_GEO || tireGeometry();
  const hub = new THREE.CylinderGeometry(0.1, 0.12, 0.5, 10), lip = new THREE.TorusGeometry(0.335, 0.032, 4, 16), disc = new THREE.CylinderGeometry(0.24, 0.24, 0.05, 18), spoke = new THREE.BoxGeometry(0.05, 0.3, 0.085);
  for (const [x, z, s] of [[-1.3, 2.0, 0.85], [1.3, 2.0, 0.85], [-1.38, -1.25, 1.05], [1.38, -1.25, 1.05]]) {
    const w = new THREE.Group();
    const spin = new THREE.Group();
    // إطار وجنط بخمسة أضلاع وقرص مكابح ظاهر من الجهتين
    const put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); spin.add(m); return m; };
    put(TIRE_GEO, rubber);
    put(hub, chrome).rotation.z = Math.PI / 2;
    put(disc, carbon).rotation.z = Math.PI / 2;
    for (const o of [-0.2, 0.2]) {
      const l = put(lip, chrome); l.rotation.y = Math.PI / 2; l.position.x = o;
      for (let k = 0; k < 5; k++) { const q = put(spoke, trim), a = k / 5 * Math.PI * 2; q.position.set(o * 0.95, Math.cos(a) * 0.2, Math.sin(a) * 0.2); q.rotation.x = a; }
    }
    w.add(spin);
    w.position.set(x, 0.6 * s, z);
    w.scale.setScalar(s);
    g.add(w);
    wheels.push(w);
  }

  // بساط الريح (يظهر عند استخدامه)
  const carpetTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#9b2226'; x.fillRect(0, 0, 64, 128);
    x.strokeStyle = '#f2c14e'; x.lineWidth = 5; x.strokeRect(5, 5, 54, 118);
    x.fillStyle = '#1aa39a';
    for (let y = 24; y < 120; y += 30) { x.beginPath(); x.moveTo(32, y - 12); x.lineTo(46, y); x.lineTo(32, y + 12); x.lineTo(18, y); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.6, 1, 6), new THREE.MeshLambertMaterial({ map: carpetTex, side: THREE.DoubleSide }));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = 0.15;
  carpet.visible = false;
  g.add(carpet);

  // درع الصحراء
  const shield = new THREE.Mesh(new THREE.SphereGeometry(2.7, 24, 16), new THREE.ShaderMaterial({
    // درع طاقة: شفاف في الوسط ومضيء عند الحافة مع خطوط متحركة
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(0x35c8e0) } },
    vertexShader: 'varying vec3 vN, vV, vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4( position, 1. ); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vV, vP; uniform float t; uniform vec3 c;
      void main(){ float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) );
        vec2 q = vec2( atan( vP.z, vP.x ) * 5.0, vP.y * 2.6 ); vec2 g = abs( fract( vec2( q.x + 0.5 * floor( q.y ), q.y ) ) - 0.5 );
        float line = smoothstep( 0.44, 0.5, max( g.x, g.y ) ), band = pow( 0.5 + 0.5 * sin( vP.y * 3.0 - t * 5.0 ), 6.0 );
        gl_FragColor = vec4( c * ( pow( f, 3.0 ) * 1.1 + line * ( 0.06 + band * 0.22 ) ), 1.0 ); }`,
  }));
  shield.position.y = 1.1;
  shield.visible = false;
  g.add(shield);

  // الحرس الدوّار: ثلاثة فوانيس تدور حول السيارة
  const orbit = new THREE.Group();
  const orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc85a).multiplyScalar(2.5) });
  for (let k = 0; k < 3; k++) {
    const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), orbMat);
    l.scale.y = 1.5;
    l.position.set(Math.cos(k * 2.09) * 2.8, 1.3, Math.sin(k * 2.09) * 2.8);
    orbit.add(l);
  }
  orbit.visible = false;
  g.add(orbit);

  // تعويذة العين الزرقاء
  const amulet = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 20), new THREE.MeshBasicMaterial({ color: 0x1d4ed8 }));
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.33, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), new THREE.MeshBasicMaterial({ color: 0x5ce1e6, side: THREE.DoubleSide }));
  pupil.position.z = 0.01;
  amulet.add(ring, iris, pupil);
  amulet.position.y = 3.3;
  amulet.visible = false;
  g.add(amulet);

  g.traverse((o) => { if (o.isMesh && o.material && o.material !== chrome && (o.material.isMeshStandardMaterial || o.material.isMeshLambertMaterial)) { o.castShadow = true; } });
  // دمج القطع ذات المادة نفسها: سيارة مفصّلة بعدد قليل من عمليات الرسم
  mergeStatic(body);
  mergeStatic(headG); mergeStatic(armsG);
  body.add(headG, armsG);
  for (const w of wheels) mergeStatic(w.children[0]);

  // ظل تلامس ناعم تحت السيارة
  SHADOW_TEX = SHADOW_TEX || shadowTexture();
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6.6), new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, opacity: 0.5, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2;
  sh.rotation.order = 'YXZ';
  // ضوء المصابيح على الطريق ليلاً
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 17), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffe2a8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.16, 10); beam.visible = false;
  g.add(beam);

  // جمع المواد لتأثير عباءة الإخفاء
  const mats = new Set();
  body.traverse((o) => { if (o.isMesh) mats.add(o.material); });
  g.children.forEach((c) => { if (wheels.includes(c)) c.traverse((o) => { if (o.isMesh) mats.add(o.material); }); });
  return { g, body, headG, armsG, wheels, carpet, shield, orbit, amulet, shadow: sh, beam, tail, glow, paint, mats: [...mats] };
}

function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Cairo, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, 128, 32);
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(5, 1.25, 1);
  s.position.y = 3.6;
  s.renderOrder = 10;
  return s;
}

export class Kart {
  constructor(scene, { id, name, char, owned, bot, skin }) {
    this.id = id; this.name = name; this.char = char % CHARS.length;
    this.owned = owned; this.bot = bot;
    const ch = CHARS[this.char];
    const pt = PAINTS[skin && skin[0] | 0] || PAINTS[0];
    this.flameC = (FLAMES[skin && skin[1] | 0] || FLAMES[0]).c;
    this.color = pt.c === undefined ? ch.color : pt.c;
    const m = buildModel(ch, pt);
    this.mesh = m.g; this.mesh.rotation.order = 'YXZ'; this.headG = m.headG; this.armsG = m.armsG;
    Object.assign(this, { mesh: m.g, body: m.body, wheels: m.wheels, carpetMesh: m.carpet, shieldMesh: m.shield, orbitMesh: m.orbit, amuletMesh: m.amulet, shadow: m.shadow, beam: m.beam, tailMat: m.tail, glowMat: m.glow, paint: m.paint, mats: m.mats });
    this.st = ch.st;
    scene.add(this.mesh); scene.add(this.shadow);
    if (!owned || bot) { this.label = nameSprite(name, 0xffffff); this.mesh.add(this.label); }
    this.pos = new THREE.Vector3();
    this.heading = 0; this.speed = 0; this.y = 0; this.vy = 0;
    this.drifting = false; this.driftDir = 0; this.driftT = 0; this.driftLvl = 0;
    this.boostT = 0; this.spinT = 0; this.spinAng = 0; this.shieldT = 0; this.genieT = 0; this.carpetT = 0; this.stormT = 0;
    this.cloakT = 0; this.amuletT = 0; this.orbit = 0; this.cloakVis = 1;
    this.steerS = 0; this.driftArm = false;
    this.vlat = 0; this.yawRate = 0; this.accelVis = 0; this.revHold = 0; this.driftVis = 0;
    this.team = -1; this.slowMul = 1; this.caps = 0;
    this.invT = 0; this.deaths = 0; this.itemCount = 0;
    this.item = null; this.itemCount = 0; this.rolling = 0;
    this.idx = 0; this.prog = 0; this.lastLat = 0; this.offroad = false;
    this.finished = false; this.finishTime = 0;
    this.lives = 3; this.hits = 0; this.out = false; this.outTime = 0;
    this.wrongT = 0;
    this.botSpeed = 1;
    // للسيارات البعيدة
    this.target = null; this.flags = 0;
    this.wheelRot = 0;
    // الارتفاع: gy ارتفاع الأرض تحت السيارة، وy ارتفاع السيارة فوقها
    this.gy = 0; this.gv = 0; this.airT = 0; this.bigAir = false; this.trick = 0; this.trickT = 0; this.trickDir = 1; this.pitchVis = 0;
    this.susp = 0; this.suspV = 0; this.cheer = 0;
    this.coins = 0; this.draftT = 0;
  }

  // الفريق: دائرة ملونة تحت السيارة واسم بلون الفريق
  setTeam(team) {
    this.team = team;
    if (team < 0) return;
    const t = TEAMS[team];
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.9, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(t.color).multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15;
    this.mesh.add(ring);
    if (this.label) { this.mesh.remove(this.label); this.label = nameSprite(this.name, t.color); this.mesh.add(this.label); }
  }

  get fwd() { return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); }
  get right() { return new THREE.Vector3(-Math.cos(this.heading), 0, Math.sin(this.heading)); }

  place(track, slot, total) {
    // موضع الانطلاق تحدده الحلبة (صفوف خلف الخط، أو دائرة في ساحة المعركة)
    const s = track.spawn(slot, total);
    this.pos.set(s.x, 0, s.z);
    this.heading = s.h;
    this.idx = s.i;
    this.prog = track.kind === 'race' ? s.i - track.N : 0;
    this.speed = 0; this.vlat = 0; this.yawRate = 0;
    this.gy = KART_GFX.ground(s.x, s.z); this.gv = 0; this.y = 0; this.vy = 0; this.pitchVis = 0;
    this.syncMesh(0);
  }

  get flagsNow() {
    let f = 0;
    if (this.drifting) f |= F.DRIFT;
    if (this.driftDir > 0) f |= F.DLEFT;
    if (this.spinT > 0) f |= F.SPIN;
    if (this.shieldT > 0) f |= F.SHIELD;
    if (this.boostT > 0) f |= F.BOOST;
    if (this.genieT > 0) f |= F.GENIE;
    if (this.carpetT > 0) f |= F.CARPET;
    if (this.stormT > 0) f |= F.STORM;
    if (this.finished) f |= F.FIN;
    if (this.out) f |= F.OUT;
    if (this.cloakT > 0) f |= F.CLOAK;
    if (this.amuletT > 0) f |= F.AMULET;
    if (this.invT > 0) f |= F.INV;
    if (this.trickT > 0) f |= F.TRICK;
    return f;
  }

  boost(t) { this.boostT = Math.max(this.boostT, t); }

  // يرجع true إذا أصابت الضربة السيارة فعلاً
  hit(kind) {
    if (this.genieT > 0 || this.cloakT > 0 || this.invT > 0) return false;
    if (this.shieldT > 0) { this.shieldT = 0; return false; }
    if (this.orbit > 0) { this.orbit--; return false; }
    this.spinT = kind === 'oil' ? 1.0 : 1.4;
    if (kind !== 'oil') this.vy = 8;
    this.lost = Math.min(3, this.coins); this.coins -= this.lost;
    this.trick = 0; this.trickT = 0; this.draftT = 0;
    this.drifting = false; this.driftT = 0; this.boostT = 0; this.carpetT = 0;
    return true;
  }

  update(dt, inp, track, fx) {
    const ev = {};
    // العدادات
    for (const k of ['boostT', 'shieldT', 'genieT', 'carpetT', 'stormT', 'cloakT', 'amuletT', 'invT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);

    this.offroad = track.surface(this.pos, this.idx).offroad;

    // صفات المتسابق: السرعة والتسارع والتحكم
    const [stS, stA, stT] = this.st;
    const acc = ACC * KART_TUNE.speed * (1 + (stA - 3) * 0.07), handling = 1 + (stT - 3) * 0.06;
    // الالتفاف يتبع سرعة المباراة: سيارة أبطأ تلتف أبطأ، وإلا دارت حول نفسها في دائرة ضيقة
    const turn = handling * (0.3 + 0.6 * KART_TUNE.speed);
    let max = MAX_SPEED * KART_TUNE.speed * this.botSpeed * this.slowMul * (1 + (stS - 3) * 0.022);
    if (this.offroad && this.genieT <= 0 && this.carpetT <= 0) max *= 0.62;
    if (this.boostT > 0) max *= 1.38;
    if (this.genieT > 0) max *= 1.22;
    if (this.stormT > 0) max *= 0.72;
    max *= 1 + this.coins * 0.006; // كل دينار يزيد السرعة قليلاً

    const grounded = this.y <= 0.15;
    // ميل الأرض في اتجاه السير: أبطأ صعوداً وأسرع نزولاً
    const sf = Math.sin(this.heading), cf = Math.cos(this.heading), G = KART_GFX.ground;
    const grade = grounded ? Math.max(-0.2, Math.min(0.2, (G(this.pos.x + sf * 1.6, this.pos.z + cf * 1.6) - G(this.pos.x - sf * 1.6, this.pos.z - cf * 1.6)) / 3.2)) : 0;
    max *= 1 - grade * 0.8;
    const st = this.spinT > 0 ? 0 : inp.steer;
    // المقود: الأزرار تبدأ بلفّة خفيفة ثم تشتد مع الاستمرار (لمسة قصيرة = تصحيح دقيق)،
    // والعصا تتبع الإصبع مباشرة، والعودة للمنتصف أو العكس سريعة في الحالتين
    const easing = Math.abs(st) < Math.abs(this.steerS) || st * this.steerS < 0;
    const rate = (easing ? 14 : !inp.digital ? 9 : Math.abs(this.steerS) < 0.45 ? 6 : 2.6) * dt;
    this.steerS += Math.max(-rate, Math.min(rate, st - this.steerS));
    const steer = this.steerS;
    // تشبّث الإطارات: قوي على الطريق، أضعف على الرمل، ضعيف في الانجراف
    let grip = this.offroad && this.carpetT <= 0 ? 7 : 16;
    const prevSpeed = this.speed;

    if (this.spinT > 0) {
      this.spinT -= dt;
      this.spinAng += dt * 14;
      this.speed *= Math.pow(0.2, dt);
      grip = 3;
      this.yawRate = 0;
      if (this.spinT <= 0) this.spinAng = 0;
    } else {
      // المحرك: تسارع قوي من التوقف يخفّ قرب السرعة القصوى (مثل محرك حقيقي)
      if (this.boostT > 0 && this.speed < max) this.speed = Math.min(max, this.speed + 90 * KART_TUNE.speed * dt);
      if (inp.up) {
        // كسور صغيرة جداً تحت الصفر تُعامل كتوقف تام، وإلا ظلت السيارة «تفرمل» ولا تتحرك
        if (this.speed < -0.1) this.speed = Math.min(0, this.speed + BRAKE * dt);
        else if (this.speed < max) {
          if (this.speed < 0) this.speed = 0;
          const k = Math.max(0.18, 1 - Math.pow(this.speed / max, 1.6));
          this.speed = Math.min(max, this.speed + acc * 1.45 * k * dt);
        }
        this.revHold = 0;
      } else if (inp.down) {
        // الفرامل أولاً، ثم الرجوع للخلف فقط بعد التوقف وإبقاء الزر مضغوطاً
        // الفرملة مع التوجيه أخف، فتبقى السيارة تتحرك وتلتف التفافاً ضيقاً
        const br = BRAKE * (Math.abs(steer) > 0.3 ? 0.4 * Math.min(1, KART_TUNE.speed * 1.25) : 1);
        if (this.speed > 0.5) { this.speed = Math.max(0, this.speed - br * dt); this.revHold = 0; }
        else {
          this.revHold = (this.revHold || 0) + dt;
          if (this.revHold > 0.25) this.speed = Math.max(REV, this.speed - acc * 0.7 * dt);
        }
      } else {
        // بدون بنزين: احتكاك الإطارات ومقاومة الهواء
        const drag = (6 + 0.006 * this.speed * this.speed) * dt;
        this.speed = Math.abs(this.speed) < drag ? 0 : this.speed - Math.sign(this.speed) * drag;
      }
      if (Math.abs(this.speed) > 3) this.speed -= grade * 9 * KART_TUNE.speed * dt;
      if (this.speed > max) this.speed = Math.max(max, this.speed - (this.speed - max) * 2.5 * dt);

      // القفزة والانجراف: اضغط الانجراف ثم وجّه في أي لحظة وأنت ممسك به
      if (inp.driftPressed && grounded && this.speed > 5) { this.y = 0; this.vy = 5.5; ev.hop = true; this.driftArm = true; }
      // حيلة في الهواء: اضغط الانجراف وأنت طائر من منحدر أو قمة تل
      if (inp.driftPressed && this.bigAir && !this.trick) { this.trick = 1; this.trickT = 0.6; this.trickDir = Math.abs(st) > 0.3 ? Math.sign(st) : 0; ev.trickStart = true; }
      if (!inp.drift) this.driftArm = false;
      if (!this.drifting && this.driftArm && inp.drift && Math.abs(st) > 0.3 && this.speed > 16 * Math.min(1, KART_TUNE.speed * 1.25)) {
        this.drifting = true; this.driftDir = Math.sign(st); this.driftT = 0; this.driftLvl = 0; this.driftArm = false;
      }

      // سرعة الالتفاف المطلوبة: تقل عند التوقف (لا تلتف السيارة وهي واقفة) وقليلاً عند السرعة القصوى
      const v = Math.abs(this.speed);
      const lowF = Math.min(1, v / 5);
      let yawT;
      if (this.drifting) {
        const into = st * this.driftDir; // -1..1
        yawT = this.driftDir * (1.35 + 1.05 * into) * turn; // للداخل = أضيق، وللخارج = شبه مستقيم
        grip = this.offroad ? 4 : 6;
        this.driftT += dt * (1 + Math.max(0, into) * 0.5) * (this.offroad ? 0.5 : 1);
        const lvl = this.driftT > 2.6 ? 3 : this.driftT > 1.6 ? 2 : this.driftT > 0.7 ? 1 : 0;
        if (lvl > this.driftLvl) { this.driftLvl = lvl; ev.driftLvl = lvl; }
        if (!inp.drift || this.speed < 12 * Math.min(1, KART_TUNE.speed * 1.25)) {
          if (this.driftLvl > 0) { this.boost([0, 0.8, 1.3, 1.9][this.driftLvl]); ev.driftBoost = this.driftLvl; }
          this.drifting = false; this.driftT = 0; this.driftLvl = 0;
        }
      } else {
        const hiF = 1 - 0.25 * Math.min(1, v / MAX_SPEED);
        yawT = steer * 2.55 * turn * hiF * (inp.down && this.speed > 0 ? 1.4 : 1);
      }
      yawT *= lowF * Math.sign(this.speed || 1);
      if (!grounded) yawT *= 0.45; // تحكم محدود في الهواء
      // للمقود وزن: الالتفاف يبدأ ويتوقف بسلاسة
      // ويتوقف أسرع مما يبدأ: عند رفع الإصبع تستقيم السيارة فوراً
      const settle = Math.abs(yawT) < Math.abs(this.yawRate) || yawT * this.yawRate < 0;
      this.yawRate += (yawT - this.yawRate) * (1 - Math.exp(-(settle ? 18 : 9) * dt));
      if (Math.abs(this.yawRate) < 1e-4) this.yawRate = 0;
      // عند الالتفاف تبقى حركة السيارة في اتجاهها القديم لحظة، فيظهر انزلاق جانبي طبيعي
      const d = this.yawRate * dt;
      const c = Math.cos(d), sn = Math.sin(d), s0 = this.speed, l0 = this.vlat;
      this.speed = s0 * c - l0 * sn;
      this.vlat = s0 * sn + l0 * c;
      this.heading += d;
    }

    // الإطارات تلغي الانزلاق الجانبي تدريجياً، ويتحول جزء منه إلى سرعة للأمام
    if (grounded) {
      const lNew = this.vlat * Math.exp(-grip * dt);
      const lost = Math.abs(this.vlat) - Math.abs(lNew);
      // في الانجراف يتحول معظم الانزلاق إلى سرعة للأمام، فيحافظ السائق الماهر على سرعته
      if (this.speed > 0 && this.spinT <= 0) this.speed = Math.min(Math.max(this.speed, max), this.speed + lost * (this.drifting ? 0.85 : 0.5));
      this.vlat = Math.abs(lNew) < 1e-3 ? 0 : lNew;
    }
    this.accelVis += ((this.speed - prevSpeed) / Math.max(dt, 1e-3) - this.accelVis) * Math.min(1, dt * 6);

    // الحركة
    const f = this.fwd, r = this.right;
    this.pos.addScaledVector(f, this.speed * dt);
    this.pos.addScaledVector(r, this.vlat * dt);
    // الحركة العمودية: السيارة تتبع الأرض، وتطير إن هبطت الأرض تحتها أسرع من السقوط
    const g0 = this.gy, g1 = G(this.pos.x, this.pos.z);
    let vy = (this.y > 0 ? this.vy : this.vy > 0 ? this.vy + this.gv : this.gv) - 22 * dt;
    let yn = g0 + this.y + vy * dt - g1;
    if (yn <= 0) {
      if (this.airT > 0.25) { ev.land = this.airT; this.suspV = -Math.min(5, 1.5 + this.airT * 3); }
      if (this.trick && this.airT > 0) { this.boost(0.95); ev.trick = true; }
      yn = 0; this.vy = 0; this.airT = 0; this.bigAir = false; this.trick = 0; this.trickT = 0;
      this.gv = Math.abs(g1 - g0) < 2 ? (g1 - g0) / Math.max(dt, 1e-3) : 0;
    } else this.vy = vy;
    this.y = yn; this.gy = g1;
    if (this.y > 0.15) this.airT += dt;
    if (this.y > 0.95) this.bigAir = true;
    if (this.trickT > 0) this.trickT = Math.max(0, this.trickT - dt);

    // منصات التسارع
    for (const p of track.padSpots) {
      if ((p.x - this.pos.x) ** 2 + (p.z - this.pos.z) ** 2 < 14 && this.boostT < 0.9) { this.boost(1.1); ev.pad = true; }
    }

    // منحدرات القفز
    if (this.y <= 0.15 && this.speed > 12) {
      for (const j of track.jumpSpots || []) {
        const dx = this.pos.x - j.x, dz = this.pos.z - j.z;
        const along = dx * j.tx + dz * j.tz, side = dx * j.tz - dz * j.tx;
        if (Math.abs(along) < j.hl && Math.abs(side) < j.hw) {
          this.vy = 8 + this.speed * 0.12 + Math.max(-2, Math.min(3, this.gv));
          this.y = 0.05; this.bigAir = true;
          this.drifting = false;
          ev.jump = true;
          break;
        }
      }
    }

    // حدود الحلبة والعوائق
    const b = track.bound(this);
    // على الجدار: تنزلق بمحاذاته وتفقد قليلاً من السرعة بدل التوقف
    if (b.wall) { this.speed *= Math.pow(0.7, dt); this.vlat *= 0.3; ev.wall = true; }

    // التقدّم في السباق
    if (track.kind === 'race') {
      let delta = b.i - this.idx;
      if (delta < -track.N / 2) delta += track.N;
      if (delta > track.N / 2) delta -= track.N;
      this.prog += delta;
      this.idx = b.i;
      const td = track.tangents[b.i];
      if (f.x * td.x + f.z * td.z < -0.3 && this.speed > 5) this.wrongT += dt; else this.wrongT = 0;
    }

    // مؤثرات
    if (fx) {
      const back = this.pos.clone().addScaledVector(f, -1.6);
      if (this.drifting && grounded) {
        const col = [0xffffff, 0x4cc9f0, 0xff9f1c, 0xc77dff][this.driftLvl];
        for (const s of [-1, 1]) fx.spark(back.clone().addScaledVector(this.right, s * 1.2).setY(0.3), col, f);
      }
      if (this.offroad && Math.abs(this.speed) > 10 && grounded && Math.random() < 0.6) fx.dust(back.clone().setY(0.4));
      this.trackFx(fx, f, this.y < 0.2);
      if (this.boostT > 0) for (const s of [-1, 1]) fx.flame(this.pos.clone().addScaledVector(f, -2.5).addScaledVector(this.right, s * 0.4).setY(this.y + 0.55), f, this.flameC);
      if (this.carpetT > 0 && Math.random() < 0.5) fx.sparkle(this.pos.clone().setY(0.4));
      if (this.genieT > 0) fx.sparkle(this.pos.clone().setY(1 + Math.random() * 2));
    }
    this.syncMesh(dt, this.steerS);
    return ev;
  }

  // آثار الإطارات ودخانها عند الانجراف والفرملة القوية
  trackFx(fx, f, grounded) {
    const hard = grounded && Math.abs(this.speed) > 6 && (this.drifting || this.spinT > 0 || (this.accelVis || 0) < -16);
    if (hard && fx.skid) {
      const rt = this.right;
      for (const s of [-1, 1]) {
        const x = this.pos.x - f.x * 1.25 + rt.x * 1.38 * s, z = this.pos.z - f.z * 1.25 + rt.z * 1.38 * s;
        fx.skid(this.id + (s > 0 ? 'r' : 'l'), x, z, rt.x, rt.z, this.offroad);
        if (!this.offroad && Math.random() < 0.45) fx.smoke(x, 0.35, z, f);
      }
    } else if (fx.skid) fx.skidEnd(this.id);
  }

  // تحديث سيارة لاعب آخر من الشبكة (استيفاء)
  updateRemote(dt, fx) {
    const t = this.target;
    if (!t) return;
    // توقع الموقع وفق السرعة
    t.x += Math.sin(t.h) * t.sp * dt; t.z += Math.cos(t.h) * t.sp * dt;
    const a = 1 - Math.exp(-10 * dt);
    if ((t.x - this.pos.x) ** 2 + (t.z - this.pos.z) ** 2 > 400) { this.pos.set(t.x, 0, t.z); }
    this.pos.x += (t.x - this.pos.x) * a;
    this.pos.z += (t.z - this.pos.z) * a;
    this.y += (t.y - this.y) * a;
    let d = t.h - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.heading += d * a;
    this.speed = t.sp;
    const fl = this.flags;
    this.drifting = !!(fl & F.DRIFT); this.driftDir = fl & F.DLEFT ? 1 : -1;
    this.shieldT = fl & F.SHIELD ? 1 : 0;
    this.boostT = fl & F.BOOST ? 1 : 0;
    this.genieT = fl & F.GENIE ? 1 : 0;
    this.carpetT = fl & F.CARPET ? 1 : 0;
    this.stormT = fl & F.STORM ? 1 : 0;
    this.cloakT = fl & F.CLOAK ? 1 : 0;
    this.amuletT = fl & F.AMULET ? 1 : 0;
    this.invT = fl & F.INV ? 1 : 0;
    if (fl & F.TRICK) { if (this.trickT <= 0) { this.trickT = 0.6; this.trickDir = 0; } this.trickT = Math.max(0.01, this.trickT - dt); } else this.trickT = 0;
    if (fl & F.SPIN) this.spinAng += dt * 14; else this.spinAng = 0;
    if (fx) {
      const f = this.fwd;
      const back = this.pos.clone().addScaledVector(f, -1.6);
      if (this.drifting) for (const s of [-1, 1]) fx.spark(back.clone().addScaledVector(this.right, s * 1.2).setY(0.3), 0xffffff);
      this.trackFx(fx, f, this.y < 0.2);
      if (this.boostT > 0) for (const s of [-1, 1]) fx.flame(this.pos.clone().addScaledVector(f, -2.5).addScaledVector(this.right, s * 0.4).setY(this.y + 0.55), f, this.flameC);
      if (this.genieT > 0) fx.sparkle(this.pos.clone().setY(1 + Math.random() * 2));
    }
    this.syncMesh(dt, this.drifting ? this.driftDir : 0);
  }

  syncMesh(dt, steer = 0) {
    const lift = this.carpetT > 0 ? 0.8 + Math.sin(performance.now() / 150) * 0.15 : 0;
    const G = KART_GFX.ground;
    if (!this.owned || !dt) this.gy = G(this.pos.x, this.pos.z);
    this.mesh.position.set(this.pos.x, this.gy + this.y + lift, this.pos.z);
    // زاوية الانجراف تدخل وتخرج بسلاسة بدل القفز فوراً
    this.driftVis += ((this.drifting ? this.driftDir * 0.26 : 0) - this.driftVis) * Math.min(1, dt * 5 || 0);
    this.mesh.rotation.y = this.heading + this.driftVis + this.spinAng;
    // ميل السيارة مع الأرض، وأثناء الطيران مع مسارها
    const ms = Math.sin(this.mesh.rotation.y), mc = Math.cos(this.mesh.rotation.y);
    const gp = -Math.atan2(G(this.pos.x + ms * 1.7, this.pos.z + mc * 1.7) - G(this.pos.x - ms * 1.7, this.pos.z - mc * 1.7), 3.4);
    const wantP = this.y > 0.3 && this.spinT <= 0 ? Math.max(-0.35, Math.min(0.3, -this.vy * 0.022)) : gp;
    this.pitchVis = this.spinT > 0 || !dt ? gp : this.pitchVis + (wantP - this.pitchVis) * Math.min(1, dt * (this.y > 0.3 ? 5 : 16));
    this.mesh.rotation.x = this.pitchVis;
    // نوابض التعليق: انضغاط عند الهبوط
    this.suspV += (-this.susp * 190 - this.suspV * 13) * Math.min(dt, 0.033); this.susp += this.suspV * Math.min(dt, 0.033);
    this.body.position.y = Math.max(-0.22, Math.min(0.15, this.susp));
    // ميلان الجسم: للخارج في المنعطف، وللأمام عند الفرملة وللخلف عند التسارع
    // يمين السيارة هو المحور x السالب: الدوران الموجب حول z يُنزل الجانب الأيمن (الخارجي في المنعطف الأيسر)
    const roll = Math.max(-0.13, Math.min(0.13, (this.yawRate || 0) * this.speed * 0.0026)) + (this.drifting ? this.driftDir * 0.05 : 0);
    const pitch = Math.max(-0.07, Math.min(0.07, -(this.accelVis || 0) * 0.0022));
    this.body.rotation.z += (roll - this.body.rotation.z) * Math.min(1, dt * 10 || 1);
    this.body.rotation.x = this.spinT > 0 && this.y > 0 ? -this.y * 0.25 : this.body.rotation.x + (pitch - this.body.rotation.x) * Math.min(1, dt * 8 || 1);
    // حيلة الهواء: لفّة كاملة حول المحور
    if (this.trickT > 0) {
      const p = 1 - this.trickT / 0.6, e = p * p * (3 - 2 * p) * Math.PI * 2;
      if (this.trickDir) this.mesh.rotation.z = -this.trickDir * e; else this.mesh.rotation.x += -e;
    } else this.mesh.rotation.z = 0;
    // السائق: رأسه يتجه نحو المنعطف، ويداه مع المقود، ويرفعهما فرحاً
    this.headG.rotation.y += (steer * 0.45 - this.headG.rotation.y) * Math.min(1, dt * 8 || 1);
    this.headG.rotation.z += (-steer * 0.14 - (this.yawRate || 0) * 0.05 - this.headG.rotation.z) * Math.min(1, dt * 8 || 1);
    const joy = this.cheer > 0 || this.trickT > 0 ? 1 : 0;
    if (this.cheer > 0) this.cheer -= dt;
    this.armsG.rotation.x += ((joy ? -1.75 + Math.sin(performance.now() / 90) * 0.18 : 0) - this.armsG.rotation.x) * Math.min(1, dt * 9 || 1);
    this.armsG.rotation.z = joy ? 0 : steer * 0.22;
    this.wheelRot += this.speed * dt / 0.55;
    this.wheels.forEach((w, i) => {
      w.children[0].rotation.x = this.wheelRot;
      if (i < 2) w.rotation.y = steer * 0.35;
    });
    this.carpetMesh.visible = this.carpetT > 0;
    if (this.carpetMesh.visible) {
      const a = this.carpetMesh.geometry.attributes.position;
      const tt = performance.now() / 120;
      for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(tt + a.getY(i) * 1.4) * 0.15);
      a.needsUpdate = true;
    }
    this.shieldMesh.visible = this.shieldT > 0;
    if (this.shieldMesh.visible) this.shieldMesh.material.uniforms.t.value = performance.now() / 1000 % 1000;
    const now = performance.now();
    if (this.genieT > 0) this.paint.emissive.setHex(Math.sin(now / 70) > 0 ? 0x7a5a00 : 0x2a0a4a);
    else this.paint.emissive.setHex(0x000000);
    // الحرس الدوّار
    this.orbitMesh.visible = this.orbit > 0;
    if (this.orbit > 0) {
      this.orbitMesh.rotation.y = now / 300;
      this.orbitMesh.children.forEach((c, i) => { c.visible = i < this.orbit; c.rotation.y = now / 200; });
    }
    // تعويذة العين
    this.amuletMesh.visible = this.amuletT > 0;
    if (this.amuletT > 0) { this.amuletMesh.rotation.y = now / 400; this.amuletMesh.position.y = 3.3 + Math.sin(now / 250) * 0.15; }
    // عباءة الإخفاء: شفافية (أشد عند الخصوم)
    const vis = this.ghost ? 0.4 : this.cloakT > 0 ? (this.owned && !this.bot ? 0.35 : 0.12) : 1;
    if (vis !== this.cloakVis) {
      this.cloakVis = vis;
      for (const m of this.mats) { m.transparent = vis < 1; m.opacity = vis; m.depthWrite = vis === 1; m.needsUpdate = true; }
      if (this.label) this.label.visible = vis === 1;
    }
    this.shadow.visible = this.mesh.visible && vis === 1;
    this.shadow.position.set(this.pos.x, this.gy + 0.09, this.pos.z);
    this.shadow.rotation.set(gp - Math.PI / 2, this.mesh.rotation.y, 0);
    this.shadow.material.opacity = (KART_GFX.realShadows ? 0.55 : 0.7) / (1 + (this.y + lift) * 0.6);
    this.beam.visible = KART_GFX.night && vis === 1;
    // أضواء الفرملة وتوهّج العوادم
    const braking = (this.accelVis || 0) < -9 && Math.abs(this.speed) > 2;
    this.tailMat.color.setRGB(braking ? 4.5 : 1.1, braking ? 0.22 : 0.03, braking ? 0.12 : 0.02);
    if (this.boostT > 0) this.glowMat.color.setRGB(3.2, 1.3, 0.35); else this.glowMat.color.setRGB(0.05, 0.02, 0.01);
  }

  dispose(scene) {
    scene.remove(this.mesh); scene.remove(this.shadow);
    // تحرير ذاكرة السيارة (الأنسجة المشتركة بين السيارات تبقى)
    this.mesh.traverse((o) => {
      // الإطار مشترك بين كل السيارات: لو حُذف وأُعيد رسمه في الإطار الزمني نفسه لاختفى حتى نهاية السباق
      if (o.geometry && !o.isSprite && o.geometry !== TIRE_GEO && o.geometry !== BODY_GEO) o.geometry.dispose();
      const m = o.material;
      if (!m || Array.isArray(m)) return;
      if (m.map && m.map !== glowTexture()) m.map.dispose();
      m.dispose();
    });
    this.shadow.geometry.dispose(); this.shadow.material.dispose();
  }
}
