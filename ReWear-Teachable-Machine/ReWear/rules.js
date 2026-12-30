// ReWear settings. You can change anything here in Notepad: save, then reload the app.
(function (root) {
const RULES = {
  // Paste your Teachable Machine link between the quotes to give it to everyone who opens the app.
  "model_link": "",

  // Teachable Machine class name -> what it means for the scores below.
  // The names must match your classes in Teachable Machine (capital letters do not matter).
  "classes": {
    "Good": { "holes": 0, "stain_pct": 0, "fade_pct": 0 },
    "Torn": { "holes": 1, "stain_pct": 0, "fade_pct": 0 },
    "Burnt": { "burnt": 1, "holes": 1, "stain_pct": 0, "fade_pct": 0 },
    "Stained": { "holes": 0, "stain_pct": 10, "fade_pct": 0 },
    "Discoloured": { "holes": 0, "stain_pct": 0, "fade_pct": 60 },
    "No garment": { "reject": true }
  },
  // Below this confidence (in %) the app says that it is not sure.
  "sure_from": 70,

  // Auction: only garments with these classes and recommendations can be sold.
  "auction": {
    "classes": ["Good"],
    "actions": ["Wear it", "Donate"],
    "currency": "₹",
    "bid_step": 10
  },

  // Facts for "About this garment" and the sales pitch. Best season = warmth of the garment + warmth of the material:
  // 0 or less is Summer, 1 or 2 is All year, 3 or more is Winter.
  "garments": {
    "T-shirt": { "warmth": 0, "about": "a casual top with short sleeves", "good_for": "everyday wear and weekends" },
    "Shirt": { "warmth": 0, "about": "a top with a collar and buttons", "good_for": "school events, interviews and smart outings" },
    "Jeans": { "warmth": 1, "about": "strong casual trousers", "good_for": "everyday wear and travel" },
    "Trousers": { "warmth": 1, "about": "smart full-length legwear", "good_for": "formal events and presentations" },
    "Hoodie": { "warmth": 3, "about": "a warm top with a hood", "good_for": "relaxed days and cool evenings" },
    "Jacket": { "warmth": 3, "about": "an outer layer worn over other clothes", "good_for": "layering and outdoor trips" },
    "Kurta": { "warmth": 0, "about": "a long traditional top", "good_for": "festivals, family functions and everyday wear" },
    "Saree": { "warmth": 0, "about": "a long traditional drape", "good_for": "festivals, weddings and farewells" },
    "Dress": { "warmth": 0, "about": "a one-piece garment", "good_for": "parties and outings" },
    "Skirt": { "warmth": 0, "about": "a garment worn from the waist", "good_for": "outings and casual wear" },
    "Track pants": { "warmth": 1, "about": "stretchy sports trousers", "good_for": "sports, exercise and travel" },
    "Sweater": { "warmth": 3, "about": "a knitted warm top", "good_for": "cold days and layering" }
  },
  "materials": {
    "Not sure": { "warmth": 0 },
    "Cotton": { "warmth": 0, "feel": "soft and breathable", "care": "Machine wash" },
    "Linen": { "warmth": -1, "feel": "light and airy", "care": "Gentle wash, iron while damp" },
    "Denim": { "warmth": 1, "feel": "strong and long-lasting", "care": "Wash inside out in cold water" },
    "Polyester": { "warmth": 1, "feel": "light and quick to dry", "care": "Machine wash, cool iron" },
    "Nylon": { "warmth": 1, "feel": "strong and quick to dry", "care": "Cold wash, no hot iron" },
    "Viscose / rayon": { "warmth": 0, "feel": "smooth and flowing", "care": "Gentle cold wash" },
    "Silk": { "warmth": 1, "feel": "smooth and shiny", "care": "Hand wash or dry clean" },
    "Wool": { "warmth": 3, "feel": "warm and cosy", "care": "Hand wash in cold water, dry flat" },
    "Acrylic": { "warmth": 3, "feel": "warm and light", "care": "Gentle wash, dry flat" },
    "Cotton blend": { "warmth": 1, "feel": "soft and easy to care for", "care": "Machine wash" }
  },

  // The app uses the first rule that matches, from top to bottom.
  "rules": [
    { "metric": "burnt", "op": ">=", "value": 1, "action": "Send to recycling factory", "reason": "Burn marks" },
    { "metric": "holes", "op": ">=", "value": 1, "action": "Send to recycling factory", "reason": "1 or more holes/tears" },
    { "metric": "stain_pct", "op": ">=", "value": 5, "action": "Send to industry (rags/upcycle)", "reason": "Heavy stains" },
    { "metric": "size_diff", "op": ">=", "value": 2, "action": "Donate", "reason": "Size does not fit you" },
    { "metric": "fade_pct", "op": ">=", "value": 40, "action": "Reuse / repurpose", "reason": "Colour badly faded" },
    { "metric": "trend_score", "op": "<", "value": 40, "action": "Donate", "reason": "Out of fashion" },
    { "metric": "total_score", "op": ">=", "value": 75, "action": "Wear it", "reason": "Good overall condition" },
    { "metric": "total_score", "op": ">=", "value": 50, "action": "Reuse / repurpose", "reason": "Average condition" },
    { "metric": "total_score", "op": ">=", "value": 0, "action": "Donate", "reason": "Low overall score" }
  ],
  "weights": {
    "holes": 25,
    "stains": 20,
    "fade": 10,
    "size": 15,
    "trend": 15
  },
  "trends": {
    "colour|black": 70,
    "colour|white": 75,
    "colour|grey": 60,
    "colour|blue": 65,
    "colour|red": 55,
    "colour|green": 80,
    "colour|yellow": 45,
    "colour|brown": 85,
    "colour|pink": 50,
    "colour|purple": 40,
    "colour|orange": 35,
    "colour|beige": 85,
    "pattern|plain": 80,
    "pattern|patterned": 50,
    "style|casual": 80,
    "style|formal": 65,
    "style|streetwear": 85,
    "style|ethnic": 70,
    "style|sports": 60,
    "style|retro": 30
  },
  "cloth_types": {
    "T-shirt": "casual",
    "Shirt": "formal",
    "Jeans": "casual",
    "Trousers": "formal",
    "Hoodie": "streetwear",
    "Jacket": "streetwear",
    "Kurta": "ethnic",
    "Saree": "ethnic",
    "Dress": "casual",
    "Skirt": "casual",
    "Track pants": "sports",
    "Sweater": "retro"
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = RULES;
else root.REWEAR_RULES = RULES;
})(typeof self !== "undefined" ? self : this);
