const assert = require("assert"), cfg = require("./rules.js");
const box = {};
globalThis.localStorage = { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
const A = require("./auction.js");
const item = { title: "", type: "Shirt", size: "m", photo: "", seller: "Asha", start: "50", minutes: 10 };
const step = cfg.auction.bid_step, t = 1000000;

assert(A.canSell("Good", "Wear it", cfg) && A.canSell("good", "Donate", cfg));
assert(!A.canSell("Torn", "Donate", cfg) && !A.canSell("Good", "Send to recycling factory", cfg));
for (const bad of [{ seller: " " }, { start: "" }, { start: "-5" }, { start: "2.5" }, { start: "abc" }]) assert.throws(() => A.add({ ...item, ...bad }, t));
assert.equal(A.load().length, 0);
const lot = A.add(item, t);
assert.equal(lot.title, "Shirt");
assert.throws(() => A.bid(lot.id, "Ravi", 49, t, cfg), /50 or more/);
assert.throws(() => A.bid(lot.id, "asha ", 60, t, cfg), /own garment/);
A.bid(lot.id, "Ravi", 50, t, cfg);
assert.throws(() => A.bid(lot.id, "ravi", 90, t, cfg), /already/);
assert.throws(() => A.bid(lot.id, "Meera", 50 + step - 1, t, cfg), /or more/);
A.bid(lot.id, "Meera", 50 + step, t, cfg);
assert.equal(A.topBid(A.load()[0]).name, "Meera");
assert.throws(() => A.bid(lot.id, "Ravi", 500, t + 600000, cfg), /ended/);
assert.equal(A.timeLeft(lot, t), "10m 0s left");
assert.equal(A.timeLeft(lot, t + 600000), "Ended");
A.remove(lot.id);
assert.throws(() => A.bid(lot.id, "Ravi", 500, t, cfg), /removed/);

const G = require("./garment-info.js");
for (const type of Object.keys(cfg.cloth_types)) {
  assert(cfg.garments[type], "no facts for " + type);
  for (const material of Object.keys(cfg.materials)) assert(!/undefined/.test(JSON.stringify(G.describe(type, material, cfg)) + G.pitch({ type, material, colour: "blue", size: "m" }, cfg)));
}
assert.equal(G.season("T-shirt", "Cotton", cfg), "Summer");
assert.equal(G.season("Jeans", "Denim", cfg), "All year");
assert.equal(G.season("Kurta", "Wool", cfg), "Winter");
assert.equal(G.season("Sweater", "Acrylic", cfg), "Winter");
assert(G.pitch({ type: "Shirt", material: "Not sure", colour: "unknown", size: "l" }, cfg).startsWith("Shirt in size L."));
console.log(G.pitch({ type: "T-shirt", material: "Cotton", colour: "blue", size: "m" }, cfg));
console.log("auction OK");
