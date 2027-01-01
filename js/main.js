// رالي الرمال — الملف الرئيسي: الحلقة، الواجهة، والشبكة
import * as THREE from '../lib/three.module.min.js';
import { Track } from './track.js';
import { Arena } from './arena.js';
import { COURSES, courseById } from './courses.js';
import { disposeGroup, mergeStatic } from './scenery.js';
const countMeshes = (g) => { let n = 0; g.traverse((o) => { if (o.isMesh) n++; }); return n; };
import { Kart, CHARS, F, MAX_SPEED, KART_GFX, KART_TUNE, TEAMS, PAINTS, FLAMES, MAX_COINS } from './kart.js';
import { EffectComposer } from '../lib/post/EffectComposer.js';
import { RenderPass } from '../lib/post/RenderPass.js';
import { UnrealBloomPass } from '../lib/post/UnrealBloomPass.js';
import { OutputPass } from '../lib/post/OutputPass.js';
import { FX, FXG } from './fx.js';
import { GFX, U, dressGroup, refreshMaterials, applyTier, addLights, makeFinalPass, SpeedLines } from './gfx.js';
import { Boxes, Projectiles, ITEMS, ITEM_KEYS, DEFENSE, rollItem, nearestKart } from './items.js';
import { Bot } from './ai.js';
import { Input, CONTROL_TIPS } from './input.js';
import { Audio, localStorageGet, localStorageSet } from './audio.js';
import { Net } from './net.js';
import { Coins } from './coins.js';
import { Stage } from './stage.js';
import { STAGES, GOALS, MAX_STARS, starsOf, totalStars, isOpen, nextStage, starRow, reach, stageResult } from './journey.js';
import { Hazards } from './hazards.js';
import { Adventure, LANDS, CHESTS, landById, questDone, questOpen, tokenCount, tokens, chestCount } from './adventure.js';
import { OWN_BODY } from './cars.js';
import { Powers, POWERS, Emotes, EMOTES } from './powers.js';
import { FEATS, featDone, featCount, myTitle, titleText, cleanTitle, count, flush } from './feats.js';
import { Ball, Monster, GOALS_TO_WIN, GHOUL_HP } from './modes.js';
import { Weather, rollWeather, cleanWeather } from './weather.js';
import { UPS, upgrade, save, progress, RIDES, CUPS, CUP_POINTS, PRIZE, skin, cleanSkin, earn, buy, cupResult, GhostRec, ghostAt, loadGhost, saveGhost } from './progress.js';

const LAPS = 3;
const INTRO = 5.4; // مدة اللقطة الافتتاحية بالثواني
const BATTLE_TIME = 180; // مدة المعركة بالثواني
const CAPS_TO_WIN = 5; // عدد مرات إيصال الراية للفوز
const BMODES = ['points', 'lives', 'flag', 'ball', 'monster'];
const POINTS_TO_WIN = 10; // نمط النقاط: أول من يصيب ١٠ مرات يفوز (والفريق ١٥)
const TEAM_POINTS_TO_WIN = 15;
const LIVES = 3, MAX_LIVES = 5; // في مراحل النجاة للاعب خمس أرواح لأن الجميع يقصده
const hearts = (n) => '❤️'.repeat(Math.max(0, Math.min(MAX_LIVES, n | 0)));
const MAX_PLAYERS = 8;
const $ = (id) => document.getElementById(id);
const AR = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن'];
const fmtTime = (t) => {
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return AR(`${m}:${String(s).padStart(2, '0')}٫${String(c).padStart(2, '0')}`);
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'متسابق';

// ---------- المشهد ----------
// بعض الأجهزة أو المتصفحات القديمة لا تدعم الرسوم ثلاثية الأبعاد: نعرض رسالة واضحة بدل شاشة فارغة
function noWebGL() {
  document.getElementById('nogl').classList.remove('hidden');
  throw new Error('WebGL غير مدعوم');
}
(() => { try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) noWebGL(); } catch (e) { noWebGL(); } })();
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('game'), powerPreference: 'high-performance' });
} catch (e) { noWebGL(); }
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, 0.5, 3000);

// المعالجة اللاحقة: توهّج الأضواء والانفجارات
// هدف رسم متعدد العينات: حواف ناعمة مع بقاء تأثير التوهّج
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.36, 0.5, 1.05);
composer.addPass(bloom);
const finalPass = makeFinalPass(new OutputPass());
composer.addPass(finalPass);
const speedLines = new SpeedLines(scene);

// إعدادات الجودة
const QUALITY = {
  high: { label: 'عالية', ratio: 2, shadows: 2048, bloom: true },
  medium: { label: 'متوسطة', ratio: 1.5, shadows: 1024, bloom: false },
  low: { label: 'منخفضة', ratio: 1, shadows: 0, bloom: false },
};
// دقة متكيّفة: إن بطؤ الجهاز نخفّض دقة الصورة تدريجياً، ثم الجودة، لتبقى الحركة سلسة
const dyn = { scale: 1, t: 0, n: 0, wait: 3 };
function adaptQuality(raw) {
  if (S.noAdapt || S.paused || document.hidden) { dyn.t = dyn.n = 0; dyn.wait = 2; return; }
  if (dyn.wait > 0) { dyn.wait -= raw; return; } // نتجاهل ثواني التحميل الأولى
  dyn.t += raw; dyn.n++;
  if (dyn.t < 2) return;
  const fps = dyn.n / dyn.t;
  dyn.t = dyn.n = 0;
  if (fps > 36) return;
  if (dyn.scale > 0.66) dyn.scale = Math.max(0.65, dyn.scale - (fps < 25 ? 0.2 : 0.1));
  else if (fps < 26 && S.quality !== 'low') { S.quality = S.quality === 'high' ? 'medium' : 'low'; dyn.scale = 0.85; dyn.wait = 2; buildQualityPicker(); }
  else return;
  applyQuality();
}
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

// الحلبة الحالية (سباق أو ساحة معركة) تُبنى عند اختيارها
let track = null, boxes = null;
const fx = new FX(scene);
const projs = new Projectiles(scene, null, fx);
const stage = new Stage(scene, camera, fx);
let coins = null, hazards = null;
const weather = new Weather(scene, renderer), emotes = new Emotes(scene);
let MODE = null; // الكرة أو الوحش

function loadCourse(id) {
  const c = courseById(id);
  if (track && track.course.id === c.id) return;
  if (envRT) { envRT.dispose(); envRT = null; }
  if (track) {
    scene.remove(track.group);
    disposeGroup(track.group);
    boxes.dispose(); coins.dispose(); hazards.dispose();
  }
  track = c.kind === 'arena' ? new Arena(scene, c) : new Track(scene, c);
  FXG.at = KART_GFX.ground = (x, z) => track.ground(x, z);
  boxes = new Boxes(scene, track.boxSpots);
  coins = new Coins(scene, track);
  hazards = track.hazards = new Hazards(scene, track, fx);
  boxes.respawn = track.kind === 'arena' ? 2 : 3;
  projs.track = track;
  // الظلال: كل جسم له ارتفاع يُلقي ظلاً، وكل شيء يستقبله
  track.group.traverse((o) => {
    if (!o.isMesh || o.material.isShaderMaterial) return;
    o.receiveShadow = true;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    const tall = (bb.max.y - bb.min.y) * o.scale.y > 0.6;
    o.castShadow = tall && !o.userData.noShadow;
  });
  dressGroup(track.group);
  const before = countMeshes(track.group);
  mergeStatic(track.group, 170);
  addLights(track.group, track.b.lamps, !!track.theme.night);
  console.info(`[${c.id}] meshes: ${before} → ${countMeshes(track.group)}`);
  skyEnv();
  applyQuality();
  carProbe();
  dyn.t = dyn.n = 0; dyn.wait = 2.5;
  KART_GFX.night = !!track.theme.night;
  buildMinimap();
}

// انعكاسات السماء على البيئة
function skyEnv() {
  if (envRT) envRT.dispose();
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(track.env.sky.geometry, track.env.sky.material));
  envRT = pmrem.fromScene(envScene, 0, 1, 3000);
  scene.environment = envRT.texture;
}

// أجهزة الجوال قد تسحب ذاكرة الرسوميات في الخلفية: نعيد بناء الانعكاسات حتى لا تسودّ السيارات
$('game').addEventListener('webglcontextrestored', () => setTimeout(() => { if (track) { skyEnv(); applyQuality(); carProbe(); } }, 60));

// صورة محيطة حقيقية من فوق الطريق (أسفلت وأفق ومبانٍ وسماء) تنعكس على طلاء السيارات وزجاجها
let carRT = null;
function carProbe() {
  const cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }), cam = new THREE.CubeCamera(0.3, 1500, cube), hid = [];
  const p = track.kind === 'arena' ? track.freeNear(0, track.hd * 0.3 || 40, 9) : track.points[18]; cam.position.set(p.x, track.ground(p.x, p.z) + 2.2, p.z);
  for (const o of scene.children) if (o !== track.group && !o.isLight && o.visible && !o.target) { hid.push(o); o.visible = false; }
  const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; cam.update(renderer, scene); renderer.shadowMap.autoUpdate = auto;
  for (const o of hid) o.visible = true;
  const old = carRT; carRT = pmrem.fromCubemap(cube.texture); cube.dispose(); KART_GFX.env = carRT.texture;
  scene.traverse((o) => { const m = o.isMesh && o.material; if (m && m.userData && m.userData.car) m.envMap = carRT.texture; });
  if (old) old.dispose();
}

function applyQuality() {
  const q = QUALITY[S.quality] || QUALITY.medium;
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.ratio) * dyn.scale);
  const shadows = q.shadows > 0;
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
  }
  KART_GFX.realShadows = shadows; KART_GFX.coat = S.quality !== 'low';
  const low = S.quality === 'low';
  const changed = GFX.tier !== S.quality;
  applyTier(scene, S.quality in QUALITY ? S.quality : 'medium');
  if (changed) refreshMaterials(scene);
  if (track) track.group.traverse((o) => { if (o.userData.full) o.count = low ? Math.floor(o.userData.full * 0.4) : o.userData.full; });
  document.body.classList.toggle('gfx-low', low);
  if (track) {
    const sun = track.env.sun;
    sun.castShadow = shadows;
    if (shadows && sun.shadow.mapSize.x !== q.shadows) {
      sun.shadow.mapSize.set(q.shadows, q.shadows);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
  }
  resize();
}

// الشمس تتبع مركز الحدث حتى تبقى الظلال حادة حول اللاعب
function followSun(center) {
  if (!track || !renderer.shadowMap.enabled) return;
  const sun = track.env.sun;
  sun.target.position.set(center.x, track.ground(center.x, center.z), center.z);
  sun.position.copy(sun.target.position).addScaledVector(sun.userData.dir, 220);
}
const isBattle = () => track && track.kind === 'arena';
const input = new Input();
const audio = new Audio();
const net = new Net();

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  fx.setScale(h * renderer.getPixelRatio());
}
addEventListener('resize', resize);

// ---------- الحالة ----------
function cleanChar(c) { return Math.abs(Math.floor(+c || 0)) % CHARS.length; }
const S = {
  mode: 'menu', // menu | lobby | race
  demo: true,
  solo: true,
  name: cleanName(localStorageGet('rimal-name') || ''),
  char: cleanChar(localStorageGet('rimal-char')),
  lobby: [],
  botCount: 5,
  courseId: courseById(localStorageGet('rimal-course') || 'desert').id,
  quality: QUALITY[localStorageGet('rimal-quality')] ? localStorageGet('rimal-quality') : (input.isTouch ? 'medium' : 'high'),
  battleT: 0, ended: false,
  battleGas: localStorageGet('rimal-bgas') === 'auto' ? 'auto' : 'manual',
  // مساعدة التوجيه في السباق: مفعّلة افتراضياً على الجوال
  assist: localStorageGet('rimal-assist') ? localStorageGet('rimal-assist') === '1' : input.isTouch,
  diff: ['easy', 'normal', 'hard'].includes(localStorageGet('rimal-diff')) ? localStorageGet('rimal-diff') : 'normal',
  // سرعة اللعبة (خيار المباراة؛ في اللعب الجماعي يختارها المضيف للجميع)
  gspeed: ['slow', 'normal', 'fast'].includes(localStorageGet('rimal-gspeed')) ? localStorageGet('rimal-gspeed') : 'normal',
  // خيارات اللعب: فرق، ونوع المعركة (أرواح أو اخطف الراية)
  teams: localStorageGet('rimal-teams') === '1',
  bmode: BMODES.includes(localStorageGet('rimal-bmode')) ? localStorageGet('rimal-bmode') : 'points',
  rmode: localStorageGet('rimal-rmode') === 'knock' ? 'knock' : 'laps', // لفات أو إقصاء
  cur: { teams: false, bmode: 'lives' }, // خيارات السباق الجاري
  paused: false, resumeT: 0, pauseBy: '',
  racing: false, // هل يجري سباق في الغرفة (للمضيف)
  karts: new Map(),
  ais: new Map(),
  me: null,
  countdown: 0, started: false, raceT: 0,
  projN: 0, sendT: 0, revT: 0,
  lastLap: 1, resultsShown: false, resultsT: 0,
  camShake: 0, demoCamT: 0, demoFocus: 0,
  // نوع اللعب الفردي: سباق، كأس، ضد الوقت، معركة
  play: ['trip', 'adv', 'race', 'cup', 'time', 'arena'].includes(localStorageGet('rimal-play')) ? localStorageGet('rimal-play') : 'race',
  cupId: 'sands', stageId: '', questId: '', landId: landById(localStorageGet('rimal-land')).id,
  adv: null, // جولة المغامرات الجارية
  run: { type: 'race' }, // الجولة الجارية (وفيها حالة الكأس أو ضد الوقت)
  introT: 0, got: 0, rewarded: true, lapT: 0, laps: [], lastPos: -1,
};
const myId = () => (S.solo ? 'me' : net.id);
// مرحلة الرحلة الجارية، وهل الجولة ضد الوقت (وحدها أو ضمن مرحلة)
const stageNow = () => (S.solo && !S.demo && S.run.type === 'stage' ? S.run.st : null);
const isTime = () => S.solo && (S.run.type === 'time' || (S.run.type === 'stage' && S.run.st.goal === 'time'));
const isBall = () => isBattle() && S.cur.bmode === 'ball';
const isMon = () => isBattle() && S.cur.bmode === 'monster';
// الإقصاء: كل ٢٠ ثانية يخرج صاحب المركز الأخير حتى يبقى واحد
const KO_FIRST = 30, KO_EVERY = 20;
const koGap = (alive) => (alive.some((k) => !k.bot) ? KO_EVERY : 2);
const isKnock = () => !isBattle() && S.cur.rmode === 'knock';
const isFlag = () => isBattle() && S.cur.bmode === 'flag';
const GSPEED = { slow: 0.65, normal: 0.8, fast: 1 };
// سرعة المعركة ثابتة وهادئة للجميع حتى ترى خصمك وتصوّب عليه
const BATTLE_SPEED = 0.45;
const matchSpeed = () => (courseById(S.courseId).kind === 'arena' ? BATTLE_SPEED : GSPEED[S.cur.gspeed] || GSPEED.normal);
const isPoints = () => isBattle() && S.cur.bmode === 'points';
// زميلان في الفريق نفسه؟ (الأسلحة لا تصيب الزملاء)
const sameTeam = (a, b) => a && b && a !== b && ((S.cur.teams && a.team >= 0 && a.team === b.team) || (!!a.gang && a.gang === b.gang) || (isMon() && !a.ghoul && !b.ghoul));
projs.friend = (ownerId, kart) => sameTeam(S.karts.get(ownerId), kart);
const isAuth = () => S.solo || net.isHost; // من يدير حالة الراية
// رسائل السباق لا تُرسل في وضع العرض التجريبي أو اللعب الفردي
const rsend = (msg) => { if (!S.solo && !S.demo) net.send(msg); };
// عدّاد الإنجازات
function stat(key, n = 1) {
  if (S.demo) return;
  count(key, n).forEach((f, i) => { setTimeout(() => { toast(`🏅 إنجاز جديد: ${f.icon} ${f.name} (+${AR(f.d)})`, 3400); audio.play('lap'); showWallet(); }, 900 + i * 3500); });
}
addEventListener('pagehide', flush);
// الانتقال إلى تطبيق آخر: نُسكت الصوت ونوقف السباق (المضيف يوقفه للجميع لأن جهازه يحرّك الآليين)
document.addEventListener('visibilitychange', () => {
  audio.sleep(document.hidden);
  if (document.hidden && (S.solo || net.isHost) && !S.ended && !S.resultsShown && !stage.mode && !(S.me && S.me.finished)) setPause(true);
});
addEventListener('pointerdown', () => { if (audio.ctx && audio.ctx.state !== 'running') audio.sleep(false); });
const powers = new Powers({ S, fx, audio, projs, isBattle, sameTeam, rsend, stat, toast: (...a) => toast(...a), showMsg: (...a) => showMsg(...a), spawnProj: (d) => spawnProj(d), onHit: (...a) => onHitLocal(...a) });
const modeLinks = () => ({ S, scene, fx, audio, projs, rsend, stat, soundAt, showMsg, toast, track: () => track, auth: () => S.demo || isAuth() });
function emote(i) { const k = S.me; if (!k || S.demo || S.adv || !emotes.show(k, i)) return; audio.play('click'); rsend({ t: 'ev', k: 'emo', id: k.id, i }); }

// ---------- السباق ----------
function clearRace() {
  audio.quiet();
  if (S.adv) { S.adv.dispose(); S.adv = null; }
  if (S.ghost) { S.ghost.k.dispose(scene); S.ghost = null; }
  for (const k of S.karts.values()) k.dispose(scene);
  S.karts.clear(); S.ais.clear(); S.me = null;
  for (const id of [...projs.list.keys()]) projs.remove(id, false);
  lockMark.visible = false;
  if (MODE) { MODE.dispose(); MODE = null; }
  emotes.clear(); weather.stop(); KART_TUNE.grip = 1; $('emolist').classList.add('hidden');
  fx.clear();
  if (FLAG) { scene.remove(FLAG.group); disposeGroup(FLAG.group); FLAG = null; }
  if (coins) coins.reset();
  if (hazards) { hazards.on = true; hazards.update(0, 0); }
  if (boxes) boxes.list.forEach((b) => { b.active = true; b.m.visible = true; b.m.scale.setScalar(1); });
}

// توزيع الفرق: بالتناوب حتى يتساوى العدد
function assignTeams(roster, on) {
  roster.forEach((r, i) => { r.team = on ? i % 2 : -1; });
  return roster;
}

function startRace(roster, demo = false, courseId = S.courseId, opts = null) {
  stage.clear();
  $('podium').classList.add('hidden');
  clearRace();
  loadCourse(courseId);
  S.demo = demo;
  S.cur = demo ? { teams: courseById(courseId).only === 'ball', bmode: courseById(courseId).only || 'lives', gspeed: 'normal' } : (opts || { teams: S.teams, bmode: S.bmode, gspeed: S.gspeed });
  // المعارك أبطأ قليلاً حتى ترى خصمك وتصوّب عليه
  KART_TUNE.speed = courseById(courseId).kind === 'arena' ? BATTLE_SPEED : GSPEED[S.cur.gspeed] || GSPEED.normal;
  if (isFlag() || isBall()) S.cur.teams = true; // اخطف الراية والكرة لعبتا فرق دائماً
  if (isMon()) S.cur.teams = false;
  S.ended = false;
  S.battleT = BATTLE_TIME;
  if (roster.length < 2 || demo) S.cur.rmode = 'laps';
  if (isKnock()) S.cur.teams = false;
  S.koNext = KO_FIRST; S.koBeep = 9;
  const mine = myId();
  roster.forEach((r, slot) => {
    const isMe = !demo && r.id === mine;
    const owned = isMe || (r.bot && (S.solo || net.isHost));
    const k = new Kart(scene, { id: r.id, name: r.name, char: r.char, owned, bot: !!r.bot, skin: cleanSkin(r.skin), title: titleText(cleanTitle(r.title)) });
    if (isMe && S.solo) k.up = [...progress.up]; // التطوير للعب الفردي فقط
    k.place(track, slot, roster.length);
    k.lives = isMe && stageNow() && S.run.st.goal === 'lives' ? MAX_LIVES : LIVES;
    if (S.cur.teams) k.setTeam(r.team >= 0 ? r.team : slot % 2);
    if (!owned) k.target = { x: k.pos.x, y: 0, z: k.pos.z, h: k.heading, sp: 0 };
    S.karts.set(r.id, k);
    if (r.bot && owned) S.ais.set(r.id, new Bot(k, botSkill()));
    if (S.ais.has(r.id)) S.ais.get(r.id).isFriend = (o) => sameTeam(k, o);
    if (isMe) { S.me = k; if (k.label) { k.mesh.remove(k.label); k.label = null; } }
    else if (!demo && courseById(courseId).kind === 'arena') addMarker(k);
  });
  if (isFlag()) setupFlag();
  if (isBall()) MODE = new Ball(modeLinks()); else if (isMon()) MODE = new Monster(modeLinks());
  const adv = !demo && S.solo && S.run.type === 'adv';
  powers.on = !demo && !adv && !isTime();
  if (track.cut) track.cut.open = !isTime();
  weather.seen = false;
  if (!demo && track.kind === 'race' && !isTime()) weather.start(track, S.solo ? rollWeather(S.run.type === 'stage' ? 0.4 : 0.7) : cleanWeather(S.cur.wx));
  S.countdown = demo || adv ? 0.01 : 3.9;
  S.started = false; S.raceT = 0; S.revT = 0; S.lastLap = 1;
  S.resultsShown = false;
  S.introT = 0; S.got = 0; S.rewarded = demo; S.turbos = S.flips = 0; S.lapT = 0; S.laps = []; S.lastPos = -1; S.camG = S.lookG = undefined;
  S.mode = demo ? S.mode : 'race';
  if (!demo) {
    showScreen(null);
    $('hud').classList.remove('hidden');
    document.body.classList.add('racing');
    if (input.isTouch && !isFullscreen()) toggleFullscreen(true);
    $('touch').classList.toggle('hidden', !input.isTouch);
    if (input.isTouch) {
      input.resetTouch();
      const h = $('tc-hint');
      h.textContent = CONTROL_TIPS[input.mode];
      h.classList.add('show');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => h.classList.remove('show'), 5000);
    }
    $('results').classList.add('hidden');
    $('hud').classList.toggle('battle', isBattle());
    input.setAutoGas(!(isBattle() && S.battleGas === 'manual'));
    S.paused = false; S.resumeT = 0;
    $('pause-menu').classList.add('hidden');
    if (adv) S.adv = new Adventure(advLinks());
    $('hud').classList.toggle('adv', adv);
    audio.startMusic(adv ? landById(S.landId).music : isBattle() ? 'battle' : track.course.id === 'night' ? 'canyon' : track.theme.scenery);
    if (isTime()) setupTimeTrial();
    // إعادة الحلبة نفسها لا تحتاج إلى اللقطة الافتتاحية مرة أخرى
    const introKey = courseId + S.run.type + (S.run.st ? S.run.st.id : ''), sg = stageNow();
    if (!S.solo || S.lastIntro !== introKey) startIntro(); else if (!adv) showMsg(sg ? sg.name : track.course.name, 'lap');
    S.lastIntro = introKey; goalKey = ''; $('goal').classList.toggle('hidden', !sg); $('hud').classList.toggle('hasgoal', !!sg); advKey = '';
  }
}

// ما تحتاجه جولة المغامرات من اللعبة
function advLinks() {
  return {
    S, scene, camera, track, fx, audio, showMsg, toast, wallet: showWallet, hurt: (k, by) => onHitLocal(k, by, 'genie'), kill: eliminate, quiet: () => { audio.quiet(); input.resetTouch(); },
    speed: (v) => { KART_TUNE.speed = v; }, music: (m) => audio.startMusic(m),
    boxes: (on) => boxes.list.forEach((b) => { b.active = on; b.m.visible = on; b.t = on ? 0 : 1e9; }),
    clearShots: () => { for (const id of [...projs.list.keys()]) projs.remove(id, false); },
    addKart: (r) => { const k = new Kart(scene, { owned: true, ...r }); S.karts.set(k.id, k); addMarker(k); return k; },
    removeKart: (k) => { S.karts.delete(k.id); S.ais.delete(k.id); k.dispose(scene); },
  };
}

// ---------- اللقطة الافتتاحية ----------
function startIntro() {
  S.introT = INTRO;
  document.body.classList.add('intro-on');
  const c = track.course, el = $('intro'), cup = S.solo && S.run.type === 'cup' ? S.run : null;
  el.querySelector('span').textContent = c.icon;
  el.querySelector('b').textContent = c.name;
  const sg = stageNow();
  if (sg) { el.querySelector('b').textContent = `المرحلة ${AR(STAGES.indexOf(sg) + 1)}: ${sg.name}`; el.querySelector('small').textContent = `${GOALS[sg.goal].icon} ${GOALS[sg.goal].text(sg)}`; }
  else el.querySelector('small').textContent = (cup ? `${cup.cup.name} · السباق ${AR(cup.i + 1)} من ${AR(cup.cup.courses.length)}` : S.solo && S.run.type === 'time' ? 'ضد الوقت' : S.adv ? 'جولة المغامرات' : c.place) + (isBattle() ? '' : isKnock() ? ' · 🔥 إقصاء' : ` · ${AR(LAPS)} لفات`);
  $('intro-skip').classList.toggle('hidden', !S.solo);
}
function endIntro() { S.introT = 0; document.body.classList.remove('intro-on'); }
// في اللعب الفردي: أي ضغطة تتخطى اللقطة
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (S.solo && !S.demo && !S.paused && S.introT > 0 && S.introT < INTRO - 0.4) endIntro(); });

// ---------- ضد الوقت: سيارتك وحدها مع شبح أفضل محاولة ----------
const timeKey = (id, sp = S.gspeed) => id + '-' + sp;
const parOf = (id, sp = S.gspeed) => { const p = courseById(id).par * GSPEED.normal / (GSPEED[sp] || GSPEED.normal); return [p, p * 1.07, p * 1.18]; };
const medalOf = (t, id, sp) => { const i = parOf(id, sp).findIndex((p) => t <= p); return i < 0 ? '' : ['🥇', '🥈', '🥉'][i]; };
function setupTimeTrial() {
  boxes.list.forEach((b) => { b.active = false; b.m.visible = false; b.t = 1e9; });
  S.me.item = 'carpet'; S.me.itemCount = 3;
  hazards.on = false; hazards.update(0, 0); // ضد الوقت: الطريق خالٍ حتى تكون الأزمنة عادلة
  S.run.key = timeKey(track.course.id, S.cur.gspeed); S.run.rec = new GhostRec(); S.run.done = null;
  const g = loadGhost(S.run.key);
  if (!g) return;
  const k = new Kart(scene, { id: 'ghost', name: 'شبحك', char: g.char | 0, owned: true, bot: true, skin: cleanSkin(g.skin) });
  k.ghost = true; k.pos.copy(S.me.pos); k.heading = S.me.heading; k.syncMesh(0);
  S.ghost = { k, a: g.a };
}
function updateGhost(dt) {
  const g = S.ghost, p = ghostAt(g.a, S.raceT);
  if (!p) return;
  const k = g.k; k.speed = Math.hypot(p.x - k.pos.x, p.z - k.pos.z) / Math.max(dt, 1e-3);
  k.pos.set(p.x, 0, p.z); k.y = Math.max(0, p.y); k.heading = p.h; k.gy = track.ground(p.x, p.z); k.syncMesh(dt);
  k.mesh.visible = !p.end && S.me && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) > 7;
}

// ---------- السحب الهوائي: البقاء خلف منافس يشحن دفعة ----------
function updateDraft(k, dt) {
  if (k.finished || k.spinT > 0 || k.y > 0.5) { k.draftT = Math.min(0, k.draftT); return; }
  if (k.draftT < 0) { k.draftT = Math.min(0, k.draftT + dt); return; }
  const f = k.fwd;
  let on = false;
  if (k.speed > 20 * KART_TUNE.speed && k.boostT <= 0) for (const o of S.karts.values()) {
    if (o === k || o.out || o.spinT > 0) continue;
    const dx = o.pos.x - k.pos.x, dz = o.pos.z - k.pos.z, along = dx * f.x + dz * f.z;
    if (along > 3 && along < 21 && Math.abs(dx * f.z - dz * f.x) < 2.6 && Math.cos(o.heading - k.heading) > 0.86) { on = true; break; }
  }
  k.draftT = on ? k.draftT + dt : Math.max(0, k.draftT - dt * 1.6);
  if (on && k.draftT > 0.12) fx.wind(k.pos, f, Math.min(1, k.draftT));
  if (k.draftT >= 1.1) { k.boost(1.05); k.draftT = -1; if (k === S.me) { toast('سحب هوائي! 💨'); audio.play('draft'); } }
}

function updateCoins(k) {
  if (k.lost) { fx.spill(k.pos, k.lost); k.lost = 0; }
  const c = coins.take(k);
  if (!c) return;
  k.coins = Math.min(MAX_COINS, k.coins + 1);
  fx.coin(c);
  if (k === S.me) { S.got++; stat('coin'); audio.play('coin'); if (S.adv) { earn(1); showWallet(); } }
}

// مكافأة نهاية الجولة: دنانير المركز + ما جُمع من الطريق
function grant(place, extra = 0, label = '') {
  if (S.rewarded) return;
  S.rewarded = true;
  stat('play'); if (!S.solo) stat('online');
  if (place === 0 && S.karts.size > 1) stat(isBattle() ? 'bwin' : 'win');
  if (place >= 0 && place < 3 && !isBattle() && weather.seen) stat('rain');
  setTimeout(flush, 50);
  const sg = stageNow();
  if (sg) {
    S.run.stars = liveStars();
    extra += stageResult(sg, S.run.stars); label = 'جائزة المرحلة';
    showMsg(S.run.stars ? '⭐'.repeat(S.run.stars) : 'لم تتحقق المهمة', 'go');
    if (place >= 0) audio.play(S.run.stars ? 'win' : 'lose');
    if (S.run.stars && place > 2) fx.confetti(S.me.pos);
  }
  const base = (PRIZE[place] || 0) + extra, sum = base + S.got;
  earn(sum); showWallet();
  $('res-reward').innerHTML = `<i class="coin"></i> <b>+${AR(sum)}</b> <small>${label || 'جائزة المركز'} ${AR(base)}${S.got ? ` · من الطريق ${AR(S.got)}` : ''}</small>`;
}
// النجوم حسب ما وصلت إليه حتى الآن (تُعرض أثناء اللعب وتُحسم عند النهاية)
function liveStars() {
  const st = S.run.st, me = S.me, pos = ranking().indexOf(me);
  if (st.goal === 'place' || st.goal === 'lives') return Math.max(0, 3 - pos);
  if (st.goal === 'time') return parOf(track.course.id, S.cur.gspeed).filter((p) => (me.finished ? me.finishTime : S.raceT) <= p).length;
  if (st.goal === 'duel') { const lead = duelLead(); return lead > 0 ? reach([0, 40, 100], lead) : 0; }
  return reach(st.n, goalCount(st));
}
const goalCount = (st) => (st.goal === 'coins' ? S.got : st.goal === 'drift' ? S.turbos : st.goal === 'trick' ? S.flips : S.me.hits);
// كم متراً تسبق خصم النزال
function duelLead() {
  let o = null;
  for (const k of S.karts.values()) if (k !== S.me) o = k;
  return o ? (o.finished && !S.me.finished ? -1 : (Math.min(S.me.prog, LAPS * track.N) - Math.min(o.prog, LAPS * track.N)) / track.N * track.length) : 0;
}
let goalKey = '';
function updateGoal() {
  const st = stageNow();
  if (!st || S.me.finished && S.rewarded) return;
  const g = GOALS[st.goal], n = S.started ? liveStars() : 0;
  let txt = '';
  if (st.n) { const v = goalCount(st); txt = `${AR(v)}/${AR(st.n[Math.min(2, n)])}`; }
  else if (st.goal === 'time') txt = fmtTime(parOf(track.course.id, S.cur.gspeed)[Math.max(0, 3 - Math.max(1, n))]).slice(0, -3);
  else if (st.goal === 'duel') { const d = Math.round(duelLead()); txt = !S.started || S.raceT < 2 ? 'نزال' : `${d >= 0 ? '+' : '−'}${AR(Math.abs(d))}م`; }
  const key = txt + n;
  if (key === goalKey) return;
  const el = $('goal');
  // وميض عند كسب نجمة جديدة
  if (goalKey && st.n && n > +goalKey.slice(-1)) { toast('⭐ نجمة!'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  goalKey = key;
  el.innerHTML = `${g.icon} <b>${txt}</b> <span class="stars">${starRow(n)}</span>`;
}
function showWallet() { document.querySelectorAll('.wallet-n').forEach((e) => { e.textContent = AR(progress.wallet); }); }

function startDemo() {
  const roster = CHARS.map((c, i) => ({ id: 'demo' + i, name: c.name, char: i, bot: true }));
  const wasSolo = S.solo;
  S.solo = true;
  startRace(roster, true, S.courseId);
  S.solo = wasSolo;
}

function botRoster(humans, count) {
  const used = new Set(humans.map((h) => h.char));
  const free = CHARS.map((_, i) => i).filter((i) => !used.has(i));
  const out = [];
  for (let i = 0; i < count; i++) {
    const ch = free.length ? free.shift() : Math.floor(Math.random() * CHARS.length);
    out.push({ id: 'bot' + i, name: CHARS[ch].name, char: ch, bot: true });
  }
  return out;
}

function ranking() {
  if (isPoints() || isMon()) return [...S.karts.values()].sort((a, b) => (b.hits - a.hits) || (a.deaths - b.deaths));
  if (isBall() && MODE) return [...S.karts.values()].sort((a, b) => (MODE.score[b.team] - MODE.score[a.team]) || (b.caps - a.caps) || (b.hits - a.hits));
  if (isFlag()) {
    return [...S.karts.values()].sort((a, b) => (FLAG.score[b.team] - FLAG.score[a.team]) || (b.caps - a.caps) || (b.hits - a.hits));
  }
  if (isBattle()) {
    // المعركة: الباقون أولاً، ثم الأرواح، ثم عدد الإصابات، ثم من خرج متأخراً
    return [...S.karts.values()].sort((a, b) => (a.out - b.out) || (b.lives - a.lives) || (b.hits - a.hits) || (b.outTime - a.outTime));
  }
  return [...S.karts.values()].sort((a, b) => {
    if (a.out || b.out) return (a.out - b.out) || (b.outTime - a.outTime);
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });
}

const NOINPUT = { up: false, down: false, steer: 0, drift: false, driftPressed: false, fire: false, back: false };

function updateRace(dt) {
  const me = S.me;
  if (S.paused) {
    // اللعبة متوقفة: لا فيزياء ولا وقت. عند الاستئناف عدّ تنازلي قصير
    input.read();
    if (S.resumeT > 0) {
      const prev = Math.ceil(S.resumeT);
      S.resumeT -= dt;
      const c = Math.ceil(S.resumeT);
      if (c !== prev && c > 0) { showMsg(AR(c), 'count'); audio.play('beep'); }
      if (S.resumeT <= 0) { S.paused = false; S.bumpT = 0; showMsg('انطلق!', 'go'); audio.play('go'); }
    }
    return;
  }
  if (stage.mode) { input.read(); stage.update(dt); followSun(stage.p); return; }
  if (S.introT > 0) {
    input.read(); S.introT -= dt;
    stage.intro(track, Math.min(1, 1 - Math.max(0, S.introT) / INTRO)); followSun(stage.look);
    if (S.introT <= 0) endIntro();
    return;
  }
  if (S.adv) {
    if (!S.adv.arrived) S.adv.arrive(S.questId);
    const look = S.adv.scene(dt); // حوار أو مشهد: القيادة متوقفة
    if (look) { input.read(); followSun(look); return; }
  }
  let inp = me ? input.read() : NOINPUT;

  if (!S.started) {
    const prev = Math.ceil(S.countdown);
    S.countdown -= dt;
    const c = Math.ceil(S.countdown);
    if (!S.demo && c !== prev && c > 0 && c <= 3) { showMsg(AR(c), 'count'); audio.play('beep'); }
    // انطلاقة توربو: اضغط البنزين قبل الانطلاق بقليل
    if (me && inp.up) S.revT += dt; else S.revT = 0;
    if (S.countdown <= 0) {
      S.started = true;
      if (!S.demo && !S.adv) { showMsg('انطلق!', 'go'); audio.play('go'); }
      if (me && S.revT > 0 && S.revT < 0.9) { me.boost(1.3); audio.play('boost'); toast('انطلاقة مثالية! 🔥'); stat('start'); }
      if (!S.demo && !S.adv) audio.cheer(2.2);
      if (!S.demo && hazards.cfg && hazards.on) { const hz = hazards; setTimeout(() => { if (hz === hazards && hz.on && S.started && !S.demo && S.raceT < 8) toast(hz.cfg.tip, 2600); }, 1500); }
    }
    inp = NOINPUT;
  } else {
    S.raceT += dt;
    if (S.run.rec && me && !me.finished) S.run.rec.add(dt, me);
    if (S.ghost) updateGhost(dt);
    weather.update(S.raceT, dt, S.quality === 'low', weatherSay); KART_TUNE.grip = weather.grip;
  }
  if (input.emote >= 0) { emote(input.emote); input.emote = -1; }

  hazards.update(S.raceT, dt); if (me || arrFocus()) hazards.focus((me || arrFocus()).pos);
  let leaderProg = -Infinity;
  for (const k of S.karts.values()) leaderProg = Math.max(leaderProg, k.prog);
  const rank = ranking();

  for (const k of S.karts.values()) {
    if (k.out) continue;
    if (k.owned) {
      let ki;
      if (k !== me || k.finished || S.autopilot) {
        let ai = S.ais.get(k.id);
        if (!ai) { ai = new Bot(k, 0.9); ai.isFriend = (o) => sameTeam(k, o); S.ais.set(k.id, ai); }
        if (isFlag()) {
          ai.goal = flagGoal(k);
          const c = FLAG && FLAG.carrier && S.karts.get(FLAG.carrier);
          ai.chase = c && !sameTeam(c, k) && c !== k ? c : null;
        } else if (MODE) ai.goal = MODE.botGoal(k, track);
        ki = S.started ? ai.think(dt, track, S.karts, leaderProg, boxes) : NOINPUT;
      } else ki = S.assist && S.started && !isBattle() ? assistSteer(k, inp) : inp;
      const ev = k.update(dt, ki, track, fx);
      if (k === me) onMyEvents(ev);
      if (S.started) { powers.drive(k, ev, dt); if (k === me && inp.power) { if (!powers.use(k) && powers.on && k.pow < 1 && k.spinT <= 0 && !k.finished) toast(k.ghoul ? 'أنت الوحش الآن: امسكهم! 👹' : `اشحن قدرتك بالانجراف والإصابات (${AR(Math.round(k.pow * 100))}٪)`); } else if (k !== me) powers.bot(k, dt); }
      if (ev.crash && k === me) fx.scrap(k.pos, k.color, 3);
      handleItems(k, ki, rank, dt);
      if (!isBattle()) checkLap(k);
      if (!k.bot && !S.demo) { updateCoins(k); if (!isBattle()) updateDraft(k, dt); }
    } else k.updateRemote(dt, fx);
  }
  if (isFlag()) updateFlag(dt);
  if (MODE) MODE.update(dt);
  powers.update(dt);
  if (track.cut && track.cut.ok) updateCut(dt, me);
  if (isBattle() && S.started && !S.adv) checkBattleEnd(dt, rank);
  if (isKnock() && S.started && !S.demo) updateKnock();

  // تصادم السيارات
  const arr = [...S.karts.values()];
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i], b = arr[j];
      if (a.out || b.out) continue;
      let dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
      const sa = a.sizeVis, sb = b.sizeVis, min = 2.55 + (sa + sb - 2) * 1.3, far = 5.84 * Math.max(sa, sb);
      if (d2 > far * far || d2 < 1e-4) continue;
      // من يحلّق على بساطه يمر فوق الجميع
      if (a.flyVis > 1.5 || b.flyVis > 1.5) continue;
      // كل سيارة ثلاث دوائر على طولها: لا تتداخل مقدمة سيارة مع مؤخرة أخرى
      { const X = dx, Z = dz, ax = Math.sin(a.heading), az = Math.cos(a.heading), bx = Math.sin(b.heading), bz = Math.cos(b.heading);
        for (let p = -1.75; p < 2; p += 1.75) for (let q = -1.75; q < 2; q += 1.75) { const x = X + bx * q * sb - ax * p * sa, z = Z + bz * q * sb - az * p * sa, e = x * x + z * z; if (e < d2 && e > 1e-4) { d2 = e; dx = x; dz = z; } } }
      if (d2 > min * min) continue;
      const d = Math.sqrt(d2), push = min - d, nx = dx / d, nz = dz / d;
      const wa = a.owned ? (b.owned ? 0.5 : 1) : 0, wb = b.owned ? (a.owned ? 0.5 : 1) : 0;
      a.pos.x -= nx * push * wa; a.pos.z -= nz * push * wa;
      b.pos.x += nx * push * wb; b.pos.z += nz * push * wb;
      // صوت الاحتكاك واهتزاز بسيط حسب قوة الصدمة
      if ((a === me || b === me) && !(S.bumpT > S.raceT)) {
        const hitV = Math.abs((a.fwd.x * a.speed - b.fwd.x * b.speed) * nx + (a.fwd.z * a.speed - b.fwd.z * b.speed) * nz);
        if (hitV > 3) { S.bumpT = S.raceT + 0.4; audio.play('bump', 0, Math.min(1, hitV / 16)); S.camShake = Math.max(S.camShake || 0, Math.min(0.3, hitV * 0.018)); fx.spark(a.pos.clone().lerp(b.pos, 0.5).setY(0.7), 0xffd9a0); }
      }
      // المارد يطيح بمن يلمسه
      if (sameTeam(a, b)) continue;
      ram(a, b); ram(b, a);
    }
  }

  if (S.started && hazards.cfg && hazards.on) for (const k of S.karts.values()) if (k.owned && !k.finished && !k.out) hazardHit(k);
  projs.update(dt, S.karts);
  // الإصابات تُحسب على السيارات التي نملكها فقط
  for (const k of S.karts.values()) {
    if (!k.owned) continue;
    const p = projs.collide(k);
    if (!p) continue;
    if (p.type === 'wave') {
      // الموجة تكمل طريقها وتجرف غيرك، وتدفعك معها
      (p.done = p.done || new Set()).add(k.id);
      if (k.safe) continue;
      if (k.hit('wave')) { k.px += Math.sin(p.h) * 46; k.pz += Math.cos(p.h) * 46; onHitLocal(k, p.owner, 'wave'); rsend({ t: 'ev', k: 'hit', v: k.id, by: p.owner, real: true, w: 'wave' }); } else if (k === me) audio.play('shield');
      continue;
    }
    if (k.amuletT > 0 && p.owner !== k.id) {
      // العين الزرقاء: تردّ الضربة صاروخاً على من أطلقها
      if (!(k.powT > 0 && k.char === 7)) k.amuletT = 0; // مرآة ياسمين تبقى حتى تنتهي مدتها
      projs.remove(p.id, true);
      rsend({ t: 'ev', k: 'hit', pid: p.id, v: k.id, by: p.owner, real: false });
      const att = S.karts.get(p.owner);
      if (att && !att.out && att !== k) spawnProj({ type: 'missile', owner: k.id, x: k.pos.x, z: k.pos.z, h: Math.atan2(att.pos.x - k.pos.x, att.pos.z - k.pos.z), target: att.id });
      if (k === me) { showMsg('🧿 ارتدّت الضربة!', 'item'); audio.play('shield'); }
      continue;
    }
    const real = k.hit(p.type);
    projs.remove(p.id, true);
    rsend({ t: 'ev', k: 'hit', pid: p.id, v: k.id, by: p.owner, real, w: p.type });
    if (real) onHitLocal(k, p.owner, p.type); else if (k === me) audio.play('shield');
    soundAt(p.pos, 'boom');
  }

  if (S.adv && S.started) S.adv.update(dt);

  // الإرسال للشبكة
  if (!S.solo && !S.demo) {
    S.sendT -= dt;
    if (S.sendT <= 0) {
      S.sendT = 1 / 15;
      const list = [];
      for (const k of S.karts.values()) {
        if (!k.owned) continue;
        list.push([k.id, +k.pos.x.toFixed(2), +k.y.toFixed(2), +k.pos.z.toFixed(2), +k.heading.toFixed(3), +k.speed.toFixed(1), k.flagsNow, k.prog, k.lives, k.hits, k.orbit]);
      }
      net.send({ t: 's', k: list });
    }
  }

  if (S.demo) demoCam(dt, rank);
  else if (me && me.out) chaseCam(rank.find((k) => !k.out) || me, dt); // مشاهدة بعد الخروج
  else chaseCam(me, dt);
  if (!S.demo) updateHUD(rank, dt);
  if (me && !S.demo) driveSound(me, inp, dt);
  // أسماء السيارات القريبة جداً تُخفى حتى لا تغطي الشاشة
  // والسيارات الملاصقة للكاميرا تُخفى حتى لا تحجب الرؤية
  for (const k of S.karts.values()) {
    const d = Math.hypot(k.pos.x - camera.position.x, k.pos.z - camera.position.z);
    k.setFar(k !== me && d > (k.far ? 46 : 52));
    if (!k.openTop) k.seat.visible = d < 34; // السائق خلف الزجاج المظلل لا يُرى من بعيد
    if (k.label) k.label.visible = d > 16;
    if (k.marker && k.ghoul !== k.ghoulMark) { k.ghoulMark = k.ghoul; k.marker.material.color.set(k.ghoul ? 0x55ff66 : 0xffffff); k.marker.scale.setScalar(k.ghoul ? 0.085 : 0.055); }
    if (k.marker) k.marker.visible = k.cloakT <= 0; // عباءة الإخفاء تخفي العلامة أيضاً
    // سيارة بين الكاميرا وسيارتك تُخفى حتى لا تحجب الرؤية
    const behindMe = me && k !== me && ((k.pos.x - me.pos.x) * Math.sin(me.heading) + (k.pos.z - me.pos.z) * Math.cos(me.heading)) < -1;
    k.mesh.visible = !k.out && (k === me || S.demo || d > (behindMe ? 9 : 6)) && !(k.invT > 0 && Math.floor(performance.now() / 90) % 2);
    if (!k.mesh.visible) k.shadow.visible = false;
  }
  // اهتزاز خفيف عند انفجار قريب
  if (fx.boom) {
    if (me && !S.demo) { const d = Math.hypot(fx.boom.x - me.pos.x, fx.boom.z - me.pos.z); if (d < 34) S.camShake = Math.max(S.camShake || 0, 0.45 * (1 - d / 34)); }
    fx.boom = null;
  }
  if (me && me.stormT > 0) fx.storm(camera.position);
  followSun(camLook);
}

// مساعدة التوجيه: تبقي السيارة على الطريق وتلتف معها في المنعطفات حين لا يلمس اللاعب المقود،
// وتصحح قليلاً حين يوجّه بنفسه. لا تتدخل أثناء الانجراف أو إذا كانت السيارة معاكسة للاتجاه
function assistSteer(k, inp) {
  if (k.drifting || k.spinT > 0 || k.speed < 4) return inp;
  if (k.cutJ >= 0) {
    // في الممر السري: مساعدة خفيفة نحو وسطه، وتفادي الصخور عليك
    const p = track.cut.p[Math.min(track.cut.n, k.cutJ + 6)]; let e = Math.atan2(p.x - k.pos.x, p.z - k.pos.z) - k.heading; e = Math.atan2(Math.sin(e), Math.cos(e));
    if (Math.abs(e) > 1.3) return inp;
    return { ...inp, steer: Math.abs(inp.steer) < 0.15 ? Math.max(-0.8, Math.min(0.8, e * 2)) : inp.steer };
  }
  const n = track.nearest(k.pos, k.idx);
  const look = 8 + Math.floor(Math.max(0, k.speed) / 6);
  const i = (n.i + look) % track.N;
  const p = track.points[i], r = track.rights[i];
  const lane = Math.max(-7, Math.min(7, n.lat * 0.8));
  let e = Math.atan2(p.x + r.x * lane - k.pos.x, p.z + r.z * lane - k.pos.z) - k.heading;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  if (Math.abs(e) > 1.3) return inp;
  const a = Math.max(-0.85, Math.min(0.85, e * 2.2));
  const steer = Math.abs(inp.steer) < 0.15 ? a : Math.max(-1, Math.min(1, inp.steer + a * 0.3));
  return { ...inp, steer };
}

// حالة الصوت كل إطار: محركك، وإطاراتك، وأقرب منافس، والجمهور
const rivalD = { d: 0 };
function driveSound(me, inp, dt) {
  const top = MAX_SPEED * (KART_TUNE.speed || 1);
  let r = null, rd = 38;
  for (const k of S.karts.values()) { if (k === me || k.out) continue; const d = Math.hypot(k.pos.x - me.pos.x, k.pos.z - me.pos.z); if (d < rd) { rd = d; r = k; } }
  let rival = null;
  if (r) {
    const same = rivalD.id === r.id, close = same ? (rivalD.d - rd) / Math.max(dt, 1e-3) : 0;
    rivalD.c = same ? rivalD.c + (close - rivalD.c) * 0.1 : 0; rivalD.d = rd; rivalD.id = r.id;
    const cx = camLook.x - camera.position.x, cz = camLook.z - camera.position.z, cl = Math.hypot(cx, cz) || 1;
    rival = { d: rd, s: Math.abs(r.speed) / top, close: rivalD.c, pan: ((r.pos.x - me.pos.x) * -cz + (r.pos.z - me.pos.z) * cx) / cl / 14 };
  }
  let crowd = 0;
  if (!isBattle()) { const q = Math.min(me.idx, track.N - me.idx); crowd = Math.max(0, 1 - q / 55); }
  audio.drive({ dt, on: true, s: me.speed / top, boost: me.boostT > 0, air: me.y > 0.4, rev: !S.started && inp.up, skid: me.y < 0.2 && (me.drifting || me.spinT > 0) ? 1 : 0, sand: me.offroad && me.y < 0.2, draft: Math.max(0, me.draftT), rival, crowd, rain: weather.name === 'rain' ? weather.k : 0, gale: weather.name !== 'rain' ? weather.k : 0 });
}

// من يطيح بغيره عند اللمس: المارد، والوحش، وبعض القدرات
function ram(a, b) {
  if (!a.ram || !b.owned || b.safe || b.spinT > 0 || (b.ram && !b.ghoul)) return;
  const w = a.ghoul ? 'ghoul' : 'genie';
  if (b.hit(w)) { onHitLocal(b, a.id, w); rsend({ t: 'ev', k: 'hit', v: b.id, by: a.id, real: true, w }); }
}
// الممر السري: كسر الباب، وتسجيل اكتشافه أول مرة
function updateCut(dt, me) {
  track.cut.update(dt, S.karts.values(), (p, k) => {
    fx.scrap(p, 0x8a5a2a, 14); fx.land(k.pos); soundAt(p, 'bump'); soundAt(p, 'wall');
    if (k === me) S.camShake = 0.25;
  });
  if (!me || S.demo || me.cutJ < 0 || me.finished) return;
  const id = track.course.id;
  if (!progress.cuts.includes(id)) { progress.cuts.push(id); earn(30); showWallet(); stat('secret'); buildMinimap(); showMsg('🗝️ ممر سري!', 'item'); toast('اكتشفت ممراً سرياً! +٣٠ ديناراً', 2600); audio.play('genie'); }
}
function weatherSay(text, kind) {
  if (S.demo || !S.me) return;
  if (kind === 'bolt') { setTimeout(() => audio.noiseHit(2.4, 420, 0.42), 500); return; }
  toast(text, 2600); if (kind) audio.play('storm');
}
const arrFocus = () => S.karts.values().next().value;
// سيارة لمست خطراً على الطريق (جمل، صخرة، نافورة…)
function hazardHit(k) {
  if (k.hzT > S.raceT || k.spinT > 0 || k.invT > 0) return;
  const o = hazards.touch(k), c = hazards.cfg, mine = k === S.me;
  if (!o) return;
  if (c.kind === 'jet') {
    // النافورة ترفعك: فرصة لحيلة في الهواء
    if (k.y > 1) return;
    k.hzT = S.raceT + 1.2; k.y = Math.max(k.y, 0.05); k.vy = 13; k.bigAir = true;
    if (mine) { audio.play('boost'); toast(c.hit); S.camShake = 0.15; }
    return;
  }
  if (c.steal) {
    k.hzT = S.raceT + 2.5; if (k.genieT > 0 || k.shieldT > 0) return;
    k.lost = Math.min(4, k.coins); k.coins -= k.lost; k.speed *= 0.62;
    if (mine) { audio.play('hit'); toast(c.hit); S.camShake = 0.25; }
    return;
  }
  k.hzT = S.raceT + 2.6;
  if (!k.hit('oil')) { if (mine) audio.play('shield'); return; }
  k.speed *= 0.45;
  if (mine) { audio.play('hit'); audio.play('bump'); S.camShake = 0.45; toast(c.hit); }
}

function onMyEvents(ev) {
  if (ev.land) { audio.play('land'); fx.land(S.me.pos); S.camShake = Math.max(S.camShake || 0, Math.min(0.22, ev.land * 0.16)); }
  if (ev.trickStart) { audio.play('trick'); S.me.cheer = 0.5; S.tricks = (S.tricks || 0) + 1; if (S.tricks === 1) localStorageSet('rimal-tricks', '1'); }
  if (ev.trick) { S.flips++; stat('trick'); toast('حركة رائعة! ✨'); audio.play('boost'); }
  if (S.me.bigAir && !S.airHint && !S.tricks && localStorageGet('rimal-tricks') !== '1') { S.airHint = true; toast(input.isTouch ? 'اضغط «انجراف» وأنت في الهواء!' : 'اضغط المسافة وأنت في الهواء!'); }
  if (ev.hop) audio.play('hop');
  if (ev.jump) { audio.play('boost'); S.camShake = 0.1; }
  if (ev.driftLvl) audio.play('lvl');
  if (ev.driftBoost) { S.turbos++; stat('drift'); }
  if (ev.driftBoost || ev.pad) { audio.play('boost'); S.camShake = 0.15; }
  if (ev.wall && S.adv) S.adv.wall();
  if (ev.wall && !(S.wallT > S.raceT)) { S.wallT = S.raceT + 0.5; if (Math.abs(S.me.speed) > 12) { audio.play('wall'); S.camShake = Math.max(S.camShake || 0, 0.12); } }
}

// أثر كل إصابة على من أطلقها: يشحن قدرته ويُحسب في إنجازاته
function credit(att, v, w) {
  if (v && v.owned) powers.gain(v, 0.08);
  if (!att || !v || att === v) return;
  powers.gain(att, 0.25);
  if (att === S.me) { stat('hit'); if (w === 'missile') stat('falcon'); }
  else if (v === S.me && att.bot && att.owned && !S.adv && Math.random() < 0.3 && emotes.show(att, Math.random() < 0.5 ? 1 : 2)) rsend({ t: 'ev', k: 'emo', id: att.id, i: 1 });
}
// إصابة حقيقية لسيارة نملكها. by = من أصابها
function onHitLocal(k, by, w) {
  if (k === S.me) { audio.play('hit'); S.camShake = 0.5; }
  fx.scrap(k.pos, k.color, 6);
  credit(S.karts.get(by), k, w);
  if (S.adv) { if (by === S.me.id && k !== S.me) onMyScore(k); S.adv.onHit(k, by); return; }
  if (isBattle()) feedHit(by, k.id, w);
  if (isPoints()) {
    // نمط النقاط: من يصيب يكسب نقطة، والمصاب يدور ثم يكمل مع حماية قصيرة
    const att = S.karts.get(by);
    if (att && att.owned && att !== k) att.hits++;
    if (att === S.me && att !== k) onMyScore(k);
    k.deaths++;
    k.invT = 2.2;
    if (k === S.me) showMsg(`أصابك ${att ? att.name : '؟'}!`, 'hit');
    return;
  }
  if (isBall()) { k.invT = 1.4; const att = S.karts.get(by); if (att && att.owned && att !== k) att.hits++; if (k === S.me) showMsg('آخ!', 'hit'); else if (att === S.me) audio.play('pickup'); return; }
  if (isMon()) {
    const att = S.karts.get(by); MODE.score(att, k, !!att && att.owned);
    if (!k.ghoul) k.invT = 3;
    if (att === S.me && att !== k) onMyScore(k); else if (k === S.me && !k.ghoul) showMsg(att && att.ghoul ? 'أمسكك الوحش! 👹' : 'آخ!', 'hit');
    return;
  }
  if (isFlag()) {
    // اخطف الراية: لا أرواح، لكن من يُصاب تسقط منه الراية
    if (isAuth() && FLAG && FLAG.carrier === k.id) dropFlag(k);
    if (k === S.me) showMsg('آخ!', 'hit');
    const att = S.karts.get(by);
    if (att && att.owned && att !== k) att.hits++;
    return;
  }
  if (!isBattle()) { if (k === S.me) showMsg('آخ!', 'hit'); return; }
  const att = S.karts.get(by);
  if (att && att.owned && att !== k) att.hits++;
  if (att === S.me && att !== k) onMyScore(k);
  k.lives = Math.max(0, k.lives - 1);
  k.invT = 2.2; // حماية قصيرة حتى لا تُفقد كل الأرواح بصواريخ متتالية
  if (k === S.me && k.lives > 0) showMsg(k.lives === 1 ? 'آخر روح!' : `بقي ${AR(k.lives)} ❤️`, 'hit');
  if (k.lives <= 0) eliminate(k);
}

function eliminate(k) {
  if (k.out) return;
  k.out = true;
  k.outTime = S.raceT;
  k.item = null; k.rolling = 0;
  fx.explode(k.pos.clone().setY(1), 0xff5a1a);
  rsend({ t: 'ev', k: 'out', id: k.id, time: k.outTime });
  if (k === S.me) {
    audio.play('boom');
    if (S.solo) {
      // لا داعي للمشاهدة في اللعب الفردي: تنتهي المعركة وتظهر النتائج
      S.ended = true;
      const pos = ranking().indexOf(k); grant(pos);
      showMsg(isKnock() ? `خرجت في المركز ${ORD[pos]}` : 'خسرت! انتهت المعركة', 'hit');
      S.resultsT = 2;
    } else showMsg(isKnock() ? 'خرجت من السباق! 🔥' : 'خرجت من المعركة!', 'hit');
  }
  else soundAt(k.pos, 'boom');
}

// الإقصاء: المضيف وحده يقرر من يخرج، والبقية تصلهم الرسالة
function updateKnock() {
  if (S.ended) return;
  const alive = ranking().filter((k) => !k.out), left = S.koNext - S.raceT, me = S.me, last = alive[alive.length - 1];
  if (alive.length > 1 && left <= 0 && isAuth()) { knockedOut(last, alive.length - 1); eliminate(last); alive.pop(); S.koNext = S.raceT + koGap(alive); } // لا نُطيل المشاهدة إن لم يبقَ إلا الآليون
  else if (me && last === me && left < 5.9 && Math.ceil(left) !== S.koBeep && left > 0) { S.koBeep = Math.ceil(left); audio.play('beep'); if (S.koBeep === 5) toast('أنت الأخير! تجاوز أحداً قبل انتهاء الوقت 🔥', 2200); }
  if (alive.length > 1 || S.ended) return;
  S.ended = true; S.resultsT = 2.5;
  const win = alive[0]; if (win === me) { showMsg('بقيت وحدك! فزت 🏆', 'go'); if (!stageNow()) audio.play('win'); fx.confetti(me.pos); me.cheer = 60; stat('knock'); } else if (win) showMsg(`الفائز: ${win.name}`, 'go');
  if (me) grant(ranking().indexOf(me));
}
function knockedOut(k, left) {
  if (k !== S.me) toast(left > 1 ? `🔥 خرج ${k.name}! بقي ${AR(left)}` : `🔥 خرج ${k.name}!`, 2000);
  if (left === 2) { audio.finalLap(); if (S.me && !S.me.out && k !== S.me) showMsg('المواجهة الأخيرة!', 'lap'); }
}

function checkBattleEnd(dt, rank) {
  if (S.ended) return;
  if (S.battleT > 0) S.battleT -= dt;
  let over = S.battleT <= 0;
  if (isMon()) over = MODE.over;
  else if (isBall()) {
    const [a, b] = MODE.score;
    if (!isAuth()) over = MODE.over;
    else if (a >= GOALS_TO_WIN || b >= GOALS_TO_WIN || (MODE.gold && a !== b)) over = true;
    else if (over && a === b && !MODE.gold) { MODE.gold = true; S.battleT = 60; over = false; }
    if (MODE.gold && !MODE.goldSaid) { MODE.goldSaid = true; if (S.me && !S.demo) { showMsg('الهدف الذهبي! ⚽', 'go'); audio.play('lap'); } }
    if (MODE.wait > 1.1) return; // دع الهدف الأخير يُحتفل به
    if (over && isAuth()) { MODE.over = true; MODE.send(); }
  } else if (isPoints()) {
    if (S.cur.teams) { const sc = teamScores(); over = over || sc[0] >= TEAM_POINTS_TO_WIN || sc[1] >= TEAM_POINTS_TO_WIN; }
    else over = over || rank.some((k) => k.hits >= POINTS_TO_WIN);
  } else if (isFlag()) over = over || FLAG.score[0] >= CAPS_TO_WIN || FLAG.score[1] >= CAPS_TO_WIN;
  else if (S.cur.teams) {
    // فرق بالأرواح: تنتهي حين لا يبقى أحد من أحد الفريقين
    const aliveT = [0, 1].map((t) => rank.some((k) => !k.out && k.team === t));
    over = over || !aliveT[0] || !aliveT[1];
  } else {
    const alive = rank.filter((k) => !k.out);
    over = over || (rank.length > 1 && alive.length <= 1);
  }
  if (!over) return;
  S.ended = true;
  if (!S.me) return;
  if (S.cur.teams) {
    const w = winningTeam();
    const mine = S.me.team;
    showMsg(w < 0 ? 'تعادل!' : w === mine ? `فاز فريقك ${TEAMS[w].name}! 🏆` : `فاز فريق ${TEAMS[w].name}`, 'go');
  } else {
    const win = ranking()[0];
    showMsg(win === S.me ? 'فزت بالمعركة! 🏆' : `الفائز: ${win.name}`, 'go');
  }
  const won = S.cur.teams ? winningTeam() === S.me.team : ranking()[0] === S.me;
  if (!stageNow()) audio.play(won ? 'win' : 'lose');
  if (won) { fx.confetti(S.me.pos); S.me.cheer = 60; }
  grant(S.cur.teams ? (won ? 0 : 3) : ranking().indexOf(S.me));
  S.resultsT = 2.5;
}

// علامة القفل فوق الهدف: حلقة حمراء بأربعة أطراف
const lockMark = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#ff3b3b'; g.lineWidth = 9;
  g.beginPath(); g.arc(64, 64, 40, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26); g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }));
  m.renderOrder = 20; m.visible = false;
  scene.add(m);
  return m;
})();

// علامة فوق كل خصم في المعركة: مثلث ملوّن يبقى بنفس الحجم على الشاشة مهما ابتعد
const markerTex = new Map();
function addMarker(k) {
  const col = S.cur.teams && k.team >= 0 ? TEAMS[k.team].css : '#' + new THREE.Color(k.color).getHexString();
  if (!markerTex.has(col)) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.beginPath(); g.moveTo(8, 10); g.lineTo(56, 10); g.lineTo(32, 54); g.closePath();
    g.fillStyle = col; g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    markerTex.set(col, t);
  }
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex.get(col), depthTest: false, sizeAttenuation: false, transparent: true }));
  m.scale.set(0.055, 0.055, 1);
  m.position.y = 4.6;
  m.renderOrder = 15;
  k.mesh.add(m);
  k.marker = m;
}

// ---------- حماس المعركة ----------
const WICON = { missile: '🦅', jar: '🏺', oil: '🛢️', dagger: '🗡️', meteor: '☄️', fake: '🎁', genie: '🧞', locust: '🦗', wave: '🌊', shout: '📣', ghoul: '👹' };
function feedHit(by, vid, w) {
  const a = S.karts.get(by), v = S.karts.get(vid);
  if (!v || !a || a === v) return;
  const el = document.createElement('div');
  const tc = (k) => (S.cur.teams && k.team >= 0 ? ` style="color:${TEAMS[k.team].css}"` : '');
  el.className = 'feed-row' + (a === S.me ? ' mine' : v === S.me ? ' hurt' : '');
  el.innerHTML = `<b${tc(a)}>${esc(a.name)}</b> ${WICON[w] || '💥'} <b${tc(v)}>${esc(v.name)}</b>`;
  const feed = $('feed');
  feed.prepend(el);
  while (feed.children.length > 5) feed.lastChild.remove();
  setTimeout(() => el.classList.add('gone'), 3500);
  setTimeout(() => el.remove(), 4000);
}
// عندما تصيب أنت أحداً: لحظة بطيئة قصيرة، اهتزاز، ونقطة كبيرة، وسلسلة إصابات متتالية
let comboN = 0, comboT = 0;
function onMyScore(victim) {
  const now = performance.now();
  comboN = now - comboT < 4000 ? comboN + 1 : 1;
  comboT = now;
  const msgs = ['', `+${AR(isMon() && S.me.ghoul ? 2 : 1)} ${isMon() && S.me.ghoul ? '👹 أمسكت' : '🎯 أصبت'} ${victim.name}!`, 'ضربة مزدوجة! ⚡', 'ثلاثية! 🔥', 'لا يُوقَف! 👑'];
  showMsg(msgs[Math.min(comboN, 4)], comboN > 1 ? 'go' : 'item');
  audio.play(comboN > 1 ? 'lap' : 'pickup');
  S.slowT = 0.18; S.camShake = 0.25; S.me.cheer = 0.9;
  if (navigator.vibrate) try { navigator.vibrate(comboN > 1 ? [40, 30, 60] : 35); } catch (e) { /* غير مدعوم */ }
}

// نقاط الفريقين حسب نوع اللعب
const RACE_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
function teamScores() {
  const sc = [0, 0];
  if (isFlag()) return [...FLAG.score];
  if (isBall()) return MODE ? [...MODE.score] : sc;
  const rank = ranking();
  if (isPoints()) { for (const k of rank) if (k.team >= 0) sc[k.team] += k.hits; return sc; }
  if (isBattle()) {
    for (const k of rank) if (k.team >= 0 && !k.out) sc[k.team] += 100 + k.lives * 10 + k.hits;
    return sc;
  }
  rank.forEach((k, i) => { if (k.team >= 0) sc[k.team] += RACE_POINTS[i] || 0; });
  return sc;
}
function winningTeam() {
  const [a, b] = teamScores();
  return a === b ? -1 : a > b ? 0 : 1;
}

// ---------- اخطف الراية ----------
let FLAG = null;
function flagMesh() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.3 }));
  pole.position.y = 3; g.add(pole);
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(3.2, -0.9); shape.lineTo(0, -1.8); shape.closePath();
  const cloth = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf2c14e).multiplyScalar(1.6), side: THREE.DoubleSide }));
  cloth.position.set(0.1, 5.9, 0); g.add(cloth);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  star.position.y = 6.3; g.add(star);
  return g;
}
function baseMesh(t) {
  const g = new THREE.Group();
  const col = new THREE.Color(TEAMS[t].color);
  const ring = new THREE.Mesh(new THREE.RingGeometry(9, 12, 48), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.5), side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.1; g.add(ring);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, depthWrite: false }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.08; g.add(fill);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 60, 32, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 30; g.add(beam);
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 4, 8), new THREE.MeshLambertMaterial({ color: col }));
    p.position.set(Math.cos(a) * 12, 2, Math.sin(a) * 12); g.add(p);
  }
  return g;
}

function setupFlag() {
  const spots = track.flagSpots();
  FLAG = { home: spots.flag, x: spots.flag.x, z: spots.flag.z, carrier: null, score: [0, 0], bases: spots.bases, cool: 0, sendT: 0, group: new THREE.Group() };
  FLAG.mesh = flagMesh();
  FLAG.group.add(FLAG.mesh);
  spots.bases.forEach((b, t) => { const m = baseMesh(t); m.position.set(b.x, 0, b.z); FLAG.group.add(m); });
  scene.add(FLAG.group);
  // كل فريق يبدأ قرب قاعدته متجهاً نحو الراية
  const counts = [0, 0];
  for (const k of S.karts.values()) {
    if (k.team < 0) continue;
    const b = spots.bases[k.team], n = counts[k.team]++;
    const a = n * 1.3 + (k.team ? Math.PI : 0);
    const p = track.freeNear(b.x + Math.cos(a) * 16, b.z + Math.sin(a) * 16, 4);
    k.pos.set(p.x, 0, p.z);
    k.heading = Math.atan2(FLAG.x - p.x, FLAG.z - p.z);
    if (k.target) Object.assign(k.target, { x: p.x, z: p.z, h: k.heading });
    k.syncMesh(0);
  }
}

function flagSend() {
  rsend({ t: 'flag', c: FLAG.carrier, x: +FLAG.x.toFixed(1), z: +FLAG.z.toFixed(1), s: FLAG.score });
}

function dropFlag(k) {
  if (!FLAG || FLAG.carrier !== k.id) return;
  FLAG.carrier = null;
  FLAG.x = k.pos.x; FLAG.z = k.pos.z;
  FLAG.cool = 1.2;
  if (k === S.me) showMsg('سقطت منك الراية!', 'hit');
  flagSend();
}

function updateFlag(dt) {
  const c = FLAG.carrier && S.karts.get(FLAG.carrier);
  // رسم الراية: فوق حاملها أو على الأرض
  if (c) { FLAG.x = c.pos.x; FLAG.z = c.pos.z; FLAG.mesh.position.set(c.pos.x, c.y + 2.2, c.pos.z); FLAG.mesh.rotation.y = c.heading + Math.PI / 2; }
  else { FLAG.mesh.position.set(FLAG.x, 0, FLAG.z); FLAG.mesh.rotation.y += dt * 1.5; }
  // حامل الراية أبطأ ولا يستفيد من منصّات التسارع كثيراً، حتى يستطيع الخصوم اللحاق به
  for (const k of S.karts.values()) { k.slowMul = k.id === FLAG.carrier ? 0.8 : 1; if (k.id === FLAG.carrier) k.boostT = Math.min(k.boostT, 0.4); }
  if (!isAuth() || !S.started || S.ended) return;
  FLAG.cool -= dt;
  FLAG.sendT -= dt;
  if (c) {
    if (c.out) { dropFlag(c); return; }
    const b = FLAG.bases[c.team];
    if (Math.hypot(c.pos.x - b.x, c.pos.z - b.z) < 11) {
      // إيصال الراية للقاعدة
      FLAG.score[c.team]++;
      c.caps++;
      FLAG.carrier = null;
      FLAG.x = FLAG.home.x; FLAG.z = FLAG.home.z; FLAG.cool = 3;
      onScore(c.team, c.name);
      flagSend();
    }
  } else if (FLAG.cool <= 0) {
    for (const k of S.karts.values()) {
      if (k.out || k.spinT > 0) continue;
      if (Math.hypot(k.pos.x - FLAG.x, k.pos.z - FLAG.z) < 4.5) { FLAG.carrier = k.id; onTake(k); flagSend(); break; }
    }
  }
  if (FLAG.sendT <= 0) { FLAG.sendT = 1; flagSend(); }
}

function onTake(k) {
  if (!S.me) return;
  if (k === S.me) { showMsg('معك الراية! أوصلها لقاعدتك 🚩', 'item'); audio.play('pickup'); }
  else if (sameTeam(k, S.me)) showMsg(`${k.name} أخذ الراية!`, 'item');
  else showMsg(`${k.name} خطف الراية! طارده`, 'hit');
}
function onScore(team, who) {
  if (!S.me) return;
  showMsg(team === S.me.team ? `🚩 سجّل فريقك! (${who})` : `🚩 سجّل فريق ${TEAMS[team].name}`, team === S.me.team ? 'go' : 'hit');
  audio.play(team === S.me.team ? 'lap' : 'hit');
}

// هدف الآلي في اخطف الراية
function flagGoal(k) {
  if (!FLAG) return null;
  if (FLAG.carrier === k.id) return FLAG.bases[k.team];
  if (!FLAG.carrier) return { x: FLAG.x, z: FLAG.z };
  const c = S.karts.get(FLAG.carrier);
  if (c && !sameTeam(c, k)) return { x: c.pos.x, z: c.pos.z }; // طارد حامل الراية
  return null; // زميلك يحملها: هاجم الخصوم كالمعتاد
}

function soundAt(pos, name) {
  if (!S.me || S.demo) return;
  const dx = pos.x - S.me.pos.x, dz = pos.z - S.me.pos.z, d = Math.hypot(dx, dz);
  if (d > 110) return;
  const cx = camLook.x - camera.position.x, cz = camLook.z - camera.position.z, cl = Math.hypot(cx, cz) || 1;
  audio.play(name, (dx * -cz + dz * cx) / cl / 30, Math.max(0.12, 1 - d / 110));
}

function handleItems(k, ki, rank, dt) {
  if (k.ghoul) return; // الوحش لا يحمل سلاحاً: سيارته هي السلاح
  // صناديق الفوانيس
  const bi = boxes.check(k.pos);
  if (bi >= 0 && boxes.take(bi)) {
    fx.pickup(boxes.list[bi].p);
    rsend({ t: 'ev', k: 'box', i: bi });
    if (!k.item && !k.rolling) {
      k.rolling = isBattle() ? 0.6 : 1.1;
      if (k === S.me) audio.play('pickup');
    }
  }
  if (k.rolling > 0) {
    k.rolling -= dt;
    if (k.rolling <= 0) {
      k.rolling = 0;
      k.item = rollItem(rank.indexOf(k), rank.length);
      k.itemCount = isBattle() ? ({ missile: 3, jar: 2, oil: 2, dagger: 2 }[k.item] || 1) : 1;
      if (k === S.me) audio.play('item');
    }
  }
  if (ki.fire && k.item && !k.rolling && S.started && k.spinT <= 0) {
    // حامل الراية يستخدم أدوات الحماية فقط
    if (isFlag() && FLAG && FLAG.carrier === k.id && !DEFENSE.has(k.item)) { if (k === S.me) showMsg('حامل الراية لا يهاجم! استخدم الحماية فقط', 'hit'); }
    else useItem(k, ki.back, rank);
  }
}

function spawnProj(d) {
  d.id = myId() + ':' + (++S.projN);
  projs.spawn(d);
  rsend({ t: 'ev', k: 'proj', d });
}

function useItem(k, back, rank) {
  const it = k.item;
  if (k.itemCount > 1) k.itemCount--; else { k.item = null; k.itemCount = 0; }
  const f = k.fwd;
  const isMe = k === S.me;
  switch (it) {
    case 'missile': {
      // صقر الصاروخ يلاحق أقرب مركبة (وعند الرمي للخلف: أقرب من هو خلفك)
      const near = nearestKart(S.karts, k.pos, k.id, back ? new THREE.Vector3(-f.x, 0, -f.z) : null, projs.friend);
      const target = near ? near.id : null;
      const h0 = near ? Math.atan2(near.pos.x - k.pos.x, near.pos.z - k.pos.z) : k.heading + (back ? Math.PI : 0);
      spawnProj({ type: 'missile', owner: k.id, x: k.pos.x + Math.sin(h0) * 1.5, z: k.pos.z + Math.cos(h0) * 1.5, h: h0, target, back: !!back });
      if (isMe) audio.play('fire');
      break;
    }
    case 'jar': {
      const s = back ? -3.5 : 3.5;
      spawnProj({ type: 'jar', owner: k.id, x: k.pos.x + f.x * s, z: k.pos.z + f.z * s, h: k.heading + (back ? Math.PI : 0) });
      if (isMe) audio.play('fire');
      break;
    }
    case 'oil':
      spawnProj({ type: 'oil', owner: k.id, x: k.pos.x - f.x * 3.8, z: k.pos.z - f.z * 3.8, h: 0 });
      if (isMe) audio.play('hop');
      break;
    case 'carpet':
      k.carpetT = 2.6; k.boost(2.6);
      if (isMe) { audio.play('boost'); showMsg('بساط الريح!', 'item'); }
      break;
    case 'shield':
      k.shieldT = 9;
      if (isMe) audio.play('shield');
      break;
    case 'lamp':
      k.genieT = 6; k.boost(1);
      if (isMe) { audio.play('genie'); showMsg('شُبّيك لُبّيك!', 'item'); }
      break;
    case 'meteor': {
      // يستهدف المتصدر (أو الثاني إن كنت أنت في المقدمة)
      const tgt = rank.find((o) => o !== k && !o.out && !sameTeam(o, k));
      spawnProj({ type: 'meteor', owner: k.id, x: k.pos.x, z: k.pos.z, h: k.heading, target: tgt ? tgt.id : null });
      if (isMe) { audio.play('fire'); showMsg('☄️ الشهاب في طريقه!', 'item'); }
      if (tgt === S.me && !isMe) showMsg('☄️ شهاب قادم نحوك!', 'hit');
      break;
    }
    case 'dagger': {
      const s = back ? -3.5 : 3.5;
      spawnProj({ type: 'dagger', owner: k.id, x: k.pos.x + f.x * s, z: k.pos.z + f.z * s, h: k.heading + (back ? Math.PI : 0) });
      if (isMe) audio.play('fire');
      break;
    }
    case 'fake':
      spawnProj({ type: 'fake', owner: k.id, x: k.pos.x - f.x * 4.5, z: k.pos.z - f.z * 4.5, h: 0 });
      if (isMe) audio.play('hop');
      break;
    case 'locust':
      applySwarm(k.id, k.pos.x, k.pos.z);
      rsend({ t: 'ev', k: 'swarm', from: k.id, x: +k.pos.x.toFixed(1), z: +k.pos.z.toFixed(1) });
      if (isMe) showMsg('🦗 سرب الجراد!', 'item');
      break;
    case 'amulet':
      k.amuletT = 15;
      if (isMe) { audio.play('shield'); showMsg('🧿 العين الزرقاء تحرسك', 'item'); }
      break;
    case 'cloak':
      k.cloakT = 5;
      if (isMe) { audio.play('genie'); showMsg('👻 اختفيت!', 'item'); }
      break;
    case 'orbit':
      k.orbit = 3;
      if (isMe) audio.play('shield');
      break;
    case 'storm':
      applyStorm(k.id, k.prog);
      rsend({ t: 'ev', k: 'storm', from: k.id, prog: k.prog });
      if (isMe) showMsg('عاصفة رملية!', 'item');
      break;
  }
}

function applyStorm(from, prog) {
  const src = S.karts.get(from);
  if (S.me && !S.demo) audio.play('storm');
  for (const k of S.karts.values()) {
    if (!k.owned || k.id === from || k.genieT > 0 || k.finished || k.out || sameTeam(k, src)) continue;
    if (!isBattle() && k.prog <= prog) continue; // في السباق: فقط من هم أمامك
    if (k.shieldT > 0) { k.shieldT = 0; continue; }
    k.stormT = 3.5;
    if (k === S.me) showMsg(`عاصفة من ${src ? src.name : '؟'}!`, 'hit');
  }
}

// سرب الجراد: يصيب كل من حول صاحبه
function applySwarm(from, x, z) {
  fx.swarm(new THREE.Vector3(x, 1, z));
  if (S.me && !S.demo && Math.hypot(S.me.pos.x - x, S.me.pos.z - z) < 80) audio.play('storm');
  for (const k of S.karts.values()) {
    if (!k.owned || k.id === from || k.out || sameTeam(k, S.karts.get(from))) continue;
    if (Math.hypot(k.pos.x - x, k.pos.z - z) > 26) continue;
    if (k.hit('locust')) { onHitLocal(k, from, 'locust'); rsend({ t: 'ev', k: 'hit', v: k.id, by: from, real: true, w: 'locust' }); }
    else if (k === S.me) audio.play('shield');
  }
}

function checkLap(k) {
  if (k.finished) return;
  const lap = Math.floor(k.prog / track.N) + 1;
  const ko = isKnock();
  if (k === S.me && lap > S.lastLap && (ko || lap <= LAPS)) {
    S.lastLap = lap;
    const lt = S.raceT - S.lapT; S.lapT = S.raceT; S.laps.push(lt);
    showMsg(lap === LAPS && !ko ? 'اللفة الأخيرة!' : `اللفة ${AR(lap)}`, 'lap');
    toast(`زمن اللفة ${fmtTime(lt)}${S.laps.length > 1 && lt <= Math.min(...S.laps) ? ' ⚡ الأسرع' : ''}`);
    audio.play('lap'); audio.cheer(1.2);
    if (lap === LAPS && !ko) audio.finalLap();
  }
  if (k.prog >= LAPS * track.N && !ko) {
    k.finished = true;
    k.finishTime = S.raceT;
    rsend({ t: 'ev', k: 'fin', id: k.id, time: k.finishTime });
    if (k === S.me) {
      S.laps.push(S.raceT - S.lapT);
      const pos = ranking().indexOf(k);
      if (isTime()) finishTime(k);
      else {
        showMsg(pos === 0 ? 'مبروك! المركز الأول 🏆' : `المركز ${ORD[pos]}`, 'go');
        if (!stageNow()) audio.play(pos < 3 ? 'win' : 'lose');
        if (pos < 3) { fx.confetti(k.pos); k.cheer = 60; }
        grant(pos);
      }
      S.resultsT = 2.5;
    }
  }
}

// ---------- الكاميرا ----------
const camLook = new THREE.Vector3();
function chaseCam(k, dt) {
  if (!k) return;
  const f = k.fwd;
  const portrait = camera.aspect < 0.9;
  const dist = portrait ? 10.5 : 8.8, high = portrait ? 5.2 : 3.9;
  // لقطة افتتاحية: الكاميرا تدور من أمام السيارة إلى خلفها أثناء العد التنازلي
  if (!S.started && S.countdown > 0.8) {
    const t = Math.min(1, Math.max(0, (3.9 - S.countdown) / 3.1));
    const e = t * t * (3 - 2 * t);
    const ang = k.heading + Math.PI * (1 - e) + 0.6 * Math.sin(e * Math.PI);
    const r = 13 - (13 - dist) * e;
    camera.position.set(k.pos.x - Math.sin(ang) * r, k.gy + 7 - (7 - high) * e, k.pos.z - Math.cos(ang) * r);
    camLook.copy(k.pos).setY(k.gy + 1.4);
    S.camYaw = k.heading;
    camera.lookAt(camLook);
    camera.fov = 60 + 12 * e; camera.updateProjectionMatrix();
    return;
  }
  // لقطة الفوز: دوران بطيء حول السيارة بعد خط النهاية
  if (k.finished || (S.ended && ranking()[0] === k)) {
    const ang = performance.now() / 2600;
    const want = new THREE.Vector3(k.pos.x + Math.sin(ang) * 10, 4.5, k.pos.z + Math.cos(ang) * 10);
    want.y += Math.max(k.gy, track.ground(want.x, want.z));
    camera.position.lerp(want, 1 - Math.exp(-2 * dt));
    camLook.lerp(k.pos.clone().setY(k.gy + 1.3), 1 - Math.exp(-6 * dt));
    camera.lookAt(camLook);
    return;
  }
  // الكاميرا تتبع اتجاهاً ناعماً: مزيج من اتجاه السيارة واتجاه حركتها الفعلي (يظهر الانزلاق)، بتأخير بسيط
  const rt = k.right;
  const vx = f.x * k.speed + rt.x * (k.vlat || 0);
  const vz = f.z * k.speed + rt.z * (k.vlat || 0);
  let targetYaw = k.heading;
  if (k.speed > 6) {
    let dv = Math.atan2(vx, vz) - k.heading; dv = Math.atan2(Math.sin(dv), Math.cos(dv));
    targetYaw += dv * 0.35;
  }
  // تنظر الكاميرا إلى داخل المنعطف فترى أين ستذهب
  targetYaw += (k.yawRate || 0) * 0.22;
  if (S.camYaw === undefined) S.camYaw = targetYaw;
  let dy = targetYaw - S.camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  S.camYaw += dy * (1 - Math.exp(-6.5 * dt));
  const cx = Math.sin(S.camYaw), cz = Math.cos(S.camYaw);
  // تبتعد الكاميرا قليلاً مع السرعة فيزيد الإحساس بها
  const dd = dist + Math.min(2.5, Math.max(0, k.speed) * 0.035);
  // على التلال: الكاميرا ترتفع فوق القمة القادمة وتنظر مع ميل الطريق
  const ahead = track.ground(k.pos.x + cx * 16, k.pos.z + cz * 16), behind = track.ground(k.pos.x - cx * dd, k.pos.z - cz * dd);
  const gCam = Math.max(behind, k.gy * 0.7 + behind * 0.3);
  if (S.camG === undefined || Math.abs(S.camG - gCam) > 8) S.camG = gCam;
  S.camG += (gCam - S.camG) * (1 - Math.exp(-9 * dt));
  S.lookG = S.lookG === undefined || Math.abs(S.lookG - k.gy) > 8 ? k.gy : S.lookG + (k.gy + Math.max(-2.5, Math.min(2.5, (ahead - k.gy) * 0.55)) - S.lookG) * (1 - Math.exp(-8 * dt));
  const want = new THREE.Vector3(k.pos.x - cx * dd, high + S.camG + k.y * 0.5, k.pos.z - cz * dd);
  camera.position.lerp(want, 1 - Math.exp(-12 * dt));
  camLook.set(k.pos.x + cx * 6, 1.6 + S.lookG + k.y * 0.5, k.pos.z + cz * 6);
  if (S.camShake > 0) {
    S.camShake -= dt;
    camera.position.x += (Math.random() - 0.5) * S.camShake;
    camera.position.y += (Math.random() - 0.5) * S.camShake;
  }
  camera.lookAt(camLook);
  // زاوية رؤية أهدأ: إحساس بالسرعة دون مبالغة
  const fov = (portrait ? 80 : 66) + (k.boostT > 0 ? 6 : 0) + Math.min(4, Math.max(0, k.speed - 28) * 0.2);
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-5 * dt));
  camera.updateProjectionMatrix();
}

function demoCam(dt, rank) {
  S.demoCamT -= dt;
  if (S.demoCamT <= 0) { S.demoCamT = 7; S.demoFocus = Math.floor(Math.random() * rank.length); }
  const k = rank[S.demoFocus % rank.length];
  if (!k) return;
  const t = performance.now() / 4000;
  const side = k.right.multiplyScalar(Math.sin(t) * 9);
  const want = k.pos.clone().addScaledVector(k.fwd, -11).add(side).setY(6);
  want.y += track.ground(want.x, want.z);
  camera.position.lerp(want, 1 - Math.exp(-2 * dt));
  camLook.lerp(k.pos.clone().setY(k.gy + 1.5), 1 - Math.exp(-6 * dt));
  camera.lookAt(camLook);
  camera.fov = 65; camera.updateProjectionMatrix();
}

// ---------- الواجهة ----------
let msgTimer = 0, hintTimer = 0;
function showMsg(text, cls = '') {
  const el = $('msg');
  el.textContent = text;
  el.className = 'msg show' + (cls ? ' m-' + cls : '');
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => el.classList.remove('show'), 1100);
}

let toastT = 0;
function toast(text, ms = 1500) {
  const el = $('toast');
  el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms);
}

const mm = $('minimap'), mmc = mm.getContext('2d');
const mmBase = document.createElement('canvas');
let mmT = null;
function buildMinimap() {
  const W = mm.width, H = mm.height;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  if (track.kind === 'arena') ({ minX, maxX, minZ, maxZ } = track.mapBounds);
  else for (const p of track.points) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const s = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxZ - minZ));
  // نقلب X حتى تطابق الخريطة اتجاه الكاميرا المعتاد من الأعلى
  mmT = (x, z) => [W - (12 + (x - minX) * s + (W - 24 - (maxX - minX) * s) / 2), 12 + (z - minZ) * s + (H - 24 - (maxZ - minZ) * s) / 2];
  mmBase.width = W; mmBase.height = H;
  const g = mmBase.getContext('2d');
  g.lineJoin = 'round';
  if (track.kind === 'arena') { track.drawMap(g, mmT, s); return; }
  const path = () => { g.beginPath(); track.points.forEach((p, i) => { const [x, y] = mmT(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
  g.strokeStyle = 'rgba(40,20,5,.65)'; g.lineWidth = 11; path(); g.stroke();
  g.strokeStyle = '#f2d8a7'; g.lineWidth = 6; path(); g.stroke();
  const [sx, sy] = mmT(track.points[0].x, track.points[0].z);
  g.fillStyle = '#fff'; g.fillRect(sx - 4, sy - 4, 8, 8);
  if (track.cut.ok && progress.cuts.includes(track.course.id)) { g.strokeStyle = '#ffcf3a'; g.lineWidth = 3; g.setLineDash([5, 4]); g.beginPath(); track.cut.p.forEach((p, i) => { const [x, y] = mmT(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); }
}

function drawMinimap() {
  mmc.clearRect(0, 0, mm.width, mm.height);
  mmc.drawImage(mmBase, 0, 0);
  if (FLAG) {
    FLAG.bases.forEach((b, t) => { const [x, y] = mmT(b.x, b.z); mmc.beginPath(); mmc.arc(x, y, 7, 0, Math.PI * 2); mmc.fillStyle = TEAMS[t].css; mmc.globalAlpha = 0.7; mmc.fill(); mmc.globalAlpha = 1; });
    const [fx2, fy2] = mmT(FLAG.x, FLAG.z);
    mmc.font = '14px sans-serif'; mmc.textAlign = 'center'; mmc.textBaseline = 'middle'; mmc.fillText('🚩', fx2, fy2 - 6);
  }
  if (S.adv) S.adv.drawMap(mmc, mmT);
  if (isBall() && MODE) { for (const s of [-1, 1]) { const [x, y] = mmT(s * track.hw, 0), [, y2] = mmT(s * track.hw, track.goalW); mmc.fillStyle = TEAMS[s < 0 ? 0 : 1].css; mmc.fillRect(x - 3, y - Math.abs(y2 - y), 6, Math.abs(y2 - y) * 2); } const [x, y] = mmT(MODE.p.x, MODE.p.z); mmc.beginPath(); mmc.arc(x, y, 7, 0, 7); mmc.fillStyle = '#fff'; mmc.fill(); mmc.lineWidth = 2.5; mmc.strokeStyle = '#c1121f'; mmc.stroke(); }
  for (const k of S.karts.values()) {
    if (k.out) continue;
    const [x, y] = mmT(k.pos.x, k.pos.z);
    mmc.beginPath();
    mmc.arc(x, y, k.ghoul ? 9 : k === S.me ? 6 : 4.5, 0, Math.PI * 2);
    mmc.fillStyle = k.ghoul ? '#2bd14a' : '#' + new THREE.Color(k.color).getHexString();
    mmc.fill();
    mmc.lineWidth = k === S.me ? 2.5 : S.cur.teams ? 2 : 1.2;
    mmc.strokeStyle = k === S.me ? '#fff' : S.cur.teams && k.team >= 0 ? TEAMS[k.team].css : '#000';
    mmc.stroke();
  }
  for (const p of projs.list.values()) {
    if (p.type === 'oil') continue;
    const [x, y] = mmT(p.pos.x, p.pos.z);
    mmc.fillStyle = '#ff3b1a'; mmc.fillRect(x - 2, y - 2, 4, 4);
  }
}

let powKey = '', advKey = '', coinKey = -1, rouletteT = 0, standT = 0, itemKey = null, protKey = '', tbKey = '', dangerBeep = 0;
function updateHUD(rank, dt) {
  const me = S.me;
  if (!me) return;
  const battle = isBattle();
  if (S.adv) {
    const h = S.adv.hud(), key = h.lap + h.goal;
    $('time').textContent = h.time; $('time').classList.toggle('low', !!h.low);
    if (key !== advKey) { advKey = key; $('lap').textContent = h.lap; $('goal').innerHTML = h.goal; $('goal').classList.toggle('hidden', !h.goal); $('hud').classList.toggle('hasgoal', !!h.goal); }
  } else if (battle) {
    $('lap').innerHTML = isBall() ? `${TEAMS[0].icon} ${AR(MODE.score[0])} ⚽ ${AR(MODE.score[1])} ${TEAMS[1].icon}` : isMon() ? `${me.ghoul ? '👹 أنت الوحش!' : '👹 ' + '▮'.repeat(MODE.hp) + '▯'.repeat(GHOUL_HP - MODE.hp)} · 🎯 ${AR(me.hits)}` : isPoints() ? `🎯 ${AR(me.hits)} / ${AR(POINTS_TO_WIN)}` : isFlag() ? (FLAG && FLAG.carrier === me.id ? '🚩 معك الراية!' : `🚩 ${AR(FLAG ? FLAG.score[me.team] : 0)} / ${AR(CAPS_TO_WIN)}`) : me.out ? 'تشاهد المعركة 👀' : hearts(me.lives) + '🖤'.repeat(Math.max(0, (stageNow() ? MAX_LIVES : LIVES) - me.lives));
    $('time').textContent = isMon() ? `الدور ${AR(Math.min(MODE.total, MODE.i + 1))}/${AR(MODE.total)} · ${AR(Math.ceil(MODE.t))}` : fmtTime(Math.max(0, S.battleT)).slice(0, -3);
  } else if (isKnock()) {
    const alive = rank.filter((k) => !k.out).length, left = Math.max(0, S.koNext - S.raceT), hot = !S.ended && !me.out && left < 6 && rank[alive - 1] === me;
    $('lap').innerHTML = `🔥 بقي <b>${AR(alive)}</b>`;
    $('time').textContent = S.ended || alive < 2 ? fmtTime(S.raceT) : `الإقصاء بعد ${AR(Math.ceil(left))}`;
    S.koHot = hot;
  } else {
    const lap = Math.min(LAPS, Math.max(1, Math.floor(me.prog / track.N) + 1));
    $('lap').innerHTML = `اللفة <b>${AR(lap)}</b>/${AR(LAPS)}`;
    $('time').textContent = fmtTime(S.raceT);
  }
  const pos = rank.indexOf(me);
  // لا يتغير الرقم إلا إذا ثبت ثلث ثانية (سيارتان متوازيتان لا تجعلانه يرتجف)
  if (pos === S.lastPos || pos !== S.wantPos) { S.wantPos = pos; S.posT = S.raceT; }
  if (pos !== S.lastPos && (S.lastPos < 0 || !S.started || me.finished || S.raceT - S.posT > 0.33)) {
    const el = $('pos');
    el.innerHTML = `<b>${AR(pos + 1)}</b><small>/${AR(rank.length)}</small>`;
    // ومضة وصوت عند كسب مركز أو خسارته
    if (S.lastPos >= 0 && S.started && !me.finished && !battle && S.raceT > 2) { el.classList.remove('up', 'down'); void el.offsetWidth; el.classList.add(pos < S.lastPos ? 'up' : 'down'); audio.play(pos < S.lastPos ? 'up' : 'down'); }
    S.lastPos = pos;
  }
  const solo1 = isTime();
  updateGoal();
  $('pos').classList.toggle('hidden', solo1 || !!S.adv); $('coins').classList.toggle('hidden', battle && !S.adv); if (!S.adv) $('time').classList.toggle('low', isKnock() && !!S.koHot); $('hud').classList.toggle('kohot', isKnock() && !!S.koHot);
  if (coinKey !== me.coins) { const el = $('coins'); el.lastElementChild.textContent = AR(me.coins); el.classList.toggle('full', me.coins >= MAX_COINS); el.classList.remove('pop'); void el.offsetWidth; if (me.coins > coinKey) el.classList.add('pop'); coinKey = me.coins; }
  // السلاح
  const box = $('item');
  let key = '';
  if (me.rolling > 0) { rouletteT += dt; key = 'r' + ITEM_KEYS[Math.floor(rouletteT * 14) % ITEM_KEYS.length]; } else if (me.item) key = me.item + (me.itemCount > 1 ? '#' + me.itemCount : '');
  if (key !== itemKey) {
    itemKey = key;
    if (key[0] === 'r') {
      box.innerHTML = `<span class="ico">${ITEMS[key.slice(1)].icon}</span>`;
      box.className = 'item rolling';
    } else if (key) {
      const [ik, cnt] = key.split('#');
      box.innerHTML = `<span class="ico">${ITEMS[ik].icon}</span>${cnt ? `<span class="cnt">×${AR(cnt)}</span>` : ''}<span class="nm">${ITEMS[ik].name}</span>`;
      box.className = 'item ready' + (DEFENSE.has(ik) ? ' def' : '');
    } else { box.innerHTML = ''; box.className = 'item'; }
  }
  // عدّاد القدرة الخاصة (يُحدَّث فقط حين يتغير)
  const pk = !powers.on ? 'off' : me.ghoul ? 'g' : `${me.char}|${Math.floor((me.powT > 0 && POWERS[me.char].t ? me.powT / POWERS[me.char].t : me.pow) * 50)}|${me.pow >= 1 ? 1 : 0}`;
  if (pk !== powKey) { powKey = pk; document.querySelectorAll('.powm').forEach((el) => { el.classList.toggle('off', pk === 'off'); if (pk === 'off') return; el.firstElementChild.textContent = me.ghoul ? '👹' : POWERS[me.char].icon; el.style.setProperty('--p', me.ghoul ? 0 : pk.split('|')[1] / 50); el.classList.toggle('full', !me.ghoul && me.pow >= 1); }); }
  // شحنة الانجراف
  const dl = $('drift');
  if (me.drifting) {
    dl.className = 'drift on lvl' + me.driftLvl;
    dl.style.setProperty('--p', Math.min(1, me.driftT / 2.6));
  } else if (me.draftT > 0.15) { dl.className = 'drift on wind'; dl.style.setProperty('--p', Math.min(1, me.draftT / 1.1)); }
  else dl.className = 'drift';
  // شريط الفرق
  const tb = $('teambar');
  tb.classList.toggle('hidden', !S.cur.teams || isBall()); // نتيجة الكرة تظهر في الأعلى
  if (S.cur.teams) {
    const sc = teamScores();
    const label = isFlag() ? '🚩' : isBall() ? '⚽' : isBattle() ? '❤️' : 'نقاط';
    const val = (t) => (isBattle() && !isFlag() && !isBall() ? AR(rank.filter((k) => !k.out && k.team === t).length) : AR(sc[t]));
    const html = `<span class="t0">${TEAMS[0].icon} ${TEAMS[0].name} ${val(0)}</span><small>${label}</small><span class="t1">${val(1)} ${TEAMS[1].name} ${TEAMS[1].icon}</span>`;
    if (html !== tbKey) { tbKey = html; tb.innerHTML = html; }
  }
  // سهم الهدف في اخطف الراية، وسهم الخطر عند ملاحقة صقر أو شهاب لك
  const fwdX = camLook.x - camera.position.x, fwdZ = camLook.z - camera.position.z;
  const fl = Math.hypot(fwdX, fwdZ) || 1;
  const pointAt = (el, x, z, text) => {
    const vx = x - me.pos.x, vz = z - me.pos.z;
    const ux = fwdX / fl, uz = fwdZ / fl;
    const ang = Math.atan2(vx * -uz + vz * ux, vx * ux + vz * uz); // موجب = يمين الشاشة
    el.firstElementChild.style.transform = `rotate(${ang}rad)`;
    el.lastElementChild.textContent = text;
    el.classList.add('show');
  };
  const obj = $('objective');
  const goal = isFlag() && !me.out ? flagGoal(me) : null;
  const at = S.adv && S.adv.target();
  if (S.adv) { if (at) pointAt(obj, at.x, at.z, `${at.t} ${AR(Math.round(Math.hypot(at.x - me.pos.x, at.z - me.pos.z)))}م`); else obj.classList.remove('show'); }
  else if (isBall()) { const d = Math.hypot(MODE.p.x - me.pos.x, MODE.p.z - me.pos.z); if (d > 16) pointAt(obj, MODE.p.x, MODE.p.z, `⚽ ${AR(Math.round(d))}م`); else { const gx = (me.team ? -1 : 1) * track.hw; pointAt(obj, gx, 0, '🥅 مرمى الخصم'); } }
  else if (goal && FLAG.carrier !== null && FLAG.carrier !== me.id && !sameTeam(S.karts.get(FLAG.carrier), me)) pointAt(obj, goal.x, goal.z, '🏃 حامل الراية');
  else if (goal) pointAt(obj, goal.x, goal.z, FLAG.carrier === me.id ? `🏁 قاعدتك ${AR(Math.round(Math.hypot(goal.x - me.pos.x, goal.z - me.pos.z)))}م` : `🚩 الراية ${AR(Math.round(Math.hypot(goal.x - me.pos.x, goal.z - me.pos.z)))}م`);
  else if (isBattle() && !me.out) {
    // رادار: سهم نحو أقرب خصم حتى لا تضيع في الساحة الواسعة
    const foe = nearestKart(S.karts, me.pos, me.id, null, projs.friend);
    const fd = foe ? Math.hypot(foe.pos.x - me.pos.x, foe.pos.z - me.pos.z) : 0;
    if (foe && fd > 22) pointAt(obj, foe.pos.x, foe.pos.z, `${foe.ghoul ? '👹' : '🎯'} ${foe.name} ${AR(Math.round(fd))}م`);
    else obj.classList.remove('show');
  }
  else obj.classList.remove('show');
  obj.classList.toggle('enemy', isBattle() && !isFlag() && !isBall() && !(S.adv && !(S.adv.q && S.adv.q.d.fight)));
  // علامة القفل: من سيلاحقه صقرك إن أطلقته الآن
  const lockT = me.item === 'missile' && !me.rolling ? nearestKart(S.karts, me.pos, me.id, null, projs.friend) : null;
  lockMark.visible = !!lockT;
  if (lockT) {
    lockMark.position.set(lockT.pos.x, lockT.gy + lockT.y + 5.2, lockT.pos.z);
    lockMark.quaternion.copy(camera.quaternion);
    const pulse = 1 + Math.sin(performance.now() / 120) * 0.12;
    const cd = lockMark.position.distanceTo(camera.position);
    lockMark.scale.setScalar(pulse * Math.min(1, cd / 16));
    if (cd < 7) lockMark.visible = false;
  }
  let threat = null, td = Infinity;
  for (const p of projs.list.values()) {
    if ((p.type !== 'missile' && p.type !== 'meteor') || p.target !== me.id) continue;
    const d = Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z);
    if (d < td) { td = d; threat = p; }
  }
  const dg = $('danger');
  if (threat && td < 160) {
    pointAt(dg, threat.pos.x, threat.pos.z, `${threat.type === 'meteor' ? '☄️' : '🦅'} ${AR(Math.round(td))}م`);
    dangerBeep -= dt;
    if (dangerBeep <= 0) { audio.tone(td < 40 ? 1300 : 900, 0.08, 'square', 0.12); dangerBeep = Math.max(0.12, td / 160 * 0.7); }
  } else dg.classList.remove('show');
  // الحمايات الفعّالة
  const prot = (me.shieldT > 0 ? '🛡️' : '') + (me.amuletT > 0 ? '🧿' : '') + '🏮'.repeat(me.orbit) + (me.cloakT > 0 ? '👻' : '') + (me.genieT > 0 ? '🧞' : '');
  if (prot !== protKey) { protKey = prot; $('prot').textContent = prot; }
  $('wrong').classList.toggle('show', me.wrongT > 1.2 && !me.finished);
  $('storm').classList.toggle('show', me.stormT > 0);
  $('boostfx').classList.toggle('show', me.boostT > 0);
  // الترتيب المختصر
  standT -= dt;
  if (standT <= 0) {
    standT = 0.3;
    $('standings').innerHTML = rank.map((k, i) => `<li class="${k === me ? 'me' : ''}"><i style="background:#${new THREE.Color(k.color).getHexString()}"></i>${AR(i + 1)}. ${S.cur.teams && k.team >= 0 ? TEAMS[k.team].icon : ''}${esc(k.name)}${isKnock() ? (k.out ? ' 🔥' : '') : isBall() ? (k.caps ? ' ⚽' + AR(k.caps) : '') : isMon() ? (k.ghoul ? ' 👹' : '') + ' ' + AR(k.hits) : isPoints() ? ' 🎯' + AR(k.hits) : isFlag() ? (FLAG && FLAG.carrier === k.id ? ' 🚩' : '') : battle ? ' ' + (k.out ? '💀' : hearts(k.lives)) : k.finished ? ' 🏁' : ''}</li>`).join('');
  }
  drawMinimap();
  // النتائج
  if (S.resultsT > 0) {
    S.resultsT -= dt;
    if (S.resultsT <= 0) showResults();
  }
  if (S.resultsShown) renderResults(rank);
}

function showResults() {
  resT = 0;
  S.resultsShown = true;
  const rt = $('res-team');
  rt.classList.toggle('hidden', !S.cur.teams);
  if (S.cur.teams) {
    const sc = teamScores(), w = winningTeam();
    const v = (t) => (isBattle() && !isFlag() && !isBall() ? '' : ` ${AR(sc[t])}`);
    rt.innerHTML = (w < 0 ? 'تعادل! ' : `🏆 فاز فريق <span class="t${w}">${TEAMS[w].name}</span><br>`) + `<small><span class="t0">${TEAMS[0].icon} ${TEAMS[0].name}${v(0)}</span> — <span class="t1">${TEAMS[1].name}${v(1)} ${TEAMS[1].icon}</span></small>`;
  }
  $('results').classList.remove('hidden');
  const host = S.solo || net.isHost;
  $('res-again').classList.toggle('hidden', !host);
  const cup = S.solo && S.run.type === 'cup' ? S.run : null, sg = stageNow(), got = sg ? S.run.stars || 0 : 0, last = sg === STAGES[STAGES.length - 1];
  $('res-stars').classList.toggle('hidden', !sg); $('res-retry').classList.toggle('hidden', !sg || !got || got > 2);
  if (sg) $('res-stars').innerHTML = `<span class="stars big">${starRow(got)}</span><small>${got ? (last ? 'أكملت الرحلة! أنت بطل الأبطال 👑' : `أنجزت المرحلة ${AR(STAGES.indexOf(sg) + 1)}: ${sg.name}`) : GOALS[sg.goal].text(sg)}</small>`;
  $('res-again').textContent = !S.solo ? 'العودة إلى الغرفة' : sg ? (!got ? 'حاول مرة أخرى ↻' : last ? 'خريطة الرحلة 🗺️' : 'المرحلة التالية ▶') : cup ? (cup.i + 1 < cup.cup.courses.length ? `السباق التالي (${AR(cup.i + 2)}/${AR(cup.cup.courses.length)}) ▶` : 'حفل التتويج 🏆') : S.run.type === 'time' ? 'حاول مرة أخرى ↻' : isBattle() ? 'معركة جديدة' : 'سباق جديد';
  $('res-wait').classList.toggle('hidden', host);
}

let resT = 0;
function renderResults(rank) {
  resT -= 1 / 60;
  if (resT > 0) return;
  resT = 0.5;
  if (isTime()) { if (S.run.done) $('res-list').innerHTML = S.run.done; return; }
  if (S.solo && S.run.type === 'cup') {
    // جدول الكأس: نقاط هذا السباق والمجموع
    const pts = S.run.pts, tot = rank.map((k, i) => ({ k, add: CUP_POINTS[i] || 0, sum: (pts[k.id] || 0) + (CUP_POINTS[i] || 0) })).sort((a, b) => b.sum - a.sum || b.add - a.add);
    $('res-list').innerHTML = tot.map((e, i) => `<tr class="${e.k === S.me ? 'me' : ''}"><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : AR(i + 1)}</td><td><span class="nm"><i style="background:#${new THREE.Color(e.k.color).getHexString()}"></i>${esc(e.k.name)}</span></td><td><span dir="rtl"><small>+${AR(e.add)}</small> <b>${AR(e.sum)}</b> نقطة</span></td></tr>`).join('');
    return;
  }
  $('res-list').innerHTML = rank.map((k, i) => `<tr class="${k === S.me ? 'me' : ''}">
    <td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : AR(i + 1)}</td>
    <td><span class="nm"><i style="background:#${new THREE.Color(k.color).getHexString()}"></i>${S.cur.teams && k.team >= 0 ? TEAMS[k.team].icon + ' ' : ''}${esc(k.name)}${k.bot ? ' <small>(آلي)</small>' : ''}${k.title || (k === S.me && titleText(myTitle())) ? ` <small class="ttl">${k.title || titleText(myTitle())}</small>` : ''}</span></td>
    <td>${isBall() ? `<span dir="rtl">⚽ ${AR(k.caps)} · 🎯 ${AR(k.hits)}</span>` : isMon() ? `<span dir="rtl"><b>${AR(k.hits)}</b> نقطة</span>` : isPoints() ? `<span dir="rtl">🎯 ${AR(k.hits)} · 💥 ${AR(k.deaths)}</span>` : isFlag() ? `<span dir="rtl">🚩 ${AR(k.caps)} · 🎯 ${AR(k.hits)}</span>` : isBattle() ? `<span dir="rtl">${k.out ? '💀 خرج' : hearts(k.lives)} · 🎯 ${AR(k.hits)}</span>` : isKnock() ? `<span dir="rtl">${k.out ? '🔥 خرج عند ' + fmtTime(k.outTime).slice(0, -3) : S.ended && rank.filter((o) => !o.out).length < 2 ? '🏆 صمد للنهاية' : '<small>ما زال يتسابق…</small>'}</span>` : k.finished ? fmtTime(k.finishTime) : '<small>في السباق…</small>'}</td></tr>`).join('');
}

// خلفية القائمة: سيارتك في المرآب قرب خط البداية
function toGarage() {
  if (audio.ctx) audio.startMusic('menu');
  if (stage.mode === 'garage') return;
  clearRace();
  S.demo = true; S.started = false; S.introT = 0;
  loadCourse(courseById(S.courseId).kind === 'race' ? S.courseId : 'desert');
  stage.garage(track, S.char, skin());
}
function buildShop() {
  const make = (id, kind, list, own, css) => {
    const el = $(id);
    el.innerHTML = list.map((p, i) => `<button class="sw ${progress[kind] === i ? 'sel' : ''} ${own.has(i) ? '' : 'locked'}" data-i="${i}">${kind === 'ride' ? `<span>${i ? p.icon : RIDES[OWN_BODY[S.char] + 1].icon}</span>` : `<i style="background:${css(p)}"></i>`}<b>${p.name}</b>${own.has(i) ? '' : `<small><i class="coin"></i>${AR(p.price)}</small>`}</button>`).join('');
    el.querySelectorAll('.sw').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.i, had = own.has(i);
      audio.init();
      if (!buy(kind, i)) { $('shop-tip').textContent = `ينقصك ${AR(list[i].price - progress.wallet)} ديناراً لفتح «${list[i].name}». تسابق واجمع المزيد!`; audio.play('down'); return; }
      audio.play(had ? 'click' : 'buy');
      $('shop-tip').textContent = had ? 'يراك أصدقاؤك بهذا الشكل في اللعب الجماعي أيضاً.' : `مبروك! فتحت «${list[i].name}» ✨`;
      showWallet(); buildShop(); stage.garage(track, S.char, skin());
    }));
  };
  const hex = (c) => '#' + new THREE.Color(c).getHexString();
  make('paints', 'paint', PAINTS, progress.paints, (p) => { const c = hex(p.c === undefined ? CHARS[S.char].color : p.c); return p.m === 1 ? `linear-gradient(135deg, #fff, ${c} 35%, #5a5a60 60%, ${c})` : `radial-gradient(circle at 32% 28%, #fff8, transparent 45%), ${c}`; });
  make('rides', 'ride', RIDES, progress.rides, (p) => p.icon || '');
  $('ups').innerHTML = UPS.map((u, i) => { const lv = progress.up[i], mx = lv > 2; return `<button class="upg ${mx ? 'max' : ''}" data-i="${i}"><b>${u.icon} ${u.name}</b><small>${u.text}</small><span class="lv">${[0, 1, 2].map((q) => `<i class="${q < lv ? 'on' : ''}"></i>`).join('')}</span><em>${mx ? 'مكتمل ✨' : `طوّر بـ <i class="coin"></i> ${AR(u.price[lv])}`}</em></button>`; }).join('');
  $('ups').querySelectorAll('.upg').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.i, u = UPS[i], lv = progress.up[i]; audio.init(); if (lv > 2) return;
    if (!upgrade(i)) { $('shop-tip').textContent = `ينقصك ${AR(u.price[lv] - progress.wallet)} ديناراً لتطوير ${u.name}.`; audio.play('down'); return; }
    audio.play('buy'); $('shop-tip').textContent = `${u.icon} ${u.name}: المستوى ${AR(lv + 1)} من ٣. يعمل في اللعب الفردي فقط، حتى يبقى اللعب مع الأصدقاء عادلاً.`; showWallet(); buildShop();
  }));
  $('feat-n').textContent = `${AR(featCount())}/${AR(FEATS.length)}`;
  $('feats').innerHTML = FEATS.map((f, i) => { const d = featDone(i), v = Math.min(f.n, progress.stats[f.k] || 0); return `<button class="feat ${d ? 'done' : ''} ${d && myTitle() === i + 1 ? 'sel' : ''}" data-i="${i}" ${d ? '' : 'disabled'}><b>${d ? f.icon : '🔒'} ${f.name}</b><small>${f.text}</small>${d ? '' : `<small>${AR(v)}/${AR(f.n)} · <i class="coin"></i> ${AR(f.d)}</small><span class="fb"><i style="width:${v / f.n * 100}%"></i></span>`}</button>`; }).join('');
  $('feats').querySelectorAll('.feat.done').forEach((b) => b.addEventListener('click', () => { const t = +b.dataset.i + 1; progress.title = progress.title === t ? -1 : t; save(); audio.init(); audio.play('click'); buildShop(); }));
  make('flames', 'flame', FLAMES, progress.flames, (p) => `radial-gradient(circle at 50% 70%, ${hex(p.c[1])}, ${hex(p.c[0])} 65%)`);
}

function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
  if (id === 'menu' || id === 'garage' || id === 'settings' || id === 'help') toGarage(); else if (id && stage.mode) startDemo();
  if (id) { endIntro(); $('podium').classList.add('hidden'); }
  if (id) $(id).classList.remove('hidden');
  if (id) { document.body.classList.remove('racing'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('results').classList.add('hidden'); }
}

// ---------- القائمة ----------
const AVATAR = { ghutra: '🧔', hijab: '🧕', turban: '👳', fez: '👲', tiara: '👸', genie: '🧞', shemagh: '🦅', helm: '⚔️' };
function buildCharPicker() {
  const wrap = $('chars');
  wrap.innerHTML = CHARS.map((c, i) => `<button class="char ${i === S.char ? 'sel' : ''}" data-i="${i}" style="--c:#${new THREE.Color(c.color).getHexString()}">
    <span class="av">${AVATAR[c.wear]}</span><b>${c.name}</b></button>`).join('');
  const info = () => {
    const c = CHARS[S.char];
    const bar = (label, v) => `<span class="stat"><small>${label}</small><span class="bar"><i style="width:${v * 20}%"></i></span></span>`;
    $('char-info').innerHTML = `<b>${c.name}</b> <span>${c.desc}</span><div class="stats">${bar('السرعة', c.st[0])}${bar('التسارع', c.st[1])}${bar('التحكم', c.st[2])}</div><span class="pw">⚡ القدرة الخاصة: <b>${POWERS[S.char].icon} ${POWERS[S.char].name}</b><br>${POWERS[S.char].desc}</span>`;
  };
  wrap.querySelectorAll('.char').forEach((b) => b.addEventListener('click', () => {
    S.char = +b.dataset.i;
    localStorageSet('rimal-char', S.char);
    wrap.querySelectorAll('.char').forEach((x) => x.classList.toggle('sel', x === b));
    info(); buildShop();
    if (stage.mode === 'garage') stage.garage(track, S.char, skin());
    audio.init(); audio.play('pickup');
  }));
  info();
}

function buildQualityPicker() {
  const el = $('quality');
  el.innerHTML = Object.entries(QUALITY).map(([k, q]) => `<button class="ctl-opt ${k === S.quality ? 'sel' : ''}" data-q="${k}">${q.label}</button>`).join('');
  el.querySelectorAll('.ctl-opt').forEach((b) => b.addEventListener('click', () => {
    S.quality = b.dataset.q; dyn.scale = 1;
    localStorageSet('rimal-quality', S.quality);
    applyQuality();
    buildQualityPicker();
  }));
}

function readName() {
  S.name = cleanName($('name').value);
  $('name').value = S.name;
  localStorageSet('rimal-name', S.name);
}

const params = new URLSearchParams(location.search);
const roomParam = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

function initMenu() {
  document.body.classList.toggle('touchmode', input.isTouch);
  $('ctl-box').classList.toggle('hidden', !input.isTouch);
  $('bgas-box').classList.toggle('hidden', !input.isTouch);
  const showCtl = () => {
    document.querySelectorAll('#ctl .ctl-opt').forEach((b) => b.classList.toggle('sel', b.dataset.m === input.mode));
    $('ctl-tip').textContent = CONTROL_TIPS[input.mode];
  };
  document.querySelectorAll('#ctl .ctl-opt').forEach((b) => b.addEventListener('click', () => { input.setMode(b.dataset.m); showCtl(); audio.init(); audio.play('pickup'); }));
  showCtl();
  $('name').value = S.name === 'متسابق' ? '' : S.name;
  buildCharPicker();
  buildQualityPicker();
  buildShop(); showWallet(); buildMusicPicker();
  $('name').addEventListener('change', readName);
  const go = (id, to) => { $(id).onclick = () => { readName(); audio.init(); audio.play('click'); showScreen(to); }; };
  go('btn-garage', 'garage'); go('garage-back', 'menu'); go('btn-settings', 'settings'); go('settings-back', 'menu'); go('btn-help', 'help'); go('help-back', 'menu'); go('select-back', 'menu');
  // المتصفح لا يسمح بالصوت قبل أول لمسة
  addEventListener('pointerdown', () => { audio.init(); if (stage.mode === 'garage') audio.startMusic('menu'); }, { once: true });
  if (roomParam) {
    $('join-box').classList.remove('hidden');
    $('join-code').textContent = roomParam;
    $('btn-host').classList.add('hidden');
  }
  $('btn-solo').onclick = () => {
    readName(); audio.init();
    fitCourse(S.play);
    showScreen('select');
    renderCoursePicker($('solo-courses'), false);
    showStage();
  };
  $('btn-adv').onclick = () => { S.play = 'adv'; localStorageSet('rimal-play', 'adv'); $('btn-solo').click(); };
  $('select-go').onclick = () => startSolo();
  $('pod-menu').onclick = () => leaveToMenu();
  $('pod-again').onclick = () => { S.lastIntro = null; startSolo(); };
  $('pause-restart').onclick = () => { leavePause(); if (S.adv) S.adv.retry(); else startSolo(); };
  $('pause-drop').onclick = () => { leavePause(); if (S.adv) S.adv.drop(); };
  $('talk-go').onclick = (e) => { e.stopPropagation(); if (S.adv) S.adv.answer(true); };
  $('talk-no').onclick = (e) => { e.stopPropagation(); if (S.adv) S.adv.answer(false); };
  $('btn-host').onclick = hostRoom;
  $('btn-join').onclick = () => joinRoom(roomParam);
  $('btn-join-manual').onclick = () => {
    const c = prompt('أدخل رمز الغرفة:');
    if (c) joinRoom(c.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  };
  $('mute').onclick = () => { audio.init(); audio.toggleMute(); updateSoundLabels(); };
  updateSoundLabels();
  $('btn-fs').onclick = () => toggleFullscreen();
  $('pause-fs').onclick = () => toggleFullscreen();
  $('btn-install').onclick = async () => {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { /* تجاهل */ } installEvt = null; $('btn-install').classList.add('hidden'); }
  };
  if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) { $('btn-fs').classList.add('hidden'); $('pause-fs').classList.add('hidden'); }
  $('emolist').innerHTML = EMOTES.map((e, i) => `<button data-i="${i}">${e}</button>`).join('');
  $('emo').onclick = () => $('emolist').classList.toggle('hidden');
  $('emolist').onclick = (e) => { const b = e.target.closest('button'); if (b) { emote(+b.dataset.i); $('emolist').classList.add('hidden'); } };
  $('pause').onclick = () => setPause(true);
  $('pause-resume').onclick = () => setPause(false);
  $('pause-quit').onclick = () => leaveToMenu();
  $('pause-sound').onclick = () => { audio.init(); audio.toggleMute(); updateSoundLabels(); };
  addEventListener('keydown', (e) => {
    // في الحوار: Enter أو المسافة للمتابعة، وEsc للاعتذار
    if (S.adv && S.adv.talk && !S.paused) {
      if (['Enter', 'Space', 'KeyF'].includes(e.code)) { e.preventDefault(); if (!e.repeat) S.adv.answer(true); } else if (e.code === 'Escape') S.adv.answer(false);
      return;
    }
    if (S.adv && S.adv.cut) return;
    if ((e.code === 'Escape' || e.code === 'KeyP') && S.mode === 'race' && !S.demo && !S.resultsShown) {
      if (!S.paused) setPause(true); else setPause(false);
    }
  });
  buildGasPicker();
  buildAssistPicker();
  buildSpeedPicker();
  buildDiffPicker();
  $('res-menu').onclick = leaveToMenu;
  $('res-again').onclick = () => {
    const sg = stageNow();
    if (S.solo && S.run.type === 'cup') nextCup();
    else if (sg && S.run.stars) {
      const nx = STAGES[STAGES.indexOf(sg) + 1];
      if (nx) { S.stageId = nx.id; startSolo(); } else { leaveToMenu(); $('btn-solo').click(); }
    } else if (S.solo) startSolo();
    else { S.racing = false; enterLobby(); broadcastLobby(); }
  };
  $('res-retry').onclick = startSolo;
  $('lobby-leave').onclick = leaveToMenu;
  $('lobby-start').onclick = hostStart;
  $('bots').oninput = () => { S.botCount = +$('bots').value; $('bots-n').textContent = AR(S.botCount); broadcastLobby(); };
  $('copy').onclick = async () => {
    const link = $('link').value;
    try { await navigator.clipboard.writeText(link); } catch { $('link').select(); document.execCommand('copy'); }
    $('copy').textContent = 'تم النسخ ✓';
    setTimeout(() => ($('copy').textContent = 'نسخ الرابط'), 1500);
  };
  $('share').onclick = () => {
    const link = $('link').value;
    if (navigator.share) navigator.share({ title: 'رالي الرمال', text: 'تعال سابقني في رالي الرمال! 🏎️🐪', url: link }).catch(() => {});
    else window.open('https://wa.me/?text=' + encodeURIComponent('تعال سابقني في رالي الرمال! 🏎️🐪 ' + link));
  };
  $('whatsapp').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent('تعال سابقني في رالي الرمال! 🏎️🐪 ' + $('link').value));
}

// بدء اللعب الفردي حسب النوع المختار
function startSolo() {
  audio.init();
  S.solo = true; S.mode = 'race';
  const me = { id: 'me', name: S.name, char: S.char, skin: skin() };
  // تنطلق من وسط الصف: أمامك من تتجاوزه وخلفك من يطاردك
  const grid = () => { const b = botRoster([me], 5); return [...b.slice(0, 2), me, ...b.slice(2)]; };
  if (S.play === 'cup') {
    S.run = { type: 'cup', cup: CUPS.find((c) => c.id === S.cupId) || CUPS[0], i: 0, pts: {}, roster: grid() };
    return cupRace();
  }
  if (S.play === 'trip') {
    const st = STAGES.find((s, i) => s.id === S.stageId && isOpen(i)) || nextStage(), duel = st.goal === 'duel';
    S.stageId = st.id; S.courseId = st.course;
    S.run = { type: 'stage', st, stars: 0 };
    const opts = { teams: false, bmode: st.goal === 'lives' ? 'lives' : 'points', gspeed: S.gspeed };
    const arena = courseById(st.course).kind === 'arena';
    return startRace(assignTeams(st.goal === 'time' ? [me] : duel ? [...botRoster([me], 1), me] : arena ? [me, ...botRoster([me], 5)] : grid(), false), false, st.course, opts);
  }
  if (S.play === 'adv') {
    S.run = { type: 'adv' }; S.courseId = S.landId;
    return startRace(assignTeams([me], false), false, S.landId, { teams: false, bmode: 'lives', gspeed: S.gspeed });
  }
  const course = S.play === 'time' && courseById(S.courseId).kind !== 'race' ? 'desert' : S.courseId;
  if (S.play === 'time') {
    S.run = { type: 'time' };
    return startRace(assignTeams([me], false), false, course, { teams: false, bmode: 'points', gspeed: S.gspeed });
  }
  S.run = { type: 'race' };
  const arena = courseById(course).kind === 'arena';
  const opts = { teams: teamsOn(arena), bmode: S.bmode, gspeed: S.gspeed, rmode: S.rmode };
  startRace(assignTeams(arena ? [me, ...botRoster([me], 5)] : grid(), opts.teams), false, course, opts);
}

// الراية والكرة بفريقين دائماً، والوحش بلا فرق
const teamsOn = (arena) => ((arena ? S.bmode === 'monster' : S.rmode === 'knock') ? false : S.teams || (arena && (S.bmode === 'flag' || S.bmode === 'ball')));

// ---------- الكأس ----------
function cupRace() {
  const r = S.run;
  // يبدأ المتصدر من الخلف في السباقات التالية: منافسة حتى النهاية
  const order = [...r.roster]; if (r.i) order.sort((a, b) => (r.pts[a.id] || 0) - (r.pts[b.id] || 0));
  startRace(assignTeams(order, false), false, r.cup.courses[r.i], { teams: false, bmode: 'points', gspeed: S.gspeed });
}
function nextCup() {
  const r = S.run;
  ranking().forEach((k, i) => { r.pts[k.id] = (r.pts[k.id] || 0) + (CUP_POINTS[i] || 0); });
  r.i++;
  if (r.i < r.cup.courses.length) { cupRace(); return; }
  // التتويج
  const top = [...r.roster].sort((a, b) => (r.pts[b.id] || 0) - (r.pts[a.id] || 0)), place = top.findIndex((e) => e.id === 'me') + 1;
  const big = r.cup.courses.length > 3 ? 2 : 1, prize = [120, 70, 40][place - 1] * big || 15 * big;
  clearRace();
  S.demo = true; S.started = false;
  $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('results').classList.add('hidden');
  document.body.classList.remove('racing');
  stage.podium(track, top);
  cupResult(r.cup.id, place); earn(prize); showWallet();
  $('pod-title').textContent = place === 1 ? `بطل ${r.cup.name}! 🏆` : place <= 3 ? `المركز ${ORD[place - 1]} في ${r.cup.name} ${['', '🥈', '🥉'][place - 1]}` : `أنهيت ${r.cup.name} في المركز ${ORD[place - 1]}`;
  $('pod-text').innerHTML = `${AR(r.pts.me || 0)} نقطة · <i class="coin"></i> <b>+${AR(prize)}</b>` + (place > 3 ? '<br>حاول مرة أخرى لتصعد إلى المنصّة!' : '');
  $('podium').classList.remove('hidden');
  audio.play(place <= 3 ? 'win' : 'lose'); audio.startMusic('menu');
}

// نهاية ضد الوقت: مقارنة بالرقم القياسي والميداليات
function finishTime(k) {
  const id = track.course.id, sp = S.cur.gspeed, key = S.run.key, t = k.finishTime, old = progress.records[key], par = parOf(id, sp);
  const rec = !old || t < old, medal = medalOf(t, id, sp), better = rec && medal && medal !== (old ? medalOf(old, id, sp) : '');
  if (rec) { progress.records[key] = t; saveGhost(key, S.char, skin(), S.run.rec.a); }
  grant(-1, (rec ? 10 : 3) + (better ? { '🥇': 40, '🥈': 25, '🥉': 15 }[medal] : 0), rec ? 'رقم جديد' : 'إكمال الحلبة');
  showMsg(rec ? 'رقم قياسي جديد! ⚡' : `${medal || '🏁'} ${fmtTime(t)}`, 'go');
  audio.play(rec || medal ? 'win' : 'lose');
  if (rec) { fx.confetti(k.pos); k.cheer = 60; }
  const row = (a, b, c = '') => `<tr class="${c}"><td>${a}</td><td>${b[0]}</td><td>${b[1]}</td></tr>`;
  const next = par.findIndex((p) => t <= p), goal = next < 0 ? 2 : next - 1;
  S.run.done = row(medal || '🏁', ['زمنك', fmtTime(t)], 'me') + row('⚡', [rec && old ? 'رقمك السابق' : 'أفضل زمن لك', fmtTime(old || t)])
    + S.laps.map((l, i) => row(AR(i + 1), [`اللفة ${['الأولى', 'الثانية', 'الثالثة'][i]}${l === Math.min(...S.laps) ? ' (الأسرع)' : ''}`, fmtTime(l)])).join('')
    + (goal >= 0 ? row(['🥇', '🥈', '🥉'][goal], ['الهدف التالي', fmtTime(par[goal])]) : '');
}

function showStage() {
  const sel = S.play === 'trip' && document.querySelector('#solo-courses .stage.sel');
  if (sel && S.stageId !== STAGES[0].id) sel.scrollIntoView({ block: 'center' });
}
// أول مرحلة لم تُنجز هي المختارة عند فتح الرحلة
function pickStage() {
  const i = STAGES.findIndex((s) => s.id === S.stageId);
  if (i < 0 || !isOpen(i) || starsOf(S.stageId)) S.stageId = nextStage().id;
  selectCourse(STAGES.find((s) => s.id === S.stageId).course);
}
// الحلبة المختارة تناسب نوع اللعب (عوالم المغامرات للمغامرات وحدها)
function fitCourse(play) {
  const c = courseById(S.courseId), kind = play === 'arena' ? 'arena' : 'race';
  if (play === 'trip') pickStage(); else if (play === 'adv') selectCourse(S.landId);
  else if (kind === 'arena' && (S.bmode === 'ball') !== (c.only === 'ball')) selectCourse(S.bmode === 'ball' ? 'pitch' : 'fort');
  else if (c.kind !== kind || c.hidden) selectCourse(COURSES.find((e) => e.kind === kind).id);
}
// بطاقات اختيار الحلبة (سباق / معركة)
function renderCoursePicker(el, readonly) {
  const cur = courseById(S.courseId), solo = el.id === 'solo-courses';
  // في الغرفة: سباق أو معركة. وفي اللعب الفردي أيضاً الكأس وضد الوقت
  const tab = solo ? S.play : cur.kind, arena = tab === 'arena', trip = tab === 'trip', adv = tab === 'adv';
  const T = [['trip', '🗺️ الرحلة'], ['adv', '🧭 مغامرات'], ['race', '🏁 سباق'], ['cup', '🏆 كأس'], ['time', '⏱️ ضد الوقت'], ['arena', '⚔️ معركة']].filter((t) => solo || t[0] === 'race' || t[0] === 'arena');
  let html = readonly ? '' : `<div class="ptabs n${T.length}">${T.map(([k, n]) => `<button class="ptab ${tab === k ? 'sel' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>`;
  // خيارات اللعب
  const flagMode = arena && (S.bmode === 'flag' || S.bmode === 'ball'), mon = arena && S.bmode === 'monster';
  const optRow = (label, items) => `<div class="popts"><span>${label}</span><div class="pbtns${items.length === 3 ? ' three' : items.length === 5 ? ' five' : ''}">${items.map(([k, v, t, on]) => `<button class="popt ${on ? 'sel' : ''}" data-k="${k}" data-v="${v}" ${readonly ? 'disabled' : ''}>${t}</button>`).join('')}</div></div>`;
  let opts = arena ? optRow('نوع المعركة', [['bmode', 'points', '🎯 نقاط', S.bmode === 'points'], ['bmode', 'lives', '❤️ أرواح', S.bmode === 'lives'], ['bmode', 'flag', '🚩 الراية', S.bmode === 'flag'], ['bmode', 'ball', '⚽ كرة', S.bmode === 'ball'], ['bmode', 'monster', '👹 الوحش', S.bmode === 'monster']])
    : optRow('سرعة السباق', [['gspeed', 'slow', '🐢 هادئة', S.gspeed === 'slow'], ['gspeed', 'normal', '🚗 عادية', S.gspeed === 'normal'], ['gspeed', 'fast', '🚀 سريعة', S.gspeed === 'fast']]);
  const knock = tab === 'race' && S.rmode === 'knock';
  if (tab === 'race') opts = optRow('نوع السباق', [['rmode', 'laps', '🏁 لفات', !knock], ['rmode', 'knock', '🔥 إقصاء', knock]]) + opts;
  if (adv) opts = '';
  if (solo && tab !== 'time' && !trip && !adv) opts += optRow('المنافسون', [['diff', 'easy', '😊 سهل', S.diff === 'easy'], ['diff', 'normal', '🙂 متوسط', S.diff === 'normal'], ['diff', 'hard', '😈 صعب', S.diff === 'hard']]);
  if (knock) opts += `<p class="phint">🔥 لا لفات ولا خط نهاية: بعد ${AR(KO_FIRST)} ثانية يخرج صاحب المركز الأخير، ثم يخرج واحد كل ${AR(KO_EVERY)} ثانية. آخر من يبقى يفوز.</p>`;
  if ((tab === 'race' || arena) && !mon && !knock) opts += optRow('اللعب', [['teams', '0', '👤 كلٌّ لنفسه', !S.teams && !flagMode], ['teams', '1', '👥 فريقان', S.teams || flagMode]]);
  if (arena && S.bmode === 'points') opts += `<p class="phint">🎯 كل إصابة لخصم = نقطة. من يُصاب يدور ثم يكمل فوراً مع حماية قصيرة، ولا أحد يخرج من المعركة. أول من يصل ${AR(POINTS_TO_WIN)} نقاط يفوز (والفريق ${AR(TEAM_POINTS_TO_WIN)}).</p>`;
  if (arena && S.bmode === 'lives') opts += `<p class="phint">❤️ لكل متسابق ${AR(LIVES)} أرواح. كل إصابة تُفقده روحاً، وآخر من يبقى يفوز.</p>`;
  if (mon) opts += `<p class="phint">👹 أحدكم وحش بسيارة ضخمة، والبقية تهرب أو تتعاون عليه، ثم ينتقل الدور. الوحش: +٢ لكل من يمسكه. البقية: +١ لكل إصابة فيه، و+٢ لمن ينجو، و+٣ لمن يهزمه.</p>`;
  else if (arena && S.bmode === 'ball') opts += `<p class="phint">⚽ ${TEAMS[0].icon} ${TEAMS[0].name} ضد ${TEAMS[1].icon} ${TEAMS[1].name}: ادفع الكرة العملاقة إلى مرمى الخصم، وأسلحتك تقذفها أيضاً. أول فريق يسجّل ${AR(GOALS_TO_WIN)} أهداف يفوز.</p>`;
  else if (flagMode) opts += `<p class="phint">🚩 خذ الراية من وسط الساحة وأوصلها لقاعدة فريقك (الدائرة الملونة). من يُصاب تسقط منه الراية. أول فريق يسجّل ${AR(CAPS_TO_WIN)} مرات يفوز.</p>`;
  else if (S.teams && !mon && !knock && (tab === 'race' || arena)) opts += `<p class="phint">👥 فريق ${TEAMS[0].icon} ${TEAMS[0].name} ضد فريق ${TEAMS[1].icon} ${TEAMS[1].name}. أسلحتك لا تصيب زملاءك.${tab === 'race' ? ' نقاط الفريق = مجموع نقاط مراكز أعضائه.' : ''}</p>`;
  if (trip) opts += `<p class="phint">🗺️ مراحل تأخذك من الكثبان إلى مدينة المستقبل، ولكل مرحلة هدف. نجمة واحدة تفتح المرحلة التالية، وكل نجمة جديدة بـ١٥ ديناراً. <b class="starsum">⭐ ${AR(totalStars())}/${AR(MAX_STARS)}</b></p>`;
  const land = landById(S.landId);
  if (adv) {
    opts += `<div class="lands">${LANDS.map((l) => `<button class="land ${l === land ? 'sel' : ''}" data-land="${l.id}" style="--a:${l.card[0]};--b:${l.card[1]}"><span>${l.icon}</span><b>${l.name}</b><small>${l.text}</small><i>${l.token.icon} ${AR(tokenCount(l))}/${AR(l.total)}${questDone(l.quests[l.total].id) ? ' 👑' : ''}</i></button>`).join('')}</div>`;
    opts += `<p class="phint">${land.hint} <b class="starsum">🎁 ${AR(chestCount(land))}/${AR(CHESTS)}</b></p>`;
  }
  if (tab === 'cup') opts += '<p class="phint">🏆 سباقات متتالية تجمع فيها النقاط: ١٠ للأول ثم ٨ و٦ و٥ و٤ و٣، وفي النهاية حفل تتويج وجائزة كبيرة.</p>';
  if (tab === 'time') opts += '<p class="phint">⏱️ وحدك في الحلبة مع ٣ بُسُط ريح. تسابق شبح أفضل محاولة لك، واكسر أزمنة الميداليات.</p>';
  html += `<div class="popts-box">${opts}</div><div class="pcards">`;
  if (trip) {
    html += STAGES.map((st, i) => {
      const c = courseById(st.course), open = isOpen(i), n = starsOf(st.id);
      return `<button class="pcard stage ${st.id === S.stageId ? 'sel' : ''} ${open ? '' : 'locked'} ${st.boss ? 'boss' : ''}" data-stage="${st.id}" style="--a:${c.card[0]};--b:${c.card[1]}" ${open ? '' : 'disabled'}><span class="num">${open ? AR(i + 1) : '🔒'}</span>
      <span class="ptxt"><b>${st.name}</b><small>${c.icon} ${c.name}</small><em>${open ? `${GOALS[st.goal].icon} ${GOALS[st.goal].text(st)}` : 'احصل على نجمة من المرحلة السابقة لتفتحها'}</em></span><span class="stars">${open ? starRow(n) : ''}</span></button>`;
    }).join('');
  } else if (adv) {
    const sel = land.quests.find((q) => q.id === S.questId); if (!sel || !questOpen(sel)) S.questId = '';
    html += [{ id: '', icon: land.icon, name: 'تجوّل حر', who: land.name, goal: 'ادخل العالم وابحث عن المغامرات والكنوز بنفسك' }, ...land.quests].map((q) => {
      const open = !q.id || questOpen(q), done = q.id && questDone(q.id);
      return `<button class="pcard quest ${q.id === S.questId ? 'sel' : ''} ${open ? '' : 'locked'} ${q.boss ? 'boss' : ''}" data-quest="${q.id}" style="--a:${q.boss ? '#8a2be2' : land.card[0]};--b:${q.boss ? '#5a2a7a' : land.card[1]}" ${open ? '' : 'disabled'}><span class="pic">${open ? q.icon : '🔒'}</span>
      <span class="ptxt"><b>${q.name}</b><small>${q.who}</small><em>${open ? q.goal : `تُفتح ومعك ${tokens(land, q.need)}`}</em></span>${done ? `<span class="medal">${q.boss ? '👑' : land.token.icon}</span>` : ''}</button>`;
    }).join('');
  } else if (tab === 'cup') {
    html += CUPS.map((c) => `<button class="pcard ${c.id === S.cupId ? 'sel' : ''}" data-cup="${c.id}" style="--a:${c.card[0]};--b:${c.card[1]}"><span class="pic">${c.icon}</span>
      <span class="ptxt"><b>${c.name}</b><small>${AR(c.courses.length)} سباقات</small><em>${c.courses.map((i) => courseById(i).name).join(' ← ')}</em></span><span class="medal">${progress.cups[c.id] ? ['🥇', '🥈', '🥉'][progress.cups[c.id] - 1] : ''}</span></button>`).join('');
  } else {
    html += (readonly ? [cur] : COURSES.filter((c) => !c.hidden && c.kind === (arena ? 'arena' : 'race') && (!arena || (c.only === 'ball') === (S.bmode === 'ball')))).map((c) => {
      const rec = tab === 'time' ? progress.records[timeKey(c.id)] : 0;
      return `<button class="pcard ${c.id === S.courseId ? 'sel' : ''}" data-id="${c.id}" style="--a:${c.card[0]};--b:${c.card[1]}" ${readonly ? 'disabled' : ''}>
      <span class="pic">${c.icon}</span>
      <span class="ptxt"><b>${c.name}</b><small>${c.place}</small><em>${tab === 'time' ? (rec ? `أفضل زمن لك: ${fmtTime(rec)}` : 'لم تسجّل زمناً بعد') + ` · 🥇 ${fmtTime(parOf(c.id)[0])}` : c.desc}${progress.cuts.includes(c.id) ? ' 🗝️' : ''}</em></span>${rec ? `<span class="medal">${medalOf(rec, c.id, S.gspeed)}</span>` : ''}
    </button>`; }).join('');
  }
  el.innerHTML = html + '</div>';
  el.querySelectorAll('.popt').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.k === 'gspeed') { S.gspeed = b.dataset.v; localStorageSet('rimal-gspeed', S.gspeed); buildSpeedPicker(); }
    else if (b.dataset.k === 'diff') { S.diff = b.dataset.v; localStorageSet('rimal-diff', S.diff); buildDiffPicker(); }
    else if (b.dataset.k === 'teams') { S.teams = b.dataset.v === '1'; localStorageSet('rimal-teams', S.teams ? '1' : '0'); if (!S.teams && (S.bmode === 'flag' || S.bmode === 'ball')) { S.bmode = 'points'; localStorageSet('rimal-bmode', 'points'); fitCourse('arena'); } }
    else if (b.dataset.k === 'rmode') { S.rmode = b.dataset.v; localStorageSet('rimal-rmode', S.rmode); }
    else { S.bmode = b.dataset.v; localStorageSet('rimal-bmode', S.bmode); fitCourse('arena'); }
    renderCoursePicker(el, readonly);
    if (net.isHost) broadcastLobby();
    audio.init(); audio.play('click');
  }));
  el.querySelectorAll('.land').forEach((b) => b.addEventListener('click', () => {
    S.landId = b.dataset.land; S.questId = ''; localStorageSet('rimal-land', S.landId); selectCourse(S.landId);
    renderCoursePicker(el, readonly);
    audio.init(); audio.play('click');
  }));
  el.querySelectorAll('.ptab').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.tab;
    if (solo) { S.play = k; localStorageSet('rimal-play', k); }
    fitCourse(k);
    renderCoursePicker(el, readonly);
    if (solo) showStage();
    audio.init(); audio.play('click');
  }));
  el.querySelectorAll('.pcard').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.quest !== undefined) S.questId = b.dataset.quest; else if (b.dataset.stage) { S.stageId = b.dataset.stage; selectCourse(STAGES.find((s) => s.id === S.stageId).course); } else if (b.dataset.cup) { S.cupId = b.dataset.cup; selectCourse(CUPS.find((c) => c.id === S.cupId).courses[0]); } else selectCourse(b.dataset.id);
    renderCoursePicker(el, readonly);
    audio.init(); audio.play('click');
  }));
  if (solo) $('select-go').textContent = trip ? 'ابدأ المرحلة! 🗺️' : adv ? 'إلى المغامرة! 🧭' : tab === 'cup' ? 'ابدأ الكأس! 🏆' : tab === 'time' ? 'تحدَّ الزمن! ⏱️' : arena ? (S.bmode === 'ball' ? 'ابدأ المباراة! ⚽' : mon ? 'أطلق الوحش! 👹' : S.bmode === 'flag' ? 'ابدأ اخطف الراية! 🚩' : 'ابدأ المعركة! ⚔️') : knock ? 'ابدأ الإقصاء! 🔥' : 'ابدأ السباق! 🏁';
}

function selectCourse(id) {
  if (id === S.courseId) return;
  S.courseId = id;
  localStorageSet('rimal-course', id);
  startDemo(); // معاينة حية للحلبة في الخلفية
  if (net.isHost) broadcastLobby();
}

// ملء الشاشة مع تدوير أفقي (مفيد جداً على الجوال: يخفي شريط المتصفح)
function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
async function toggleFullscreen(force) {
  const el = document.documentElement;
  try {
    if (force === false || (force === undefined && isFullscreen())) {
      if (isFullscreen()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else if (!isFullscreen()) {
      await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    }
  } catch (e) { /* غير مدعوم في هذا المتصفح */ }
  updateFsLabels();
}
function updateFsLabels() {
  const t = isFullscreen() ? '⛶ إلغاء ملء الشاشة' : '⛶ ملء الشاشة';
  for (const id of ['btn-fs', 'pause-fs']) { const el = $(id); if (el) el.textContent = t; }
}
document.addEventListener('fullscreenchange', updateFsLabels);
document.addEventListener('webkitfullscreenchange', updateFsLabels);

// التثبيت كتطبيق (يظهر الزر عندما يسمح المتصفح بذلك)
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('btn-install').classList.remove('hidden'); });
addEventListener('appinstalled', () => { $('btn-install').classList.add('hidden'); installEvt = null; });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

function updateSoundLabels() {
  $('mute').textContent = audio.muted ? '🔇' : '🔊';
  $('pause-sound').textContent = audio.muted ? 'الصوت: مطفأ 🔇' : 'الصوت: يعمل 🔊';
}

// صعوبة المنافسين الآليين: تحدد سرعتهم (في اللعب الجماعي يُطبَّق إعداد المضيف)
const DIFF = { easy: [0.86, 0.05], normal: [0.93, 0.06], hard: [1.0, 0.05] };
function botSkill() { const sg = stageNow(); if (sg && sg.skill) return sg.skill; const [b, r] = DIFF[sg ? sg.diff : S.diff] || DIFF.normal; return b + Math.random() * r; }
function buildDiffPicker() {
  document.querySelectorAll('#diff .ctl-opt').forEach((b) => {
    b.classList.toggle('sel', b.dataset.d === S.diff);
    b.onclick = () => { S.diff = b.dataset.d; localStorageSet('rimal-diff', S.diff); buildDiffPicker(); };
  });
}

// سرعة اللعبة من الإعدادات أيضاً (وفي اللعب الفردي تُطبَّق فوراً حتى أثناء السباق)
function buildSpeedPicker() {
  // المعركة لها سرعة ثابتة: لا يظهر الخيار أثناءها
  $('gsp-box').classList.toggle('hidden', S.mode === 'race' && !S.demo && isBattle());
  document.querySelectorAll('#gsp .ctl-opt').forEach((b) => {
    b.classList.toggle('sel', b.dataset.s === S.gspeed);
    b.onclick = () => {
      S.gspeed = b.dataset.s;
      localStorageSet('rimal-gspeed', S.gspeed);
      // في اللعب الفردي يُطبَّق فوراً على السباق الجاري
      if (S.mode === 'race' && !S.demo && S.solo) { S.cur.gspeed = S.gspeed; if (!S.adv) KART_TUNE.speed = matchSpeed(); }
      if (net.isHost && S.mode === 'lobby') broadcastLobby();
      buildSpeedPicker();
    };
  });
}

function buildMusicPicker() {
  document.querySelectorAll('#music .ctl-opt').forEach((b) => {
    b.classList.toggle('sel', (b.dataset.mu === '1') === audio.music);
    b.onclick = () => { audio.init(); if ((b.dataset.mu === '1') !== audio.music) audio.toggleMusic(); buildMusicPicker(); };
  });
}

function buildAssistPicker() {
  document.querySelectorAll('#assist .ctl-opt').forEach((b) => {
    b.classList.toggle('sel', (b.dataset.a === '1') === S.assist);
    b.onclick = () => { S.assist = b.dataset.a === '1'; localStorageSet('rimal-assist', S.assist ? '1' : '0'); buildAssistPicker(); };
  });
}

function buildGasPicker() {
  document.querySelectorAll('#bgas .ctl-opt').forEach((b) => {
    b.classList.toggle('sel', b.dataset.g === S.battleGas);
    b.onclick = () => {
      S.battleGas = b.dataset.g;
      localStorageSet('rimal-bgas', S.battleGas);
      buildGasPicker();
      if (S.mode === 'race' && !S.demo) input.setAutoGas(!(isBattle() && S.battleGas === 'manual'));
    };
  });
}

// الإيقاف المؤقت: يشمل جميع اللاعبين في اللعب الجماعي
function setPause(on, by = S.name, remote = false) {
  if (S.mode !== 'race' || S.demo) return;
  if (on) {
    if (S.paused && S.resumeT <= 0) return;
    S.paused = true; S.resumeT = 0; S.pauseBy = by;
    $('pause-who').textContent = S.solo ? 'اضبط الإعدادات ثم تابع اللعب.' : remote ? `أوقف ${by} اللعبة لجميع اللاعبين.` : 'أوقفتَ اللعبة لجميع اللاعبين.';
    $('pause-settings').appendChild($('settings-block'));
    buildSpeedPicker();
    const quest = S.adv && S.adv.q && !S.adv.after;
    $('pause-restart').classList.toggle('hidden', !S.solo || S.run.type === 'cup' || (!!S.adv && !quest));
    $('pause-restart').textContent = S.adv ? 'أعد المهمة ↻' : 'إعادة من البداية ↻'; $('pause-drop').classList.toggle('hidden', !quest);
    if (isTime() || S.adv) $('gsp-box').classList.add('hidden');
    $('pause-menu').classList.remove('hidden');
    audio.quiet();
    input.resetTouch();
  } else {
    if (!S.paused || S.resumeT > 0) return;
    S.resumeT = 3;
    $('settings-host').appendChild($('settings-block')); $('gsp-box').classList.remove('hidden');
    $('pause-menu').classList.add('hidden');
    if (!S.solo && remote) showMsg(`${by} استأنف اللعب`, 'item');
  }
  if (!remote) rsend({ t: 'ev', k: 'pause', on, by: S.name });
}

function leavePause() {
  S.paused = false; S.resumeT = 0;
  $('pause-menu').classList.add('hidden');
  $('settings-host').appendChild($('settings-block')); $('gsp-box').classList.remove('hidden');
}

function leaveToMenu() {
  leavePause();
  input.setAutoGas(true);
  if (net.online) net.close();
  S.solo = true; S.racing = false; S.mode = 'menu'; S.lobby = [];
  S.run = { type: 'race' }; S.lastIntro = null;
  showScreen('menu');
}

// ---------- الغرفة (اللعب الجماعي) ----------
function setStatus(t) { $('status').textContent = t; }

async function hostRoom() {
  if (courseById(S.courseId).hidden) fitCourse('race'); // أرض الحكايات للعب الفردي
  readName(); audio.init();
  setStatus('جارٍ إنشاء الغرفة…');
  try {
    const code = await net.host();
    S.solo = false;
    S.lobby = [{ id: net.id, name: S.name, char: S.char, skin: skin(), title: myTitle() }]; if (courseById(S.courseId).kind === 'arena') fitCourse('arena'); S.run = { type: 'race' };
    S.racing = false;
    const base = location.origin + location.pathname;
    const extra = params.get('peerhost') ? `&peerhost=${params.get('peerhost')}&peerport=${params.get('peerport') || ''}&peersecure=${params.get('peersecure') || ''}` : '';
    $('link').value = `${base}?room=${code}${extra}`;
    $('room-code').textContent = code;
    setStatus('');
    enterLobby();
  } catch (e) {
    console.error(e);
    setStatus('تعذّر إنشاء الغرفة. تحقق من اتصالك بالإنترنت ثم حاول مجدداً.');
  }
}

async function joinRoom(code) {
  if (!code) return;
  readName(); audio.init();
  setStatus('جارٍ الاتصال بالغرفة ' + code + '…');
  try {
    await net.join(code);
    S.solo = false; S.run = { type: 'race' };
    net.send({ t: 'hello', name: S.name, char: S.char, skin: skin(), title: myTitle() }, false);
    $('room-code').textContent = code;
    $('link').value = location.href;
    setStatus('');
    enterLobby();
  } catch (e) {
    console.error(e);
    net.close();
    setStatus('تعذّر الاتصال بالغرفة. تأكد من الرابط وأن صديقك ما زال في الغرفة.');
  }
}

function enterLobby() {
  S.mode = 'lobby';
  if (!S.demo || stage.mode) startDemo();
  showScreen('lobby');
  renderLobby();
}

function renderLobby(info = {}) {
  const host = net.isHost;
  $('lobby-host-ctrl').classList.toggle('hidden', !host);
  $('lobby-wait').classList.toggle('hidden', host);
  $('lobby-wait').textContent = info.racing ? 'السباق جارٍ الآن… ستنضم إلى السباق القادم.' : 'بانتظار المضيف ليبدأ السباق…';
  const max = Math.max(0, MAX_PLAYERS - S.lobby.length);
  $('bots').max = max;
  if (S.botCount > max) S.botCount = max;
  $('bots').value = S.botCount;
  $('bots-n').textContent = AR(S.botCount);
  renderCoursePicker($('lobby-courses'), !host);
  $('lobby-start').textContent = courseById(S.courseId).kind === 'arena' ? 'ابدأ المعركة! ⚔️' : 'ابدأ السباق! 🏁';
  $('players').innerHTML = S.lobby.map((p, i) => `<li><i style="background:#${new THREE.Color(CHARS[p.char % CHARS.length].color).getHexString()}"></i>
    <b>${esc(p.name)}</b> <small>${CHARS[p.char % CHARS.length].name}</small>${titleText(cleanTitle(p.title)) ? ` <small class="ttl">${titleText(cleanTitle(p.title))}</small>` : ''}${i === 0 ? ' <span class="tag">المضيف</span>' : ''}${p.id === net.id ? ' <span class="tag you">أنت</span>' : ''}</li>`).join('')
    + (S.botCount ? `<li class="botsline">🤖 + ${AR(S.botCount)} متسابقين آليين</li>` : '');
}

function broadcastLobby() {
  if (!net.isHost) return;
  net.send({ t: 'lobby', players: S.lobby, bots: S.botCount, racing: S.racing, course: S.courseId, teams: S.teams, bmode: S.bmode, gspeed: S.gspeed, rmode: S.rmode }, false);
  if (S.mode === 'lobby') renderLobby();
}

function hostStart() {
  if (!net.isHost) return;
  audio.init();
  const humans = S.lobby.slice(0, MAX_PLAYERS);
  const opts = { teams: teamsOn(courseById(S.courseId).kind === 'arena'), bmode: S.bmode, gspeed: S.gspeed, wx: rollWeather(), rmode: S.rmode };
  const roster = assignTeams([...humans, ...botRoster(humans, Math.min(S.botCount, MAX_PLAYERS - humans.length))], opts.teams);
  S.racing = true;
  net.send({ t: 'start', roster, course: S.courseId, opts }, false);
  startRace(roster, false, S.courseId, opts);
}

net.onJoin = () => { /* ننتظر رسالة hello */ };
net.onLeave = (id) => {
  S.lobby = S.lobby.filter((p) => p.id !== id);
  removeKart(id);
  net.send({ t: 'left', id }, false);
  broadcastLobby();
};
net.onDisconnect = () => {
  if (S.solo) return;
  alert('انقطع الاتصال بالمضيف.');
  leaveToMenu();
};

function removeKart(id) {
  const k = S.karts.get(id);
  if (k && !S.demo) { k.dispose(scene); S.karts.delete(id); }
}

net.onMessage = (m) => {
  switch (m.t) {
    case 'hello': {
      if (!net.isHost) return;
      if (S.lobby.length >= MAX_PLAYERS) { net.sendTo(m.from, { t: 'full' }); return; }
      if (!S.lobby.find((p) => p.id === m.from)) S.lobby.push({ id: m.from, name: cleanName(m.name), char: cleanChar(m.char), skin: cleanSkin(m.skin), title: cleanTitle(m.title) });
      broadcastLobby();
      break;
    }
    case 'full': alert('الغرفة ممتلئة.'); leaveToMenu(); break;
    case 'lobby': {
      if (net.isHost) return;
      S.lobby = Array.isArray(m.players) ? m.players : [];
      S.botCount = m.bots | 0;
      S.teams = !!m.teams; S.bmode = BMODES.includes(m.bmode) ? m.bmode : 'points';
      if (GSPEED[m.gspeed]) S.gspeed = m.gspeed; S.rmode = m.rmode === 'knock' ? 'knock' : 'laps';
      if (m.course && m.course !== S.courseId) { S.courseId = courseById(m.course).id; if (S.mode === 'lobby') startDemo(); }
      if (S.mode === 'race' && !m.racing) { S.mode = 'lobby'; enterLobby(); }
      if (S.mode === 'lobby') renderLobby(m);
      break;
    }
    case 'start':
      if (net.isHost || !Array.isArray(m.roster)) return;
      if (!m.roster.find((r) => r.id === net.id)) return; // لست في هذا السباق
      S.courseId = courseById(m.course).id;
      startRace(m.roster, false, S.courseId, { teams: !!(m.opts && m.opts.teams), bmode: m.opts && BMODES.includes(m.opts.bmode) ? m.opts.bmode : 'points', wx: m.opts && cleanWeather(m.opts.wx), gspeed: m.opts && GSPEED[m.opts.gspeed] ? m.opts.gspeed : 'normal', rmode: m.opts && m.opts.rmode === 'knock' ? 'knock' : 'laps' });
      break;
    case 'left': removeKart(m.id); break;
    case 'ball': if (!S.demo && isBall() && MODE && !isAuth()) MODE.receive(m); break;
    case 'mon': if (!S.demo && isMon() && MODE && !isAuth()) MODE.receive(m); break;
    case 'flag': {
      if (S.demo || !FLAG || isAuth()) return;
      const prevC = FLAG.carrier, prevS = [...FLAG.score];
      FLAG.carrier = m.c || null; FLAG.x = +m.x; FLAG.z = +m.z;
      if (Array.isArray(m.s)) FLAG.score = [m.s[0] | 0, m.s[1] | 0];
      for (const t of [0, 1]) if (FLAG.score[t] > prevS[t]) { const k = S.karts.get(prevC); if (k) k.caps++; onScore(t, k ? k.name : ''); }
      if (FLAG.carrier && FLAG.carrier !== prevC) { const k = S.karts.get(FLAG.carrier); if (k) onTake(k); }
      if (!FLAG.carrier && prevC === myId() && FLAG.score[0] === prevS[0] && FLAG.score[1] === prevS[1]) showMsg('سقطت منك الراية!', 'hit');
      break;
    }
    case 's': {
      if (S.demo || !Array.isArray(m.k)) return;
      for (const e of m.k) {
        const k = S.karts.get(e[0]);
        if (!k || k.owned) continue;
        k.target = { x: e[1], y: e[2], z: e[3], h: e[4], sp: e[5] };
        k.flags = e[6];
        k.prog = e[7];
        if (e[8] !== undefined) { k.lives = e[8]; k.hits = e[9]; k.orbit = e[10] | 0; }
        if (e[6] & F.OUT && !k.out) { k.out = true; k.outTime = k.outTime || S.raceT; }
        if (e[6] & F.FIN && !k.finished) { k.finished = true; k.finishTime = k.finishTime || S.raceT; }
      }
      break;
    }
    case 'ev': {
      if (S.demo) return;
      if (m.k === 'proj' && m.d) projs.spawn(m.d);
      else if (m.k === 'hit') {
        const p = m.pid && projs.list.get(m.pid);
        if (p) { soundAt(p.pos, 'boom'); projs.remove(m.pid, true); }
        // من أصاب خصماً يُحسب له (إن كان من سياراتنا)
        const att = S.karts.get(m.by), vic = S.karts.get(m.v);
        if (m.real && vic && !vic.owned) { vic.hurt(vic.ghoul ? 0.5 : 1); fx.scrap(vic.pos, vic.color, 6); }
        if (m.real) credit(att, vic, m.w);
        if (m.real && isMon()) MODE.score(att, vic, !!att && att.owned);
        else if (m.real && isBattle() && att && att.owned && m.v !== m.by) att.hits++;
        if (m.real && isBattle()) feedHit(m.by, m.v, m.w);
        if (m.real && isBattle() && !isBall() && att === S.me && m.v !== m.by) onMyScore(S.karts.get(m.v) || { name: '' });
        // المضيف يُسقط الراية من حاملها المصاب
        if (m.real && isFlag() && isAuth() && FLAG && FLAG.carrier === m.v) dropFlag(S.karts.get(m.v));
      }
      else if (m.k === 'out') {
        const k = S.karts.get(m.id);
        if (k && isKnock()) { S.koNext = S.raceT + koGap([...S.karts.values()].filter((o) => !o.out && o !== k)); S.koBeep = 9; if (!k.out) knockedOut(k, [...S.karts.values()].filter((o) => !o.out && o !== k).length); if (k === S.me && !k.out) { showMsg('خرجت من السباق! 🔥', 'hit'); audio.play('boom'); } }
        if (k && !k.out) { k.out = true; k.outTime = m.time; k.item = null; k.rolling = 0; fx.explode(k.pos.clone().setY(1), 0xff5a1a); soundAt(k.pos, 'boom'); }
      } else if (m.k === 'box') boxes.take(m.i);
      else if (m.k === 'storm') applyStorm(m.from, m.prog);
      else if (m.k === 'pow') { const k = S.karts.get(m.id); if (k && !k.owned && Number.isFinite(m.x) && Number.isFinite(m.z)) powers.burst(k.id, k.char, m.x, m.z); }
      else if (m.k === 'emo') emotes.show(S.karts.get(m.id), m.i | 0);
      else if (m.k === 'beat') { if (isMon() && !isAuth()) MODE.beat(S.karts.get(m.id)); }
      else if (m.k === 'swarm') applySwarm(m.from, +m.x, +m.z);
      else if (m.k === 'pause') setPause(!!m.on, cleanName(m.by), true);
      else if (m.k === 'fin') {
        const k = S.karts.get(m.id);
        if (k) { k.finished = true; k.finishTime = m.time; }
      }
      break;
    }
  }
};

// ---------- الحلقة الرئيسية ----------
let last = performance.now(), lastReal = last;
function frame(now) {
  requestAnimationFrame(frame);
  // على الأجهزة البطيئة: نقسم الإطار الطويل إلى خطوتين بدل إبطاء اللعبة
  const raw = Math.min(0.1, (now - last) / 1000);
  last = now;
  const steps = raw > 1 / 28 ? 2 : 1;
  let scale = 1;
  if (S.slowT > 0) { S.slowT -= raw; if (S.solo) scale = 0.3; }
  for (let i = 0; i < steps; i++) updateRace(raw * scale / steps);
  const dt = raw;
  if (!S.paused) { boxes.update(dt); coins.update(dt); fx.update(dt); emotes.update(dt, camera, S.me); }
  adaptQuality(now - lastReal > 0 ? (now - lastReal) / 1000 : 0); lastReal = now;
  U.uTime.value = (U.uTime.value + raw) % 10000;
  // إحساس السرعة: خطوط هواء عند الأطراف وضبابية خفيفة مع التعزيز
  const me = !S.demo && !S.paused && S.me && !S.me.out ? S.me : null;
  const rush = me && S.started && !me.finished ? Math.max(me.boostT > 0 || me.carpetT > 0 ? 1 : 0, Math.min(0.2, Math.max(0, me.speed / (KART_TUNE.speed || 1) - 38) * 0.02)) : 0;
  speedLines.update(rush, raw, camera.aspect);
  finalPass.uniforms.uBlur.value += ((rush >= 1 ? 0.045 : 0) - finalPass.uniforms.uBlur.value) * Math.min(1, raw * 6);
  if (QUALITY[S.quality].bloom) composer.render(); else renderer.render(scene, camera);
}

initMenu();
showScreen('menu');
requestAnimationFrame(frame);
// أداة للاختبار الآلي: تشغيل المحاكاة بسرعة دون رسم
window.__game = { S, net, renderer, scene, camera, fx, get track() { return track; }, projs, input, loadCourse, sim(n, dt = 1 / 30) { for (let i = 0; i < n; i++) { if (S.introT > 0 && !this.keepIntro) endIntro(); updateRace(dt); boxes.update(dt); coins.update(dt); fx.update(dt); emotes.update(dt, camera, S.me); } }, stage, audio, progress, powers, emotes, weather, emote, get MODE() { return MODE; } };
