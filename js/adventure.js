// جولة المغامرات: تتجول بحرية في أرض الحكايات، وتساعد أبطالها في سبع مهمات تستعيد بها الفوانيس، ثم تواجه الغول
import * as THREE from '../lib/three.module.min.js';
import { Kart, MAX_SPEED } from './kart.js';
import { Bot } from './ai.js';
import { maker, legs } from './hazards.js';
import { mergeStatic } from './scenery.js';
import { NPC_AT } from './tales.js';
import { progress, save, earn, RIDES } from './progress.js';
import { LAMP_RIDE } from './cars.js';

const AR = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const clock = (t) => { const s = Math.max(0, Math.ceil(t)); return AR(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); };
const P = (deg, d) => [Math.sin(deg * Math.PI / 180) * d, Math.cos(deg * Math.PI / 180) * d];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const ROAM = 0.6, FIGHT = 0.45; // سرعة التجول، وسرعة القتال الهادئة كما في المعارك
const TOP = MAX_SPEED * ROAM;

// need: كم فانوساً يلزم قبل أن تُفتح المهمة
export const QUESTS = [
  { id: 'pages', char: 3, who: 'شهرزاد', icon: '📜', name: 'الصفحات الطائرة', need: 0, goal: 'اجمع ٨ صفحات قبل انتهاء الوقت', n: 8, time: 65,
    ask: ['هبّت ريح فطارت صفحات كتابي كلها! بدونها لن تكتمل أي حكاية.', 'اجمع لي ٨ صفحات قبل أن تبتلعها الرمال.'], win: ['عادت الصفحات! وهذا أول الحكاية… فانوسك الذي وجدته بينها.'], lose: 'ضاعت الصفحات في الرمال…' },
  { id: 'donkey', char: 2, who: 'جحا', icon: '🐴', name: 'حمار جحا', need: 0, goal: 'الحق بالحمار والمسه ٣ مرات', n: 3, time: 80,
    ask: ['كنت أركب حماري بالمقلوب، فغضب وهرب! أو لعلي أنا الذي هربت منه؟', 'المسه ٣ مرات وسيهدأ. وانتبه: كلما لمسته قفز مبتعداً!'], win: ['أحسنت! كنت سأمسكه بنفسي لولا أنني كنت أبحث عنه في الجهة الأخرى.'], lose: 'الحمار أسرع مما تظن! استرح قليلاً ثم عد.' },
  { id: 'parcel', char: 4, who: 'سندباد', icon: '🏺', name: 'الجِرار الثمينة', need: 0, goal: 'أوصل ٤ جِرار، ولا تصدم الجدران', n: 4, hearts: 3, heart: '🏺',
    ask: ['وصلت سفينتي من رحلتها الثامنة محمّلة بجِرار نادرة.', 'أوصلها إلى أصحابها الأربعة. وكل صدمة قوية بجدار تكسر جرّة احتياطية!'], win: ['بضاعة سليمة وتاجر سعيد! خذ هذا الفانوس، وجدته في بطن حوت.'], lose: 'لم تصل البضاعة هذه المرة.' },
  { id: 'gates', char: 1, who: 'ليلى', icon: '🌬️', name: 'بوابات الريح', need: 0, goal: 'اعبر ١٢ بوابة بالترتيب', n: 12,
    ask: ['يقولون إنك سريع. أثبت ذلك!', 'اعبر بوابات الريح الاثنتي عشرة بالترتيب. كل بوابة تدفعك إلى التي بعدها.'], win: ['مذهل! ربما أدعك تسبقني يوماً ما… ربما.'], lose: 'هدأت الريح قبل أن تصل. حاول أن تأخذ المنعطفات أوسع.' },
  { id: 'falcon', char: 9, who: 'حمدان', icon: '🦅', name: 'ظلّ الصقر', need: 2, goal: 'ابقَ داخل دائرة الصقر ٢٠ ثانية', n: 20, time: 70,
    ask: ['صقري يعرف مكان الفانوس، لكنه لا يثق إلا بمن يقدر على مجاراته.', 'ابقَ داخل الدائرة المضيئة تحته حتى يطمئن إليك. لا تسبقه ولا تتأخر عنه!'], win: ['رضي عنك الصقر، وهذا نادر. الفانوس لك.'], lose: 'طار الصقر بعيداً. الصبر أهم من السرعة.' },
  { id: 'storm', char: 7, who: 'ياسمين', icon: '🌪️', name: 'جواهر العاصفة', need: 3, goal: 'اجمع ٧ جواهر وتجنّب الأعاصير', n: 7, time: 80, hearts: 3, heart: '❤️',
    ask: ['انقطع عقدي وتناثرت جواهره بين الآثار، والأعاصير تحرسها!', 'اجمع ٧ جواهر، وراوغ الأعاصير. ثلاث لمسات منها تكفي لإيقافك.'], win: ['عقد أمي! لن أنسى لك هذا أبداً.'], lose: 'الأعاصير اليوم غاضبة…' },
  { id: 'gang', char: 5, who: 'عنترة', icon: '⚔️', name: 'قطّاع الطرق', need: 4, goal: 'اهزم قطّاع الطرق الثلاثة', n: 3, hearts: 6, heart: '❤️', fight: true,
    ask: ['ثلاثة من قطّاع الطرق استولوا على الوادي ومعهم فانوس.', 'خذ الأسلحة من صناديق ؟ وأصب كل واحد منهم مرتين، إلا أصغرهم فتكفيه إصابة. الفارس لا يتراجع!'], win: ['قاتلت كفرسان القصائد! خذ الفانوس السابع… الغول ينتظرك الآن.'], lose: 'حتى الفرسان يتعثرون. انهض وحاول ثانية.' },
  { id: 'ghoul', char: 8, who: 'الغول', icon: '👹', name: 'مغارة الغول', need: 7, goal: 'أصب الغول ٥ مرات، واقفز فوق موجاته', n: 5, hearts: 6, heart: '❤️', fight: true, boss: true,
    ask: ['من يوقظ الغول؟! هاهاها! سرقتُ فوانيس الحكايات وسأسرقها مرة أخرى!', 'إن ضربتُ الأرض فاقفز… إن استطعت!'], win: ['لا! النور… النور! حسناً، حسناً… خذوا حكاياتكم، سأتقاعد.'], lose: 'هاهاها! عُد حين تكبر!' },
];
export const LANTERNS = QUESTS.length - 1;
export const questDone = (id) => progress.tales.done.includes(id);
export const lanternCount = () => QUESTS.filter((q) => !q.boss && questDone(q.id)).length;
export const questOpen = (q) => lanternCount() >= q.need;
export const CHESTS = 12;

// ---------- مجسّمات ----------
const ball = (r = 1, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
function donkey(mat) {
  const { g, put } = maker(mat), c = 0x8c8480, w = 0xe6ded2, d = 0x3b3230;
  put(ball(), c, 0, 1.9, 0, 0.72, 0.72, 1.3); put(ball(), w, 0, 1.68, 0, 0.62, 0.6, 1.15); put(cyl(0.3, 0.42, 1.2), c, 0, 2.5, 1.35, 1, 1, 1, 0.55); put(ball(0.42), c, 0, 3.05, 1.75, 0.85, 0.9, 1.2); put(ball(0.33), w, 0, 2.86, 2.22, 0.9, 0.8, 1.1);
  for (const s of [-1, 1]) { put(ball(0.09), 0x100a08, s * 0.32, 3.16, 1.98); put(ball(0.3), c, s * 0.24, 3.75, 1.55, 0.42, 1.7, 0.4, -0.1, 0, -s * 0.22); put(ball(0.06), d, s * 0.14, 2.92, 2.56); }
  put(box(0.14, 0.5, 1.1), d, 0, 2.95, 1.1, 1, 1, 1, 0.6); put(cyl(0.05, 0.08, 0.9), c, 0, 1.75, -1.45, 1, 1, 1, 0.45); put(ball(0.16), d, 0, 1.35, -1.65);
  put(box(1.35, 0.1, 1.15), 0xb0263a, 0, 2.6, -0.1); for (const s of [-1, 1]) { put(box(0.1, 0.7, 1.15), 0xb0263a, s * 0.72, 2.28, -0.1); put(box(0.12, 0.14, 1.17), 0xf2c14e, s * 0.74, 2.0, -0.1); }
  return { g, legs: legs(put, g, c, d, 0.4, 0.85, 1.5, 0.16) };
}
function falcon(mat) {
  const { g, put } = maker(mat), c = 0x7a5232, w = 0xf0e2c8;
  put(ball(), c, 0, 0, 0, 0.42, 0.4, 1.1); put(ball(), w, 0, -0.1, 0.15, 0.36, 0.34, 0.85); put(ball(0.36), c, 0, 0.16, 1.05); put(cone(0.12, 0.35), 0xf2b632, 0, 0.1, 1.42, 1, 1, 1, Math.PI / 2 + 0.3); put(box(0.7, 0.05, 0.9), c, 0, 0, -1.35);
  const wings = [-1, 1].map((s) => { const q = new THREE.Group(); q.position.set(s * 0.3, 0.1, 0.1); put(box(1.5, 0.07, 0.95), c, s * 0.75, 0, 0, 1, 1, 1, 0, 0, 0, q); put(box(1.3, 0.06, 0.65), 0x5a3a20, s * 2.0, 0, -0.18, 1, 1, 1, 0, s * 0.25, 0, q); put(box(1.3, 0.05, 0.3), w, s * 0.8, -0.03, -0.5, 1, 1, 1, 0, 0, 0, q); g.add(q); return q; });
  g.scale.setScalar(1.7); return { g, wings };
}
function chest(mat) {
  const { g, put } = maker(mat), w = 0x7a4420, au = 0xf2b632;
  put(box(2.1, 1.0, 1.4), w, 0, 0.5, 0); const l = put(new THREE.CylinderGeometry(0.7, 0.7, 2.1, 14, 1, false, 0, Math.PI), w, 0, 1.0, 0, 1, 1, 1, 0, 0, Math.PI / 2); void l;
  for (const x of [-0.85, 0, 0.85]) { put(box(0.18, 1.04, 1.46), au, x, 0.5, 0); put(new THREE.TorusGeometry(0.71, 0.07, 6, 14, Math.PI), au, x, 1.0, 0, 1, 1, 1, 0, Math.PI / 2, 0); } put(box(2.2, 0.14, 1.5), au, 0, 1.0, 0); put(box(0.4, 0.45, 0.12), au, 0, 0.9, 0.76);
  return g;
}
const emojiTex = new Map();
function emoji(text, size = 2.4, ring = '') {
  const key = text + ring;
  if (!emojiTex.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    if (ring) { g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fillStyle = 'rgba(38,16,54,.88)'; g.fill(); g.lineWidth = 8; g.strokeStyle = ring; g.stroke(); }
    g.font = `${ring ? 66 : 92}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(text, 64, 71);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; emojiTex.set(key, t);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex.get(key), transparent: true, depthWrite: false })); s.scale.set(size, size, 1); return s;
}

// كائن يجري على الأرض ويدور حول العوائق
class Runner {
  constructor(x, z, h = 0) { this.x = x; this.z = z; this.h = h; this.sp = 0; this.d = 0; }
  step(dt, track, tx, tz, speed, turn, m = 2) {
    let want = Math.atan2(tx - this.x, tz - this.z);
    const seen = Math.min(21, Math.hypot(tx - this.x, tz - this.z)); // ما وراء الهدف لا يهم
    const clear = (a) => { for (let d = 3; d <= seen; d += 3) if (track.solidAt(this.x + Math.sin(a) * d, this.z + Math.cos(a) * d, m)) return d; return 24; };
    if (clear(want) < 24) { let best = -1e9, bw = want; for (const o of [0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.6, -2.6]) { const s = clear(want + o) - Math.abs(o) * 4 - Math.abs(wrap(want + o - this.h)) * 1.5; if (s > best) { best = s; bw = want + o; } } want = bw; }
    this.h += Math.max(-turn * dt, Math.min(turn * dt, wrap(want - this.h)));
    this.sp += (speed - this.sp) * Math.min(1, dt * 4);
    const nx = this.x + Math.sin(this.h) * this.sp * dt, nz = this.z + Math.cos(this.h) * this.sp * dt;
    if (track.solidAt(nx, nz, m * 0.6) && !track.solidAt(this.x, this.z, m * 0.6)) { this.h += 2.4 * dt * turn; this.sp *= 0.9; } else { this.x = nx; this.z = nz; this.d += this.sp * dt; }
  }
}

export class Adventure {
  // G: ما تحتاجه الجولة من الملف الرئيسي
  constructor(G) {
    this.G = G; this.me = G.S.me; this.track = G.track; this.t = 0; this.q = null; this.talk = null; this.cut = null; this.after = null; this.fails = {};
    this.root = new THREE.Group(); G.scene.add(this.root); this.mats = [];
    const own = (m) => { this.mats.push(m); return m; }, basic = (c, k, o) => own(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), ...o })), clearO = { transparent: true, depthWrite: false, side: THREE.DoubleSide };
    this.M = { solid: own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })), gold: basic(0xffc43a, 1.7), beam: basic(0xffd36a, 1, { ...clearO, opacity: 0.16 }), beamB: basic(0x5ce1ff, 1.2, { ...clearO, opacity: 0.18 }), cyan: basic(0x4fe0ff, 1.8), dim: own(new THREE.MeshStandardMaterial({ color: 0x5a5468, roughness: 0.6 })), red: basic(0xff4a2a, 1.4, { ...clearO, opacity: 0.34 }), wave: basic(0xc56bff, 2, { ...clearO, opacity: 0.85 }), ring: basic(0xffd36a, 1.5, { ...clearO, opacity: 0.8 }), page: own(new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0x6a4a18, roughness: 0.8, side: THREE.DoubleSide })), jewel: own(new THREE.MeshStandardMaterial({ color: 0x3fe0c8, emissive: 0x0a7a70, metalness: 0.3, roughness: 0.12 })), lit: basic(0xffb53a, 2.1) };
    this.setupTower(); this.setupPeople(); this.setupChests();
    G.speed(ROAM); G.boxes(false);
    const [x, z] = P(196, 40); this.place(x, z, Math.atan2(NPC_AT.pages[0] - x, NPC_AT.pages[1] - z));
  }

  mesh(geo, mat, x = 0, y = 0, z = 0, parent = this.root) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  place(x, z, h) { const k = this.me; k.pos.set(x, 0, z); k.heading = h; k.speed = 0; k.vlat = 0; k.yawRate = 0; k.y = 0; k.vy = 0; k.spinT = 0; k.drifting = false; k.boostT = 0; k.syncMesh(0); this.G.S.camYaw = h; this.G.camera.position.set(x - Math.sin(h) * 9, 4, z - Math.cos(h) * 9); }

  // ---------- فوانيس البرج ----------
  setupTower() {
    this.lamps = QUESTS.filter((q) => !q.boss).map((q, i) => {
      const g = new THREE.Group(), core = this.mesh(new THREE.OctahedronGeometry(0.95, 0), this.M.dim, 0, 0, 0, g); core.scale.y = 1.5;
      this.mesh(cone(0.7, 0.7, 6), this.M.gold, 0, 1.6, 0, g); this.mesh(cyl(0.5, 0.25, 0.4, 6), this.M.gold, 0, -1.45, 0, g);
      this.root.add(g); return { g, core, id: q.id, a: i / LANTERNS * Math.PI * 2, s: 1 };
    });
    this.lightLamps();
  }
  lightLamps() { for (const l of this.lamps) l.core.material = questDone(l.id) ? this.M.lit : this.M.dim; }

  // ---------- الشخصيات ----------
  setupPeople() {
    this.people = QUESTS.map((q) => {
      const [x, z] = NPC_AT[q.id], h = Math.atan2(-x, -z);
      const k = new Kart(this.G.scene, { id: 'npc-' + q.id, name: q.who, char: q.char, owned: true, bot: true, open: true, skin: q.boss ? [6, 3, 1] : [0, 0, 0] }); if (q.boss) this.ghoul(k);
      k.pos.set(x, 0, z); k.heading = h; if (q.boss) k.mesh.scale.setScalar(1.8); k.syncMesh(0);
      const ring = this.mesh(new THREE.RingGeometry(6.6, 7.4, 48), this.M.ring, x, 0.12, z), beam = this.mesh(new THREE.CylinderGeometry(3.4, 3.4, 60, 24, 1, true), this.M.beam, x, 30, z); ring.rotation.x = -Math.PI / 2;
      this.track.circles.push(k.solid = { x, z, r: q.boss ? 3.4 : 2.1, npc: true });
      return { q, k, x, z, h, ring, beam, armed: true, mark: null, state: '' };
    });
    this.refreshPeople();
  }
  refreshPeople() {
    for (const p of this.people) {
      const st = questDone(p.q.id) ? 'done' : questOpen(p.q) ? 'open' : 'lock';
      const show = !this.q; p.beam.visible = show && st === 'open'; p.ring.visible = show && st !== 'lock';
      if (p.state === st) continue;
      p.state = st; if (p.mark) { this.root.remove(p.mark); p.mark.material.dispose(); }
      p.mark = emoji(st === 'done' ? '⭐' : st === 'open' ? p.q.icon : '🔒', st === 'open' ? 3.2 : 2.2, st === 'done' ? '#7be0a0' : st === 'open' ? '#f2c14e' : '#8a8494'); this.root.add(p.mark);
    }
  }

  // هيئة الغول: قرون وأنياب وبشرة خضراء داكنة
  ghoul(k) {
    const { g, put } = maker(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    for (const s of [-1, 1]) {
      put(cone(0.17, 0.5), 0xe8dcc0, s * 0.42, 0.62, 0, 1, 1, 1, 0, 0, -s * 0.75); put(cone(0.1, 0.42), 0xfff6e0, s * 0.66, 0.92, 0, 1, 1, 1, 0, 0, s * 0.2);
      put(cone(0.07, 0.26), 0xfff6e0, s * 0.17, -0.2, 0.56);
    }
    k.headG.add(g);
    const seen = new Set(), c = new THREE.Color(), skinC = new THREE.Color(0x4f7a3a);
    // البشرة الزرقاء للمارد تصير خضراء
    k.mesh.traverse((o) => { const a = o.isMesh && o.geometry.attributes.color; if (!a || o.geometry.userData.shared || seen.has(o.geometry)) return; seen.add(o.geometry); for (let i = 0; i < a.count; i++) { c.fromBufferAttribute(a, i); if (c.b > c.r * 1.35 && c.g > c.r * 1.1) { const l = (c.r + c.g + c.b) / 1.6; a.setXYZ(i, skinC.r * l, skinC.g * l, skinC.b * l); } } a.needsUpdate = true; });
  }

  // ---------- الكنوز ----------
  setupChests() {
    this.chests = this.track.chestSpots.map(([x, z], i) => {
      if (progress.tales.chests.includes(i)) return null;
      const g = chest(this.M.solid); mergeStatic(g); g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); const b = this.mesh(new THREE.CylinderGeometry(1.1, 1.1, 14, 16, 1, true), this.M.beam, 0, 7, 0, g); b.userData.noShadow = true; this.root.add(g);
      g.traverse((o) => { if (o.isMesh && o !== b) o.castShadow = true; }); return { g, x, z, i };
    });
  }

  // ---------- الحوار ----------
  say(p, lines, yes, no, onYes, onNo, happy) {
    const el = document.getElementById('talk'), k = this.people.find((e) => e.q.id === p.id);
    this.talk = { lines, i: 0, yes, no, onYes, onNo, k, t: 0, happy, el }; this.G.quiet();
    el.querySelector('.tav').textContent = p.icon; el.querySelector('b').textContent = p.who; document.body.classList.add('talking'); el.classList.remove('hidden'); this.line();
  }
  line() {
    const T = this.talk, last = T.i === T.lines.length - 1;
    T.el.querySelector('p').textContent = T.lines[T.i]; T.el.querySelector('#talk-go').textContent = last ? T.yes : 'التالي ◀'; const n = T.el.querySelector('#talk-no'); n.textContent = T.no || ''; n.classList.toggle('hidden', !T.no); T.t2 = 0;
  }
  answer(yes) {
    const T = this.talk; if (!T || T.t < 0.35 || T.t2 < 0.2) return;
    this.G.audio.play('click');
    if (yes && T.i < T.lines.length - 1) { T.i++; this.line(); return; }
    if (!yes && !T.no) return;
    this.closeTalk(); this.G.S.camYaw = this.me.heading; const f = yes ? T.onYes : T.onNo; if (f) f();
  }
  closeTalk() { if (!this.talk) return; const e = this.talk.k; if (e.k.label) e.k.label.visible = true; e.mark.visible = true; this.talk = null; this.refreshPeople(); document.getElementById('talk').classList.add('hidden'); document.body.classList.remove('talking'); }

  // المشاهد التي تتوقف فيها القيادة. يُرجع نقطة النظر، أو null أثناء اللعب
  scene(dt) {
    const c = this.G.camera, T = this.talk;
    if (T) {
      T.t += dt; T.t2 += dt;
      const { k, q } = T.k, s = q.boss ? 1.9 : 1, tall = c.aspect < 0.9, d = (tall ? 10 : 6.6) * s, a = k.heading + 0.42 + Math.sin(T.t * 0.4) * 0.12;
      k.mesh.visible = true; if (k.label) k.label.visible = false; T.k.mark.visible = T.k.beam.visible = T.k.ring.visible = false; if (T.happy) k.cheer = 0.5; k.syncMesh(dt, Math.sin(T.t) * 0.5);
      c.position.set(k.pos.x + Math.sin(a) * d, 2.7 * s, k.pos.z + Math.cos(a) * d); this.look = (this.look || new THREE.Vector3()).set(k.pos.x, (tall ? 0.4 : 0.95) * s, k.pos.z); c.fov = 50; c.updateProjectionMatrix(); c.lookAt(this.look);
      const m = this.me; m.mesh.visible = Math.hypot(m.pos.x - c.position.x, m.pos.z - c.position.z) > 7 && Math.hypot(m.pos.x - k.pos.x, m.pos.z - k.pos.z) > 7; m.shadow.visible = m.mesh.visible;
      this.idle(dt); return this.look;
    }
    if (this.cut) {
      const K = this.cut; K.t += dt; const e = Math.min(1, K.t / 3), l = this.lamps[K.i], a = l.g.rotation.y + l.a;
      this.idle(dt); const ang = Math.atan2(l.g.position.x, l.g.position.z); void a;
      const rad = (c.aspect < 0.9 ? 44 : 26) - e * 7;
      c.position.set(Math.sin(ang + 0.35) * rad, 13.5, Math.cos(ang + 0.35) * rad); this.look = (this.look || new THREE.Vector3()).set(l.g.position.x * 0.6, 12, l.g.position.z * 0.6); c.fov = 50; c.updateProjectionMatrix(); c.lookAt(this.look);
      if (!K.on && K.t > 1) { K.on = true; this.lightLamps(); l.s = 2.4; this.G.fx.pickup(l.g.position); this.G.fx.confetti(new THREE.Vector3(l.g.position.x, 9, l.g.position.z)); this.G.audio.play('genie'); this.G.showMsg(`🏮 ${AR(lanternCount())} / ${AR(LANTERNS)}`, 'go'); }
      if (K.t > 3.2) { this.cut = null; document.body.classList.remove('talking'); this.G.S.camYaw = this.me.heading; if (K.then) K.then(); }
      return this.look;
    }
    return null;
  }
  idle(dt) {
    this.t += dt;
    this.lamps.forEach((l) => { const a = l.a + this.t * 0.16; l.g.position.set(Math.sin(a) * 7.6, 12 + Math.sin(this.t * 1.4 + l.a * 3) * 0.5, Math.cos(a) * 7.6); l.s += (1 - l.s) * Math.min(1, dt * 2.5); l.g.scale.setScalar(l.s); });
    for (const p of this.people) p.mark.position.set(p.x, (p.q.boss ? 9.5 : 6) + Math.sin(this.t * 2.4 + p.x) * 0.3, p.z);
  }

  // ---------- كل إطار أثناء القيادة ----------
  update(dt) {
    const me = this.me, S = this.G.S; this.idle(dt); me.mesh.visible = true;
    for (const p of this.people) { const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z); p.k.mesh.visible = d < 120 && !p.gone; if (d < 70 && !p.gone) { const a = wrap(Math.atan2(me.pos.x - p.x, me.pos.z - p.z) - p.h); p.k.syncMesh(dt, Math.max(-1, Math.min(1, a))); } p.k.shadow.visible = p.k.mesh.visible && p.k.shadow.visible; if (p.gone) continue; if (d > 17) p.armed = true; if (!this.q && !this.after && p.armed && d < (p.q.boss ? 10 : 8.4)) { p.armed = false; this.meet(p); if (this.talk) return; } }
    for (const c of this.chests) if (c) c.g.visible = Math.abs(c.x - me.pos.x) + Math.abs(c.z - me.pos.z) < 150;
    for (const c of this.chests) if (c && (c.x - me.pos.x) ** 2 + (c.z - me.pos.z) ** 2 < 11 && me.y < 2.5) this.open(c);
    if (this.after) { this.after.t -= dt; if (this.after.t <= 0) { const f = this.after.f; this.after = null; f(); } return; }
    if (this.q) { this.q.t += dt; if (this.q.left !== undefined && S.started) { const b = Math.ceil(this.q.left); this.q.left -= dt; if (b <= 6 && Math.ceil(this.q.left) !== b) this.G.audio.play('beep'); } this['do_' + this.q.d.id](dt, this.q); if (this.q && this.q.left <= 0) this.fail(); }
  }
  open(c) {
    this.chests[c.i] = null; this.root.remove(c.g); progress.tales.chests.push(c.i); earn(20); this.G.wallet(); this.G.fx.confetti(this.me.pos); this.G.fx.pickup(new THREE.Vector3(c.x, 1, c.z)); this.G.audio.play('buy'); this.me.cheer = 1;
    const n = progress.tales.chests.length; if (n >= CHESTS) { earn(150); this.G.wallet(); this.G.toast('👑 وجدت كل الكنوز! +١٥٠ ديناراً', 3000); } else this.G.toast(`🎁 كنز مخفي! +٢٠ ديناراً (${AR(n)}/${AR(CHESTS)})`, 2200);
  }

  // أول كل جولة: ترحيب شهرزاد لمن يدخل أول مرة، ثم المهمة المختارة من القائمة
  arrive(id) {
    this.arrived = true; const p = this.people.find((e) => e.q.id === id && questOpen(e.q)), go = () => { if (p) { p.armed = false; this.home(p.q); this.meet(p); } };
    if (progress.tales.seen) { go(); if (!p) this.G.toast('تجوّل بحرية، والسهم يدلّك على المغامرة 🧭', 3000); return; }
    progress.tales.seen = true; save();
    this.say(QUESTS[0], ['أهلاً بك في أرض الحكايات! أنا شهرزاد. ليلة أمس سرق الغول فوانيسنا السبعة، فانطفأت الحكايات كلها.', 'ساعد أهل هذه الأرض، وكل من تساعده يعيد لك فانوساً. اتبع السهم والأعمدة الذهبية، واقترب من صاحبها ليكلّمك.', 'ومعك الفوانيس السبعة تُفتح مغارة الغول. وانتبه وأنت تتجول: في الأرض ١٢ كنزاً مخفياً!'], 'إلى المغامرة! ▶', null, go, null, true);
  }
  retry() { const q = this.q; if (!q) return; this.after = null; this.clean(); this.begin(q.d); }
  drop() { const q = this.q; if (!q) return; this.after = null; this.clean(); this.home(q.d); }

  meet(p) {
    const q = p.q;
    if (!questOpen(q)) { this.G.toast(q.boss ? `المغارة مغلقة: يلزمك ${AR(LANTERNS)} فوانيس` : `${q.who}: عد إليّ ومعك ${AR(q.need)} فوانيس`, 2400); this.G.audio.play('down'); return; }
    const done = questDone(q.id);
    this.say(q, [...(done ? ['أهلاً بصديق الحكايات! أتريد إعادة المغامرة؟'] : q.ask), `${q.icon} ${q.goal}.`], done ? 'أعدها ↻' : 'هيا بنا! ▶', 'لاحقاً', () => this.begin(q), null, done);
  }

  begin(d) {
    const p = this.people.find((e) => e.q === d), q = this.q = { d, p, t: 0, got: 0, left: d.time, hearts: d.hearts, g: new THREE.Group() }; this.root.add(q.g); this.refreshPeople();
    const f = this.track.freeNear(p.x + Math.sin(p.h) * (d.boss ? 26 : 11), p.z + Math.cos(p.h) * (d.boss ? 26 : 11), 3);
    this['start_' + d.id](q);
    // كل خسارة تخفف المحاولة التالية: وقت أطول وقلب إضافي
    const help = Math.min(3, this.fails[d.id] || 0); if (q.left) q.left *= 1 + help * 0.12; if (q.hearts) q.hearts += help; const T = q.first || this.track.freeNear(0, 0, 6);
    this.place(f.x, f.z, d.boss ? Math.atan2(p.x - f.x, p.z - f.z) : Math.atan2(T.x - f.x, T.z - f.z));
    this.me.item = null; this.me.itemCount = 0; this.me.rolling = 0; this.me.invT = 1.5;
    if (d.fight) { this.G.speed(FIGHT); this.G.music('battle'); this.G.boxes(true); }
    this.G.showMsg('انطلق!', 'go'); this.G.audio.play('go'); this.G.toast(`${d.icon} ${d.goal}`, 3000);
  }
  clean() {
    const q = this.q; if (!q) return; this.q = null; this.root.remove(q.g); q.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSprite) o.material.dispose(); });
    for (const k of q.foes || []) this.G.removeKart(k); q.p.gone = false; if (q.p.k.solid.off) { q.p.k.solid.off = false; this.track.circles.push(q.p.k.solid); }
    if (q.d.fight) { this.G.speed(ROAM); this.G.music('desert'); this.G.clearShots(); this.G.boxes(false); this.me.item = null; this.me.itemCount = this.me.rolling = 0; } this.me.shieldT = 0; this.refreshPeople();
  }
  fail(why) {
    const d = this.q.d; this.fails[d.id] = (this.fails[d.id] || 0) + 1; this.G.audio.play('lose'); this.G.showMsg(why || 'انتهى الوقت!', 'hit');
    this.after = { t: 1.1, f: () => { this.clean(); this.say(d, [d.lose, `المحاولة القادمة أسهل: ${d.hearts ? `${d.heart} إضافية` : 'وقت أطول ⏱️'}.`], 'حاول مرة أخرى ↻', 'لاحقاً', () => this.begin(d), () => this.home(d)); } };
  }
  home(d) { const p = this.people.find((e) => e.q === d); p.armed = false; const f = this.track.freeNear(p.x + Math.sin(p.h) * 11, p.z + Math.cos(p.h) * 11, 3); this.place(f.x, f.z, p.h); }
  succeed() {
    const d = this.q.d, first = !questDone(d.id), i = QUESTS.indexOf(d); this.G.audio.play('win'); this.G.fx.confetti(this.me.pos); this.me.cheer = 2; this.G.showMsg('أحسنت! 🎉', 'go');
    this.after = { t: 1.5, f: () => {
      this.clean(); const prize = first ? (d.boss ? 300 : 40) : 12; let extra = '';
      if (first) { progress.tales.done.push(d.id); if (d.boss) { const r = LAMP_RIDE; if (!progress.rides.has(r)) { progress.rides.add(r); extra = ` وسيارة «${RIDES[r].name}» 🪔`; } else { earn(150); extra = ' و١٥٠ ديناراً أخرى'; } } }
      earn(prize); save(); this.G.wallet(); this.refreshPeople();
      this.say(d, [...d.win, `🎁 ربحت ${AR(prize)} ديناراً${first && !d.boss ? ' وفانوساً 🏮' : ''}${extra}.`], 'متابعة ▶', null, () => {
        this.home(d);
        if (first && !d.boss) { document.body.classList.add('talking'); this.cut = { t: 0, i, then: () => { const n = lanternCount(); this.G.toast(n >= LANTERNS ? '👹 اكتملت الفوانيس! مغارة الغول مفتوحة' : QUESTS.some((q) => q.need === n && n) ? '✨ فُتحت مغامرة جديدة' : 'تابع السهم إلى المغامرة التالية 🧭', 3200); } }; }
        else if (first) this.finale();
      }, null, true);
    } };
  }
  finale() { this.G.audio.play('win'); this.G.fx.confetti(this.me.pos); this.say(QUESTS[0], ['عادت الفوانيس السبعة، وعاد النور إلى أرض الحكايات!', 'وهكذا يا أصدقائي… صار لهذه الأرض بطل جديد اسمه أنت. تجوّل كما تشاء، فالكنوز ما زالت مخفية.'], 'تجوّل بحرية 🧭', null, () => {}, null, true); }
  loseHeart(msg) { const q = this.q; if (!q || this.after || !q.hearts) return; q.hearts--; this.G.S.camShake = 0.5; if (q.hearts <= 0) this.fail(msg.lose); else this.G.showMsg(msg.hit(q.hearts), 'hit'); }
  count(sound = 'pickup') { const q = this.q; q.got++; this.G.audio.play(sound); if (q.got >= q.d.n) this.succeed(); }

  // ---------- أحداث من اللعبة ----------
  wall() { const q = this.q; if (!q || q.d.id !== 'parcel' || q.t < 1 || q.wallT > q.t || this.me.wallV < 11) return; q.wallT = q.t + 2; this.G.audio.play('hit'); this.G.fx.spill(this.me.pos, 2); this.loseHeart({ lose: 'انكسرت الجِرار!', hit: (n) => `انكسرت جرّة! بقي ${AR(n)}` }); }
  onHit(k, by) {
    const q = this.q;
    if (k === this.me) { k.invT = 2.2; if (by !== k.id) this.loseHeart({ lose: 'خسرت المواجهة!', hit: (n) => (n === 1 ? 'آخر روح!' : `بقي ${AR(n)} ❤️`) }); return; }
    if (!q || !q.foes || !q.foes.includes(k) || this.after) return;
    k.lives--; k.invT = 2; if (k === q.boss) q.got = q.d.n - k.lives;
    if (k.lives <= 0) { this.G.kill(k); if (!q.boss) q.got++; if (q.boss ? k === q.boss : q.foes.every((o) => o.out)) { if (q.boss) for (const o of q.foes) if (!o.out) this.G.kill(o); this.succeed(); } }
    else if (k === q.boss && k.lives === 2 && !q.called) { q.called = true; this.G.showMsg('الغول يستدعي أعوانه!', 'hit'); for (const s of [-1, 1]) this.foe(q, 'عون الغول', s > 0 ? 6 : 5, k.pos.x + s * 12, k.pos.z + 8, 1, 0.8); }
  }

  // ---------- المهمات ----------
  spot(x, z, m = 5) { return this.track.freeNear(x, z, m); }
  collect(q, pts, make) { q.items = pts.map(([x, z], i) => { const f = this.spot(x, z, 4), g = new THREE.Group(); make(g, i); const b = this.mesh(new THREE.CylinderGeometry(1.5, 1.5, 22, 16, 1, true), this.M.beam, 0, 10, 0, g); void b; g.position.set(f.x, 0, f.z); q.g.add(g); return { g, x: f.x, z: f.z }; }); q.first = q.items[0]; }
  gather(q, dt, what) {
    const me = this.me; let best = null, bd = 1e9;
    for (const o of [...q.items]) { const d = Math.hypot(o.x - me.pos.x, o.z - me.pos.z); o.g.children[0].rotation.y += dt * 2; o.g.children[0].position.y = 1.7 + Math.sin(this.t * 3 + o.x) * 0.25; if (d < 3.6) { q.items.splice(q.items.indexOf(o), 1); o.g.visible = false; this.G.fx.pickup(new THREE.Vector3(o.x, 1.5, o.z)); this.count(); if (this.after) return; } else if (d < bd) { bd = d; best = o; } }
    q.aim = best && { x: best.x, z: best.z, t: what };
  }
  start_pages(q) { this.collect(q, [[60, 92], [104, 105], [147, 98], [205, 112], [243, 96], [288, 108], [328, 95], [12, 104]].map(([a, d]) => P(a, d)), (g) => { const b = new THREE.Group(); g.add(b); for (const s of [-1, 1]) { const m = this.mesh(new THREE.PlaneGeometry(1.1, 1.6), this.M.page, s * 0.52, 0, 0, b); m.rotation.y = -s * 0.45; } this.mesh(box(0.1, 1.66, 0.1), this.M.gold, 0, 0, -0.03, b); }); }
  do_pages(dt, q) { this.gather(q, dt, '📜 صفحة'); }

  start_storm(q) {
    this.collect(q, [[112, 160], [140, 150], [152, 218], [118, 292], [100, 205], [134, 262], [88, 150]].map(([a, d]) => P(a, d)), (g) => { this.mesh(new THREE.OctahedronGeometry(0.95, 0), this.M.jewel, 0, 0, 0, g); });
    q.tw = [0, 1, 2].map((i) => { const [x, z] = P(125 + (i - 1) * 34, i === 1 ? 285 : 180), g = this.twister(); q.g.add(g); return { r: new Runner(x, z), g, rise: 0 }; });
  }
  twister() {
    const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(${i % 2 ? '214,170,110' : '150,104,60'},${0.25 + (i % 5) * 0.12})`; x.lineWidth = 3 + (i % 4) * 2; x.beginPath(); x.moveTo(-10, i * 5); x.bezierCurveTo(40, i * 5 + 16, 88, i * 5 - 14, 138, i * 5 + 4); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(2, 1); const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.8 }); this.mats.push(m, t);
    const prof = (k) => [[0.9, 0], [1.3, 3], [2.3, 7], [3.9, 11], [6.2, 15]].map(([r, y]) => new THREE.Vector2(r * k, y));
    for (const k of [1, 0.66]) this.mesh(new THREE.LatheGeometry(prof(k), 20), m, 0, 0, 0, g); return g;
  }
  do_storm(dt, q) {
    const me = this.me;
    for (const [i, w] of q.tw.entries()) {
      const d = Math.hypot(w.r.x - me.pos.x, w.r.z - me.pos.z); if (q.t < 3 || i === 2 && q.got < 3) { w.g.scale.setScalar(0.001); continue; } w.rise = Math.min(1, w.rise + dt * 0.8);
      if (w.rise >= 1) { w.r.step(dt, this.track, me.pos.x + me.fwd.x * d * 0.25, me.pos.z + me.fwd.z * d * 0.25, TOP * 0.6, 1.05, 1); }
      if (d > 105) { const a = me.heading + (Math.random() - 0.5) * 1.6, f = this.spot(me.pos.x + Math.sin(a) * 62, me.pos.z + Math.cos(a) * 62, 4); w.r.x = f.x; w.r.z = f.z; w.r.h = a + Math.PI; w.rise = 0; }
      w.g.position.set(w.r.x, 0, w.r.z); w.g.scale.set(w.rise, w.rise, w.rise); w.g.children[0].rotation.y -= dt * 9; w.g.children[1].rotation.y -= dt * 14; w.g.rotation.set(Math.sin(this.t * 1.7 + w.r.x * 0.05) * 0.08, 0, Math.cos(this.t * 1.3) * 0.08);
      if (Math.random() < dt * 20 && d < 90) this.G.fx.dust(new THREE.Vector3(w.r.x + (Math.random() - 0.5) * 4, 0.4, w.r.z + (Math.random() - 0.5) * 4));
      if (w.rise > 0.9 && d < 3.9 && me.y < 5 && me.invT <= 0 && me.spinT <= 0) { if (me.hit('locust')) { me.invT = 0; this.G.audio.play('storm'); this.G.audio.play('hit'); this.loseHeart({ lose: 'حملك الإعصار!', hit: (n) => `إعصار! بقي ${AR(n)} ❤️` }); me.invT = 4; } else me.invT = 1.5; }
    }
    if (!this.after) this.gather(q, dt, '💎 جوهرة');
  }

  start_donkey(q) { const m = donkey(this.M.solid); for (const l of m.legs) for (const p of l.children) mergeStatic(p); const L = m.legs; L.forEach((l) => m.g.remove(l)); mergeStatic(m.g); m.g.add(...L); m.g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); q.g.add(m.g); const f = this.spot(q.p.x - 6, q.p.z + 58, 5); q.a = m; q.r = new Runner(f.x, f.z, 0); q.first = f; q.dash = 0; q.hop = 0; q.g.add(q.mark = emoji('💢', 1.8)); q.mark.visible = false; q.home = f; }
  do_donkey(dt, q) {
    const me = this.me, r = q.r, d = Math.hypot(r.x - me.pos.x, r.z - me.pos.z); q.dash -= dt; q.hop -= dt;
    // يهرب منك، ويميل إلى وسط العالم إذا اقترب من السور
    let ax = (r.x - me.pos.x) / (d || 1), az = (r.z - me.pos.z) / (d || 1); const e = Math.hypot(r.x, r.z), pull = Math.max(0, (e - 230) / 60); ax -= r.x / (e || 1) * pull; az -= r.z / (e || 1) * pull; ax += Math.sin(q.t * 0.9) * 0.5; az += Math.cos(q.t * 0.7) * 0.5;
    r.step(dt, this.track, r.x + ax * 20, r.z + az * 20, q.dash > 0 ? TOP * 1.15 : d < 60 ? TOP * 0.72 : TOP * 0.25, 2.8);
    const g = q.a.g, s = Math.sin(r.d * 0.62) * 0.62; g.position.set(r.x, Math.abs(Math.sin(r.d * 0.31)) * 0.3 + Math.max(0, q.hop) * 2.6, r.z); g.rotation.set(-Math.max(0, q.hop) * 0.5, r.h, 0); q.a.legs.forEach((L, i) => { for (const p of L.children) p.rotation.x = i ? -s : s; });
    q.mark.visible = q.hop > 0; q.mark.position.set(r.x, 5.4, r.z); if (r.sp > 12 && Math.random() < dt * 9) this.G.fx.dust(new THREE.Vector3(r.x, 0.3, r.z));
    q.aim = { x: r.x, z: r.z, t: '🐴 الحمار' };
    if (d < 3.9 && q.dash <= 0 && me.y < 2.5) { q.dash = 1.5; q.hop = 0.8; this.G.toast(`هي هاو! 🐴 ${AR(q.got + 1)}/${AR(q.d.n)}`); this.count('up'); }
  }

  start_parcel(q) {
    q.stops = [P(180, 172), [54, -34], P(62, 178), P(348, 205)].map(([x, z]) => this.spot(x, z, 6)); let x = q.p.x, z = q.p.z, L = 0; for (const s of q.stops) { L += Math.hypot(s.x - x, s.z - z); x = s.x; z = s.z; } q.left = L / (TOP * 0.66) + 14; q.first = q.stops[0];
    q.ring = this.mesh(new THREE.RingGeometry(5.6, 7, 40), this.M.ring, 0, 0.14, 0, q.g); q.ring.rotation.x = -Math.PI / 2; q.pillar = this.mesh(new THREE.CylinderGeometry(6, 6, 40, 28, 1, true), this.M.beam, 0, 20, 0, q.g);
    q.jars = emoji('🏺', 1.7); q.g.add(q.jars);
  }
  do_parcel(dt, q) { const s = q.stops[q.got], me = this.me; q.ring.position.set(s.x, 0.14, s.z); q.ring.scale.setScalar(1 + Math.sin(this.t * 4) * 0.05); q.pillar.position.set(s.x, 20, s.z); q.jars.position.set(me.pos.x, me.y + 4.2, me.pos.z); q.aim = { x: s.x, z: s.z, t: '🏺 الزبون' }; if (Math.hypot(s.x - me.pos.x, s.z - me.pos.z) < 7) { this.G.fx.pickup(new THREE.Vector3(s.x, 1.5, s.z)); this.count(); if (!this.after) this.G.toast(`وصلت الجرّة ${AR(q.got)}/${AR(q.d.n)} 🏺`); } }

  start_gates(q) {
    const pts = [[350, 205], [3, 160], [20, 128], [45, 118], [70, 150], [92, 175], [118, 150], [145, 118], [180, 105], [215, 135], [255, 125], [300, 118]].map(([a, d]) => { const [x, z] = P(a, d); return this.spot(x, z, 7.5); });
    let L = Math.hypot(pts[0].x - q.p.x, pts[0].z - q.p.z); pts.forEach((p, i) => { if (i) L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); }); q.left = L / (TOP * 0.72) + 12; q.first = pts[0];
    q.gates = pts.map((p, i) => { const a = i ? pts[i - 1] : q.p, b = pts[Math.min(pts.length - 1, i + 1)], g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); const arc = this.mesh(new THREE.TorusGeometry(6.4, 0.42, 8, 28, Math.PI), this.M.dim, 0, 0, 0, g), star = this.mesh(new THREE.OctahedronGeometry(0.9, 0), this.M.dim, 0, 7.7, 0, g); arc.castShadow = true; q.g.add(g); return { ...p, g, arc, star }; });
    q.pillar = this.mesh(new THREE.CylinderGeometry(1.4, 1.4, 50, 16, 1, true), this.M.beamB, 0, 33, 0, q.g); this.paintGates(q);
  }
  paintGates(q) { q.gates.forEach((g, i) => { g.arc.material = g.star.material = i < q.got ? this.M.dim : i === q.got ? this.M.cyan : this.M.gold; g.g.visible = i >= q.got && i < q.got + 4; }); }
  do_gates(dt, q) { const g = q.gates[q.got], me = this.me; q.pillar.position.set(g.x, 33, g.z); g.star.rotation.y += dt * 3; q.aim = { x: g.x, z: g.z, t: '🌬️ البوابة' }; if (Math.hypot(g.x - me.pos.x, g.z - me.pos.z) < 6.2) { me.boost(0.75); this.G.fx.pickup(new THREE.Vector3(g.x, 2, g.z)); this.count('boost'); if (!this.after) this.paintGates(q); } }

  start_falcon(q) {
    const f = falcon(this.M.solid); f.g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); q.f = f; q.g.add(f.g); q.path = [[50, 150], [20, 170], [355, 130], [325, 120], [290, 150], [250, 130], [215, 150], [175, 110], [140, 130], [100, 160], [75, 190], [60, 120]].map(([a, d]) => { const [x, z] = P(a, d); return this.spot(x, z, 9); });
    q.r = new Runner(q.p.x + Math.sin(q.p.h) * 36, q.p.z + Math.cos(q.p.h) * 36, q.p.h); q.i = 0; q.sec = 0; q.first = q.r; q.ring = this.mesh(new THREE.RingGeometry(11.2, 12.4, 56), this.M.ring, 0, 0.16, 0, q.g); q.fill = this.mesh(new THREE.CircleGeometry(11.2, 48), this.M.beam, 0, 0.13, 0, q.g); q.ring.rotation.x = q.fill.rotation.x = -Math.PI / 2;
  }
  do_falcon(dt, q) {
    const me = this.me, r = q.r, w = q.path[q.i % q.path.length], far = Math.hypot(r.x - me.pos.x, r.z - me.pos.z), v = q.t < 2.5 ? TOP * 0.18 : (TOP * (0.4 + Math.sin(q.t * 0.7) * 0.1) + Math.max(0, me.speed) * 0.42) * (far > 34 ? 0.2 : far > 14 ? 0.65 : 1); /* يراعي سرعتك وينتظرك إن تأخرت */ q.legT = (q.legT || 0) + dt; if (Math.hypot(w.x - r.x, w.z - r.z) < 22 || q.legT > 9) { q.i++; q.legT = 0; }
    r.step(dt, this.track, w.x, w.z, v, 1.5, 3); const inside = Math.hypot(r.x - me.pos.x, r.z - me.pos.z) < 12.6;
    q.f.g.position.set(r.x, 9 + Math.sin(q.t * 1.3) * 0.8, r.z); q.f.g.rotation.y = r.h; q.f.wings.forEach((W, i) => { W.rotation.z = (i ? 1 : -1) * (0.15 + Math.sin(q.t * 9) * 0.55); }); q.ring.position.set(r.x, 0.16, r.z); q.fill.position.set(r.x, 0.13, r.z); q.ring.material = inside ? this.M.cyan : this.M.ring;
    if (inside && q.t > 1) { q.sec += dt; const n = Math.min(q.d.n, Math.floor(q.sec)); if (n !== q.got) { q.got = n; if (n % 5 === 0) this.G.audio.play('coin'); if (n >= q.d.n) this.succeed(); } } q.aim = inside ? null : { x: r.x, z: r.z, t: '🦅 الصقر' };
  }

  foe(q, name, char, x, z, lives, skill, big) {
    const f = this.spot(x, z, 5), k = this.G.addKart({ id: `foe${this.G.S.raceT.toFixed(2)}-${q.foes.length}`, name, char, bot: true, skin: big ? [6, 3, 1] : [6, 1, 3] }); if (big) this.ghoul(k); k.pos.set(f.x, 0, f.z); k.heading = Math.atan2(this.me.pos.x - f.x, this.me.pos.z - f.z); k.lives = lives; k.invT = 1.5; k.gang = 1;
    if (big) { k.mesh.scale.setScalar(1.8); k.bulk = 1.6; } k.syncMesh(0); const ai = new Bot(k, skill); ai.isFriend = (o) => o !== this.me; this.G.S.ais.set(k.id, ai); q.foes.push(k); return k;
  }
  start_gang(q) { q.foes = []; const [cx, cz] = P(300, 175); [['سارق القوافل', 9, 0, -26], ['ذئب الوادي', 2, 24, 10], ['ظلّ الليل', 6, -24, 14]].forEach(([n, c, x, z]) => this.foe(q, n, c, cx + x, cz + z, c === 6 ? 1 : 2, 0.78)); q.first = { x: cx, z: cz }; }
  do_gang(dt, q) { this.aimFoe(q); }
  // يهاجمون بالتناوب حتى تبقى المواجهة عادلة
  aimFoe(q) { const up = q.foes.filter((k) => !k.out); up.forEach((k, i) => { const ai = this.G.S.ais.get(k.id); if (ai) ai.hold = q.t < 6 || Math.floor(q.t / 4) % Math.max(2, up.length) !== i; }); let b = null, bd = 1e9; for (const k of q.foes) { if (k.out) continue; const d = Math.hypot(k.pos.x - this.me.pos.x, k.pos.z - this.me.pos.z); if (d < bd) { bd = d; b = k; } } q.aim = b && bd > 16 ? { x: b.pos.x, z: b.pos.z, t: `🎯 ${b.name}` } : null; }
  start_ghoul(q) {
    q.foes = []; q.p.gone = true; const c = q.p.k.solid; c.off = true; this.track.circles.splice(this.track.circles.indexOf(c), 1); q.boss = this.foe(q, 'الغول', 8, q.p.x, q.p.z, q.d.n, 0.86, true); q.next = 5;
    q.disc = this.mesh(new THREE.CircleGeometry(24, 48), this.M.red, 0, 0.15, 0, q.g); q.wave = this.mesh(new THREE.TorusGeometry(1, 0.045, 8, 64), this.M.wave, 0, 0.5, 0, q.g); q.disc.rotation.x = q.wave.rotation.x = -Math.PI / 2; q.disc.visible = q.wave.visible = false;
  }
  do_ghoul(dt, q) {
    const k = q.boss, me = this.me, d = Math.hypot(k.pos.x - me.pos.x, k.pos.z - me.pos.z); this.aimFoe(q); if (this.after) { q.disc.visible = q.wave.visible = false; return; }
    if (d < 4.4 && d > 0.1) { const m = (4.4 - d); me.pos.x += (me.pos.x - k.pos.x) / d * m; me.pos.z += (me.pos.z - k.pos.z) / d * m; }
    // الضربة الأرضية: دائرة تحذير ثم موجة تقفز فوقها
    if (!q.st) { q.next -= dt; if (q.next <= 0 && d < 46 && k.spinT <= 0) { q.st = 'warn'; q.sT = 1.15; this.G.showMsg('اقفز!', 'hit'); this.G.audio.play('beep'); } }
    else if (q.st === 'warn') { q.sT -= dt; k.slowMul = 0.12; q.disc.visible = true; q.disc.position.set(k.pos.x, 0.15, k.pos.z); q.disc.scale.setScalar(1.25 - q.sT * 0.2); k.y = Math.max(k.y, Math.sin(Math.min(1, 1 - q.sT / 1.15) * Math.PI) * 5); k.vy = 0; if (q.sT <= 0) { q.st = 'wave'; q.sr = 3; q.sx = k.pos.x; q.sz = k.pos.z; q.hitW = false; k.y = 0; this.G.fx.land(k.pos); this.G.fx.explode(new THREE.Vector3(k.pos.x, 0.5, k.pos.z), 0xb04cff); this.G.audio.play('boom'); this.G.S.camShake = 0.5; } }
    else { k.slowMul = 1; q.disc.visible = false; q.sr += dt * 24; q.wave.visible = true; q.wave.position.set(q.sx, 0.5, q.sz); q.wave.scale.set(q.sr, q.sr, 12); const e = Math.hypot(me.pos.x - q.sx, me.pos.z - q.sz); if (!q.hitW && Math.abs(e - q.sr) < 1.3 && me.y < 0.35) { q.hitW = true; if (me.hit('genie')) this.G.hurt(me, k.id); else this.G.audio.play('shield'); } if (q.sr > 34) { q.st = null; q.wave.visible = false; q.next = q.called ? 5 : 7; } }
    if (!k.item && !k.rolling && (q.gun = (q.gun || 0) + dt) > (q.called ? 5 : 7)) { q.gun = 0; k.item = Math.random() < 0.6 ? 'missile' : 'jar'; k.itemCount = 1; }
  }

  // ---------- للواجهة ----------
  hud() {
    const q = this.q; if (!q) return { lap: `🏮 ${AR(lanternCount())} / ${AR(LANTERNS)}`, time: `🎁 ${AR(progress.tales.chests.length)}/${AR(CHESTS)}`, goal: '' };
    return { lap: q.d.name, time: q.left !== undefined ? clock(q.left) : clock(q.t), low: q.left < 11, goal: `${q.d.icon} <b>${AR(Math.min(q.got, q.d.n))}/${AR(q.d.n)}</b>${q.hearts !== undefined ? ` <span class="stars">${q.d.heart.repeat(Math.max(0, q.hearts))}</span>` : ''}` };
  }
  target() {
    if (this.q) return this.after ? null : this.q.aim;
    let b = null, bd = 1e9; for (const p of this.people) if (p.state === 'open') { const d = Math.hypot(p.x - this.me.pos.x, p.z - this.me.pos.z); if (d < bd) { bd = d; b = p; } }
    return b && bd > 14 ? { x: b.x, z: b.z, t: `${b.q.icon} ${b.q.who}` } : null;
  }
  drawMap(g, T) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const dot = (x, z, c, r = 4) => { const [a, b] = T(x, z); g.beginPath(); g.arc(a, b, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#000'; g.stroke(); };
    if (!this.q) for (const p of this.people) { const [x, y] = T(p.x, p.z); if (p.state === 'open') { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = 'rgba(242,193,78,.95)'; g.fill(); g.font = '12px sans-serif'; g.fillText(p.q.icon, x, y + 1); } else dot(p.x, p.z, p.state === 'done' ? '#7be0a0' : '#777', 3.5); }
    for (const c of this.chests) if (c && Math.hypot(c.x - this.me.pos.x, c.z - this.me.pos.z) < 115) { const [x, y] = T(c.x, c.z); g.font = '12px sans-serif'; g.fillText('🎁', x, y); }
    const q = this.q; if (!q) return; for (const o of q.items || []) dot(o.x, o.z, '#ffd23f'); for (const w of q.tw || []) dot(w.r.x, w.r.z, '#ff5a3a', 5); if (q.aim) dot(q.aim.x, q.aim.z, '#5ce1ff', 5);
  }

  dispose() {
    this.closeTalk(); document.body.classList.remove('talking'); this.cut = this.after = null; if (this.q) this.clean();
    this.track.circles = this.track.circles.filter((c) => !c.npc);
    for (const p of this.people) { p.k.dispose(this.G.scene); p.mark.material.dispose(); }
    this.G.scene.remove(this.root); this.root.traverse((o) => { if (o.geometry && !o.isSprite) o.geometry.dispose(); }); for (const m of this.mats) m.dispose();
  }
}
