// أماكن المغامرات الجديدة: جزيرة اللؤلؤ ووادي الجنّ. لكل مكان تخطيطه وأبطاله ومهماته وزعيمه
import * as THREE from '../lib/three.module.min.js';
import { kinded, waterMat } from './gfx.js';

const P = (deg, d) => [Math.sin(deg * Math.PI / 180) * d, Math.cos(deg * Math.PI / 180) * d];
const TAU = Math.PI * 2;
// كل صف [زاوية، بُعد] يصير [س، ع]
const at = (list) => list.map(([q, d]) => P(q, d));

// ---------- القصة والمهمات ----------
// kind: نوع المهمة في adventure.js، وما بعده مواضعها وأسماؤها
const ISLE_AT = { i_hunt: [26, 46], i_race: P(60, 190), i_crab: P(120, 190), i_fish: P(180, 205), i_air: P(240, 190), i_pirate: P(300, 285) };
const JINN_AT = { j_light: [26, 46], j_fly: P(0, 205), j_rug: P(60, 195), j_moon: P(120, 200), j_swirl: P(240, 195), j_king: P(300, 285) };

export const ISLE = {
  id: 'isle', name: 'جزيرة اللؤلؤ', icon: '🏝️', text: 'بحر ومرجان وقراصنة', card: ['#21b6c4', '#0d4a7a'], music: 'coast', start: [-34, 18], at: ISLE_AT,
  token: { icon: '🐚', one: 'صدفة', two: 'صدفتين', many: 'أصداف', acc: 'وصدفة لؤلؤ' }, full: '☠️ اكتملت الأصداف! خليج القراصنة مفتوح', shut: 'الخليج مغلق',
  hint: 'جزيرة وسط البحر سرق القراصنة أصداف لؤلؤها. ساعد أهلها الخمسة، ثم واجه القبطان الأعور!',
  hello: ['أهلاً بك في جزيرة اللؤلؤ! أنا مها الغوّاصة. القبطان الأعور سرق أصداف المنارة الخمس، فانطفأ نورها وتاهت السفن.', 'ساعد أهل الجزيرة، وكل من تساعده يعيد لك صدفة. اتبع السهم والأعمدة الذهبية.', 'ومعك الأصداف الخمس يُفتح خليج القراصنة. وفي الجزيرة ١٢ كنزاً مخفياً أيضاً!'],
  bye: ['عاد نور المنارة، وعادت السفن إلى المرسى!', 'صارت الجزيرة كلها تعرف اسمك. تجوّل كما تشاء، فالبحر يخفي كنوزاً كثيرة.'],
  quests: [
    { id: 'i_hunt', kind: 'hunt', char: 1, who: 'مها الغوّاصة', icon: '🗺️', name: 'الكنوز المدفونة', need: 0, goal: 'اعثر على ٤ صناديق مدفونة بالإشارة', n: 4, time: 130, pts: at([[28, 128], [92, 150], [205, 140], [330, 150]]),
      ask: ['خبّأ جدي أربعة صناديق تحت الرمل، ولم يترك لي إلا خريطة ممزقة!', 'اذهب إلى الدوائر على الخريطة وراقب العلامة فوق سيارتك: ❄️ بعيد، 🔥 قريب جداً. وكلما اقتربت تسارع الصوت.'], win: ['صناديق جدي! وفي أحدها هذه الصدفة. هي لك.'], lose: 'الرمال تخفي أسرارها جيداً…' },
    { id: 'i_race', kind: 'race', char: 4, who: 'النوخذة سالم', icon: '🏁', name: 'سباق النوخذة', need: 0, goal: 'اسبق النوخذة حول الجزيرة', n: 10, tag: '🏁 البوابة', rival: 'النوخذة', pts: at([[95, 165], [130, 160], [160, 150], [200, 150], [225, 160], [262, 150], [300, 150], [335, 155], [15, 150], [48, 160]]),
      ask: ['لم يسبقني أحد حول هذه الجزيرة منذ أربعين سنة!', 'عشر بوابات، ومن يعبر الأخيرة أولاً يفوز. الانجراف والتوربو مسموحان!'], win: ['أربعون سنة… وانتهت اليوم! تستحق الصدفة.'], lose: 'البحر علّمني الصبر والسرعة معاً! جرّب ثانية.' },
    { id: 'i_crab', kind: 'donkey', model: 'crab', char: 0, who: 'بدر الصيّاد', icon: '🦀', name: 'السرطان اللص', need: 0, goal: 'الحق بالسرطان العملاق والمسه ٣ مرات', n: 3, time: 80, tag: '🦀 السرطان', cry: 'طق طق! 🦀',
      ask: ['سرطان عملاق خطف مفتاح قاربي وهرب به!', 'المسه ٣ مرات وسيتركه. لكنه يجري بالعرض، فلا تدع مشيته تخدعك!'], win: ['المفتاح! ومعه صدفة كان يخبّئها. خذها.'], lose: 'عاد إلى جحره يضحك علينا! استرح ثم عد.' },
    { id: 'i_fish', kind: 'parcel', char: 3, who: 'أم فلاح', icon: '🐟', name: 'سلال السمك', need: 2, goal: 'أوصل ٤ سلال، ولا تصدم الجدران', n: 4, hearts: 3, heart: '🐟', unit: '🐟', tag: '🐟 الزبون', got: 'وصلت السلّة', broke: 'انقلبت سلّة!', lost: 'انقلبت السلال كلها!', pts: at([[238, 165], [300, 130], [20, 180], [100, 170]]),
      ask: ['سمك اليوم طازج، والزبائن جائعون، وحماري مضرب عن العمل!', 'أوصل السلال الأربع قبل أن يفسد السمك. وكل صدمة قوية تقلب سلّة!'], win: ['ما شاء الله عليك! وجدت هذه الصدفة في بطن سمكة.'], lose: 'القطط أكلت السمك كله!' },
    { id: 'i_air', kind: 'air', char: 9, who: 'نورس', icon: '⭐', name: 'نجوم الهواء', need: 2, goal: 'اقفز من المنحدرات والتقط ٦ نجوم', n: 6, time: 100, tag: '⭐ النجمة',
      ask: ['علّقت نجوماً من الصدف فوق المنحدرات، ثم لم أستطع إنزالها!', 'انطلق بسرعة نحو المنحدر الأزرق، وخذ النجمة وأنت في الهواء.'], win: ['طرت مثل النورس! هذه الصدفة أجمل نجومي.'], lose: 'خذ مسافة أطول قبل القفزة!' },
    { id: 'i_pirate', kind: 'ghoul', style: 'bombs', look: 'pirate', char: 4, who: 'القبطان الأعور', aide: 'قرصان', icon: '☠️', name: 'خليج القراصنة', need: 5, goal: 'أصب القبطان ٥ مرات، واهرب من قذائفه', n: 5, hearts: 6, heart: '❤️', fight: true, boss: true,
      ask: ['من يجرؤ على دخول خليجي؟! هذه الأصداف لي، والبحر كله لي!', 'مدافعي لا تخطئ. ابتعد عن الدوائر الحمراء… إن استطعت!'], win: ['كفى، كفى! خذوا لؤلؤكم… سأفتح مطعماً للسمك.'], lose: 'هاهاها! نظّف سطح سفينتي ثم عد!' },
  ],
};

export const JINN = {
  id: 'jinn', name: 'وادي الجنّ', icon: '🌙', text: 'ليل وبلّورات وسحر', card: ['#8a4be0', '#1a1046'], music: 'neon', start: [-34, 18], at: JINN_AT,
  token: { icon: '🔮', one: 'بلّورة', two: 'بلّورتين', many: 'بلّورات', acc: 'وبلّورة سحرية' }, full: '👑 اكتملت البلّورات! قصر ملك الجنّ مفتوح', shut: 'القصر مغلق',
  hint: 'وادٍ ليلي تضيئه الفطور والبلّورات. ساعد أصحابه الخمسة، ثم واجه ملك الجنّ الذي يختفي ويظهر!',
  hello: ['مرحباً بك في وادي الجنّ! أنا زرقاء اليمامة، أرى ما لا يراه غيري. ملك الجنّ أطفأ بلّورات الوادي الخمس.', 'ساعد من تلقاه هنا، وكل واحد منهم يعيد لك بلّورة. اتبع السهم والأعمدة الذهبية.', 'ومعك البلّورات الخمس يُفتح قصر الملك. وابحث عن ١٢ كنزاً بين الفطور المضيئة!'],
  bye: ['عاد الضوء إلى البلّورات، وعاد الوادي يغنّي في الليل!', 'حتى الجنّ صاروا يحكون عنك. تجوّل كما تشاء، فالوادي لا ينام.'],
  quests: [
    { id: 'j_light', kind: 'lights', char: 7, who: 'زرقاء اليمامة', icon: '🔥', name: 'منارات الوادي', need: 0, goal: 'أشعل ٦ منارات معاً قبل أن تنطفئ', n: 6, tag: '🔥 المنارة', pts: at([[20, 120], [75, 130], [135, 125], [190, 130], [250, 125], [310, 130]]),
      ask: ['أرى المنارات الست من بعيد، لكنها مطفأة كلها.', 'مُرّ بها لتشعلها. لكن انتبه: كل منارة تنطفئ بعد مدة، فلا بد أن تضيء الست معاً!'], win: ['رأيت نورك من مسيرة ثلاثة أيام! هذه بلّورتك.'], lose: 'انطفأت المنارات… جرّب الدوران حول الوادي دون توقف.' },
    { id: 'j_fly', kind: 'pages', look: 'fly', drift: 7, char: 3, who: 'نور', icon: '✨', name: 'اليراعات الهاربة', need: 0, goal: 'اجمع ٩ يراعات مضيئة', n: 9, time: 85, tag: '✨ يراعة', pts: at([[348, 120], [12, 140], [30, 165], [345, 175], [0, 255], [22, 225], [335, 225], [50, 130], [318, 165]]),
      ask: ['فتحتُ الفانوس لأنظّفه فطارت يراعاتي كلها!', 'اجمع لي تسع يراعات. إنها تحوم في مكانها، فاقترب منها بهدوء… أو بسرعة!'], win: ['عدن جميعاً! انظر كيف يرقصن لك.'], lose: 'طلع الفجر واختفت اليراعات.' },
    { id: 'j_rug', kind: 'falcon', model: 'rug', char: 6, who: 'علاء الدين', icon: '🧞', name: 'البساط الهارب', need: 0, goal: 'ابقَ تحت البساط الطائر ٢٠ ثانية', n: 20, time: 70, tag: '🧞 البساط', pts: at([[75, 150], [100, 165], [135, 145], [165, 160], [200, 150], [235, 140], [270, 150], [310, 145], [340, 130], [20, 145], [45, 165], [60, 125]]),
      ask: ['بساطي زعلان مني لأنني غسلته بماء بارد!', 'ابقَ داخل الدائرة المضيئة تحته حتى يهدأ ويثق بك.'], win: ['رجع إليّ! يبدو أنه يحبك أكثر مني.'], lose: 'طار بعيداً! لا تسبقه ولا تتأخر عنه.' },
    { id: 'j_moon', kind: 'gates', char: 2, who: 'حكيم الوادي', icon: '🌙', name: 'بوابات القمر', need: 2, goal: 'اعبر ١٢ بوابة بالترتيب', n: 12, tag: '🌙 البوابة', pts: at([[140, 165], [165, 150], [192, 165], [215, 145], [240, 128], [268, 150], [295, 165], [322, 145], [350, 130], [15, 150], [45, 165], [85, 150]]),
      ask: ['تُفتح بوابات القمر مرة كل ألف ليلة، والليلة هي الألف!', 'اعبرها بالترتيب قبل أن يغيب القمر. كل بوابة تدفعك إلى التالية.'], win: ['لم يفعلها أحد منذ ألف ليلة. البلّورة لك.'], lose: 'غاب القمر قبل أن تصل.' },
    { id: 'j_swirl', kind: 'storm', look: 'gem', char: 0, who: 'ياقوت التاجر', icon: '🌀', name: 'جواهر الدوّامات', need: 2, goal: 'اجمع ٧ جواهر وتجنّب الدوّامات السحرية', n: 7, time: 80, hearts: 3, heart: '❤️', tag: '💎 جوهرة', magic: true, pts: at([[225, 150], [255, 160], [262, 220], [236, 265], [215, 205], [248, 120], [205, 155]]), tw: at([[205, 185], [240, 290], [275, 180]]),
      ask: ['تعثّرتُ فتناثرت جواهري، ثم خرجت الدوّامات السحرية تدور حولها!', 'اجمع ٧ جواهر وراوغ الدوّامات. ثلاث لمسات منها تكفي لإيقافك.'], win: ['جواهري كلها! وأضفت لك عليها بلّورة.'], lose: 'دارت بك الدوّامات هذه المرة…' },
    { id: 'j_king', kind: 'ghoul', style: 'vanish', look: 'king', char: 8, who: 'ملك الجنّ', aide: 'حارس القصر', icon: '👑', name: 'قصر ملك الجنّ', need: 5, goal: 'أصب ملك الجنّ ٥ مرات، واقفز فوق موجاته', n: 5, hearts: 6, heart: '❤️', fight: true, boss: true,
      ask: ['إنسيّ في قصري؟! لم يحدث هذا منذ سليمان!', 'تراني الآن… وبعد قليل لن تراني. لنرَ كم تصمد!'], win: ['أحسنت أيها الإنسيّ. وعد الجنّ دين: البلّورات لكم.'], lose: 'اختفيتَ أنت هذه المرة! هاهاها!' },
  ],
};

// ---------- أدوات البناء المشتركة ----------
// أرض دائرية فيها ساحة وسطى وستة طرق، مع دوال لتوزيع الديكور في الأماكن الخالية
function world(a, land, { floor, pave, road, rim }, { stoneTex, L }) {
  const R = a.R, b = a.b, r = b.r, roads = [0, 60, 120, 180, 240, 300], npc = Object.values(land.at);
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; a.group.add(m); return m; };
  const flat = (geo, mat, x, y, z) => { const m = add(geo, mat, x, y, z); m.rotation.x = -Math.PI / 2; m.userData.noShadow = true; return m; };
  a.floor(floor, R / 10, 'sand');
  const onRoad = (x, z, m) => roads.some((q) => { const [ux, uz] = P(q, 1), t = x * ux + z * uz; return t > 0 && Math.abs(x * uz - z * ux) < 8 + m; });
  // مواضع المهمات تبقى خالية حتى لا يقع هدف داخل صخرة
  const marks = []; for (const q of land.quests) for (const p of q.pts || []) marks.push(p);
  const free = (x, z, m = 3) => !a.solidAt(x, z, m) && !onRoad(x, z, m) && Math.hypot(x, z) > 58 + m && npc.every(([kx, kz]) => Math.hypot(x - kx, z - kz) > 18 + m) && marks.every(([kx, kz]) => Math.hypot(x - kx, z - kz) > 7 + m);
  const around = (deg, d, spread, n, m, f) => { const [cx, cz] = P(deg, d); for (let q = 0, k = 0; q < n * 7 && k < n; q++) { const t = r() * TAU, e = Math.sqrt(r()) * spread, x = cx + Math.cos(t) * e, z = cz + Math.sin(t) * e; if (free(x, z, m)) { f(x, z, k); k++; } } };
  const tile = (c, l, u, v) => { const m = new THREE.MeshLambertMaterial({ map: stoneTex(c, l) }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(u, v); return m; };
  flat(new THREE.CircleGeometry(58, 64), tile(pave[0], pave[1], 7, 7), 0, 0.05, 0);
  add(new THREE.TorusGeometry(58, 0.45, 6, 96), rim, 0, 0.02, 0).rotation.x = Math.PI / 2;
  const len = 240, way = tile(road[0], road[1], 1.6, 26); way.polygonOffset = true; way.polygonOffsetFactor = -4; way.polygonOffsetUnits = -8;
  for (const q of roads) { const [ux, uz] = P(q, 57 + len / 2), h = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(15, len), way); m.rotation.x = -Math.PI / 2; m.userData.noShadow = true; h.add(m); h.position.set(ux, 0.045, uz); h.rotation.y = q * Math.PI / 180; a.group.add(h); }
  // تلوين الأرض حسب المنطقة
  const zones = (list) => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), k = g.createRadialGradient(64, 64, 8, 64, 64, 64); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.55, 'rgba(255,255,255,.75)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c);
    a.zones = list.map(([q, d, rad, col]) => [...P(q, d), rad, col]);
    a.zones.forEach(([x, z, rad, col], i) => { flat(new THREE.CircleGeometry(rad, 40), new THREE.MeshLambertMaterial({ color: col, map: t, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), x, 0.032 + i * 0.001, z).renderOrder = -1; });
  };
  const pond = (x, z, rad, mat, edge) => { flat(new THREE.CircleGeometry(rad - 1, 40), mat, x, 0.09, z); flat(new THREE.RingGeometry(rad - 1, rad + 4, 40), edge, x, 0.07, z); a.circle(x, z, rad); };
  // ما يكتمل به كل عالم: منحدرات النجوم، والصناديق، والدنانير، والكنوز
  const finish = (chests) => {
    a.airSpots = []; // منحدر على كل طريق وأمامه وخلفه مسافة خالية
    for (const [q, d] of [[0, 125], [60, 128], [120, 125], [180, 128], [240, 125], [300, 128]]) { const [x, z] = P(q, d), rot = q * Math.PI / 180; a.jump(x, z, rot); a.airSpots.push({ x, z, rot }); }
    for (const [q, d, h] of [[30, 205, 0], [90, 215, 1], [150, 205, 0], [210, 215, 1], [330, 205, 0], [32, 285, 1], [152, 290, 1]]) { const [x, z] = P(q, d); if (free(x, z, 7)) a.jump(x, z, q * Math.PI / 180 + (h ? Math.PI / 2 : 0)); }
    for (const q of roads) { const [x, z] = P(q, 84); a.pad(x, z, q * Math.PI / 180); const [x2, z2] = P(q, 172); a.pad(x2, z2, q * Math.PI / 180 + Math.PI); }
    for (const [q, d] of [[290, 235], [310, 235], [286, 285], [314, 285], [300, 215], [292, 262], [308, 262], [282, 250], [318, 250]]) { const [x, z] = P(q, d), f = a.freeNear(x, z, 5); a.boxSpots.push(new THREE.Vector3(f.x, 1.4, f.z)); }
    a.noBoxes = true; a.coinSpots = [];
    for (const q of roads) for (const d of [74, 146, 200]) for (let k = 0; k < 4; k++) { const [x, z] = P(q, d + k * 5.5), [ox, oz] = P(q + 90, (d === 146 ? -1 : 1) * 3.5); a.coinSpots.push([x + ox, z + oz]); }
    for (let q = 0; q < 8; q++) for (let k = 0; k < 3; k++) a.coinSpots.push(P(q * 45 + 22 + k * 3, 40));
    a.chestSpots = chests.map(([q, d]) => { const [x, z] = P(q, d), f = a.freeNear(x, z, 3.2); return [f.x, f.z]; });
  };
  return { add, flat, free, around, zones, pond, roads, finish, onRoad, R, b, r };
}

// ---------- جزيرة اللؤلؤ ----------
export function isleLayout(a, T) {
  const { L, sandTex } = T, rim = a.b.m.teal;
  const { add, flat, free, around, zones, pond, roads, finish, onRoad, R, b, r } = world(a, ISLE, { floor: sandTex('#f1dcae'), pave: ['#e6dcc6', 'rgba(60,110,120,0.3)'], road: ['#dccba6', 'rgba(110,90,60,0.35)'], rim }, T);
  const white = L(0xf7f4ec), wood = L(0x8a5c34), dark = L(0x4a3222), sea = waterMat(0x19b0bd), shore = L(0xe9d9a8);
  zones([[60, 235, 125, '#6fb54e'], [240, 235, 115, '#ff9f8a'], [300, 280, 125, '#4a4650'], [120, 235, 110, '#cf9f5c'], [0, 240, 110, '#7fd0c8'], [30, 180, 80, '#86c46a'], [90, 190, 80, '#86c46a'], [152, 225, 95, '#8fca6e'], [210, 210, 85, '#94cc74'], [272, 185, 70, '#9ccf7c'], [333, 185, 80, '#86c46a']]);

  // المنارة في الوسط
  add(new THREE.CylinderGeometry(9, 10, 1.4, 24), L(0xd9c9a6), 0, 0.7, 0); add(new THREE.CylinderGeometry(6.6, 7.4, 1.4, 24), white, 0, 2, 0);
  for (let k = 0; k < 6; k++) add(new THREE.CylinderGeometry(4.3 - k * 0.3, 4.6 - k * 0.3, 3.4, 24), k % 2 ? L(0xd8473a) : white, 0, 4.4 + k * 3.4, 0);
  add(new THREE.CylinderGeometry(4.2, 3.4, 0.8, 24), b.m.teal, 0, 23.5, 0); add(new THREE.CylinderGeometry(2, 2, 3.6, 16), b.m.lamp, 0, 25.6, 0); for (let q = 0; q < 8; q++) add(new THREE.CylinderGeometry(0.16, 0.16, 3.8, 6), b.m.gold, Math.cos(q / 8 * TAU) * 2.7, 25.6, Math.sin(q / 8 * TAU) * 2.7);
  add(new THREE.SphereGeometry(3.2, 20, 10, 0, TAU, 0, Math.PI / 2), L(0xd8473a), 0, 27.5, 0); add(new THREE.ConeGeometry(0.35, 2.4, 8), b.m.gold, 0, 31.6, 0); a.circle(0, 0, 10);
  for (const q of roads) for (const d of [66, 108, 160]) for (const s of [-1, 1]) { const [x, z] = P(q, d), [ox, oz] = P(q + 90, s * 9.5); if (d === 108) { b.umbrella(x + ox * 1.25, z + oz * 1.25); a.circle(x + ox * 1.25, z + oz * 1.25, 0.5); } else { b.lantern(x + ox, z + oz, 5); a.circle(x + ox, z + oz, 0.6); } }

  // قرية الغوّاصين (شمالاً): بيوت بيضاء بأبواب زرقاء
  const sky = L(0x2f86b8), cream = L(0xf3e6cc);
  for (const [dx, dz, w, d, h] of [[-32, -18, 16, 14, 7], [32, -16, 18, 14, 9], [-34, 18, 18, 16, 10], [34, 20, 16, 16, 7], [-60, 0, 16, 18, 8], [60, 4, 18, 16, 8], [-28, 52, 16, 14, 8], [28, 54, 18, 14, 9]]) { const [cx, cz] = P(0, 235), x = cx + dx, z = cz + dz; if (!free(x, z, 9)) continue; b.house(x, z, { w, d, h, mat: dx > 0 ? white : cream, rot: 0, dome: false }); add(new THREE.BoxGeometry(w + 0.7, 0.5, d + 0.7), sky, x, h + 0.2, z); a.rect(x, z, w / 2 + 0.6, d / 2 + 0.8); }
  { const [x, z] = P(0, 312); pond(x, z, 22, sea, shore); b.dhow(x, z, 0.6); }

  // بستان وبحيرة (شمال شرق)
  { const [x, z] = P(66, 292); pond(x, z, 30, sea, shore); b.dhow(x + 8, z - 4, 1.2); const [x2, z2] = P(46, 235); pond(x2, z2, 15, sea, shore); }
  around(60, 235, 100, 52, 3.5, (x, z) => { b.palm(x, z, 9 + r() * 6); a.circle(x, z, 1.3); });

  // حطام السفينة (جنوب شرق)
  { const [x, z] = P(108, 262), g = new THREE.Group(), hull = (sx, sy, sz, y, m) => { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), m); e.scale.set(sx, sy, sz); e.position.y = y; g.add(e); return e; };
    hull(10, 12, 27, 11, L(0x7a5030, { side: THREE.DoubleSide })); hull(10.4, 2.5, 27.6, 11.6, dark); const box = (w, h, d, m, px, py, pz, rx = 0) => { const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); e.position.set(px, py, pz); e.rotation.x = rx; g.add(e); };
    box(16, 0.6, 40, wood, 0, 10.4, 0); box(13, 6, 9, L(0x6a4428), 0, 13.4, -18); box(14, 0.7, 10, b.m.gold, 0, 16.6, -18); for (const [pz, h] of [[3, 30], [-10, 22]]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, h, 8), dark); e.position.set(0, 10 + h / 2, pz); g.add(e); box(14, 0.5, 0.5, dark, 0, 10 + h * 0.75, pz); }
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(13, 13, 6, 6), L(0xe8ddc4, { side: THREE.DoubleSide })), p = sail.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) * 0.24) * 2.4 + Math.sin(p.getY(i) * 0.5) * 0.5); sail.geometry.computeVertexNormals(); sail.position.set(0, 25, 3.4); g.add(sail);
    g.rotation.set(0.1, 0.9, 0.26, 'YXZ'); g.position.set(x, -2.5, z); a.group.add(g); for (let k = -2; k <= 2; k++) a.circle(x + Math.sin(0.9) * k * 11, z + Math.cos(0.9) * k * 11, 10.5 - Math.abs(k) * 1.6); }
  around(125, 225, 95, 24, 4, (x, z, k) => { if (k % 3) { const h = 2.6 + r() * 1.4; add(new THREE.BoxGeometry(3.4, h, 3.4), wood, x, h / 2, z, r()); a.circle(x, z, 2.4); } else { const c = add(new THREE.CylinderGeometry(1.2, 1.2, 2.6, 12), L(0x9a6238), x, 1.2, z, r() * 3); c.rotation.z = Math.PI / 2; a.circle(x, z, 1.7); } });

  // المرسى (جنوباً): سوق ورصيف يمتد في البحر
  for (const d of [118, 142, 240, 262]) for (const s of [-1, 1]) { const [x, z] = P(180, d); b.stall(x + s * 17, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); a.rect(x + s * 17, z, 1.8, 3.2); }
  for (const s of [-1, 1]) { const [x, z] = P(180, 292); b.house(x + s * 38, z, { w: 26, d: 18, h: 10, mat: s > 0 ? cream : white, rot: Math.PI, dome: false }); a.rect(x + s * 38, z, 13.6, 9.8); }
  add(new THREE.BoxGeometry(12, 0.6, 90), wood, 0, 0.2, -R - 46); for (let k = 0; k < 9; k++) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.5, 0.5, 3.4, 8), dark, s * 6, 0.6, -R - 6 - k * 10); for (const [x, z, t] of [[-20, -R - 30, 0.2], [20, -R - 48, 2.9], [-22, -R - 76, 0.1], [24, -R - 18, 3.2]]) b.dhow(x, z, t);

  // حديقة المرجان (جنوب غرب)
  const corals = [0xff6f61, 0xff9ec4, 0xffb347, 0xb07be0, 0x4fd0c0].map((c) => L(c));
  around(240, 235, 108, 64, 4, (x, z, k) => { const m = corals[k % 5], s = 1.4 + r() * 2;
    if (k % 3 === 0) { for (let q = 0; q < 6; q++) { const t = q / 6 * TAU + r(), h = (2.4 + r() * 2.4) * s, c = add(new THREE.CylinderGeometry(0.22 * s, 0.42 * s, h, 7), m, x + Math.cos(t) * 0.9 * s, h * 0.45, z + Math.sin(t) * 0.9 * s); c.rotation.set(Math.sin(t) * 0.45, 0, -Math.cos(t) * 0.45); add(new THREE.SphereGeometry(0.42 * s, 8, 6), m, x + Math.cos(t) * 1.9 * s, h * 0.9, z + Math.sin(t) * 1.9 * s); } a.circle(x, z, 1.9 * s); }
    else if (k % 3 === 1) { for (let q = 0; q < 3; q++) { const f = add(new THREE.CircleGeometry(2 * s, 18, 0, Math.PI), new THREE.MeshLambertMaterial({ color: m.color, side: THREE.DoubleSide }), x, 0, z, q * 1.05 + r()); f.scale.y = 1.35; } a.circle(x, z, 1.5 * s); }
    else { add(new THREE.SphereGeometry(1.5 * s, 16, 10, 0, TAU, 0, Math.PI / 2), m, x, 0, z).scale.y = 1.2; a.circle(x, z, 1.6 * s); } });

  // خليج القراصنة (شمال غرب): صخور سوداء وجمجمة حجرية ورايات
  const rock = kinded(L(0x56525c), 'rock'), rock2 = kinded(L(0x3f3b46), 'rock'), black = L(0x1c1a20, { side: THREE.DoubleSide });
  for (const [q, d, rad] of [[272, 300, 20], [328, 300, 22], [281, 335, 20], [319, 335, 20], [270, 245, 11], [330, 245, 11]]) { const [x, z] = P(q, d); if (Math.hypot(x, z) + rad > R + 12) continue; b.mesa(x, z, rad, 20 + r() * 14, r() > 0.5 ? rock : rock2); a.circle(x, z, rad * 0.95); }
  { const [x, z] = P(300, 334), h = Math.atan2(-x, -z), g = new THREE.Group(), bone = L(0xe8e0cc), put = (geo, m, px, py, pz, sx = 1, sy = 1, sz = 1) => { const e = new THREE.Mesh(geo, m); e.position.set(px, py, pz); e.scale.set(sx, sy, sz); g.add(e); };
    put(new THREE.SphereGeometry(12, 28, 20), bone, 0, 15, 0, 1, 0.95, 0.95); put(new THREE.BoxGeometry(13, 7, 10), bone, 0, 5, 3.6); const ink = new THREE.MeshBasicMaterial({ color: 0x120c10 }), red = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a2a).multiplyScalar(1.8) });
    for (const s of [-1, 1]) { put(new THREE.SphereGeometry(3.3, 16, 12), ink, s * 4.6, 15.5, 9.2, 1, 1.05, 0.6); put(new THREE.SphereGeometry(1, 10, 8), red, s * 4.6, 15.5, 11); } put(new THREE.ConeGeometry(1.4, 3, 3), ink, 0, 10.8, 11.2); for (let k = -2; k <= 2; k++) put(new THREE.BoxGeometry(0.3, 5, 0.4), ink, k * 2.3, 4.2, 8.7);
    g.position.set(x, 0, z); g.rotation.y = h; g.scale.setScalar(1.45); a.group.add(g); a.circle(x, z, 18); }
  for (const q of [284, 316]) for (const d of [215, 262]) { const [x, z] = P(q, d); if (a.solidAt(x, z, 2)) continue; add(new THREE.CylinderGeometry(0.2, 0.28, 11, 6), dark, x, 5.5, z); add(new THREE.PlaneGeometry(5, 3.2), black, x + 2.5, 9, z); add(new THREE.CircleGeometry(0.8, 14), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), x + 2.5, 9.1, z + 0.04); a.circle(x, z, 0.5); }

  // نخيل وصخور في الفراغات، ثم حافة الشاطئ والجزر البعيدة
  const bush = [0x5fa446, 0x78bb52, 0x4b8f43].map((c) => L(c)), bloom = [0xff5f8f, 0xffd23f, 0xffffff].map((c) => L(c));
  const shrub = (x, z, k) => { for (let q = 0; q < 4; q++) { const t = q * 1.7 + k, s = 0.9 + r() * 0.9, px = x + Math.cos(t) * 1.3, pz = z + Math.sin(t) * 1.3; add(new THREE.IcosahedronGeometry(s, 1), bush[(k + q) % 3], px, s * 0.55, pz); if (k % 2) add(new THREE.SphereGeometry(0.22, 6, 5), bloom[(k + q) % 3], px + 0.3, s * 1.45, pz + 0.3); } a.circle(x, z, 1.9); };
  let n = 0; for (let q = 0; q < 900 && n < 150; q++) { const t = r() * TAU, d = 74 + Math.sqrt(r()) * (R - 90), x = Math.cos(t) * d, z = Math.sin(t) * d; if (!free(x, z, 7)) continue; if (n % 5 < 2) { b.palm(x, z, 8 + r() * 6); a.circle(x, z, 1.3); } else if (n % 5 < 4) shrub(x, z, n); else { b.rock(x, z, 1.4 + r() * 1.8, L(0xb9a78c)); a.circle(x, z, 2.5); } n++; }
  // نجوم بحر وأصداف على الرمل
  const star = (() => { const g = new THREE.CylinderGeometry(1, 1.15, 0.22, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.round(Math.atan2(p.getZ(i), p.getX(i)) / TAU * 10); if (t % 2) { p.setX(i, p.getX(i) * 0.42); p.setZ(i, p.getZ(i) * 0.42); } } g.computeVertexNormals(); return g; })(), finds = [0xff8a3c, 0xf25c54, 0xfff0e0].map((c) => L(c));
  for (let q = 0; q < 90; q++) { const t = r() * TAU, d = 70 + Math.sqrt(r()) * (R - 74), x = Math.cos(t) * d, z = Math.sin(t) * d; if (a.solidAt(x, z, 1) || onRoad(x, z, 1)) continue; if (q % 3) add(star.clone(), finds[q % 2], x, 0.1, z, r() * 6).scale.setScalar(0.7 + r() * 0.7); else { const e = add(new THREE.ConeGeometry(0.4, 1.3, 9), finds[2], x, 0.3, z, r() * 6); e.rotation.x = 1.4; } }
  const beach = flat(new THREE.RingGeometry(R, R + 26, 96), L(0xe2cb98), 0, 0.01, 0); void beach; flat(new THREE.RingGeometry(R + 25, R + 62, 96), waterMat(0x4fd0cf), 0, 0.005, 0);
  for (let q = 0; q < 110; q++) { const t = q / 110 * TAU; if (Math.abs(Math.sin(t) + 1) < 0.0016) continue; const x = Math.cos(t) * (R + 0.6), z = Math.sin(t) * (R + 0.6); add(new THREE.CylinderGeometry(0.45, 0.55, 3.2, 7), wood, x, 1.5, z); }
  for (const y of [1.3, 2.5]) { const e = add(new THREE.TorusGeometry(R + 0.6, 0.16, 5, 128), L(0xe6d9b8), 0, y, 0); e.rotation.x = Math.PI / 2; }
  for (let q = 0; q < 40; q++) { const t = r() * TAU, d = R + 8 + r() * 10; b.palm(Math.cos(t) * d, Math.sin(t) * d, 9 + r() * 6); }
  const green = kinded(L(0x6f9a52), 'rock'); for (const [q, d, s] of [[28, 760, 70], [95, 900, 110], [150, 820, 60], [212, 880, 90], [262, 780, 60], [335, 920, 120]]) { const [x, z] = P(q, d); add(new THREE.SphereGeometry(s, 18, 8, 0, TAU, 0, Math.PI / 2), green, x, -4, z).scale.y = 0.5; }
  b.scatter(a.theme, (rr) => { const t = rr() * TAU, d = Math.sqrt(rr()) * (R + 20), x = Math.cos(t) * d, z = Math.sin(t) * d; return d < 62 || a.solidAt(x, z, 1) && d < R ? null : [x, z, 0.7]; });
  finish([[14, 335], [345, 330], [45, 320], [88, 318], [130, 330], [150, 260], [165, 340], [215, 335], [240, 330], [262, 312], [30, 262], [212, 250]]);
}

// ---------- وادي الجنّ ----------
export function jinnLayout(a, T) {
  const { L, sandTex } = T, hot = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
  const glow = [0x54e0ff, 0xc078ff, 0xff7ad0, 0x7affb0].map((c) => hot(c, 1.25));
  const { add, flat, free, around, zones, pond, roads, finish, R, b, r } = world(a, JINN, { floor: sandTex('#6a5f92'), pave: ['#7d73a8', 'rgba(20,10,50,0.45)'], road: ['#8a7fb4', 'rgba(25,15,60,0.45)'], rim: glow[0] }, T);
  const gems = [0x35c8f0, 0xa85cf5, 0xff5cc0, 0x4fe89a].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.42, roughness: 0.16, metalness: 0.1, flatShading: true }));
  const stone = kinded(L(0x5c5080), 'rock'), stone2 = kinded(L(0x453a68), 'rock'), pale = L(0xb9add8);
  const lamp = (x, y, z) => b.lamps.push({ x, y, z });
  const crystal = (x, z, s, m, tilt = 0) => { const c = add(new THREE.OctahedronGeometry(1, 0), m, x, s * 1.5, z, r() * 3); c.scale.set(s * 0.62, s * 2, s * 0.62); c.rotation.z = tilt; return c; };
  zones([[0, 240, 115, '#3a8f8a'], [60, 235, 110, '#7a4ac0'], [120, 240, 105, '#5a6ab8'], [240, 240, 110, '#2f78b0'], [300, 290, 120, '#a03a90']]);

  // البلّورة الكبرى في الوسط
  add(new THREE.CylinderGeometry(9, 10, 1.4, 8), stone2, 0, 0.7, 0); add(new THREE.CylinderGeometry(6.4, 7.4, 1.6, 8), stone, 0, 2.1, 0); for (let q = 0; q < 6; q++) { const t = q / 6 * TAU, c = add(new THREE.ConeGeometry(0.8, 5, 5), gems[q % 4], Math.cos(t) * 5.6, 4.6, Math.sin(t) * 5.6); c.rotation.set(Math.sin(t) * 0.35, 0, -Math.cos(t) * 0.35); }
  { const c = add(new THREE.CylinderGeometry(1, 0.62, 1, 7), gems[1], 0, 13, 0); c.scale.set(4.2, 18, 4.2); add(new THREE.ConeGeometry(4.2, 6.5, 7), gems[1], 0, 25.2, 0); const e = add(new THREE.TorusGeometry(6.4, 0.22, 8, 48), glow[0], 0, 20, 0); e.rotation.x = Math.PI / 2 + 0.3; lamp(0, 14, 0); } a.circle(0, 0, 10);
  for (const q of roads) for (const d of [66, 108, 160]) for (const s of [-1, 1]) { const [x, z] = P(q, d), [ox, oz] = P(q + 90, s * 9.5); add(new THREE.CylinderGeometry(0.7, 0.9, 1, 6), stone2, x + ox, 0.5, z + oz); const c = add(new THREE.OctahedronGeometry(0.7, 0), gems[(q / 60 + (s > 0 ? 1 : 0)) % 4], x + ox, 2.6, z + oz); c.scale.y = 2; lamp(x + ox, 2.6, z + oz); a.circle(x + ox, z + oz, 0.9); }

  // غابة الفطور المضيئة (شمالاً)
  const stem = L(0xd8cfea), caps = [0x2fb8c8, 0x9a5ae0, 0xe05aa8].map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.45 }));
  const shroom = (x, z, s, k) => { add(new THREE.CylinderGeometry(0.42 * s, 0.7 * s, 4 * s, 10), stem, x, 2 * s, z); const c = add(new THREE.SphereGeometry(2.3 * s, 20, 10, 0, TAU, 0, Math.PI / 2), caps[k % 3], x, 3.8 * s, z); c.scale.y = 0.72; add(new THREE.CylinderGeometry(2.25 * s, 0.6 * s, 0.5 * s, 18), glow[k % 4], x, 3.6 * s, z); for (let q = 0; q < 6; q++) { const t = q * 1.9 + k, u = 0.5 + (q % 3) * 0.28, e = add(new THREE.SphereGeometry(0.26 * s, 7, 5), pale, x + Math.cos(t) * 2.3 * s * Math.sin(u), (3.8 + 1.66 * Math.cos(u)) * s, z + Math.sin(t) * 2.3 * s * Math.sin(u)); e.scale.y = 0.5; } a.circle(x, z, 0.9 * s); if (s > 2.1) lamp(x, 3 * s, z); };
  around(0, 240, 118, 48, 5, (x, z, k) => shroom(x, z, 1.2 + r() * 2.3, k));
  // حقل البلّورات (شمال شرق)
  around(60, 240, 112, 46, 4.5, (x, z, k) => { const s = 1.7 + r() * 3, m = gems[k % 4]; crystal(x, z, s, m, (r() - 0.5) * 0.3); for (let q = 0; q < 3; q++) { const t = r() * TAU; crystal(x + Math.cos(t) * s * 0.9, z + Math.sin(t) * s * 0.9, s * 0.45, m, (r() - 0.5) * 0.9); } a.circle(x, z, s * 1.05); if (k % 4 === 0) lamp(x, s * 2, z); });
  // أطلال بأقواس وأعمدة (جنوب شرق)
  for (const [q, d] of [[120, 150], [120, 245], [120, 285]]) { const [x, z] = P(q, d), h = q * Math.PI / 180, g = new THREE.Group(); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(3.4, 13, 3.4), stone); e.position.set(s * 12, 6.5, 0); g.add(e); const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.3), glow[1]); f.position.set(s * 12, 6.5, -1.75); g.add(f); const [ox, oz] = P(q + 90, s * 12); a.circle(x + ox, z + oz, 2.4); } const arc = new THREE.Mesh(new THREE.TorusGeometry(12, 1.6, 8, 24, Math.PI), stone); arc.position.y = 12.6; g.add(arc); const key = new THREE.Mesh(new THREE.OctahedronGeometry(1.8, 0), glow[0]); key.position.y = 24.6; g.add(key); g.position.set(x, 0, z); g.rotation.y = h; a.group.add(g); }
  around(122, 232, 102, 32, 5, (x, z, k) => { const h = 4 + r() * 9; add(new THREE.CylinderGeometry(1.6, 1.9, h, 10), k % 2 ? stone : stone2, x, h / 2, z); if (k % 3 === 0) { add(new THREE.BoxGeometry(4.6, 1, 4.6), stone2, x, h + 0.5, z); const e = add(new THREE.OctahedronGeometry(0.9, 0), glow[k % 4], x, h + 2.6, z); e.scale.y = 1.5; } a.circle(x, z, 2.2); });
  // مخيم وصخور طافية (جنوباً)
  around(180, 240, 95, 14, 8, (x, z, k) => { add(new THREE.ConeGeometry(4.8, 6.4, 9), caps[k % 3], x, 3.2, z, r()); add(new THREE.TorusGeometry(4.5, 0.16, 6, 9), glow[(k + 1) % 4], x, 0.5, z).rotation.x = Math.PI / 2; add(new THREE.OctahedronGeometry(0.6, 0), glow[3], x, 6.9, z); lamp(x, 2, z); a.circle(x, z, 4.7); });
  for (let k = 0; k < 16; k++) { const [x, z] = P(150 + r() * 60, 150 + r() * 190), s = 3 + r() * 5, y = 20 + r() * 22; const e = add(new THREE.DodecahedronGeometry(s, 0), stone, x, y, z, r() * 3); e.scale.y = 0.7; const c = add(new THREE.ConeGeometry(s * 0.8, s * 1.6, 6), stone2, x, y - s * 1.1, z); c.rotation.x = Math.PI; crystal(x, z, s * 0.32, gems[k % 4]).position.y = y + s * 0.9; e.userData.noShadow = true; }
  // بحيرة النور (جنوب غرب)
  { const [x, z] = P(252, 292), lit = new THREE.MeshStandardMaterial({ color: 0x1d8fd0, emissive: 0x0f6fb0, emissiveIntensity: 0.7, roughness: 0.15 }); pond(x, z, 34, lit, stone2); const [x2, z2] = P(224, 255); pond(x2, z2, 17, lit, stone2);
    for (let k = 0; k < 16; k++) { const t = r() * TAU, d = r() * 27, px = x + Math.cos(t) * d, pz = z + Math.sin(t) * d; flat(new THREE.CircleGeometry(1.9, 14, 0.4, 5.6), L(0x2f8f5a), px, 0.14, pz); if (k % 2) for (let q = 0; q < 5; q++) { const e = add(new THREE.SphereGeometry(0.55, 7, 5), glow[2], px + Math.cos(q * 1.26) * 0.5, 0.6, pz + Math.sin(q * 1.26) * 0.5); e.scale.y = 1.4; } } lamp(x, 3, z); }
  around(238, 225, 105, 30, 5, (x, z, k) => (k % 2 ? shroom(x, z, 0.9 + r() * 1.5, k) : (crystal(x, z, 1.6 + r() * 1.6, gems[0]), a.circle(x, z, 1.8))));

  // قصر ملك الجنّ (شمال غرب)
  { const [x, z] = P(300, 338), g = new THREE.Group(), body = L(0x4a2f78), dome = new THREE.MeshStandardMaterial({ color: 0xa23ad0, roughness: 0.3, metalness: 0.4, emissive: 0x2a0a40 }), put = (geo, m, px, py, pz) => { const e = new THREE.Mesh(geo, m); e.position.set(px, py, pz); g.add(e); return e; };
    const onion = (px, py, pz, s) => { const pts = [[0.72, 0], [1, 0.5], [0.95, 0.95], [0.6, 1.5], [0.22, 1.95], [0, 2.5]].map(([q, y]) => new THREE.Vector2(q * s, y * s)); put(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(18).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 22), dome, px, py, pz); put(new THREE.OctahedronGeometry(s * 0.16, 0), b.m.gold, px, py + s * 2.6, pz); };
    put(new THREE.BoxGeometry(34, 16, 16), body, 0, 8, -4); onion(0, 16, -4, 8); for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(3.6, 4.2, 24, 12), body, s * 19, 12, 0); onion(s * 19, 24, 0, 4); put(new THREE.CylinderGeometry(4.3, 4.3, 0.7, 12), glow[1], s * 19, 20, 0); for (const y of [7, 11.5]) for (const o of [8, 12.5]) { const w = put(new THREE.CircleGeometry(1.1, 12), glow[3 - (y > 8 ? 1 : 0)], s * o, y, 4.06); w.scale.y = 1.5; } }
    const door = put(new THREE.CircleGeometry(5, 22, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0d0618 }), 0, 4, 4.08); door.scale.y = 1.3; put(new THREE.PlaneGeometry(10, 4), door.material, 0, 2, 4.08); put(new THREE.TorusGeometry(5.3, 0.35, 8, 24, Math.PI), glow[2], 0, 4, 4.1).scale.y = 1.3; put(new THREE.BoxGeometry(35, 1, 17), b.m.gold, 0, 16.2, -4);
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); g.scale.setScalar(1.4); a.group.add(g); a.circle(x, z, 18); for (const s of [-1, 1]) { const [ox, oz] = P(30, s * 21); a.circle(x + ox, z + oz, 12); } lamp(x * 0.94, 6, z * 0.94); }
  for (const [q, d] of [[276, 300], [324, 300], [272, 248], [328, 248]]) { const [x, z] = P(q, d); b.mesa(x, z, 13, 18 + r() * 12, stone2); a.circle(x, z, 12.4); }

  // فراغات الوادي والسور
  let n = 0; for (let q = 0; q < 900 && n < 130; q++) { const t = r() * TAU, d = 74 + Math.sqrt(r()) * (R - 90), x = Math.cos(t) * d, z = Math.sin(t) * d; if (!free(x, z, 7)) continue; if (n % 3 === 0) shroom(x, z, 0.9 + r() * 1.5, n); else if (n % 3 === 1) { crystal(x, z, 1.3 + r() * 1.6, gems[n % 4]); a.circle(x, z, 1.7); } else { b.rock(x, z, 1.5 + r() * 1.8, stone); a.circle(x, z, 2.5); } n++; }
  add(new THREE.CylinderGeometry(R, R, 5, 128, 1, true), L(0x4c4078, { side: THREE.DoubleSide }), 0, 2.5, 0); add(new THREE.TorusGeometry(R, 0.35, 6, 128), glow[1], 0, 5, 0).rotation.x = Math.PI / 2;
  for (let q = 0; q < 46; q++) { const t = q / 46 * TAU + r() * 0.1, d = R + 12 + r() * 60, x = Math.cos(t) * d, z = Math.sin(t) * d, s = 4 + r() * 7; if (q % 3) { const e = add(new THREE.ConeGeometry(s, s * 4, 6), stone2, x, s * 2, z); e.userData.noShadow = true; } else crystal(x, z, s * 0.8, gems[q % 4], (r() - 0.5) * 0.4); }
  b.scatter({ ...a.theme, bare: true }, (rr) => { const t = rr() * TAU, d = Math.sqrt(rr()) * R, x = Math.cos(t) * d, z = Math.sin(t) * d; return d < 62 || a.solidAt(x, z, 1) ? null : [x, z, 0.8]; });
  finish([[14, 335], [345, 330], [45, 325], [78, 325], [105, 318], [138, 325], [165, 325], [195, 335], [222, 330], [275, 330], [30, 262], [205, 250]]);
}
