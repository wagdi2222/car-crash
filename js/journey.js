// الرحلة: مراحل متتالية لكل منها هدف وثلاث نجوم، وتُفتح كل مرحلة بنجمة واحدة من التي قبلها
import { progress, save } from './progress.js';

// goal: place المركز، coins دنانير، drift دفعات انجراف، trick حيل في الهواء، time ضد الوقت، hits إصابات، lives النجاة، duel نزال مع خصم واحد
// n: المطلوب لنجمة واثنتين وثلاث
export const STAGES = [
  { id: 's1', name: 'أول الطريق', course: 'desert', goal: 'place', diff: 'easy' },
  { id: 's2', name: 'كنز الكثبان', course: 'desert', goal: 'coins', n: [15, 25, 35], diff: 'easy' },
  { id: 's3', name: 'زحام السوق', course: 'souq', goal: 'place', diff: 'easy' },
  { id: 's4', name: 'اقتحام القلعة', course: 'fort', goal: 'hits', n: [2, 4, 7], diff: 'easy' },
  { id: 's5', name: 'راقص الوادي', course: 'canyon', goal: 'drift', n: [5, 9, 14], diff: 'easy' },
  { id: 's6', name: 'نزال الكورنيش', course: 'coast', goal: 'duel', skill: 0.92, boss: true },
  { id: 's7', name: 'أبواب المدينة الوردية', course: 'petra', goal: 'place', diff: 'easy' },
  { id: 's8', name: 'آخر الناجين', course: 'oasis', goal: 'lives', diff: 'easy' },
  { id: 's9', name: 'ذهب الفراعنة', course: 'nile', goal: 'coins', n: [20, 32, 45], diff: 'normal' },
  { id: 's10', name: 'فوق القمم', course: 'hajar', goal: 'trick', n: [1, 2, 3], diff: 'normal' },
  { id: 's11', name: 'سباق الضباب', course: 'asir', goal: 'place', diff: 'normal' },
  { id: 's12', name: 'سيد الأهرامات', course: 'nile', goal: 'duel', skill: 0.97, boss: true },
  { id: 's13', name: 'حرب الأعمدة', course: 'temple', goal: 'hits', n: [3, 6, 9], diff: 'normal' },
  { id: 's14', name: 'سباق مع القمر', course: 'night', goal: 'time' },
  { id: 's15', name: 'جزيرة العجائب', course: 'socotra', goal: 'place', diff: 'normal' },
  { id: 's16', name: 'انزلاق على الثلج', course: 'snow', goal: 'drift', n: [7, 12, 18], diff: 'normal' },
  { id: 's17', name: 'كمين البازار', course: 'bazaar', goal: 'lives', diff: 'normal' },
  { id: 's18', name: 'حارس الخزنة', course: 'petra', goal: 'duel', skill: 1.01, boss: true },
  { id: 's19', name: 'طيران الجزيرة', course: 'socotra', goal: 'trick', n: [2, 4, 6], diff: 'normal' },
  { id: 's20', name: 'عاصفة بيضاء', course: 'snow', goal: 'place', diff: 'hard' },
  { id: 's21', name: 'قمة عسير', course: 'asir', goal: 'time' },
  { id: 's22', name: 'ليلة الأضواء', course: 'lights', goal: 'hits', n: [4, 7, 10], diff: 'hard' },
  { id: 's23', name: 'سرعة المستقبل', course: 'neon', goal: 'place', diff: 'hard' },
  { id: 's24', name: 'بطل الأبطال', course: 'neon', goal: 'duel', skill: 1.05, boss: true },
  // طريق الرحّالة
  { id: 's25', name: 'بين أبراج الطين', course: 'shibam', goal: 'place', diff: 'normal' },
  { id: 's26', name: 'صيد الأهوار', course: 'marsh', goal: 'coins', n: [22, 35, 50], diff: 'normal' },
  { id: 's27', name: 'أزقة زرقاء', course: 'blue', goal: 'drift', n: [8, 13, 20], diff: 'hard' },
  { id: 's28', name: 'سباق الفجر', course: 'marsh', goal: 'time' },
  { id: 's29', name: 'قافلة شبام', course: 'shibam', goal: 'place', diff: 'hard' },
  { id: 's30', name: 'أمير الرحّالة', course: 'blue', goal: 'duel', skill: 1.06, boss: true },
];
const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
// المطلوب لنجمة ثم اثنتين ثم ثلاث
const tiers = (s) => `${AR(s.n[0])} ثم ${AR(s.n[1])} ثم ${AR(s.n[2])}`;
export const GOALS = {
  place: { icon: '🏁', text: () => 'أنهِ السباق ضمن الثلاثة الأوائل' },
  coins: { icon: '🪙', text: (s) => `اجمع ${tiers(s)} ديناراً` },
  drift: { icon: '🔥', text: (s) => `انطلق بتوربو الانجراف ${tiers(s)} مرة` },
  trick: { icon: '✨', text: (s) => `نفّذ حيلاً في الهواء: ${tiers(s)}` },
  time: { icon: '⏱️', text: () => 'اكسر زمن البرونزية أو الفضية أو الذهبية' },
  hits: { icon: '🎯', text: (s) => `أصب خصومك ${tiers(s)} مرات` },
  lives: { icon: '❤️', text: () => 'معك ٥ أرواح: ابقَ بين آخر ثلاثة ناجين' },
  duel: { icon: '⚔️', text: () => 'اهزم خصمك وجهاً لوجه، وكلما زاد الفارق زادت النجوم' },
};
export const MAX_STARS = STAGES.length * 3;
export const starsOf = (id) => progress.stars[id] || 0;
export const totalStars = () => STAGES.reduce((a, s) => a + starsOf(s.id), 0);
export const isOpen = (i) => i <= 0 || starsOf(STAGES[i - 1].id) > 0;
// المرحلة التالية التي لم تُنجز بعد
export const nextStage = () => STAGES.find((s) => !starsOf(s.id)) || STAGES[STAGES.length - 1];
export const starRow = (n) => '⭐'.repeat(n) + '<i>★</i>'.repeat(3 - n);
export const reach = (n, v) => n.filter((x) => v >= x).length;

// حفظ النتيجة وإرجاع الجائزة: ١٥ ديناراً لكل نجمة جديدة، و٦٠ لأول فوز في نزال
export function stageResult(st, stars) {
  const old = starsOf(st.id), more = Math.max(0, stars - old);
  if (more) { progress.stars[st.id] = stars; save(); }
  return more * 15 + (st.boss && !old && stars ? 60 : 0);
}
