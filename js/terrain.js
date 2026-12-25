// تضاريس الحلبة: ارتفاع الطريق على طول المسار، وأرض ناعمة حوله
import * as THREE from '../lib/three.module.min.js';

const CELL = 2.5, MARGIN = 170;

// ارتفاع كل نقطة من المسار من نقاط تحكم [رقم النقطة، الارتفاع] بانتقال ناعم
export function roadHeights(hills, N) {
  const H = new Float32Array(N);
  if (!hills || !hills.length) return H;
  const pts = [...hills].sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < pts.length; k++) {
    const [i0, h0] = pts[k], nx = pts[(k + 1) % pts.length], i1 = nx[0] + (k + 1 === pts.length ? N : 0);
    for (let i = i0; i < i1; i++) {
      const t = (i - i0) / (i1 - i0), e = t * t * t * (t * (t * 6 - 15) + 10) * 0.5 + (1 - Math.cos(t * Math.PI)) * 0.25;
      H[i % N] = h0 + (nx[1] - h0) * e;
    }
  }
  return H;
}

export class HeightField {
  // tr: المسار (points, tangents)، H: ارتفاعات الطريق، inner: نصف العرض المستوي حول الطريق
  constructor(tr, H, inner, opts = {}) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of tr.points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    this.x0 = x0 - MARGIN; this.z0 = z0 - MARGIN;
    const W = this.W = Math.ceil((x1 - x0 + MARGIN * 2) / CELL) + 1, D = this.D = Math.ceil((z1 - z0 + MARGIN * 2) / CELL) + 1;
    this.inner = inner; this.cut = opts.cut || null;
    const h = this.h = new Float32Array(W * D), dist = this.dist = new Float32Array(W * D), fixed = new Uint8Array(W * D);
    const P = tr.points, T = tr.tangents, N = P.length, low = opts.low === undefined ? -1 : opts.low;
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = this.x0 + i * CELL, z = this.z0 + j * CELL, q = j * W + i;
      let b = 0, bd = Infinity;
      for (let k = 0; k < N; k += 10) { const d = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; if (d < bd) { bd = d; b = k; } }
      for (let k = b - 9, e = b + 9, c = b; k <= e; k++) { const m = (k + N) % N, d = (P[m].x - x) ** 2 + (P[m].z - z) ** 2; if (d < bd || k === c) { if (d <= bd) { bd = d; b = m; } } }
      const d = dist[q] = Math.sqrt(bd);
      // بين مقطعين متتاليين من الطريق
      const a0 = (x - P[b].x) * T[b].x + (z - P[b].z) * T[b].z, s = a0 >= 0 ? 1 : -1, n = (b + s + N) % N;
      const a1 = (x - P[n].x) * T[n].x + (z - P[n].z) * T[n].z, f = a0 === a1 ? 0 : Math.max(0, Math.min(1, a0 / (a0 - a1)));
      h[q] = H[b] + (H[n] - H[b]) * f;
      const ct = opts.cut && d > inner ? opts.cut.near(x, z) : null;
      if (d <= inner) fixed[q] = 1;
      else if (ct && ct.d < 11) { fixed[q] = 1; h[q] = opts.cut.h(ct.q); }
      else if (d > MARGIN * 0.82 || i === 0 || j === 0 || i === W - 1 || j === D - 1) { fixed[q] = 1; h[q] = low; }
      else h[q] *= Math.max(0, 1 - (d - inner) / 110);
    }
    // استرخاء: سطح أملس بين الطريق المثبّت والحواف البعيدة
    for (let it = 0; it < 70; it++) for (let c = 0; c < 2; c++) for (let j = 1; j < D - 1; j++) for (let i = 1 + ((j + c) & 1); i < W - 1; i += 2) {
      const q = j * W + i;
      if (!fixed[q]) h[q] += ((h[q - 1] + h[q + 1] + h[q - W] + h[q + W]) * 0.25 - h[q]) * 1.75;
    }
    // كثبان وتموّجات بعيداً عن الطريق
    const amp = opts.dunes || 0, sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    if (amp) for (let q = 0; q < h.length; q++) {
      const x = this.x0 + (q % W) * CELL, z = this.z0 + Math.floor(q / W) * CELL, w = fixed[q] ? 0 : sm(inner + 10, inner + 60, dist[q]) * (1 - sm(105, MARGIN * 0.8, dist[q])) * (opts.cut ? sm(12, 40, opts.cut.near(x, z).d) : 1);
      if (w > 0) h[q] += w * amp * (1 + Math.sin(x * 0.031 + Math.sin(z * 0.021) * 1.7) * 0.55 + Math.sin(z * 0.043 + x * 0.017) * 0.45);
    }
  }

  // تسوية دائرة من الأرض (لبركة ماء مثلاً) وإرجاع ارتفاعها
  flatten(x, z, r) {
    const y = this.at(x, z), n = Math.ceil((r + 16) / CELL), ci = Math.round((x - this.x0) / CELL), cj = Math.round((z - this.z0) / CELL);
    for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
      if (i < 0 || j < 0 || i >= this.W || j >= this.D) continue;
      const q = j * this.W + i;
      if (this.dist[q] <= this.inner || (this.cut && this.cut.near(this.x0 + i * CELL, this.z0 + j * CELL).d < 11)) continue;
      const d = Math.hypot(this.x0 + i * CELL - x, this.z0 + j * CELL - z), t = Math.max(0, Math.min(1, (d - r) / 14));
      this.h[q] = y + (this.h[q] - y) * t * t * (3 - 2 * t);
    }
    return y;
  }

  // ارتفاع الأرض عند أي نقطة (استيفاء تربيعي أملس، بلا زوايا بين الخلايا)
  at(x, z) {
    const u = (x - this.x0) / CELL, v = (z - this.z0) / CELL, W = this.W;
    const i = Math.round(u), j = Math.round(v);
    if (i < 1 || j < 1 || i >= W - 1 || j >= this.D - 1) return 0;
    const a = u - i, b = v - j, h = this.h, q = j * W + i;
    const a0 = 0.5 * (0.5 - a) * (0.5 - a), a2 = 0.5 * (0.5 + a) * (0.5 + a), a1 = 1 - a0 - a2;
    const row = (p) => h[p - 1] * a0 + h[p] * a1 + h[p + 1] * a2;
    return row(q - W) * 0.5 * (0.5 - b) * (0.5 - b) + row(q) * (0.75 - b * b) + row(q + W) * 0.5 * (0.5 + b) * (0.5 + b);
  }

  // أدنى ارتفاع حول نقطة: حتى لا يطفو مبنى على منحدر
  low(x, z, r) { return Math.min(this.at(x, z), this.at(x + r, z), this.at(x - r, z), this.at(x, z + r), this.at(x, z - r)); }

  // مجسّم الأرض خارج الجدران (وتحت الطريق تنخفض قليلاً فلا تظهر فوقه)
  mesh(mat) {
    const S = 3, w = Math.floor((this.W - 1) / S) + 1, d = Math.floor((this.D - 1) / S) + 1, pos = new Float32Array(w * d * 3), idx = [], inn = this.inner;
    const near = (i, j) => this.dist[j * S * this.W + i * S];
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const q = j * S * this.W + i * S, o = (j * w + i) * 3;
      pos[o] = this.x0 + i * S * CELL; pos[o + 1] = this.h[q] - (this.dist[q] < inn - 1 ? 1.4 : 0.04); pos[o + 2] = this.z0 + j * S * CELL;
      if (i < w - 1 && j < d - 1) {
        const a = j * w + i;
        if (Math.max(near(i, j), near(i + 1, j), near(i, j + 1), near(i + 1, j + 1)) < inn - 6) continue;
        idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}
