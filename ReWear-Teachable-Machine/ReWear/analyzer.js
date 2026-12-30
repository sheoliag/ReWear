(function (root) {
  const MIN_SIDE = 480, MIN_SHARPNESS = 60;
  const SIZES = ["xs", "s", "m", "l", "xl", "xxl"];
  const COLOURS = {
    black: [20, 20, 20], white: [240, 240, 240], grey: [128, 128, 128],
    blue: [40, 80, 200], red: [200, 30, 30], green: [40, 150, 60],
    yellow: [240, 220, 50], brown: [110, 70, 40], pink: [240, 150, 190],
    purple: [130, 60, 170], orange: [240, 140, 30], beige: [220, 200, 160],
  };

  const clamp = v => Math.max(0, Math.min(100, v));
  const median = arr => {
    const s = Float64Array.from(arr).sort();
    return s.length ? s[Math.floor(s.length / 2)] : 0;
  };

  function sharpness(gray, w, h) {
    let n = 0, sum = 0, sumsq = 0;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const v = 4 * gray[i] - gray[i - w] - gray[i + w] - gray[i - 1] - gray[i + 1];
        sum += v; sumsq += v * v; n++;
      }
    const mean = sum / n;
    return sumsq / n - mean * mean;
  }

  function checkQuality(origW, origH, gray, gw, gh) {
    const side = Math.min(origW, origH), sharp = sharpness(gray, gw, gh);
    const ok = side >= MIN_SIDE && sharp >= MIN_SHARPNESS;
    const message = ok ? "OK" : side < MIN_SIDE ? "Resolution too low, reload" : "Image blurry, reload";
    return { ok, message, resolution: origW + "x" + origH, sharpness: Math.round(sharp * 10) / 10 };
  }

  function countHoles(mask, w, h, minSize = 3) {
    const seen = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    const fill = start => {
      let head = 0, tail = 0, cells = 0;
      queue[tail++] = start; seen[start] = 1;
      while (head < tail) {
        const i = queue[head++], y = (i / w) | 0, x = i % w;
        cells++;
        const nb = [];
        if (y + 1 < h) nb.push(i + w);
        if (y > 0) nb.push(i - w);
        if (x + 1 < w) nb.push(i + 1);
        if (x > 0) nb.push(i - 1);
        for (const j of nb) if (!mask[j] && !seen[j]) { seen[j] = 1; queue[tail++] = j; }
      }
      return cells;
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if ((y === 0 || y === h - 1 || x === 0 || x === w - 1) && !mask[i] && !seen[i]) fill(i);
      }
    let holes = 0;
    for (let i = 0; i < w * h; i++) if (!mask[i] && !seen[i] && fill(i) >= minSize) holes++;
    return holes;
  }

  function erode(m, w, h) {
    const out = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        out[i] = m[i] && m[i - w] && m[i + w] && m[i - 1] && m[i + 1] ? 1 : 0;
      }
    return out;
  }

  function nearestColour(rgb) {
    let best = null, bd = Infinity;
    for (const [name, c] of Object.entries(COLOURS)) {
      const d = (rgb[0] - c[0]) ** 2 + (rgb[1] - c[1]) ** 2 + (rgb[2] - c[2]) ** 2;
      if (d < bd) { bd = d; best = name; }
    }
    return best;
  }

  function garmentMask(rgba, w, h) {
    const n = w * h;
    const border = [[], [], []];
    const addBorder = i => { for (let c = 0; c < 3; c++) border[c].push(rgba[i * 4 + c]); };
    for (let x = 0; x < w; x++) { addBorder(x); addBorder((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { addBorder(y * w); addBorder(y * w + w - 1); }
    const bg = border.map(median);
    const mask = new Uint8Array(n);
    let count = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(rgba[i * 4] - bg[0], rgba[i * 4 + 1] - bg[1], rgba[i * 4 + 2] - bg[2]);
      if (d > 40) { mask[i] = 1; count++; }
    }
    const frac = count / n;
    return frac > 0.1 && frac < 0.95 ? mask : null;
  }

  function borderPlainFraction(rgba, w, h) {
    const idx = [];
    for (let x = 0; x < w; x++) idx.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) idx.push(y * w, y * w + w - 1);
    const bg = [0, 1, 2].map(c => median(idx.map(i => rgba[i * 4 + c])));
    let near = 0;
    for (const i of idx)
      if (Math.hypot(rgba[i * 4] - bg[0], rgba[i * 4 + 1] - bg[1], rgba[i * 4 + 2] - bg[2]) < 40) near++;
    return near / idx.length;
  }

  function largestBlobShare(mask, w, h) {
    const seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
    let total = 0, best = 0;
    for (let s = 0; s < w * h; s++) {
      if (!mask[s]) continue;
      total++;
      if (seen[s]) continue;
      let head = 0, tail = 0;
      queue[tail++] = s; seen[s] = 1;
      while (head < tail) {
        const i = queue[head++], y = (i / w) | 0, x = i % w;
        if (y + 1 < h && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; queue[tail++] = i + w; }
        if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; queue[tail++] = i - w; }
        if (x + 1 < w && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; queue[tail++] = i + 1; }
        if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; queue[tail++] = i - 1; }
      }
      best = Math.max(best, tail);
    }
    return total ? best / total : 0;
  }

  // total area of connected groups (>= minSize pixels) in a 0/1 flag image
  function blobsArea(flag, w, h, minSize) {
    const seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
    let area = 0;
    for (let s = 0; s < w * h; s++) {
      if (!flag[s] || seen[s]) continue;
      let head = 0, tail = 0;
      queue[tail++] = s; seen[s] = 1;
      while (head < tail) {
        const i = queue[head++], y = (i / w) | 0, x = i % w;
        if (y + 1 < h && flag[i + w] && !seen[i + w]) { seen[i + w] = 1; queue[tail++] = i + w; }
        if (y > 0 && flag[i - w] && !seen[i - w]) { seen[i - w] = 1; queue[tail++] = i - w; }
        if (x + 1 < w && flag[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; queue[tail++] = i + 1; }
        if (x > 0 && flag[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; queue[tail++] = i - 1; }
      }
      if (tail >= minSize) area += tail;
    }
    return area;
  }

  function keepLargest(mask, w, h) {
    const seen = new Uint8Array(w * h), queue = new Int32Array(w * h);
    let bestStart = -1, best = 0;
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || seen[s]) continue;
      let head = 0, tail = 0;
      queue[tail++] = s; seen[s] = 1;
      while (head < tail) {
        const i = queue[head++], y = (i / w) | 0, x = i % w;
        if (y + 1 < h && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; queue[tail++] = i + w; }
        if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; queue[tail++] = i - w; }
        if (x + 1 < w && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; queue[tail++] = i + 1; }
        if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; queue[tail++] = i - 1; }
      }
      if (tail > best) { best = tail; bestStart = s; }
    }
    const out = new Uint8Array(w * h);
    if (bestStart < 0) return out;
    let head = 0, tail = 0;
    queue[tail++] = bestStart; out[bestStart] = 1;
    while (head < tail) {
      const i = queue[head++], y = (i / w) | 0, x = i % w;
      if (y + 1 < h && mask[i + w] && !out[i + w]) { out[i + w] = 1; queue[tail++] = i + w; }
      if (y > 0 && mask[i - w] && !out[i - w]) { out[i - w] = 1; queue[tail++] = i - w; }
      if (x + 1 < w && mask[i + 1] && !out[i + 1]) { out[i + 1] = 1; queue[tail++] = i + 1; }
      if (x > 0 && mask[i - 1] && !out[i - 1]) { out[i - 1] = 1; queue[tail++] = i - 1; }
    }
    return out;
  }

  // Plain background: garment = anything different from the border colour.
  // Busy background (photo of a model, a room...): garment = pixels close to the colour in the centre of the photo.
  function segment(rgba, w, h) {
    const plain = borderPlainFraction(rgba, w, h);
    if (plain < 0.4) return { error: "busy" };
    let mask = plain >= 0.85 ? garmentMask(rgba, w, h) : null;
    let warning = "";
    if (plain < 0.85) {
      const idx = [];
      for (let x = 0; x < w; x++) idx.push(x, (h - 1) * w + x);
      for (let y = 0; y < h; y++) idx.push(y * w, y * w + w - 1);
      const bg = [0, 1, 2].map(c => median(idx.map(i => rgba[i * 4 + c])));
      const bins = new Map();
      for (let y = Math.floor(h * 0.2); y < h * 0.8; y++)
        for (let x = Math.floor(w * 0.2); x < w * 0.8; x++) {
          const i = (y * w + x) * 4;
          if (Math.hypot(rgba[i] - bg[0], rgba[i + 1] - bg[1], rgba[i + 2] - bg[2]) < 40) continue;
          const key = [rgba[i], rgba[i + 1], rgba[i + 2]].map(v => Math.floor(v / 48)).join();
          const e = bins.get(key) || { n: 0, sum: [0, 0, 0] };
          e.n++; for (let c = 0; c < 3; c++) e.sum[c] += rgba[i + c];
          bins.set(key, e);
        }
      const seeds = [...bins.values()].sort((p, q) => q.n - p.n).slice(0, 4).map(e => e.sum.map(v => v / e.n));
      let bestMask = null, bestArea = 0;
      for (const seed of seeds) {
        const m = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++)
          if (Math.hypot(rgba[i * 4] - seed[0], rgba[i * 4 + 1] - seed[1], rgba[i * 4 + 2] - seed[2]) < 60) m[i] = 1;
        const big = keepLargest(m, w, h);
        let area = 0;
        for (let i = 0; i < w * h; i++) area += big[i];
        if (area > bestArea) { bestArea = area; bestMask = big; }
      }
      const frac = bestArea / (w * h);
      if (!bestMask || !(frac > 0.05 && frac < 0.9)) return { error: "none" };
      mask = bestMask;
      warning = "Background is not plain, so results may be less accurate. A plain background works best.";
    } else if (!mask) return { error: "none" };
    else if (largestBlobShare(mask, w, h) < 0.9) warning = "Several objects found, so results may be less accurate. A plain background works best.";
    return { mask, warning, busy: plain < 0.85 };
  }

  const ASK = " Please upload a clear photo of ONE clothing item laid flat on a plain, single-colour background.";
  const REASON = {
    busy: "The background is not plain - it looks like a screenshot, a person, a room or a busy scene.",
    none: "I could not find a clothing item - it is too small, or the same colour as the background.",
    many: "More than one object was found in the photo.",
    noisy: "The photo is too noisy or cluttered to analyse reliably.",
  };
  const fail = key => ({ error: REASON[key] + ASK });

  // rgba: small (<=160px) image
  function analyzeImage(rgba, w, h) {
    const n = w * h;
    const seg = segment(rgba, w, h);
    if (seg.error) return fail(seg.error);
    const { mask, warning, busy } = seg;
    let area = 0;
    for (let i = 0; i < n; i++) area += mask[i];
    const holes = countHoles(mask, w, h, Math.max(3, Math.round(area * (busy ? 0.01 : 0.001))));
    const core = erode(erode(mask, w, h), w, h);
    let coreCount = 0;
    for (let i = 0; i < n; i++) coreCount += core[i];
    const use = coreCount ? core : mask;
    const px = [[], [], []];
    for (let i = 0; i < n; i++) if (use[i]) for (let c = 0; c < 3; c++) px[c].push(rgba[i * 4 + c]);
    const med = px.map(median);
    const total = px[0].length;
    const flag = new Uint8Array(n);
    for (let i = 0; i < n; i++)
      if (use[i] && Math.hypot(rgba[i * 4] - med[0], rgba[i * 4 + 1] - med[1], rgba[i * 4 + 2] - med[2]) > 70) flag[i] = 1;
    const stained = blobsArea(flag, w, h, Math.max(4, Math.round(total * 0.002)));
    const stainPct = Math.round((stained / total) * 1000) / 10;
    const std = px.map(a => {
      const m = a.reduce((s, v) => s + v, 0) / a.length;
      return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
    });
    const pattern = (std[0] + std[1] + std[2]) / 3 > 45 ? "patterned" : "plain";
    const mx = Math.max(...med), mn = Math.min(...med);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    const fade = sat < 0.12 ? 0 : clamp(((0.5 - sat) / 0.5) * 100);
    return {
      holes,
      stain_pct: stainPct,
      stain_level: stainPct >= 5 ? "heavy" : stainPct > 0 ? "light" : "none",
      fade_pct: Math.round(fade * 10) / 10,
      warning,
      pattern,
      colour: nearestColour(med),
    };
  }

  function scoreAll(m, weights) {
    const s = {
      holes: clamp(100 - 50 * m.holes),
      stains: clamp(100 - 10 * m.stain_pct),
      fade: clamp(100 - m.fade_pct),
      size: { 0: 100, 1: 70, 2: 30 }[m.size_diff] ?? 0,
      trend: m.trend_score,
    };
    let num = 0, den = 0;
    for (const k of Object.keys(s)) { const wt = weights[k] || 0; num += s[k] * wt; den += wt; }
    return { scores: s, total: Math.round((num / den) * 10) / 10 };
  }

  const OPS = {
    ">=": (a, b) => a >= b, "<": (a, b) => a < b, ">": (a, b) => a > b,
    "<=": (a, b) => a <= b, "==": (a, b) => a === b,
  };

  function recommend(metrics, rules) {
    for (const r of rules) if (OPS[r.op](metrics[r.metric], r.value)) return { action: r.action, reason: r.reason };
    return { action: "Donate", reason: "No rule matched" };
  }

  // found = analyzeImage() output, inputs = {my_size, tag_size, cloth_type}, cfg = rules.js
  function evaluate(found, inputs, cfg) {
    const my = inputs.my_size, tag = inputs.tag_size;
    const sizeDiff = SIZES.includes(my) && SIZES.includes(tag) ? Math.abs(SIZES.indexOf(my) - SIZES.indexOf(tag)) : 0;
    const t = (type, value) => cfg.trends[type + "|" + value] ?? 50;
    const style = (cfg.cloth_types || {})[inputs.cloth_type] || "casual";
    const trend_details = { colour: t("colour", found.colour), pattern: t("pattern", found.pattern), style: t("style", style) };
    const metrics = {
      ...found,
      style,
      size_diff: sizeDiff,
      trend_score: Math.round(((trend_details.colour + trend_details.pattern + trend_details.style) / 3) * 10) / 10,
    };
    const { scores, total } = scoreAll(metrics, cfg.weights);
    metrics.total_score = total;
    const { action, reason } = recommend(metrics, cfg.rules);
    return { findings: metrics, trend_details, scores, total_score: total, recommendation: action, reason };
  }

  const api = { checkQuality, analyzeImage, evaluate, sharpness };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Analyzer = api;
})(typeof self !== "undefined" ? self : this);
