const A = require("./analyzer.js");
const cfg = require("./rules.js");

function shirt(size, { hole = false, stain = false, pills = 0 } = {}) {
  const w = size, h = size, d = new Uint8ClampedArray(w * h * 4), k = size / 160;
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, X = x / k, Y = y / k;
      let c = [245, 245, 245];
      if (X >= 40 && X < 120 && Y >= 30 && Y < 140) {
        const j = Math.floor(rnd() * 12) - 6;
        c = [40 + j, 90 + j, 200 + j];
        if (hole && (X - 80) ** 2 + (Y - 80) ** 2 < 36) c = [245, 245, 245];
        if (stain && (X - 70) ** 2 + (Y - 100) ** 2 < 150) c = [90, 60, 20];
      }
      d.set([...c, 255], i);
    }
  for (let p = 0; p < pills; p++) {
    const px = Math.floor((50 + rnd() * 60) * k), py = Math.floor((40 + rnd() * 90) * k);
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) d.set([150, 170, 230, 255], ((py + dy) * w + px + dx) * 4);
  }
  return { data: d, width: w, height: h };
}

const run = (name, opts, inputs) => {
  const s = shirt(160, opts);
  const f = A.analyzeImage(s.data, s.width, s.height);
  const r = A.evaluate(f, inputs, cfg);
  console.log(name, "holes", r.findings.holes, "stain", r.findings.stain_pct,
    "style", r.findings.style, "|", r.total_score, r.recommendation, "-", r.reason);
};
const base = { my_size: "m", tag_size: "m", cloth_type: "T-shirt" };
const busy = { width: 160, height: 160, data: new Uint8ClampedArray(160 * 160 * 4) };
for (let i = 0; i < 160 * 160; i++) busy.data.set([(i * 37) % 256, (i * 91 + (i / 160 | 0) * 13) % 256, (i * 53) % 256, 255], i * 4);
console.log("busy photo ->", A.analyzeImage(busy.data, 160, 160, busy).error ? "ERROR (good)" : "accepted (bad)");
const two = shirt(160); // two separate objects
for (let y = 10; y < 40; y++) for (let x = 5; x < 35; x++) two.data.set([200, 30, 30, 255], (y * 160 + x) * 4);
for (let y = 130; y < 155; y++) for (let x = 125; x < 155; x++) two.data.set([30, 160, 40, 255], (y * 160 + x) * 4);
console.log("many objects ->", A.analyzeImage(two.data, 160, 160, two).warning ? "accepted with warning (good)" : "no warning (bad)");
run("clean       ", {}, base);
run("hole        ", { hole: true }, base);
run("stain       ", { stain: true }, { ...base, tag_size: "xl" });
