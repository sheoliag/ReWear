(function (root) {
  // Turns the clothing type and material that the student picked into facts and a sales pitch.
  // The facts come from the "garments" and "materials" lists in rules.js, not from the photo.
  const KNOWN = m => m && m !== "Not sure";

  // warmth of the type + warmth of the material
  function season(type, material, cfg) {
    const w = ((cfg.garments[type] || {}).warmth || 0) + ((cfg.materials[material] || {}).warmth || 0);
    return w <= 0 ? "Summer" : w <= 2 ? "All year" : "Winter";
  }

  function describe(type, material, cfg) {
    const g = cfg.garments[type] || {}, m = cfg.materials[material] || {};
    return [
      ["What it is", g.about ? `${type}: ${g.about}` : type],
      ["Material", KNOWN(material) ? `${material}: ${m.feel}` : "Not sure. Look at the care label inside the garment"],
      ["Best season", season(type, material, cfg) + (KNOWN(material) ? "" : " (a guess, because the material is not known)")],
      ["Good for", g.good_for],
      ["Care", KNOWN(material) ? m.care : "Follow the care label"],
    ].filter(row => row[1]);
  }

  const capital = s => s.charAt(0).toUpperCase() + s.slice(1);

  // x: { type, material, colour, size, unsure }
  function pitch(x, cfg) {
    const g = cfg.garments[x.type] || {}, m = cfg.materials[x.material] || {}, s = season(x.type, x.material, cfg);
    const words = [x.colour && x.colour !== "unknown" ? x.colour : "", KNOWN(x.material) ? x.material.toLowerCase() : "", x.type === "T-shirt" ? x.type : x.type.toLowerCase()];
    const when = s === "All year" ? "to wear all year" : `for ${s.toLowerCase()}`;
    return [
      `${capital(words.filter(Boolean).join(" "))} in size ${x.size.toUpperCase()}.`,
      KNOWN(x.material) ? `${capital(m.feel)}, and a good choice ${when}.` : "",
      g.good_for ? `Great for ${g.good_for}.` : "",
      x.unsure ? "A person has checked that it is in good condition." : "Our photo check found no tears, burns, stains or fading.",
      "Buy it and give it a second life!",
    ].filter(Boolean).join(" ");
  }

  const api = { season, describe, pitch };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GarmentInfo = api;
})(typeof self !== "undefined" ? self : globalThis);
