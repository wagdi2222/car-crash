// السيارات: الشكل والفيزياء
import * as THREE from '../lib/three.module.min.js';
import { mergeStatic } from './scenery.js';
import { glowTexture, U } from './gfx.js';
import { buildDriver, buildRacer } from './looks.js';
import { BODIES, OWN_BODY, carModel, wheelModel, farModel, farWheel } from './cars.js';

// st = [السرعة، التسارع، التحكم] من ١ إلى ٥
export const CHARS = [
  { name: 'صقر', color: 0xd62828, trim: 0xf2c14e, wear: 'ghutra', cloth: 0xe4e0d8, desc: 'سريع كالصقر', st: [5, 3, 2] },
  { name: 'ليلى', color: 0x7b2cbf, trim: 0xffd166, wear: 'hijab', cloth: 0xff70a6, desc: 'ملكة الانجراف', st: [3, 3, 5] },
  { name: 'جحا', color: 0x2a9d8f, trim: 0xf4e285, wear: 'turban', cloth: 0xf4e285, desc: 'ماكر وظريف', st: [2, 5, 4] },
  { name: 'شهرزاد', color: 0xe9a23b, trim: 0x9b2226, wear: 'hijab', cloth: 0x9b2226, desc: 'ألف حكاية وحكاية', st: [3, 4, 3] },
  { name: 'سندباد', color: 0x1d70b8, trim: 0xf2f2f2, wear: 'turban', cloth: 0xe2ddd0, desc: 'بحّار الصحراء', st: [4, 3, 3] },
  { name: 'عنترة', color: 0x333333, trim: 0xf77f00, wear: 'helm', cloth: 0xd62828, desc: 'فارس لا يُهزم', st: [4, 4, 2] },
  { name: 'علاء الدين', color: 0xff006e, trim: 0xffd166, wear: 'fez', cloth: 0xc1121f, shirt: 0x7b2cbf, desc: 'صاحب المصباح', st: [3, 5, 3] },
  { name: 'ياسمين', color: 0x00b4d8, trim: 0xf2c14e, wear: 'tiara', cloth: 0x7fe3f2, shirt: 0x48cae4, desc: 'أميرة سريعة البديهة', st: [2, 4, 5] },
  { name: 'المارد', color: 0x3a0ca3, trim: 0xf2c14e, wear: 'genie', cloth: 0xf2c14e, skin: 0x4ea8de, shirt: 0x3a0ca3, desc: 'قوة خارقة وسرعة هائلة', st: [5, 2, 3] },
  { name: 'حمدان', color: 0x80b918, trim: 0x111111, wear: 'shemagh', cloth: 0xd62828, desc: 'صقّار من البادية', st: [4, 2, 4] },
];

export const MAX_SPEED = 46;
const ACC = 26, BRAKE = 55, REV = -14;

export const F = { DRIFT: 1, DLEFT: 2, SPIN: 4, SHIELD: 8, BOOST: 16, GENIE: 32, CARPET: 64, STORM: 128, FIN: 256, AIR: 512, OUT: 1024, CLOAK: 2048, AMULET: 4096, INV: 8192, TRICK: 16384, POW: 32768, SLEEP: 65536 };

// هل الظلال الحقيقية مفعّلة؟ (تُضبط من إعداد الجودة)
export const KART_GFX = { coat: false, realShadows: false, night: false, env: null, ground: () => 0 };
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
// grip: تماسك الطريق (يقل مع المطر والعاصفة)
export const KART_TUNE = { speed: 1, grip: 1 };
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

let SHADOW_TEX = null;
// ظل ناعم تحت السيارة
function shadowTexture() {
  // بصمة السيارة على الأرض: داكنة تحت البدن وتتلاشى خارج حوافه بقليل
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d'), d = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const u = Math.abs(x - 31.5) / 32 * 2.1, v = Math.abs(y - 63.5) / 64 * 4.1, q = Math.hypot(Math.max(0, u - 0.8), Math.max(0, v - 2.5)), a = 1 - Math.min(1, q / 1.05); d.data[(y * 64 + x) * 4 + 3] = 255 * a * a * (3 - 2 * a); }
  g.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}

// السيارة: هيكل جاهز مشترك من cars.js + مواد خاصة باللاعب + السائق داخل المقصورة
// open = سقف مكشوف (شخصيات المغامرات ومنصّة التتويج حتى تظهر الوجوه)
// ألوان طلاء حقيقية معدنية قريبة من لون كل متسابق
const FACTORY = [0x8c0a10, 0x341a5c, 0x0f4a46, 0x9a7440, 0x0f3a6b, 0x1f2126, 0x7c0e36, 0x176a83, 0x1b1550, 0x46572a];
// سقف لشدة اللمعان: انعكاس الشمس يلمع ولا يُعمي
// وانعكاسات تتحرك: الأفق القريب (أشجار ومبانٍ وأسوار) ينزلق على الطلاء والزجاج مع سير السيارة
const REFL = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec3 getIBLRadiance(', `
  float carSky( vec3 d ) {
    float l = max( length( d.xz ), 0.05 ), h = d.y / l * 15.0; vec2 q = vCW.xz + d.xz / l * 15.0;
    float n = texture2D( uNoise, q * 0.011 ).r, n2 = texture2D( uNoise, q * 0.047 ).g, top = 0.4 + smoothstep( 0.42, 0.72, n ) * 5.5 + n2 * 1.6;
    return 1.0 - 0.72 * smoothstep( top + 0.7, top - 0.5, h ) * smoothstep( -1.6, 0.0, h );
  }
  vec3 getIBLRadiance(`).replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );', 'vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );\n envMapColor.rgb = mix( vec3( dot( envMapColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), envMapColor.rgb, 0.5 );\n envMapColor.rgb *= mix( carSky( reflectVec ), 1.0, smoothstep( 0.1, 0.55, roughness ) );');
const calm = (sh) => {
  sh.uniforms.uNoise = U.uNoise;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW;').replace('#include <project_vertex>', '#include <project_vertex>\nvCW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCW; uniform sampler2D uNoise;').replace('#include <envmap_physical_pars_fragment>', REFL)
    .replace('#include <opaque_fragment>', 'outgoingLight = min( outgoingLight, vec3( 1.9 ) );\n#include <opaque_fragment>');
};
// شبك سداسي لفتحات الهواء: يُرسم حيث لون الرأس أرجواني صريح
const meshy = (sh) => {
  calm(sh);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMP = position;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMP;').replace('#include <color_fragment>', `#include <color_fragment>
    if ( vColor.r > 0.8 && vColor.g < 0.1 && vColor.b > 0.8 ) {
      vec2 p = vMP.xy * 21.0, r = vec2( 1.0, 1.732 ), a = mod( p, r ) - r * 0.5, b = mod( p - r * 0.5, r ) - r * 0.5, g = dot( a, a ) < dot( b, b ) ? a : b; g = abs( g );
      float e = 0.5 - max( dot( g, vec2( 0.5, 0.866 ) ), g.x ), w = fwidth( p.x ) + 0.02;
      diffuseColor.rgb = mix( vec3( 0.05 ), vec3( 0.0015 ), mix( smoothstep( 0.1 - w, 0.1 + w, e ), 0.7, clamp( w * 2.0 - 0.3, 0.0, 1.0 ) ) );
    }`);
};
// ضرر ظاهر على الطلاء: خدوش وسواد وانبعاجات تزيد مع كل إصابة. uDmg من ٠ إلى ١
const worn = (u) => (sh) => {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform float uDmg, uDs;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP = position;
      float gDn = sin( position.x * 3.1 + uDs ) * sin( position.y * 4.3 + uDs * 1.7 ) + 0.6 * sin( position.z * 3.3 - uDs ) * sin( position.x * 2.1 + position.y * 2.7 );
      transformed += vec3( gDn * 0.09, -abs( gDn ) * 0.06, gDn * 0.05 ) * uDmg;`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; uniform float uDmg, uDs;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      if ( uDmg > 0.01 ) {
        vec4 gs = texture2D( uNoise, vec2( vOP.z * 0.35 + vOP.x * 0.3, vOP.y * 1.9 + vOP.x * 0.8 ) + uDs ), gb = texture2D( uNoise, vOP.zx * vec2( 0.16, 0.2 ) + vOP.y * 0.11 + uDs );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.41, 0.4 ), smoothstep( 1.0 - uDmg * 0.24, 1.03 - uDmg * 0.2, gs.b ) * 0.9 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.018, 0.015, 0.013 ), smoothstep( 0.98 - uDmg * 0.5, 1.12 - uDmg * 0.42, gb.g ) * 0.88 );
      }`);
  calm(sh);
};
// لوحة أرقام عربية
function plateTex(i) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#1b1b1b'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58); g.fillStyle = '#14532d'; g.fillRect(5, 5, 30, 54);
  g.fillStyle = '#111'; g.font = 'bold 40px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(1307 + i * 731).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]), 192, 35); g.fillText(['ر م ل', 'ب ر ق', 'ن خ ل', 'د ر ر', 'ب ح ر'][i % 5], 88, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildModel(ch, pt = PAINTS[0], charI = 0, kind = 'falcon', open = false) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const car = carModel(kind, open, !KART_GFX.coat), own = pt.c === undefined, steel = kind === 'steel' && own;
  const pc = new THREE.Color(own ? FACTORY[charI] : pt.c); if (steel) pc.lerp(new THREE.Color(0xa9b0b8), 0.72);
  const po = { roughness: pt.r === undefined ? (steel ? 0.34 : 0.2) : pt.r, metalness: pt.m === undefined ? (steel ? 0.85 : 0.35) : pt.m, envMapIntensity: KART_GFX.night ? 1.8 : 1.05, vertexColors: true };
  // طلاء بطبقة لامعة فوقه في الجودة العالية
  const paint = KART_GFX.coat && pt.r === undefined && !steel ? new THREE.MeshPhysicalMaterial({ color: pc, ...po, roughness: 0.38, metalness: pt.m === undefined ? 0.55 : pt.m, clearcoat: 1, clearcoatRoughness: 0.03 }) : STD(pc, po);
  const glow = new THREE.MeshBasicMaterial({ color: 0x1a0d08 });
  const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xeaf4ff).multiplyScalar(2.2) });
  const tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff1a14).multiplyScalar(0.9) });
  const chrome = STD(0xc4c8ce, { roughness: 0.2, metalness: 1 });
  const glass = STD(0x06090c, { roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.86, envMapIntensity: 1.5, depthWrite: false }); glass.userData.op = 0.86;
  const tint = glass.clone(); tint.opacity = tint.userData.op = 0.96; tint.side = THREE.DoubleSide;
  // مادة بألوان مخزّنة في الشكل نفسه: وجه المتسابق وملابسه كلها في رسمة واحدة
  const vc = STD(0xffffff, { vertexColors: true, roughness: 0.72 }), vcSide = STD(0xffffff, { vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const cloth = ch.wear === 'shemagh' ? STD(0xffffff, { map: checkerTex('#ffffff', '#c1121f'), roughness: 0.9 }) : null;
  const clothSide = cloth && cloth.clone(); if (clothSide) clothSide.side = THREE.DoubleSide;
  const add = (geo, mat, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const M = { paint, glow, head, tail, chrome, glass, tint, vc, dark: STD(0xffffff, { vertexColors: true, roughness: 0.2, metalness: 0.15 }), plate: new THREE.MeshLambertMaterial({ map: plateTex(charI) }), well: STD(0x050506, { roughness: 1, side: THREE.DoubleSide }),
    trim: STD(kind === 'lamp' ? 0xe2a92e : new THREE.Color(ch.trim).multiplyScalar(0.85), { roughness: 0.3, metalness: 0.75 }), screen: new THREE.MeshBasicMaterial({ color: 0x2f7fb0 }) };
  for (const k of ['paint', 'glass', 'tint', 'chrome', 'trim']) M[k].onBeforeCompile = calm; M.dark.onBeforeCompile = meshy;
  const wear = { uDmg: { value: 0 }, uDs: { value: Math.random() * 7 }, uNoise: U.uNoise }; paint.onBeforeCompile = worn(wear);
  const lod = [], FM = farModel(kind, open), FW = farWheel(car.style); // نسخة مخففة للسيارات البعيدة
  for (const k in car.geos) { const m = add(car.geos[k], M[k], 0, 0, 0); lod.push([m, car.geos[k], FM[k] || null]); m.userData.keep = true; m.castShadow = k === 'paint' || k === 'dark'; if (k === 'glass' || k === 'tint') m.renderOrder = k === 'glass' ? 2 : 1; }

  // السائق في مقعده الأيسر، بحجم يناسب المقصورة
  const seat = new THREE.Group(), k = 0.8; if (open) { seat.scale.setScalar(k); seat.position.set(car.seat[0], car.seat[1] - 0.95 * k, car.seat[2] + 0.36 * k); } else seat.position.set(...car.seat); body.add(seat);
  const face = open ? buildDriver(ch, charI, seat, add, { vc, vcSide, cloth, clothSide }) : buildRacer(ch, seat, add, vc), { headG, armsG } = face;

  // العجلات: إطار وجنط، مشتركة بين السيارات من الطراز نفسه
  const wheels = [], W = wheelModel(car.style, !KART_GFX.coat), rubber = STD(0x141416, { roughness: 0.9 }), rim = STD(0xffffff, { vertexColors: true, roughness: 0.3, metalness: 0.75 }); rim.onBeforeCompile = calm;
  for (const q of car.wheels) {
    const w = new THREE.Group(), spin = new THREE.Group();
    for (const [geo, mat] of [[W.tire, rubber], [W.rim, rim]]) { const m = new THREE.Mesh(geo, mat); m.userData.keep = true; lod.push([m, geo, mat === rim ? FW.rim : FW.tire]); if (q.x < 0) m.rotation.y = Math.PI; spin.add(m); }
    w.add(spin); w.position.set(q.x, q.r, q.z); w.scale.set(0.5, q.r, q.r); w.children[0].children[0].castShadow = true;
    g.add(w); wheels.push(w);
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
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7, 1, 8), new THREE.MeshLambertMaterial({ map: carpetTex, side: THREE.DoubleSide }));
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
  shield.position.y = 1.0; shield.scale.set(0.95, 0.85, 1.3);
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

  // داخل السيارة المغلقة لا يظهر ظل السائق أصلاً
  if (open) seat.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // دمج القطع ذات المادة نفسها: سيارة مفصّلة بعدد قليل من عمليات الرسم
  seat.remove(headG, armsG); mergeStatic(seat);
  // الأجزاء المتحركة تُدمج كل واحد وحده
  for (const q of [face.iris, face.lids, face.drape, face.mOpen]) { headG.remove(q); mergeStatic(q); }
  face.mShut.userData.keep = true;
  mergeStatic(headG); for (const q of armsG.children) mergeStatic(q);
  headG.add(face.iris, face.lids, face.drape, face.mOpen);
  seat.add(headG, armsG);

  // ظل تلامس ناعم تحت السيارة
  SHADOW_TEX = SHADOW_TEX || shadowTexture();
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 8.2), new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, opacity: 0.5, depthWrite: false }));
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
  for (const m of mats) if (m.isMeshStandardMaterial) { m.userData.car = true; m.envMap = KART_GFX.env; }
  return { lod, g, body, face, headG, armsG, wheels, carpet, shield, orbit, amulet, shadow: sh, beam, tail, glow, paint, wear, rear: car.rear, seat, open, mats: [...mats] };
}

function nameSprite(text, color, title) {
  const c = document.createElement('canvas'); c.width = 256; c.height = title ? 104 : 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Cairo, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, 128, 32);
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillText(text, 128, 32);
  if (title) { g.font = 'bold 25px Cairo, sans-serif'; g.lineWidth = 5; g.strokeText(title, 128, 80); g.fillStyle = '#ffd35c'; g.fillText(title, 128, 80); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(5, title ? 2.03 : 1.25, 1);
  s.position.y = title ? 3.35 : 3.1;
  s.renderOrder = 10;
  return s;
}

export class Kart {
  constructor(scene, { id, name, char, owned, bot, skin, open, title }) {
    this.id = id; this.title = title || ''; this.name = name; this.char = char % CHARS.length;
    this.owned = owned; this.bot = bot;
    const ch = CHARS[this.char];
    const pt = PAINTS[skin && skin[0] | 0] || PAINTS[0];
    this.flameC = (FLAMES[skin && skin[1] | 0] || FLAMES[0]).c;
    this.color = pt.c === undefined ? ch.color : pt.c;
    const own = OWN_BODY[this.char] || 0, bi = skin && skin[2] | 0;
    this.blink = 1 + Math.random() * 4; this.joy = 0;
    const m = buildModel(ch, pt, this.char, (BODIES[bi - 1] || BODIES[own]).id, open);
    this.mesh = m.g; this.mesh.rotation.order = 'YXZ'; this.headG = m.headG; this.armsG = m.armsG; this.face = m.face;
    Object.assign(this, { lod: m.lod, far: false, mesh: m.g, body: m.body, wheels: m.wheels, carpetMesh: m.carpet, shieldMesh: m.shield, orbitMesh: m.orbit, amuletMesh: m.amulet, shadow: m.shadow, beam: m.beam, tailMat: m.tail, wear: m.wear, glowMat: m.glow, paint: m.paint, mats: m.mats, rear: m.rear, seat: m.seat, openTop: !!m.open });
    this.st = ch.st;
    scene.add(this.mesh); scene.add(this.shadow);
    if (!owned || bot) { this.label = nameSprite(name, 0xffffff, this.title); this.mesh.add(this.label); }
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
    // القدرة الخاصة: شحنتها، ومدة عملها. والضرر الظاهر من ٠ إلى ٣. والحجم (المارد والوحش)
    this.pow = 0; this.powT = 0; this.sleepT = 0; this.px = 0; this.pz = 0;
    this.dmg = 0; this.dmgT = 0; this.ghoul = false; this.sizeVis = 1;
    this.cutJ = -1; // موضعه داخل الممر السري (−١ = على الطريق)
    this.up = [0, 0]; // تطوير المحرك والإطارات
  }

  // يطيح بمن يلمسه / لا تؤثر فيه الأسلحة / حجمه الحالي
  get ram() { return this.genieT > 0 || this.ghoul || (this.powT > 0 && (this.char === 0 || this.char === 8)); }
  get safe() { return this.genieT > 0 || this.cloakT > 0 || this.invT > 0 || (this.powT > 0 && (this.char < 2 || (this.char > 5 && this.char < 9))); }
  get size() { return this.ghoul ? 1.8 : this.powT > 0 && this.char === 8 ? 1.7 : 1; }
  // ضرر ظاهر فقط: لا يبطئ السيارة، ويصلح نفسه بعد مدة
  hurt(v) { this.dmg = Math.min(3, this.dmg + v); this.dmgT = 9; }

  // الفريق: دائرة ملونة تحت السيارة واسم بلون الفريق
  setTeam(team) {
    this.team = team;
    if (team < 0) return;
    const t = TEAMS[team];
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.9, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(t.color).multiplyScalar(1.6), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.15;
    this.mesh.add(ring);
    if (this.label) { this.mesh.remove(this.label); this.label = nameSprite(this.name, t.color, this.title); this.mesh.add(this.label); }
  }

  get fwd() { return new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)); }
  get right() { return new THREE.Vector3(-Math.cos(this.heading), 0, Math.sin(this.heading)); }

  // وقوف تام: يلغي كل حركة وزاوية باقية (دوران الإصابة، الانجراف، حيلة الهواء)، فلا تنطلق السيارة وهي ملفوفة
  settle() {
    this.speed = this.vlat = this.yawRate = this.steerS = this.y = this.vy = this.gv = this.airT = this.px = this.pz = 0;
    this.spinT = this.spinAng = this.spinEnd = this.driftVis = this.driftT = this.driftLvl = this.boostT = this.trick = this.trickT = this.revHold = 0;
    this.drifting = this.driftArm = this.bigAir = false; this.body.rotation.set(0, 0, 0);
  }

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
    if (this.powT > 0) f |= F.POW;
    if (this.sleepT > 0) f |= F.SLEEP;
    return f;
  }

  boost(t) { this.boostT = Math.max(this.boostT, t); }

  // يرجع true إذا أصابت الضربة السيارة فعلاً
  hit(kind) {
    if (this.safe) return false;
    // الوحش لا يدور، لكن كل ضربة تنقص من قوته
    if (this.ghoul) { this.invT = 0.7; this.speed *= 0.55; this.hurt(0.5); return true; }
    if (this.shieldT > 0) { this.shieldT = 0; return false; }
    if (this.orbit > 0) { this.orbit--; return false; }
    this.spinT = kind === 'oil' ? 1.0 : 1.4;
    if (kind !== 'oil') { this.vy = 8; this.hurt(1); }
    this.lost = Math.min(3, this.coins); this.coins -= this.lost;
    this.trick = 0; this.trickT = 0; this.draftT = 0;
    this.drifting = false; this.driftT = 0; this.boostT = 0; this.carpetT = 0;
    return true;
  }

  update(dt, inp, track, fx) {
    const ev = {};
    // العدادات
    for (const k of ['boostT', 'shieldT', 'genieT', 'carpetT', 'stormT', 'cloakT', 'amuletT', 'invT', 'powT', 'sleepT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);

    if (this.dmgT > 0) this.dmgT -= dt; else if (this.dmg > 0) this.dmg = Math.max(0, this.dmg - dt * 0.35);
    this.offroad = track.surface(this.pos, this.idx, this).offroad;

    // صفات المتسابق: السرعة والتسارع والتحكم
    const [stS, stA, stT] = this.st;
    const [upE, upT] = this.up, P = this.powT > 0 ? this.char : -1;
    const acc = ACC * KART_TUNE.speed * (1 + (stA - 3) * 0.07 + upE * 0.03), handling = 1 + (stT - 3) * 0.06;
    // الالتفاف يتبع سرعة المباراة: سيارة أبطأ تلتف أبطأ، وإلا دارت حول نفسها في دائرة ضيقة
    const turn = handling * (0.3 + 0.6 * KART_TUNE.speed);
    let max = MAX_SPEED * KART_TUNE.speed * this.botSpeed * this.slowMul * (1 + (stS - 3) * 0.022 + upE * 0.012);
    if (this.offroad && this.genieT <= 0 && this.carpetT <= 0 && P !== 0 && P !== 6 && P !== 8) max *= 0.62 + upT * 0.03;
    if (this.boostT > 0) max *= 1.38;
    if (this.genieT > 0) max *= 1.22;
    if (this.stormT > 0) max *= 0.72;
    if (P >= 0) max *= [1.24, 1.1, 1, 1, 1, 1, 1.28, 1.08, 1.16, 1][P];
    if (this.sleepT > 0) max *= 0.5;
    if (this.ghoul) max *= 1.12;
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
    // المطر يقلل التماسك (والإطارات المطوّرة تعوّض بعضه)
    const wet = 1 - (1 - KART_TUNE.grip) * (1 - upT * 0.18);
    let grip = this.offroad && this.carpetT <= 0 ? 7 : 16 * wet;
    const prevSpeed = this.speed;

    if (this.spinT > 0) {
      // عدد صحيح من اللفات: تنتهي وهي باتجاه سيرها دون قفزة مفاجئة
      if (!this.spinEnd) this.spinEnd = Math.max(1, Math.round((this.spinAng + this.spinT * 14) / (Math.PI * 2))) * Math.PI * 2;
      this.spinAng += (this.spinEnd - this.spinAng) * Math.min(1, dt / this.spinT);
      this.spinT -= dt;
      this.speed *= Math.pow(0.2, dt);
      grip = 3;
      this.yawRate = 0;
    } else {
      this.spinAng = this.spinEnd = 0;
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
        grip = this.offroad ? 4 : 6 * (0.4 + 0.6 * wet);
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
    // دفعة خارجية (زوبعة أو موجة) تتلاشى بسرعة
    if (this.px || this.pz) { this.pos.x += this.px * dt; this.pos.z += this.pz * dt; const q = Math.exp(-4 * dt); this.px *= q; this.pz *= q; if (this.px * this.px + this.pz * this.pz < 0.04) this.px = this.pz = 0; }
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
    this.wallV = 0;
    const b = track.bound(this);
    // على الجدار: تنزلق بمحاذاته وتفقد قليلاً من السرعة بدل التوقف
    if (this.powT <= 0 && !this.ghoul && b.wall && this.wallV > 15 && !(this.crashT > 0)) { this.crashT = 1.2; this.hurt(0.35); ev.crash = this.wallV; }
    if (this.crashT > 0) this.crashT -= dt;
    if (b.wall) { this.speed *= Math.pow(0.7, dt); this.vlat *= 0.3; ev.wall = true; }

    // التقدّم في السباق
    if (track.kind === 'race') {
      let delta = b.i - this.idx;
      if (delta < -track.N / 2) delta += track.N;
      if (delta > track.N / 2) delta -= track.N;
      this.prog += delta;
      this.idx = b.i;
      const td = this.cutJ >= 0 ? track.cut.tan[this.cutJ] : track.tangents[b.i];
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
      this.trackFx(fx, f, this.y < 0.2); this.wearFx(fx, f, dt);
      if (this.boostT > 0) for (const s of [-1, 1]) fx.flame(this.pos.clone().addScaledVector(f, this.rear - 0.1).addScaledVector(this.right, s * 0.45).setY(this.y + 0.55), f, this.flameC);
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
        const x = this.pos.x - f.x * 1.75 + rt.x * 1.15 * s, z = this.pos.z - f.z * 1.75 + rt.z * 1.15 * s;
        fx.skid(this.id + (s > 0 ? 'r' : 'l'), x, z, rt.x, rt.z, this.offroad);
        if (!this.offroad && Math.random() < 0.45) fx.smoke(x, 0.35, z, f);
      }
    } else if (fx.skid) fx.skidEnd(this.id);
  }

  // دخان المحرك المتضرر، وآثار القدرة الخاصة وهي تعمل
  wearFx(fx, f, dt) {
    const y = this.y + 0.95;
    if (this.dmg > 1.4 && Math.random() < dt * 14 * (this.dmg - 1)) fx.norm.add(this.pos.x + f.x * 1.5 + (Math.random() - 0.5) * 0.7, y, this.pos.z + f.z * 1.5 + (Math.random() - 0.5) * 0.7, f.x * this.speed * 0.4, 1.8 + Math.random(), f.z * this.speed * 0.4, this.dmg > 2.3 ? 0x26221f : 0x7a746c, 0.9 + Math.random() * 0.4, 0.5, { kind: 1, grow: 2.2, drag: 1, op: 0.5 });
    if (this.dmg > 2.4 && Math.random() < dt * 5) fx.spark(this.pos.clone().addScaledVector(f, 1.4).setY(y), 0xffb050);
    if (this.powT <= 0) return;
    if (this.char === 0) { fx.wind(this.pos, f, 1); fx.trail(this.pos.clone().addScaledVector(f, -2.2).setY(y), 0xffb03a); }
    else if (this.char === 1) for (let q = 0; q < 2; q++) { const a = performance.now() / 70 + q * 3.1; fx.glow.add(this.pos.x + Math.cos(a) * 4.4, 0.4 + Math.random() * 2.4, this.pos.z + Math.sin(a) * 4.4, -Math.sin(a) * 15, 2, Math.cos(a) * 15, q ? 0xff70c8 : 0xb070ff, 0.32, 0.9, { kind: 2, lum: 1.8 }); }
    else if (Math.random() < 0.6) fx.sparkle(this.pos.clone().setY(this.y + Math.random() * 3));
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
    this.powT = fl & F.POW ? 1 : 0;
    this.sleepT = fl & F.SLEEP ? 1 : 0;
    if (fl & F.TRICK) { if (this.trickT <= 0) { this.trickT = 0.6; this.trickDir = 0; } this.trickT = Math.max(0.01, this.trickT - dt); } else this.trickT = 0;
    if (fl & F.SPIN) this.spinAng += dt * 14; else if (this.spinAng) { const left = Math.PI * 2 - this.spinAng % (Math.PI * 2); this.spinAng = left < dt * 14 ? 0 : this.spinAng + dt * 14; } // يكمل لفّته ثم يستقيم
    if (fx) {
      const f = this.fwd;
      const back = this.pos.clone().addScaledVector(f, -1.6);
      if (this.drifting) for (const s of [-1, 1]) fx.spark(back.clone().addScaledVector(this.right, s * 1.2).setY(0.3), 0xffffff);
      this.trackFx(fx, f, this.y < 0.2); this.wearFx(fx, f, dt);
      if (this.boostT > 0) for (const s of [-1, 1]) fx.flame(this.pos.clone().addScaledVector(f, this.rear - 0.1).addScaledVector(this.right, s * 0.45).setY(this.y + 0.55), f, this.flameC);
      if (this.genieT > 0) fx.sparkle(this.pos.clone().setY(1 + Math.random() * 2));
    }
    this.syncMesh(dt, this.drifting ? this.driftDir : 0);
  }

  syncMesh(dt, steer = 0) {
    // علاء الدين يحلّق عالياً على بساطه
    const fly = this.powT > 0 && this.char === 6;
    this.flyVis = (this.flyVis || 0) + ((fly ? 3 : 0) - (this.flyVis || 0)) * Math.min(1, dt * 4 || 1);
    const lift = (this.carpetT > 0 && !fly ? 0.8 + Math.sin(performance.now() / 150) * 0.15 : 0) + (this.flyVis > 0.02 ? this.flyVis + Math.sin(performance.now() / 260) * 0.15 * this.flyVis / 3 : 0);
    const sz = this.size;
    if (sz !== this.sizeVis) {
      this.sizeVis = Math.abs(sz - this.sizeVis) < 0.01 ? sz : this.sizeVis + (sz - this.sizeVis) * Math.min(1, dt * 7 || 1);
      this.mesh.scale.setScalar(this.sizeVis); this.shadow.scale.setScalar(this.sizeVis); this.bulk = (this.sizeVis - 1) * 1.9;
    }
    if (this.ghoul !== !!this.ownCol) { if (this.ghoul) { this.ownCol = this.paint.color.clone(); this.paint.color.set(0x16481c); } else { this.paint.color.copy(this.ownCol); this.ownCol = null; } }
    const wearNow = this.dmg / 3; this.wear.uDmg.value += (wearNow - this.wear.uDmg.value) * Math.min(1, dt * 10 || 1);
    const G = KART_GFX.ground;
    if (!this.owned || !dt) this.gy = G(this.pos.x, this.pos.z);
    this.mesh.position.set(this.pos.x, this.gy + this.y + lift, this.pos.z);
    // زاوية الانجراف تدخل وتخرج بسلاسة بدل القفز فوراً
    this.driftVis += ((this.drifting ? this.driftDir * 0.26 : 0) - this.driftVis) * Math.min(1, dt * 5 || 0);
    this.whirl = this.powT > 0 && this.char === 1 ? (this.whirl || 0) + dt * 15 : 0; // رقصة الريح: دوران استعراضي حول المحور
    this.mesh.rotation.y = this.heading + this.driftVis + this.spinAng + this.whirl;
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
    this.armsG.rotation.z = joy ? 0 : steer * 0.22;
    for (const q of this.armsG.children) {
      const e = Math.min(1, dt * 9 || 1), w = Math.sin(performance.now() / 90 + q.userData.side) * 0.16;
      const up = joy ? this.openTop ? 1 : 0.42 : 0; // تحت السقف يرفع يديه قليلاً فقط
      q.rotation.x += (-1.85 * up - q.rotation.x) * e; q.rotation.z += (-q.userData.side * (0.75 + w) * up * (this.openTop ? 1 : 0.3) - q.rotation.z) * e;
    }
    this.updateFace(dt, steer, joy);
    this.wheelRot += this.speed * dt / 0.55;
    this.wheels.forEach((w, i) => {
      w.children[0].rotation.x = this.wheelRot;
      if (i < 2) w.rotation.y = steer * 0.35;
    });
    this.carpetMesh.visible = this.carpetT > 0 || this.flyVis > 0.3;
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
    else if (this.ghoul) this.paint.emissive.setRGB(0.01, 0.07 + Math.sin(now / 260) * 0.05, 0.01);
    else if (this.powT > 0) this.paint.emissive.setRGB(0.2 + Math.sin(now / 90) * 0.1, 0.13, 0.02);
    else if (this.sleepT > 0) this.paint.emissive.setRGB(0.08, 0.02, 0.2);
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
      for (const m of this.mats) { const op = m.userData.op || 1; m.transparent = vis < 1 || op < 1; m.opacity = vis * op; m.depthWrite = vis === 1 && op === 1; m.needsUpdate = true; }
      if (this.label) this.label.visible = vis === 1;
    }
    this.shadow.visible = this.mesh.visible && vis === 1;
    this.shadow.position.set(this.pos.x, this.gy + 0.09, this.pos.z);
    this.shadow.rotation.set(gp - Math.PI / 2, this.mesh.rotation.y, 0);
    this.shadow.material.opacity = (KART_GFX.realShadows ? 0.86 : 0.86) / (1 + (this.y + lift) * 0.6);
    this.beam.visible = KART_GFX.night && vis === 1;
    // أضواء الفرملة وتوهّج العوادم
    const braking = (this.accelVis || 0) < -9 && Math.abs(this.speed) > 2;
    this.tailMat.color.setRGB(braking ? 4.5 : 1.1, braking ? 0.22 : 0.03, braking ? 0.12 : 0.02);
    if (this.boostT > 0) this.glowMat.color.setRGB(3.2, 1.3, 0.35); else this.glowMat.color.setRGB(0.05, 0.02, 0.01);
  }

  // تفاصيل كاملة عن قرب، ونسخة خفيفة عن بُعد
  setFar(far) {
    if (far === this.far) return; this.far = far;
    for (const [m, near, low] of this.lod) if (low) m.geometry = far ? low : near; else m.visible = !far;
  }

  // تعابير الوجه: رمش، ونظر نحو المنعطف، وفم يفتح فرحاً أو ألماً، وقماش يرفرف مع السرعة
  updateFace(dt, steer, joy) {
    if (!this.openTop) return; // خلف الزجاج سائق بخوذة سباق
    const f = this.face, hurt = this.spinT > 0 || this.flags & F.SPIN, open = hurt || joy || this.boostT > 0.25;
    this.blink -= dt; if (this.blink < 0) this.blink = 1.6 + Math.random() * 3.6;
    const want = this.blink < 0.13 ? 1.5 : hurt ? -1.25 : joy ? -0.6 : -0.85;
    f.lids.rotation.x += (want - f.lids.rotation.x) * Math.min(1, dt * 34 || 1);
    f.iris.position.x += (steer * 0.045 - f.iris.position.x) * Math.min(1, dt * 7 || 1);
    f.mOpen.visible = !!open; f.mShut.visible = !open;
    const v = Math.min(1, Math.abs(this.speed) / MAX_SPEED), t = performance.now() / 1000 + this.char;
    const air = 0.05 + v * 0.62 + (this.boostT > 0 ? 0.25 : 0) + Math.sin(t * (7 + v * 9)) * 0.07 * (0.25 + v);
    f.drape.rotation.x += (air - f.drape.rotation.x) * Math.min(1, dt * 9 || 1);
    f.drape.rotation.z += ((this.yawRate || 0) * 0.16 * v + Math.sin(t * 5.3) * 0.05 * v - f.drape.rotation.z) * Math.min(1, dt * 7 || 1);
  }

  dispose(scene) {
    this.setFar(false); scene.remove(this.mesh); scene.remove(this.shadow);
    // تحرير ذاكرة السيارة (الأنسجة المشتركة بين السيارات تبقى)
    this.mesh.traverse((o) => {
      // الإطار مشترك بين كل السيارات: لو حُذف وأُعيد رسمه في الإطار الزمني نفسه لاختفى حتى نهاية السباق
      if (o.geometry && !o.isSprite && !o.geometry.userData.shared) o.geometry.dispose();
      const m = o.material;
      if (!m || Array.isArray(m)) return;
      if (m.map && m.map !== glowTexture()) m.map.dispose();
      m.dispose();
    });
    this.shadow.geometry.dispose(); this.shadow.material.dispose();
  }
}
