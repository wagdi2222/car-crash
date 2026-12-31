// أصوات مُولّدة: محرك بتبديل تروس، صرير إطارات، رياح، جمهور، وموسيقى عربية لكل مكان
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// لكل مكان مقامه وسرعته وآلاته (النغمات بأنصاف الدرجات من القرار)
const HIJAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19], KURD = [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17, 19], NAHAWAND = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 17, 19], AJAM = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const STYLES = {
  menu: { bpm: 96, root: 146.83, scale: NAHAWAND, lead: 'oud', beat: 'soft', seed: 5 },
  desert: { bpm: 126, root: 146.83, scale: HIJAZ, lead: 'oud', beat: 'maqsum', seed: 11 },
  souq: { bpm: 118, root: 164.81, scale: KURD, lead: 'qanun', beat: 'saidi', seed: 23 },
  coast: { bpm: 132, root: 174.61, scale: AJAM, lead: 'qanun', beat: 'khaliji', seed: 37 },
  canyon: { bpm: 128, root: 130.81, scale: HIJAZ, lead: 'ney', beat: 'saidi', seed: 41 },
  mountain: { bpm: 124, root: 146.83, scale: NAHAWAND, lead: 'ney', beat: 'maqsum', seed: 53 },
  petra: { bpm: 122, root: 138.59, scale: HIJAZ, lead: 'ney', beat: 'maqsum', seed: 71 },
  nile: { bpm: 120, root: 155.56, scale: KURD, lead: 'qanun', beat: 'saidi', seed: 83 },
  asir: { bpm: 130, root: 164.81, scale: AJAM, lead: 'ney', beat: 'khaliji', seed: 97 },
  socotra: { bpm: 126, root: 146.83, scale: AJAM, lead: 'oud', beat: 'khaliji', seed: 103 },
  snow: { bpm: 116, root: 174.61, scale: NAHAWAND, lead: 'qanun', beat: 'maqsum', seed: 109 },
  neon: { bpm: 140, root: 130.81, scale: NAHAWAND, lead: 'qanun', beat: 'saidi', seed: 127 },
  shibam: { bpm: 124, root: 155.56, scale: HIJAZ, lead: 'oud', beat: 'saidi', seed: 151 },
  marsh: { bpm: 114, root: 146.83, scale: KURD, lead: 'ney', beat: 'maqsum', seed: 163 },
  blue: { bpm: 134, root: 164.81, scale: AJAM, lead: 'oud', beat: 'maqsum', seed: 179 },
  battle: { bpm: 138, root: 123.47, scale: HIJAZ, lead: 'oud', beat: 'saidi', seed: 67 },
};
// د = دُم، ت = تَك، ك = كَ خفيفة (١٦ خطوة)
const BEATS = {
  maqsum: 'D.kT.kT.D.k.T.kk', saidi: 'D.kT.kD.D.k.T.kt', khaliji: 'D..D.kT.D.kD.kTk', soft: 'D...T...D.D.T...',
};
const rand = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = localStorageGet('rimal-mute') === '1';
    this.music = localStorageGet('rimal-music') !== '0';
  }

  init() {
    if (this.ctx) { this.sleep(false); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.build(new AC());
  }

  // صمت تام حين تكون اللعبة في الخلفية
  sleep(on) {
    const c = this.ctx; if (!c || c.state === 'closed') return;
    const p = on ? c.suspend() : c.state !== 'running' ? c.resume() : null;
    if (p && p.catch) p.catch(() => {});
  }

  build(c) {
    this.ctx = c;
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.master = gain(this.muted ? 0 : 0.8);
    // ضاغط: يمنع التشويش عند تراكم الأصوات
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = gain(0.62, this.master);
    this.loops = gain(0.62, this.master);
    this.musicGain = gain(this.music ? 0.3 : 0, this.master);
    // صدى قصير للموسيقى يعطيها اتساعاً
    const d = c.createDelay(0.6), fb = gain(0.26), wet = gain(0.22, this.musicGain), lp = c.createBiquadFilter();
    d.delayTime.value = 0.23; lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.echo = gain(1); this.echo.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet);
    // ضوضاء
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const a = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) a[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, to = this.loops) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = gain(0, to);
      s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      s.connect(fl); fl.connect(g); s.start(0, Math.random()); return { f: fl.frequency, g: g.gain };
    };
    // المحرك: نبضات خشنة + قرار + هدير ضوضاء، عبر مرشّح ينفتح مع دورات المحرك
    const motor = (to) => {
      const f = c.createBiquadFilter(), g = gain(0, to), o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), g3 = gain(0.5, f);
      f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 2.2; f.connect(g);
      o1.type = 'sawtooth'; o2.type = 'square'; o3.type = 'triangle';
      o1.connect(f); o2.connect(g3); o3.connect(f); o1.start(); o2.start(); o3.start();
      return { f: f.frequency, g: g.gain, o: [o1.frequency, o2.frequency, o3.frequency] };
    };
    this.eng = motor(this.loops);
    this.rumble = loop('bandpass', 160, 1.2);
    this.skid = loop('bandpass', 1150, 5);
    this.wind = loop('highpass', 1800, 0.4);
    this.sand = loop('lowpass', 420, 0.6);
    this.crowd = loop('bandpass', 900, 0.7);
    this.rain = loop('highpass', 2600, 0.3);
    // محرك أقرب منافس: يُسمع من جهته
    this.pan = c.createStereoPanner ? c.createStereoPanner() : null;
    if (this.pan) this.pan.connect(this.loops);
    this.rival = motor(this.pan || this.loops);
    this.gear = 0; this.rpm = 0; this.cheerT = 0;
    this.beat = 0; this.nextT = 0; this.musicOn = false; this.rate = 1; this.shift = 0;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorageSet('rimal-mute', this.muted ? '1' : '0');
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
  toggleMusic() {
    this.music = !this.music;
    localStorageSet('rimal-music', this.music ? '1' : '0');
    if (this.musicGain) this.musicGain.gain.value = this.music ? 0.3 : 0;
    return this.music;
  }

  // صوت القيادة كل إطار. s: السرعة النسبية (٠-١)، والبقية حالات السيارة
  drive(st) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k);
    const s = clamp(Math.abs(st.s || 0), 0, 1.5), on = st.on ? 1 : 0;
    // خمسة تروس: ترتفع الدورات ثم تهبط عند كل تبديل
    const g = Math.min(4, Math.floor(s * 4.6)), into = clamp(s * 4.6 - g, 0, 1.4);
    if (g !== this.gear) { if (g > this.gear && on && s > 0.15) this.noiseHit(0.07, 900, 0.06); this.gear = g; }
    let rpm = 0.24 + into * 0.5 + g * 0.05 + (st.air ? 0.3 : 0) + (st.boost ? 0.22 : 0) + (st.rev ? 0.4 : 0);
    if (s < 0.02 && !st.rev) rpm = 0.12;
    this.rpm += (rpm - this.rpm) * 0.25;
    const f = 48 + this.rpm * 120, wob = 1 + Math.sin(t * 43) * 0.012;
    set(this.eng.o[0], f * wob); set(this.eng.o[1], f * 0.5); set(this.eng.o[2], f * 1.5);
    set(this.eng.f, 260 + this.rpm * 1300 + (st.boost ? 700 : 0));
    set(this.eng.g, on * (0.06 + this.rpm * 0.055), 0.08);
    set(this.rumble.f, 110 + this.rpm * 160); set(this.rumble.g, on * (0.1 + this.rpm * 0.1));
    set(this.skid.f, 900 + s * 700 + Math.sin(t * 9) * 60); set(this.skid.g, on * (st.skid || 0) * (st.sand ? 0.05 : 0.22), 0.05);
    set(this.wind.g, on * Math.min(0.11, s * s * 0.045 + (st.boost ? 0.05 : 0) + (st.draft || 0) * 0.06) + on * (st.gale || 0) * 0.14, 0.12);
    set(this.rain.g, on * (st.rain || 0) * 0.13, 0.4);
    set(this.sand.g, on * (st.sand ? Math.min(0.5, s * 0.8) : 0), 0.08);
    // المنافس القريب: أعلى كلما اقترب، ونغمته ترتفع وهو قادم وتهبط وهو مبتعد
    const r = st.rival, rv = r ? clamp(1 - r.d / 38, 0, 1) : 0;
    set(this.rival.g, on * rv * rv * 0.1);
    if (r) { const rf = (62 + clamp(r.s, 0, 1.4) * 105) * (1 + clamp(r.close, -14, 14) * 0.011); set(this.rival.o[0], rf); set(this.rival.o[1], rf * 0.5); set(this.rival.o[2], rf * 1.5); set(this.rival.f, 500 + rv * 900); if (this.pan) set(this.pan.pan, clamp(r.pan, -0.85, 0.85)); }
    // الجمهور: همهمة قرب خط البداية وهتاف عند الأحداث
    if (this.cheerT > 0) this.cheerT -= st.dt || 0.016;
    const near = st.crowd || 0;
    set(this.crowd.f, 760 + near * 240 + Math.sin(t * 5.3) * 70); set(this.crowd.g, Math.max(on * near * 0.13, this.cheerT > 0 ? 0.34 * Math.min(1, this.cheerT) * (0.8 + 0.2 * Math.sin(t * 13)) : 0), 0.2);
  }
  quiet() { if (this.ctx) this.drive({ s: 0, on: false }); }

  tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, when = 0, out) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out || this.sfx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noiseHit(dur, freq, vol = 0.4, out, type = 'lowpass', end = 80) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(end, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out || this.sfx);
    s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.05);
  }

  // مخرج بموضع وشدة: للأصوات القادمة من جهة معيّنة
  at(pan, vol) {
    if (!this.ctx || (pan === undefined && vol === undefined)) return undefined;
    const g = this.ctx.createGain(); g.gain.value = vol === undefined ? 1 : vol;
    if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = clamp(pan || 0, -0.9, 0.9); g.connect(p); p.connect(this.sfx); } else g.connect(this.sfx);
    return g;
  }

  play(name, pan, vol) {
    if (!this.ctx) return;
    const out = this.at(pan, vol);
    switch (name) {
      case 'beep': this.tone(440, 0.3, 'square', 0.16); this.tone(880, 0.2, 'sine', 0.16); break;
      case 'go': [880, 1108, 1318].forEach((f) => this.tone(f, 0.7, 'square', 0.09)); this.noiseHit(0.5, 6000, 0.16, undefined, 'highpass', 2500); break;
      case 'pickup': [660, 880, 1100].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.2, 0, i * 0.06)); break;
      case 'coin': this.tone(1318, 0.07, 'square', 0.07); this.tone(1976, 0.28, 'square', 0.07, 0, 0.055); break;
      case 'item': this.tone(880, 0.2, 'triangle', 0.25, 400); this.tone(1760, 0.3, 'sine', 0.1, 0, 0.08); break;
      case 'fire': this.noiseHit(0.45, 3400, 0.42, out, 'bandpass', 300); this.tone(520, 0.4, 'sawtooth', 0.14, -430, 0, out); break;
      case 'boom': this.noiseHit(1.1, 1800, 0.85, out); this.noiseHit(0.12, 7000, 0.4, out, 'highpass', 2000); this.tone(110, 0.7, 'sine', 0.6, -75, 0, out); this.duck(0.5); break;
      case 'boost': this.tone(170, 0.6, 'sawtooth', 0.14, 700); this.noiseHit(0.7, 900, 0.32, undefined, 'bandpass', 4200); break;
      case 'hop': this.tone(300, 0.08, 'sine', 0.13, 200); break;
      case 'land': this.noiseHit(0.22, 700, 0.4); this.tone(95, 0.18, 'sine', 0.35, -45); break;
      case 'trick': [784, 988, 1318, 1568].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.17, 60, i * 0.05)); this.noiseHit(0.35, 1200, 0.16, undefined, 'bandpass', 5000); break;
      case 'lvl': this.tone(900, 0.12, 'triangle', 0.18, 300); break;
      case 'draft': this.noiseHit(0.8, 600, 0.3, undefined, 'bandpass', 3800); this.tone(330, 0.5, 'triangle', 0.12, 400); break;
      case 'hit': this.tone(400, 0.55, 'square', 0.17, -330); this.noiseHit(0.5, 2000, 0.45); this.duck(0.35); break;
      case 'shield': this.tone(600, 0.4, 'sine', 0.22, 600); this.tone(1200, 0.5, 'triangle', 0.08, 300); break;
      case 'storm': this.noiseHit(2.5, 1200, 0.5); break;
      case 'genie': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.18, 0, i * 0.08)); break;
      case 'lap': [784, 988, 1175].forEach((f, i) => this.tone(f, 0.22, 'square', 0.11, 0, i * 0.09)); break;
      case 'up': this.tone(700, 0.11, 'triangle', 0.13, 260); break;
      case 'down': this.tone(420, 0.13, 'triangle', 0.1, -160); break;
      case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => { this.tone(f, 0.3, 'triangle', 0.22, 0, i * 0.13); this.tone(f / 2, 0.3, 'square', 0.05, 0, i * 0.13); }); this.cheer(3.5); break;
      case 'lose': [523, 466, 392, 349].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.18, 0, i * 0.18)); break;
      case 'buy': [988, 1318, 1568, 1976].forEach((f, i) => this.tone(f, 0.2, 'square', 0.07, 0, i * 0.06)); break;
      case 'click': this.tone(620, 0.05, 'triangle', 0.14, 120); break;
      case 'wall': this.noiseHit(0.18, 900, 0.22, undefined, 'bandpass', 200); break;
      case 'bump': this.noiseHit(0.16, 500, 0.4, out); this.tone(140, 0.12, 'square', 0.12, -60, 0, out); break;
    }
  }
  cheer(sec = 2) { this.cheerT = Math.max(this.cheerT || 0, sec); }
  // خفض الموسيقى لحظة الانفجار
  duck(t) {
    if (!this.music || !this.musicGain) return;
    const g = this.musicGain.gain, n = this.ctx.currentTime;
    g.cancelScheduledValues(n); g.setValueAtTime(0.11, n); g.linearRampToValueAtTime(0.3, n + t + 0.35);
  }

  // ---------- الموسيقى ----------
  startMusic(style = 'desert') {
    if (!this.ctx) return;
    const st = STYLES[style] || STYLES.desert;
    if (this.musicOn && this.style === st) { this.rate = 1; this.shift = 0; return; }
    this.stopMusic();
    this.style = st; this.rate = 1; this.shift = 0; this.layers = style === 'menu' ? 1 : 2;
    this.compose(st);
    this.musicOn = true;
    this.nextT = this.ctx.currentTime + 0.1; this.beat = 0;
    this.timer = setInterval(() => this.schedule(), 60);
  }
  stopMusic() { this.musicOn = false; clearInterval(this.timer); }
  // اللفة الأخيرة: أسرع وأعلى بطبقتين
  finalLap() { this.rate = 1.14; this.shift = 2; }

  // لحن ثابت لكل مكان: جملتان A وB تُعزفان بترتيب A A B A
  compose(st) {
    const r = rand(st.seed * 7919);
    const phrase = (from, to) => {
      const n = [], rhythm = [0, 3, 4, 6, 8, 11, 12, 14]; // خطوات مؤخّرة تعطي الحركة
      let d = from;
      for (let bar = 0; bar < 4; bar++) for (const s of rhythm) {
        if (r() < (s % 4 ? 0.34 : 0.12)) continue;
        const target = from + (to - from) * (bar / 3);
        d += Math.round((target - d) * 0.35 + (r() - 0.5) * 3.4); d = clamp(d, 0, 11);
        if (bar === 3 && s >= 12) d = [0, 4, 0][Math.floor(r() * 3)];
        n.push([bar * 16 + s, d, r() < 0.25]);
      }
      return new Map(n.map((x) => [x[0], x]));
    };
    const A = phrase(4, 2), B = phrase(7, 5), A2 = new Map(A);
    for (const [k, v] of phrase(5, 0)) if (k >= 48) A2.set(k, v);
    this.song = [A, A2, B, A2];
    this.bass = [0, 0, st.scale[3], st.scale[4], 0, st.scale[5], st.scale[4], 0];
  }

  schedule() {
    const c = this.ctx, st = this.style;
    if (this.nextT < c.currentTime - 0.3) this.nextT = c.currentTime + 0.05; // بعد خمول الصفحة
    while (this.nextT < c.currentTime + 0.22) {
      this.step(this.beat, this.nextT, st);
      this.beat++;
      this.nextT += 60 / (st.bpm * this.rate) / 4;
    }
  }
  step(n, t, st) {
    const s = n % 16, bar = Math.floor(n / 16), part = this.song[Math.floor(bar / 4) % 4], root = st.root * Math.pow(2, this.shift / 12);
    const full = this.layers > 1, len = 60 / (st.bpm * this.rate) / 4;
    // الدربكة والدف
    const b = BEATS[st.beat][s];
    if (b === 'D') this.drum(t, 0, full ? 1 : 0.6); else if (b === 'T') this.drum(t, 1, full ? 1 : 0.5); else if (b === 'k' || b === 't') this.drum(t, 1, 0.38);
    if (full && s % 4 === 2) this.drum(t, 2, 0.5);
    if (full && bar % 8 === 7 && s >= 12) this.drum(t, 1, 0.6 + (s - 12) * 0.12);
    // الباص
    const bn = root / 2 * Math.pow(2, this.bass[bar % 8] / 12);
    if (s === 0 || s === 6 || s === 10) this.bassNote(t, s === 10 ? bn * 1.5 : bn, len * (s ? 2.4 : 5), full ? 0.34 : 0.2);
    // سجادة نغمية هادئة
    if (s === 0 && bar % 2 === 0) for (const m of [1, 1.5]) this.pad(t, bn * 2 * m, len * 32);
    // اللحن
    const note = part && part.get((bar % 4) * 16 + s);
    if (note && bar >= (full ? 2 : 0)) {
      const f = root * 2 * Math.pow(2, st.scale[note[1]] / 12);
      this[st.lead](t, st.lead === 'oud' ? f / 2 : f, len * 3.4);
      if (note[2] && st.lead !== 'ney') this[st.lead](t + len * 0.5, st.lead === 'oud' ? f / 2 : f, len * 1.5, 0.6); // زخرفة
    }
  }

  env(g, t, vol, dur, a = 0.005) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); }
  out(g) { g.connect(this.musicGain); g.connect(this.echo); }

  oud(t, f, dur = 0.35, v = 1) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.004;
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 7, t); fl.frequency.exponentialRampToValueAtTime(f * 1.6, t + dur);
    this.env(g, t, 0.26 * v, dur + 0.12);
    o.connect(fl); o2.connect(fl); fl.connect(g); this.out(g);
    o.start(t); o2.start(t); o.stop(t + dur + 0.2); o2.stop(t + dur + 0.2);
  }
  qanun(t, f, dur = 0.3, v = 1) {
    const c = this.ctx, g = c.createGain();
    for (const [m, q] of [[1, 1], [2, 0.42], [3.01, 0.2]]) { const o = c.createOscillator(), h = c.createGain(); o.type = 'triangle'; o.frequency.value = f * m; h.gain.value = q; o.connect(h); h.connect(g); o.start(t); o.stop(t + dur + 0.35); }
    this.env(g, t, 0.17 * v, dur + 0.3, 0.003); this.out(g);
  }
  ney(t, f, dur = 0.5, v = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(), d = dur * 1.25;
    o.type = 'sine'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.06);
    lfo.frequency.value = 5.4; lg.gain.value = f * 0.009; lfo.connect(lg); lg.connect(o.frequency);
    n.buffer = this.noise; nf.type = 'bandpass'; nf.frequency.value = f * 2; nf.Q.value = 3; ng.gain.value = 0.22;
    n.connect(nf); nf.connect(ng); ng.connect(g); o.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.24 * v, t + 0.05); g.gain.setValueAtTime(0.22 * v, t + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + d);
    this.out(g);
    for (const x of [o, lfo, n]) { x.start(t); x.stop(t + d + 0.05); }
  }
  bassNote(t, f, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = 'sine'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 320;
    this.env(g, t, vol, dur + 0.1, 0.01); o.connect(g); o2.connect(fl); fl.connect(g); g.connect(this.musicGain);
    o.start(t); o2.start(t); o.stop(t + dur + 0.15); o2.stop(t + dur + 0.15);
  }
  pad(t, f, dur) {
    const c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = 900;
    for (const d of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(fl); o.start(t); o.stop(t + dur + 0.1); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.024, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    fl.connect(g); g.connect(this.musicGain);
  }
  // ٠ دُم، ١ تَك، ٢ صنج الدف
  drum(t, kind, vol = 1) {
    const c = this.ctx, g = c.createGain();
    if (kind === 0) {
      const o = c.createOscillator();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
      this.env(g, t, 0.85 * vol, 0.32, 0.002); o.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + 0.35);
    } else {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), d = kind === 1 ? 0.075 : 0.05; s.buffer = this.noise;
      f.type = kind === 1 ? 'bandpass' : 'highpass'; f.frequency.value = kind === 1 ? 3200 : 7500; f.Q.value = 0.8;
      this.env(g, t, (kind === 1 ? 0.55 : 0.16) * vol, d, 0.001);
      s.connect(f); f.connect(g); g.connect(this.musicGain); s.start(t, Math.random()); s.stop(t + d + 0.02);
      if (kind === 1) { const o = c.createOscillator(), h = c.createGain(); o.frequency.value = 410; this.env(h, t, 0.16 * vol, 0.06, 0.001); o.connect(h); h.connect(this.musicGain); o.start(t); o.stop(t + 0.08); }
    }
  }
}

export function localStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
export function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* تجاهل */ } }
