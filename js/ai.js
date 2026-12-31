// ذكاء المنافسين الآليين
import { KART_TUNE } from './kart.js';

export class Bot {
  constructor(kart, skill = 0.95) {
    this.k = kart;
    this.skill = skill;
    this.lane = (Math.random() - 0.5) * 12;
    this.laneT = 0;
    this.itemDelay = 1 + Math.random() * 3;
    this.driftHold = false;
    this.prevDrift = false;
  }

  // يُرجع مدخلات تحكم مثل اللاعب
  think(dt, track, karts, leaderProg, boxes) {
    if (track.kind === 'arena') return this.thinkArena(dt, track, karts, boxes);
    const k = this.k;
    this.laneT -= dt;
    if (this.laneT <= 0) { this.lane = (Math.random() - 0.5) * 12; this.laneT = 2 + Math.random() * 3; }
    // النظر إلى الأمام بمسافة ثابتة: نقاط الحلبات الطويلة متباعدة أكثر
    const far = Math.min(1, 2.5 * track.N / track.length), hz = track.hazards;
    let lane = hz ? hz.avoid(k, this.lane) : this.lane;
    const alert = hz && hz.alert && !k.drifting;
    // الخطر أمامه: يصحّح موضعه الفعلي على الطريق لا هدفه فقط، لأنه يقطع المنعطفات من الداخل
    if (alert) lane = Math.max(-11, Math.min(11, lane + (lane - track.nearest(k.pos, k.idx).lat) * 0.8));
    // عند التفادي ينظر أقرب حتى يغيّر مساره في الوقت المناسب
    const ahead = Math.round((14 + Math.floor(k.speed / 6)) * far * (alert ? 0.55 : 1));
    const i = (k.idx + ahead) % track.N;
    const p = track.points[i], r = track.rights[i];
    const tx = p.x + r.x * lane, tz = p.z + r.z * lane;
    const want = Math.atan2(tx - k.pos.x, tz - k.pos.z);
    let d = want - k.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    // داخل الممر السري: يتبع الممر حتى نهايته
    if (k.cutJ >= 0) { const g = track.cut.guide(k); let e = Math.atan2(g.x - k.pos.x, g.z - k.pos.z) - k.heading; e = Math.atan2(Math.sin(e), Math.cos(e)); return { up: Math.abs(e) < 0.8 || k.speed < 16, down: false, steer: Math.max(-1, Math.min(1, e * 2.6)), drift: false, driftPressed: false, fire: false, back: false }; }
    const steer = Math.max(-1, Math.min(1, d * 2.8));

    // تقدير حدة المنعطف القادم للانجراف
    const t1 = track.tangents[k.idx], t2 = track.tangents[(k.idx + Math.round(25 * far)) % track.N];
    const bend = Math.atan2(t1.x * t2.z - t1.z * t2.x, t1.x * t2.x + t1.z * t2.z); // سالب = يسار؟
    let drift = false;
    // انجراف فقط في المنعطفات الحادة، وفي اتجاه المنعطف نفسه
    const lat = track.nearest(k.pos, k.idx).lat;
    if (Math.abs(bend) > 0.75 && k.speed > 28 && Math.sign(steer) === Math.sign(bend) && Math.abs(lat) < 7) drift = true;
    if (k.drifting) {
      drift = true;
      // أفلت الانجراف إذا التفّ الكارت أكثر من اللازم (الهدف صار في الجهة المعاكسة)،
      // أو اقترب من حافة الطريق الخارجية، أو انتهى المنعطف بعد شحن التوربو
      const overRot = d * k.driftDir < -0.2;
      const outward = Math.sign(lat) === -k.driftDir && Math.abs(lat) > 7;
      if (overRot || outward || (Math.abs(bend) < 0.25 && k.driftLvl >= 1)) drift = false;
    }
    const driftPressed = drift && !this.prevDrift;
    this.prevDrift = drift;

    // موازنة الصعوبة: الآلي المتأخر جداً يسرع قليلاً
    const gap = leaderProg - k.prog;
    k.botSpeed = this.skill * (gap > 80 ? 1.06 : gap < -60 ? 0.94 : 1);

    // استخدام الأسلحة
    let fire = false, back = false;
    if (k.item && !k.rolling) {
      this.itemDelay -= dt;
      if (this.itemDelay <= 0) {
        const it = k.item;
        if (it === 'missile' || it === 'jar' || it === 'dagger') {
          for (const o of karts.values()) {
            if (o === k || o.out) continue;
            const dp = o.prog - k.prog;
            if (dp > 3 && dp < 40) { fire = true; break; }
          }
          if (this.itemDelay < -6) fire = true;
        } else if (it === 'oil' || it === 'fake') {
          for (const o of karts.values()) {
            const dp = k.prog - o.prog;
            if (o !== k && dp > 2 && dp < 25) { fire = true; break; }
          }
          if (this.itemDelay < -5) fire = true;
          back = true;
        } else if (it === 'locust') {
          for (const o of karts.values()) if (o !== k && Math.hypot(o.pos.x - k.pos.x, o.pos.z - k.pos.z) < 22) fire = true;
          if (this.itemDelay < -6) fire = true;
        } else if (it === 'shield' || it === 'amulet' || it === 'orbit' || it === 'cloak') {
          fire = this.itemDelay < -1;
        } else fire = true;
        if (fire) this.itemDelay = 1 + Math.random() * 3;
      }
    }
    // تخفيف البنزين قبل المنعطفات الحادة (إلا أثناء الانجراف أو التوربو)
    const cornerSpeed = Math.max(34, 52 - Math.abs(bend) * 12);
    // حيلة في الهواء أحياناً
    if (k.bigAir && k.airT > 0.15 && !k.trick && Math.random() < dt * 2.5) return { up: true, down: false, steer, drift: true, driftPressed: true, fire: false, back: false };
    const up = !(Math.abs(bend) > 0.9 && k.speed > cornerSpeed && !k.drifting && k.boostT <= 0);
    return { up, down: false, steer, drift, driftPressed, fire, back };
  }

  // المعركة: اجمع سلاحاً، طارد أقرب خصم، وتجنّب الجدران والعوائق
  thinkArena(dt, arena, karts, boxes) {
    const k = this.k;
    let foe = null, fd = Infinity;
    for (const o of karts.values()) {
      if (o === k || o.out || (this.isFriend && this.isFriend(o))) continue;
      // من هو في حماية ما بعد الإصابة أقل أولوية
      const d = Math.hypot(o.pos.x - k.pos.x, o.pos.z - k.pos.z) + (o.invT > 0 ? 80 : 0);
      if (d < fd) { fd = d; foe = o; }
    }
    let tx, tz;
    // اخطف الراية: الهدف تحدده اللعبة (الراية، القاعدة، أو حامل الراية)
    if (this.goal) { tx = this.goal.x; tz = this.goal.z; }
    else if (!k.item && !k.rolling && boxes) {
      let bd = Infinity;
      for (const b of boxes.list) {
        if (!b.active) continue;
        const d = Math.hypot(b.p.x - k.pos.x, b.p.z - k.pos.z);
        if (d < bd) { bd = d; tx = b.p.x; tz = b.p.z; }
      }
    }
    if (tx === undefined && foe) { tx = foe.pos.x + Math.sin(foe.heading) * 8; tz = foe.pos.z + Math.cos(foe.heading) * 8; }
    if (tx === undefined) { tx = 0; tz = 0; }
    // بعد الانحشار: تجوّل نحو نقطة عشوائية قليلاً بدل الهدف نفسه
    if (this.wanderT > 0) { this.wanderT -= dt; tx = this.wx; tz = this.wz; }
    // ملاحة: إن كان الطريق المباشر مسدوداً نجرّب اتجاهات قريبة ونختار أوضحها
    const clear = (ang, maxD) => {
      const sx = Math.sin(ang), sz = Math.cos(ang);
      for (let d = 4; d <= maxD; d += 4) if (arena.solidAt(k.pos.x + sx * d, k.pos.z + sz * d, 2.4)) return d;
      return maxD + 4;
    };
    const direct = Math.atan2(tx - k.pos.x, tz - k.pos.z);
    const tdist = Math.min(40, Math.hypot(tx - k.pos.x, tz - k.pos.z));
    let want = direct;
    if (clear(direct, tdist) <= tdist) {
      let best = -Infinity;
      for (const off of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.45, -1.45, 1.9, -1.9, 2.5, -2.5]) {
        const c = clear(direct + off, 40);
        const score = c - Math.abs(off) * 9;
        if (score > best) { best = score; want = direct + off; }
      }
    }
    // التخلص من الانحشار: رجوع للخلف قليلاً مع لفّ المقود
    if (this.revT > 0) {
      this.revT -= dt;
      return { up: false, down: true, steer: this.revSteer, drift: false, driftPressed: false, fire: false, back: false };
    }
    if (Math.abs(k.speed) < 4 && k.spinT <= 0) this.stuckT = (this.stuckT || 0) + dt; else this.stuckT = 0;
    if (this.stuckT > 1.0) {
      this.stuckT = 0; this.revT = 0.9; this.revSteer = Math.random() > 0.5 ? 1 : -1;
      const a = Math.random() * Math.PI * 2;
      this.wx = k.pos.x * 0.3 + Math.cos(a) * 60; this.wz = k.pos.z * 0.3 + Math.sin(a) * 60; this.wanderT = 3;
    }
    let d = want - k.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    const steer = Math.max(-1, Math.min(1, d * 2.5));
    const down = Math.abs(d) > 2.4 && k.speed < 10;
    // الهدف داخل دائرة الالتفاف: خفّف السرعة ولفّ لفّة ضيقة، وإلا دار الآلي حوله بلا نهاية
    const radius = k.speed / (2.3 * (0.3 + 0.6 * KART_TUNE.speed));
    const tight = !down && k.speed > 7 && Math.abs(d) > 0.25 && tdist < 2.4 * radius * Math.abs(Math.sin(Math.min(Math.abs(d), Math.PI / 2)));
    k.botSpeed = this.skill * 0.92;

    let fire = false, back = false;
    if (this.chase) { foe = this.chase; fd = Math.hypot(foe.pos.x - k.pos.x, foe.pos.z - k.pos.z); }
    if (k.item && !k.rolling && foe) {
      this.itemDelay -= dt;
      const ang = Math.atan2(foe.pos.x - k.pos.x, foe.pos.z - k.pos.z) - k.heading;
      const aim = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
      const it = k.item;
      if (it === 'missile') fire = fd < 120 && foe.invT <= 0; // الصقر يلاحق أقرب مركبة بنفسه
      else if (it === 'jar' || it === 'dagger') fire = fd < 60 && aim < 0.45;
      else if (it === 'oil' || it === 'fake') { fire = fd < 30 && aim > 2.2; back = true; }
      else if (it === 'locust') fire = fd < 24;
      else if (it === 'shield' || it === 'amulet' || it === 'orbit' || it === 'cloak') fire = this.itemDelay < -1;
      else fire = this.itemDelay < 0;
      if (this.itemDelay < -8) fire = true;
      if (fire) this.itemDelay = 0.6 + Math.random() * 1.2;
    }
    if (this.hold) fire = false; // ليس دوره في الهجوم
    return { up: !down && !tight, down: down || tight, steer, drift: false, driftPressed: false, fire, back };
  }
}
