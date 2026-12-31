// الإنجازات والألقاب: كل إنجاز يفتح لقباً يراه الأصدقاء، وجائزة من الدنانير
import { progress, save, earn } from './progress.js';

// k: العدّاد، n: المطلوب، d: الجائزة
export const FEATS = [
  { icon: '🐣', name: 'سائق صاعد', text: 'أكمل أول سباق أو معركة', k: 'play', n: 1, d: 20 },
  { icon: '🔥', name: 'ملك الانجراف', text: 'انطلق بتوربو الانجراف ١٠٠ مرة', k: 'drift', n: 100, d: 80 },
  { icon: '🦅', name: 'صياد الصقور', text: 'أصب ٣٠ خصماً بصاروخ الصقر', k: 'falcon', n: 30, d: 80 },
  { icon: '🏆', name: 'سيد الحلبات', text: 'فز بعشرة سباقات', k: 'win', n: 10, d: 120 },
  { icon: '⚔️', name: 'قاهر الساحات', text: 'فز بعشر معارك', k: 'bwin', n: 10, d: 120 },
  { icon: '🎯', name: 'رامي السهام', text: 'أصب خصومك ١٠٠ مرة بأي سلاح', k: 'hit', n: 100, d: 100 },
  { icon: '✨', name: 'بهلوان السماء', text: 'أدِّ ٢٥ حيلة في الهواء', k: 'trick', n: 25, d: 70 },
  { icon: '🚀', name: 'سيد الانطلاق', text: 'انطلق انطلاقة مثالية ١٠ مرات', k: 'start', n: 10, d: 60 },
  { icon: '⚡', name: 'صاحب القدرات', text: 'أطلق قدرتك الخاصة ٢٥ مرة', k: 'pow', n: 25, d: 70 },
  { icon: '💰', name: 'تاجر الذهب', text: 'اجمع ٥٠٠ دينار من الطريق', k: 'coin', n: 500, d: 100 },
  { icon: '🗝️', name: 'كاشف الأسرار', text: 'اكتشف ٦ ممرات سرية', k: 'secret', n: 6, d: 120 },
  { icon: '⚽', name: 'هدّاف الصحراء', text: 'سجّل ١٠ أهداف في كرة السيارات', k: 'goal', n: 10, d: 90 },
  { icon: '👹', name: 'رعب الساحة', text: 'أمسك ٢٠ متسابقاً وأنت الوحش', k: 'catch', n: 20, d: 90 },
  { icon: '🛡️', name: 'صائد الوحوش', text: 'أصب الوحش ٢٠ مرة', k: 'slay', n: 20, d: 90 },
  { icon: '🌧️', name: 'صديق العواصف', text: 'أنهِ ٥ سباقات بين الثلاثة الأوائل رغم الطقس السيئ', k: 'rain', n: 5, d: 80 },
  { icon: '🌐', name: 'رفيق الدرب', text: 'العب ١٠ جولات مع أصدقائك', k: 'online', n: 10, d: 100 },
  { icon: '🧗', name: 'آخر الصامدين', text: 'فز بخمسة سباقات إقصاء', k: 'knock', n: 5, d: 100 },
];
export const featDone = (i) => (progress.stats[FEATS[i].k] || 0) >= FEATS[i].n;
export const featCount = () => FEATS.filter((_, i) => featDone(i)).length;
// اللقب المختار (٠ = بلا لقب، وإلا فرقم الإنجاز + ١)
export const myTitle = () => (progress.title > 0 && FEATS[progress.title - 1] && featDone(progress.title - 1) ? progress.title : 0);
export const titleText = (t) => { const f = Number.isInteger(t) && FEATS[t - 1]; return f ? `${f.icon} ${f.name}` : ''; };
export const cleanTitle = (t) => (Number.isInteger(t) && t > 0 && t <= FEATS.length ? t : 0);

// زيادة عدّاد. يرجع الإنجازات التي اكتملت الآن
let dirty = 0;
export function count(key, n = 1) {
  const old = progress.stats[key] || 0, now = progress.stats[key] = Math.min(1e6, old + n), won = [];
  FEATS.forEach((f, i) => { if (f.k === key && old < f.n && now >= f.n) { if (!progress.title) progress.title = i + 1; won.push(f); } });
  if (won.length) won.forEach((f) => earn(f.d)); else if (++dirty >= 10) flush();
  return won;
}
export function flush() { if (dirty) { dirty = 0; save(); } }
