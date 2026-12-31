// طبقة الرسومات: تفاصيل المواد والسماء والماء والطريق، كلها مولّدة بالكود دون ملفات صور
import * as THREE from '../lib/three.module.min.js';

export const GFX = { low: false, tier: 'high' };

// ---------- نسيج التشويش الأساسي (متكرر بلا حواف) ----------
// R: حبيبات دقيقة، G: بقع كبيرة، B: عروق وتشققات، A: غيوم
function buildNoise(size = 256) {
  const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const layer = (freq, seed) => {
    const g = new Float32Array(freq * freq);
    for (let i = 0; i < g.length; i++) g[i] = hash(i % freq, Math.floor(i / freq), seed);
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const fy = y / size * freq, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % freq;
      for (let x = 0; x < size; x++) {
        const fx = x / size * freq, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % freq;
        const a = g[y0 * freq + x0], b = g[y0 * freq + x1], c = g[y1 * freq + x0], d = g[y1 * freq + x1];
        out[y * size + x] = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
      }
    }
    return out;
  };
  const sum = (freqs, seed, ridge) => {
    const o = new Float32Array(size * size); let amp = 1;
    for (let k = 0; k < freqs.length; k++) {
      const l = layer(freqs[k], seed + k);
      for (let i = 0; i < o.length; i++) o[i] += (ridge ? 1 - Math.abs(l[i] * 2 - 1) : l[i]) * amp;
      amp *= 0.55;
    }
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < o.length; i++) { if (o[i] < mn) mn = o[i]; if (o[i] > mx) mx = o[i]; }
    for (let i = 0; i < o.length; i++) o[i] = (o[i] - mn) / (mx - mn);
    return o;
  };
  const R = sum([32, 64, 128], 1), G = sum([4, 8, 16, 32], 11), B = sum([6, 12, 24, 48], 21, true), A = sum([4, 8, 16, 32, 64, 128], 31);
  const px = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) { px[i * 4] = R[i] * 255; px[i * 4 + 1] = G[i] * 255; px[i * 4 + 2] = B[i] * 255; px[i * 4 + 3] = A[i] * 255; }
  // ميل السطح لكل من الحبيبات (RG) والعروق (BA): يعطي نتوءات ناعمة دون تكسّر
  const gx = new Uint8Array(size * size * 4), at = (a, x, y) => a[((y + size) % size) * size + (x + size) % size];
  const enc = (v) => Math.max(0, Math.min(255, 127.5 + v * 380));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const o = (y * size + x) * 4;
    gx[o] = enc(at(R, x + 1, y) - at(R, x - 1, y)); gx[o + 1] = enc(at(R, x, y + 1) - at(R, x, y - 1));
    gx[o + 2] = enc((at(B, x + 1, y) - at(B, x - 1, y)) * 1.6); gx[o + 3] = enc((at(B, x, y + 1) - at(B, x, y - 1)) * 1.6);
  }
  const make = (data) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return [make(px), make(gx)];
}
const [NOISE, SLOPE] = buildNoise();

// قيم مشتركة بين كل المواد
export const U = {
  uNoise: { value: NOISE },
  uSlope: { value: SLOPE },
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunFog: { value: new THREE.Color(0, 0, 0) },
  uRip: { value: 1 },
  uLeaf: { value: 0.2 },
  uWet: { value: 0 }, // بلل الطريق أثناء المطر
};

// ---------- ألوان نهائية سينمائية + ضباب موحّد ----------
// الضباب يُحسب قبل المعالجة اللونية، فتتطابق الصورة في كل مستويات الجودة
(() => {
  const C = THREE.ShaderChunk;
  C.tonemapping_fragment = `
#ifdef USE_FOG
  {
    float gFog = smoothstep( fogNear, fogFar, vFogDepth );
    vec3 gFogCol = fogColor;
    #ifdef TONE_MAPPING
      gFogCol = pow( gFogCol, vec3( 2.2 ) );
    #endif
    #if defined( GFX_WP ) && ! defined( GFX_LOW )
      float gSun = max( dot( normalize( vWp - cameraPosition ), uSunDir ), 0.0 );
      gFogCol += uSunFog * ( pow( gSun, 5.0 ) * 0.4 + pow( gSun, 40.0 ) * 0.25 );
      gFog = max( gFog, 0.55 * smoothstep( fogNear * 0.4, fogFar * 0.7, vFogDepth ) * smoothstep( 30.0, 0.0, vWp.y ) );
    #endif
    gl_FragColor.rgb = mix( gl_FragColor.rgb, gFogCol, gFog );
  }
#endif
` + C.tonemapping_fragment;
  C.fog_fragment = '';
  // تدرّج لوني: تباين أعمق، تشبّع أغنى، ظلال مائلة للبرودة وإضاءات دافئة
  const src = C.tonemapping_pars_fragment;
  const at = src.indexOf('vec3 ACESFilmicToneMapping');
  const head = src.slice(0, at), tail = src.slice(at);
  C.tonemapping_pars_fragment = head + tail.replace(/return saturate\(\s*color\s*\);/, `
    color = saturate( color );
    float gL = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    color = max( mix( vec3( gL ), color, 1.08 ), 0.0 );
    color = mix( color, color * color * ( 3.0 - 2.0 * color ), 0.16 );
    color *= mix( vec3( 0.95, 0.99, 1.07 ), vec3( 1.03, 1.0, 0.96 ), smoothstep( 0.02, 0.5, gL ) );
    return saturate( color );`);
})();

// ---------- تفاصيل المواد حسب نوعها ----------
const KIND = {
  // رمال وتربة: تموجات الريح وحبيبات عن قرب، وبقع لونية كبيرة تكسر التكرار
  sand: `
    vec2 gp = vWp.xz;
    vec4 n1 = texture2D( uNoise, gp * 0.0085 ), n2 = texture2D( uNoise, gp * 0.071 );
    diffuseColor.rgb *= mix( 0.74, 1.2, n1.g * 0.6 + n2.g * 0.4 );
    #ifndef GFX_LOW
      float gNear = 1.0 - smoothstep( 12.0, 80.0, gDist );
      vec4 n3 = texture2D( uNoise, gp * 0.42 );
      float gph = dot( gp, vec2( 0.62, 0.95 ) ) * 3.1 + n2.g * 9.0 + n1.g * 14.0;
      float gm = uRip * smoothstep( 0.3, 0.65, n1.g + n2.r * 0.25 ) * gNear;
      diffuseColor.rgb *= 1.0 + gNear * ( n3.r - 0.5 ) * 0.34 + gm * sin( gph ) * 0.05;
      gG.xz = gSl( gp * 0.42 ).xy * 0.3 * gNear + gSl( gp * 0.045 ).zw * 0.4 + vec2( 0.62, 0.95 ) * cos( gph ) * 0.2 * gm;
    #endif`,
  // طريق: حصى دقيقة وبقع زيت وخشونة
  road: `
    vec2 gp = vWp.xz;
    vec4 n1 = texture2D( uNoise, gp * 0.017 );
    diffuseColor.rgb *= mix( 0.78, 1.16, n1.g ) * ( 1.0 - 0.42 * uWet );
    #ifndef GFX_LOW
      float gNear = 1.0 - smoothstep( 8.0, 55.0, gDist );
      vec4 n3 = texture2D( uNoise, gp * 0.55 );
      vec4 n4 = texture2D( uNoise, gp * 0.16 );
      diffuseColor.rgb *= 1.0 + gNear * ( n3.r - 0.5 ) * 0.6;
      diffuseColor.rgb *= 1.0 - 0.3 * smoothstep( 0.9, 0.98, n4.b );
      gG.xz = gSl( gp * 0.55 ).xy * 0.38 * gNear;
    #endif`,
  // جدران ومبانٍ وأخشاب: بقع وتآكل وخطوط أمطار وتعتيم عند الأرض
  world: `
    float gSide = 1.0 - smoothstep( 0.5, 0.85, abs( normalize( vWn ).y ) );
    #ifndef GFX_LOW
      vec3 gw = pow( abs( normalize( vWn ) ), vec3( 4.0 ) ); gw /= gw.x + gw.y + gw.z;
    #endif
    #ifdef GFX_LOW
      vec4 ga = texture2D( uNoise, vec2( vWp.x + vWp.z, vWp.y ) * 0.05 );
      diffuseColor.rgb *= mix( 0.78, 1.14, ga.g );
    #else
      vec4 ga = gTri( vWp * 0.047, gw ), gb = gTri( vWp * 0.31, gw );
      float gNear = 1.0 - smoothstep( 25.0, 140.0, gDist );
      diffuseColor.rgb *= mix( 0.72, 1.18, ga.g * 0.6 + gb.g * 0.4 );
      diffuseColor.rgb *= 1.0 + gNear * ( gb.r - 0.5 ) * 0.35;
      float gDrip = texture2D( uNoise, vec2( ( vWp.x + vWp.z ) * 0.09, vWp.y * 0.011 ) ).r;
      diffuseColor.rgb *= 1.0 - gSide * 0.26 * smoothstep( 0.5, 0.8, gDrip );
      gG = gTriS( vWp * 0.31, gw, 0.0 ) * 0.4 * gNear;
    #endif
    diffuseColor.rgb *= mix( 1.0, mix( 0.48, 1.0, smoothstep( 0.0, 2.4, vWp.y ) ), gSide );`,
  // صخور: طبقات جيولوجية أفقية وتشققات
  rock: `
    #ifndef GFX_LOW
      vec3 gw = pow( abs( normalize( vWn ) ), vec3( 4.0 ) ); gw /= gw.x + gw.y + gw.z;
    #endif
    vec4 ga = texture2D( uNoise, vec2( vWp.x + vWp.z, vWp.y * 0.4 ) * 0.013 );
    float gst = texture2D( uNoise, vec2( 0.37, ( vWp.y + ga.g * 9.0 ) * 0.021 ) ).g;
    float gst2 = texture2D( uNoise, vec2( 0.71, ( vWp.y + ga.g * 6.0 ) * 0.085 ) ).r;
    diffuseColor.rgb *= mix( 0.62, 1.3, gst * 0.6 + gst2 * 0.4 );
    #ifndef GFX_LOW
      vec4 gb = gTri( vWp * 0.09, gw ), gc = gTri( vWp * 0.47, gw );
      float gNear = 1.0 - smoothstep( 60.0, 420.0, gDist );
      float gN2 = 1.0 - smoothstep( 15.0, 70.0, gDist );
      diffuseColor.rgb *= 1.0 + gNear * ( gb.b - 0.55 ) * 0.5 + gN2 * ( gc.r - 0.5 ) * 0.35;
      gG = gTriS( vWp * 0.09, gw, 1.0 ) * 0.85 * gNear + gTriS( vWp * 0.47, gw, 0.0 ) * 0.4 * gN2;
    #endif
    diffuseColor.rgb *= mix( 0.55, 1.0, smoothstep( -0.5, 3.5, vWp.y ) );`,
  // أوراق: تنوع لوني وضوء ينفذ من خلالها
  leaf: `
    float gv = texture2D( uNoise, vWp.xz * 0.06 ).g;
    diffuseColor.rgb *= mix( vec3( 0.75, 0.8, 0.7 ), vec3( 1.35, 1.2, 0.8 ), gv );
    totalEmissiveRadiance += diffuseColor.rgb * uLeaf;`,
  // أبراج زجاجية: واجهات بنوافذ تعكس السماء
  glass: `
    vec3 gn = normalize( vWn );
    vec2 gq = vec2( dot( vWp.xz, vec2( -gn.z, gn.x ) ) / 3.2, vWp.y / 3.8 );
    vec2 gf = fract( gq ), gfw = fwidth( gq );
    float gfade = 1.0 - smoothstep( 0.25, 0.9, max( gfw.x, gfw.y ) );
    float gline = 1.0 - ( smoothstep( 0.04, 0.12, gf.x ) * smoothstep( 0.1, 0.22, gf.y ) );
    float gcell = texture2D( uNoise, floor( gq ) * 0.137 ).r;
    vec3 gsky = mix( vec3( 0.12, 0.2, 0.3 ), vec3( 0.55, 0.72, 0.85 ), clamp( vWp.y / 150.0, 0.0, 1.0 ) * 0.7 + gcell * 0.35 );
    vec3 gfac = mix( gsky, diffuseColor.rgb, gline );
    diffuseColor.rgb = mix( mix( gsky, diffuseColor.rgb, 0.35 ), gfac, gfade );`,
  // أبراج المستقبل: نوافذ مضاءة عشوائياً بألوان دافئة وباردة
  city: `
    vec3 gn = normalize( vWn );
    float gs = 1.0 - smoothstep( 0.3, 0.6, abs( gn.y ) );
    vec2 gq = vec2( dot( vWp.xz, vec2( -gn.z, gn.x ) ) / 2.4, vWp.y / 3.2 ), gf = fract( gq ), gi = floor( gq ), gw = fwidth( gq );
    float gh = fract( sin( dot( mod( gi, 97.0 ), vec2( 12.9898, 78.233 ) ) ) * 4375.8545 ), gh2 = fract( gh * 57.31 );
    float gm = smoothstep( 0.1, 0.18, gf.x ) * smoothstep( 0.9, 0.82, gf.x ) * smoothstep( 0.2, 0.28, gf.y ) * smoothstep( 0.86, 0.78, gf.y );
    float gfade = 1.0 - smoothstep( 0.45, 1.3, max( gw.x, gw.y ) );
    vec3 gcol = gh2 < 0.55 ? vec3( 1.0, 0.72, 0.38 ) : gh2 < 0.85 ? vec3( 0.45, 0.8, 1.0 ) : vec3( 1.0, 0.45, 0.85 );
    totalEmissiveRadiance += gs * mix( vec3( 0.05, 0.042, 0.06 ), gcol * gm * step( 0.56, gh ) * ( 0.35 + 0.75 * gh2 ), gfade );
    diffuseColor.rgb *= mix( 1.0, 0.7, gm * gs * gfade );`,
  // ماء: موج متحرك بعكس السماء
  water: `
    vec2 gp = vWp.xz;
    float gNear = 1.0 - smoothstep( 40.0, 500.0, gDist );
    vec4 n1 = texture2D( uNoise, gp * 0.021 + uTime * vec2( 0.006, 0.004 ) );
    vec4 n2 = texture2D( uNoise, gp * 0.06 - uTime * vec2( 0.009, -0.007 ) );
    vec4 n3 = texture2D( uNoise, gp * 0.0031 );
    diffuseColor.rgb *= mix( 0.6, 1.25, n3.g );
    gG.xz = ( gSl( gp * 0.021 + uTime * vec2( 0.006, 0.004 ) ).zw * 0.3 + gSl( gp * 0.06 - uTime * vec2( 0.009, -0.007 ) ).zw * 0.26 + gSl( gp * 0.17 + uTime * vec2( 0.02, 0.01 ) ).zw * 0.16 ) * mix( 0.12, 1.0, gNear );
    diffuseColor.rgb += vec3( 0.18, 0.22, 0.2 ) * smoothstep( 0.72, 0.95, n1.a * 0.6 + n2.a * 0.4 ) * gNear;`,
  // حاويات معدنية مضلّعة بصدأ خفيف عند الأسفل
  container: `
    vec3 gn = abs( normalize( vWn ) ); float gu = gn.x > gn.z ? vWp.z : vWp.x, gs = 1.0 - smoothstep( 0.5, 0.8, gn.y );
    float gw = fwidth( gu ) * 6.0, gfd = ( 1.0 - smoothstep( 1.0, 3.0, gw ) ) * gs, gr = sin( gu * 7.0 );
    vec4 ga = texture2D( uNoise, vec2( gu, vWp.y ) * 0.09 );
    diffuseColor.rgb *= ( 0.86 + 0.2 * ga.g ) * ( 1.0 + 0.16 * gr * gfd );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.07, 0.03 ), smoothstep( 0.62, 0.8, ga.b * 0.7 + ga.r * 0.3 + 0.16 * smoothstep( 1.5, 0.0, vWp.y ) ) * 0.75 );
    gG = ( gn.x > gn.z ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ) ) * cos( gu * 7.0 ) * 0.55 * gfd;
    diffuseColor.rgb *= mix( 1.0, mix( 0.6, 1.0, smoothstep( 0.0, 1.5, vWp.y ) ), gs );`,
  plain: '',
};
const VERT = {
  // علم يرفرف
  flag: 'float gwv = uv.x; transformed.z += sin( uv.x * 7.0 - uTime * 7.0 + gWp0.x + gWp0.z ) * 0.42 * gwv; transformed.y += sin( uv.x * 5.0 - uTime * 5.0 ) * 0.12 * gwv;',
  // جمهور يقفز ويشجّع
  crowd: 'float gph = gWp0.x * 1.7 + gWp0.z * 2.3; transformed.y += pow( abs( sin( uTime * 4.2 + gph ) ), 3.0 ) * 0.45; transformed.x += sin( uTime * 3.0 + gph ) * 0.05 * position.y; transformed.x += sin( uTime * 7.0 + gph ) * 0.16 * max( position.y - 1.5, 0.0 ) * step( 0.24, abs( position.x ) );',
};

export function dress(mat, kind) {
  if (!mat || mat.userData.gfx || mat.isShaderMaterial || mat.isMeshBasicMaterial || !(mat.isMeshLambertMaterial || mat.isMeshStandardMaterial)) return mat;
  mat.userData.gfx = kind;
  mat.extensions = { derivatives: true }; // لازمة للأجهزة القديمة (WebGL1)
  const frag = KIND[kind] !== undefined ? KIND[kind] : KIND.plain, vert = VERT[kind] || '';
  mat.onBeforeCompile = (sh) => {
    for (const k in U) sh.uniforms[k] = U[k];
    const def = `#define GFX_WP\n${GFX.low ? '#define GFX_LOW\n' : GFX.tier === 'medium' ? '#define GFX_MED\n' : ''}`;
    sh.vertexShader = def + sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${vert ? `vec4 gWp0 = vec4( 0., 0., 0., 1. );
        #ifdef USE_INSTANCING
          gWp0 = instanceMatrix * gWp0;
        #endif
        gWp0 = modelMatrix * gWp0;
        ${kind === 'flag' ? 'gWp0.xyz = vec3( floor( ( modelMatrix * vec4( position, 1. ) ).xz * 0.05 ), 0. );' : ''}` : ''}
        ${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gwP = vec4( transformed, 1. ); vec3 gwN = objectNormal;
        #ifdef USE_INSTANCING
          gwP = instanceMatrix * gwP; gwN = mat3( instanceMatrix ) * gwN;
        #endif
        vWp = ( modelMatrix * gwP ).xyz; vWn = mat3( modelMatrix ) * gwN;`);
    sh.fragmentShader = def + sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp; varying vec3 vWn;
        uniform sampler2D uNoise; uniform float uTime, uRip, uLeaf, uWet; uniform vec3 uSunDir, uSunFog;
        uniform sampler2D uSlope;
        vec4 gSl( vec2 p ) { return texture2D( uSlope, p ) * 2.0 - 1.0; }
        vec3 gTriS( vec3 p, vec3 w, float veins ) {
          #ifdef GFX_MED
            vec4 s = gSl( w.y > 0.5 ? p.xz : w.x > w.z ? p.zy : p.xy ); vec2 q = mix( s.xy, s.zw, veins );
            return w.y > 0.5 ? vec3( q.x, 0.0, q.y ) : w.x > w.z ? vec3( 0.0, q.y, q.x ) : vec3( q, 0.0 );
          #endif
          vec4 a = gSl( p.zy ), b = gSl( p.xz ), c = gSl( p.xy );
          vec2 x = mix( a.xy, a.zw, veins ), y = mix( b.xy, b.zw, veins ), z = mix( c.xy, c.zw, veins );
          return vec3( 0.0, x.y, x.x ) * w.x + vec3( y.x, 0.0, y.y ) * w.y + vec3( z.x, z.y, 0.0 ) * w.z;
        }
        #ifdef GFX_MED
        vec4 gTri( vec3 p, vec3 w ) { return texture2D( uNoise, w.y > 0.5 ? p.xz : w.x > w.z ? p.zy : p.xy ); }
        #else
        vec4 gTri( vec3 p, vec3 w ) { return texture2D( uNoise, p.zy ) * w.x + texture2D( uNoise, p.xz ) * w.y + texture2D( uNoise, p.xy ) * w.z; }
        #endif`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 gG = vec3( 0.0 ); float gDist = length( vViewPosition );
        ${frag}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${kind === 'road' && mat.isMeshStandardMaterial ? 'roughnessFactor = mix( roughnessFactor, 0.22, uWet * 0.85 );' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifndef GFX_LOW
        {
          vec3 gv = ( viewMatrix * vec4( gG, 0.0 ) ).xyz;
          normal = normalize( normal - ( gv - dot( gv, normal ) * normal ) );
        }
        #endif`);
  };
  mat.customProgramCacheKey = () => 'gfx-' + kind + '-' + GFX.tier;
  mat.needsUpdate = true;
  return mat;
}

// كل مادة ثابتة في الحلبة تحصل على تفاصيل تناسب نوعها
export function dressGroup(group) {
  group.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) dress(m, m.userData.kind || 'world');
  });
}
export function refreshMaterials(root) {
  root.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.userData && m.userData.gfx) m.needsUpdate = true; });
}
// مادة لامعة للجودة العالية وبديل أخف للأجهزة الضعيفة
export function tiered(std, from) {
  const p = { color: std.color, map: std.map, side: std.side };
  const lo = new THREE.MeshLambertMaterial(p);
  std.userData.lo = lo; std.userData.loFrom = from;
  return std;
}
export function applyTier(root, tier) {
  GFX.tier = tier; GFX.low = tier === 'low';
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    if (o.userData.hiOnly) o.visible = !GFX.low;
    if (o.material.userData.sky && !!o.material.defines.GFX_LOW !== GFX.low) { if (GFX.low) o.material.defines.GFX_LOW = ''; else delete o.material.defines.GFX_LOW; o.material.needsUpdate = true; }
    const hi = o.userData.hiMat || o.material, lo = hi.userData && hi.userData.lo;
    if (!lo) return;
    o.userData.hiMat = hi;
    dress(hi, hi.userData.kind || 'world'); dress(lo, hi.userData.kind || 'world');
    o.material = tier === 'low' || (tier === 'medium' && hi.userData.loFrom === 'medium') ? lo : hi;
  });
}
export const kinded = (mat, kind) => { mat.userData.kind = kind; return mat; };

export function waterMat(color) {
  return tiered(kinded(new THREE.MeshStandardMaterial({ color, roughness: 0.14, metalness: 0.05, envMapIntensity: 1.1 }), 'water'), 'low');
}

// ---------- السماء: تدرّج جوي وشمس وغيوم متحركة ونجوم ----------
export function skyMaterial(theme) {
  const s = theme.sky, lin = (a) => new THREE.Vector3(Math.pow(a[0], 2.2), Math.pow(a[1], 2.2), Math.pow(a[2], 2.2));
  const night = !!s.moon;
  const g = new THREE.Color(theme.water || (theme.ground && theme.ground.base) || 0x888888);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: {},
    uniforms: {
      top: { value: lin(s.top) }, mid: { value: lin(s.mid) }, hor: { value: lin(s.hor) }, sc: { value: lin(s.sunCol) },
      sd: { value: new THREE.Vector3(s.sun[0], s.sun[1], s.sun[2]).normalize() },
      fogC: { value: new THREE.Color(theme.fog[0]) }, gnd: { value: g },
      night: { value: night ? 1 : 0 }, uNoise: U.uNoise, uTime: U.uTime,
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `varying vec3 vP; uniform vec3 top, mid, hor, sd, sc, fogC, gnd; uniform float night, uTime; uniform sampler2D uNoise;
      float h21( vec3 p ){ return fract( sin( dot( p, vec3( 12.9898, 78.233, 45.164 ) ) ) * 43758.5453 ); }
      void main(){
        vec3 d = normalize( vP ); float h = d.y;
        vec3 c = mix( hor, mid, smoothstep( 0.0, 0.2, h ) );
        c = mix( c, top, smoothstep( 0.1, 0.75, h ) );
        float s = max( dot( d, sd ), 0.0 );
        float day = 1.0 - night;
        c *= mix( 1.35, 1.0, night );
        c += sc * day * ( pow( s, 6.0 ) * 0.22 + pow( s, 60.0 ) * 0.4 );
        // نجوم ودرب التبانة
        if ( night > 0.5 && h > 0.02 ) {
          vec3 q = floor( d * 230.0 );
          float r = h21( q );
          float tw = 0.65 + 0.35 * sin( uTime * 2.5 + r * 900.0 );
          c += vec3( 0.85, 0.92, 1.0 ) * step( 0.9962, r ) * tw * ( 0.35 + 1.4 * h21( q + 7.0 ) ) * smoothstep( 0.02, 0.25, h );
          float band = exp( -pow( dot( d, normalize( vec3( 0.55, 0.35, 0.75 ) ) ) * 4.2, 2.0 ) );
          vec2 mq = d.xz / ( h + 0.55 ); vec4 mw = texture2D( uNoise, mq * 0.45 ), mw2 = texture2D( uNoise, mq * 1.7 );
          c += vec3( 0.09, 0.09, 0.17 ) * band * smoothstep( 0.35, 0.9, mw.a * 0.6 + mw2.a * 0.5 ) * smoothstep( 0.05, 0.4, h );
        }
        // قرص الشمس أو القمر
        if ( night > 0.5 ) {
          float disc = smoothstep( 0.99905, 0.9992, s );
          c = mix( c, sc * ( 0.8 + 0.7 * texture2D( uNoise, d.xy * 7.0 ).g ), disc );
          c += vec3( 0.25, 0.3, 0.5 ) * ( pow( s, 300.0 ) * 0.9 + pow( s, 24.0 ) * 0.22 );
        } else c += sc * smoothstep( 0.9993, 0.9997, s ) * 5.0;
        // غيوم: طبقتان على مستوى مرتفع، مضاءة من جهة الشمس
        if ( h > 0.0 ) {
          vec2 uv = d.xz / ( h + 0.16 );
          vec2 w = uTime * vec2( 0.0016, 0.0009 );
          #ifdef GFX_LOW
          float n = texture2D( uNoise, uv * 0.11 + w ).a * 0.8 + 0.1, n2 = 0.62;
          #else
          float n = texture2D( uNoise, uv * 0.11 + w ).a * 0.62 + texture2D( uNoise, uv * 0.37 - w * 2.0 ).a * 0.38;
          vec2 lo = normalize( sd.xz + 1e-4 ) * 0.09;
          float n2 = texture2D( uNoise, ( uv + lo ) * 0.11 + w ).a * 0.62 + texture2D( uNoise, ( uv + lo ) * 0.37 - w * 2.0 ).a * 0.38;
          #endif
          float dens = smoothstep( 0.5, 0.76, n ) * smoothstep( 0.0, 0.14, h ) * mix( 0.88, 0.4, night );
          float lit = clamp( 0.55 + ( n - n2 ) * 5.0, 0.0, 1.0 );
          vec3 dark = mix( mid * 0.75, top, 0.35 ) + 0.02, bright = mix( hor, vec3( 1.0 ), 0.45 ) * sc * mix( 1.55, 0.13, night );
          vec3 cc = mix( dark, bright, lit ) + sc * day * pow( s, 14.0 ) * 0.6 * ( 1.0 - dens * 0.5 );
          c = mix( c, cc, dens );
        }
        // عند الأفق تذوب السماء في الضباب، وتحته لون الأرض (للانعكاسات)
        vec3 fg = fogC + sc * day * ( pow( s, 5.0 ) * 0.4 );
        c = mix( fg, c, smoothstep( 0.0, 0.13, h ) );
        c = mix( c, gnd * mix( 0.8, 0.15, night ), smoothstep( -0.02, -0.12, h ) );
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  m.userData.sky = true;
  return m;
}

// ---------- تضاريس الأفق: كثبان أو جبال بدل أنصاف الكرات ----------
export function horizonTerrain(style, color, rand) {
  const A = 168, R = 12, r0 = 470, r1 = 1150, pos = [], idx = [];
  const px = NOISE.image.data, S = NOISE.image.width;
  const samp = (x, y, ch) => { // عيّنة ناعمة من التشويش
    x = ((x % 1) + 1) % 1 * S; y = ((y % 1) + 1) % 1 * S;
    const x0 = Math.floor(x) % S, y0 = Math.floor(y) % S, fx = x - Math.floor(x), fy = y - Math.floor(y), g = (i, j) => px[(((y0 + j) % S) * S + (x0 + i) % S) * 4 + ch] / 255;
    return (g(0, 0) * (1 - fx) + g(1, 0) * fx) * (1 - fy) + (g(0, 1) * (1 - fx) + g(1, 1) * fx) * fy;
  };
  const off = rand();
  const peak = style === 'canyon' ? 175 : style === 'mountain' ? 210 : 82;
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = i / A * Math.PI * 2, t = j / R, rad = r0 + (r1 - r0) * t;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const e = Math.sin(Math.min(1, t * 1.7) * Math.PI / 2);
    let n;
    if (style === 'canyon') { n = samp(x * 0.0011 + off, z * 0.0011, 1); n = Math.pow(n, 1.5) * 1.4; const st = 5; n = (Math.floor(n * st) + Math.pow(n * st - Math.floor(n * st), 4)) / st; }
    else if (style === 'mountain') n = Math.pow(samp(x * 0.0009 + off, z * 0.0009, 2), 2.2) * 0.95 + samp(x * 0.004, z * 0.004 + off, 2) * 0.22;
    else n = Math.pow(samp(x * 0.0007 + off, z * 0.0011, 2), 1.8) * 0.8 + samp(x * 0.0006, z * 0.0006 + off, 1) * 0.45;
    pos.push(x, -3 + e * n * peak, z);
    if (i < A && j < R) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, kinded(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), style === 'desert' ? 'sand' : 'rock'));
  m.userData.keep = true; m.userData.noShadow = true;
  return m;
}

// ---------- نقاط ضوء: هالات الفوانيس وبقع نورها على الأرض ----------
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.15, 'rgba(255,255,255,.55)'); r.addColorStop(0.45, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
export function addLights(group, lamps, night) {
  if (!lamps.length) return;
  const pos = new Float32Array(lamps.length * 3);
  lamps.forEach((l, i) => pos.set([l.x, l.y, l.z], i * 3));
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const halo = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTexture(), color: new THREE.Color(0xffa94d), size: night ? 9 : 4, transparent: true, opacity: night ? 0.75 : 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.frustumCulled = false;
  group.add(halo);
  if (!night) return;
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const pool = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(0xff9a3c), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), lamps.length);
  const m = new THREE.Matrix4();
  lamps.forEach((l, i) => { const s = 9 + (l.y - (l.g || 0)) * 2.4; m.makeScale(s, 1, s).setPosition(l.x, 0.14 + (l.g || 0), l.z); pool.setMatrixAt(i, m); });
  pool.frustumCulled = false; pool.userData.keep = true; pool.userData.hiOnly = true; pool.renderOrder = 1;
  group.add(pool);
}

// ---------- المعالجة النهائية: ضبابية شعاعية عند التعزيز وتعتيم الأطراف ----------
export function makeFinalPass(pass) {
  const m = pass.material;
  m.uniforms.uBlur = { value: 0 };
  m.fragmentShader = m.fragmentShader
    .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform float uBlur;')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = texture2D( tDiffuse, vUv );
      vec2 gd = vUv - vec2( 0.5, 0.46 ); float gr = dot( gd, gd );
      if ( uBlur > 0.002 ) {
        vec3 acc = gl_FragColor.rgb; float amt = uBlur * smoothstep( 0.03, 0.35, gr ) * 2.4;
        for ( int i = 1; i < 8; i ++ ) acc += texture2D( tDiffuse, vUv - gd * amt * float( i ) / 7.0 ).rgb;
        gl_FragColor.rgb = acc / 8.0;
      }
      gl_FragColor.rgb *= 1.0 - 0.42 * smoothstep( 0.16, 0.62, gr );`);
  m.needsUpdate = true;
  pass.uniforms = m.uniforms;
  return pass;
}

// خطوط هواء شعاعية على أطراف الشاشة
export class SpeedLines {
  constructor(scene) {
    this.a = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uA: { value: 0 }, uT: U.uTime, uAsp: { value: 1 } },
      vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `varying vec2 vQ; uniform float uA, uT, uAsp;
        float h1( float n ){ return fract( sin( n * 91.345 ) * 47453.5453 ); }
        void main(){
          vec2 p = vec2( vQ.x * uAsp, vQ.y + 0.05 ); float r = length( p ), a = atan( p.y, p.x ) * 28.0;
          float c = floor( a ), k = h1( c ), f = abs( fract( a ) - 0.5 );
          float run = fract( r * 0.45 - uT * ( 1.6 + k * 1.8 ) + k * 7.0 );
          float line = smoothstep( 0.16 * k + 0.02, 0.0, f ) * step( 0.55, k ) * smoothstep( 0.0, 0.5, run ) * smoothstep( 1.0, 0.8, run );
          float e = line * smoothstep( 0.75, 1.5, r / max( 0.6, uAsp * 0.62 ) ) * uA;
          gl_FragColor = vec4( vec3( 0.85, 0.95, 1.0 ) * e * 0.38, 1.0 );
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 999; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  update(target, dt, aspect) {
    this.a += (target - this.a) * Math.min(1, dt * 7);
    this.mat.uniforms.uA.value = this.a; this.mat.uniforms.uAsp.value = aspect;
    this.mesh.visible = this.a > 0.03;
  }
}
