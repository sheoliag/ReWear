(function (root) {
  // A practice auction. Lots and bids are kept in this browser only, and no real money is used.
  // To share it between phones later, replace load() and save() with calls to an online database.
  const KEY = "rewear-auction";

  const load = () => { try { return JSON.parse(root.localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  function save(lots) {
    try { root.localStorage.setItem(KEY, JSON.stringify(lots)); }
    catch (e) { throw new Error("There is no more room in this browser. Remove some old auctions first."); }
  }

  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const isOpen = (lot, now) => now < lot.ends;
  const topBid = lot => lot.bids[lot.bids.length - 1] || null;
  const nextBid = (lot, cfg) => topBid(lot) ? topBid(lot).amount + cfg.auction.bid_step : lot.start;

  // The model's class and the app's recommendation decide whether a garment may be sold.
  function canSell(className, action, cfg) {
    const has = (list, v) => list.some(x => same(x, v));
    return has(cfg.auction.classes, className) && has(cfg.auction.actions, action);
  }

  function checkName(name) {
    if (!name || !name.trim()) throw new Error("Please type a nickname.");
    return name.trim().slice(0, 30);
  }
  function checkAmount(value, what) {
    const n = Number(value);
    if (String(value).trim() === "" || !Number.isInteger(n) || n < 1 || n > 1000000) throw new Error(what + " must be a whole number, 1 or more.");
    return n;
  }

  // item: { title, pitch, facts, type, size, photo, seller, start, minutes }
  function add(item, now) {
    const lot = {
      id: now.toString(36) + Math.random().toString(36).slice(2, 7),
      title: (item.title || "").trim().slice(0, 60) || item.type,
      pitch: (item.pitch || "").trim().slice(0, 500), facts: item.facts || [],
      type: item.type, size: item.size, photo: item.photo,
      seller: checkName(item.seller),
      start: checkAmount(item.start, "The starting price"),
      ends: now + checkAmount(item.minutes, "The time") * 60000,
      bids: [],
    };
    save([lot, ...load()]);
    return lot;
  }

  function bid(id, name, value, now, cfg) {
    const lots = load(), lot = lots.find(l => l.id === id);
    if (!lot) throw new Error("This auction was removed.");
    if (!isOpen(lot, now)) throw new Error("This auction has ended.");
    const who = checkName(name), amount = checkAmount(value, "Your bid"), top = topBid(lot);
    if (same(who, lot.seller)) throw new Error("You cannot bid on your own garment.");
    if (top && same(who, top.name)) throw new Error("You already have the highest bid.");
    if (amount < nextBid(lot, cfg)) throw new Error(`Bid ${cfg.auction.currency}${nextBid(lot, cfg)} or more.`);
    lot.bids.push({ name: who, amount, at: now });
    save(lots);
    return lot;
  }

  const remove = id => save(load().filter(l => l.id !== id));

  function timeLeft(lot, now) {
    const s = Math.ceil((lot.ends - now) / 1000);
    if (s <= 0) return "Ended";
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    return d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : m ? `${m}m ${s % 60}s left` : `${s}s left`;
  }

  const api = { KEY, load, add, bid, remove, canSell, isOpen, topBid, nextBid, timeLeft };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Auction = api;
})(typeof self !== "undefined" ? self : globalThis);
