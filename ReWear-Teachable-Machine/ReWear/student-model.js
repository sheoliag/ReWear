(function (root) {
  // Loads the image model that the students trained in Teachable Machine, and asks it about a photo.
  const STORE = "indexeddb://rewear-model", INFO = "rewear-model-info";
  const SIZE = 224;
  let current = null; // { model, labels, source }

  const key = s => String(s).trim().toLowerCase();

  function classFor(label, cfg) {
    const name = Object.keys(cfg.classes).find(k => key(k) === key(label));
    return name ? cfg.classes[name] : null;
  }

  function checkLabels(labels, cfg) {
    if (!Array.isArray(labels) || !labels.length) throw new Error("This model has no class names. Choose metadata.json as well.");
    const unknown = labels.filter(l => !classFor(l, cfg));
    if (unknown.length)
      throw new Error(`The app does not know the class "${unknown.join('", "')}". In Teachable Machine, use these names: ${Object.keys(cfg.classes).join(", ")}.`);
  }

  function baseUrl(link) {
    let u;
    try { u = new URL(link.trim()); } catch (e) { u = null; }
    const m = u && u.protocol === "https:" && u.hostname === "teachablemachine.withgoogle.com" && u.pathname.match(/^\/models\/([\w-]+)/);
    if (!m) throw new Error("That is not a Teachable Machine model link. It should look like https://teachablemachine.withgoogle.com/models/abc123/");
    return `https://teachablemachine.withgoogle.com/models/${m[1]}/`;
  }

  async function use(model, labels, source, cfg) {
    const shape = model.inputs[0].shape, out = model.outputs[0].shape;
    if (shape[1] !== SIZE || shape[2] !== SIZE || shape[3] !== 3 || out[out.length - 1] !== labels.length)
      throw new Error("This is not a standard image model. In Teachable Machine choose Image Project, then Standard image model.");
    const old = current;
    current = { model, labels, source };
    if (old) old.model.dispose();
    try { // remember it, so that it also works next time and without internet
      await model.save(STORE);
      localStorage.setItem(INFO, JSON.stringify({ labels, source, shared: cfg.model_link }));
    } catch (e) { console.warn("Model could not be saved in this browser", e); }
    return current;
  }

  async function fromLink(link, cfg) {
    const base = baseUrl(link);
    let labels, model;
    try {
      const res = await fetch(base + "metadata.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      labels = (await res.json()).labels;
      model = await root.tf.loadLayersModel(base + "model.json");
    } catch (e) {
      console.warn(e);
      throw new Error("The model could not be loaded. Check the link and the internet connection, or use the downloaded model files.");
    }
    checkLabels(labels, cfg);
    return use(model, labels, base, cfg);
  }

  async function fromFiles(files, cfg) {
    const find = re => [...files].find(f => re.test(f.name));
    const meta = find(/^metadata.*\.json$/i), json = find(/^model.*\.json$/i), bin = find(/\.bin$/i);
    if (!meta || !json || !bin) throw new Error("Choose all three files together: model.json, metadata.json and weights.bin. Unzip the download first.");
    let labels, model;
    try {
      labels = JSON.parse(await meta.text()).labels;
      model = await root.tf.loadLayersModel(root.tf.io.browserFiles([json, new File([bin], "weights.bin")]));
    } catch (e) {
      console.warn(e);
      throw new Error("These model files could not be read. Export them again: Export Model, Tensorflow.js, Download.");
    }
    checkLabels(labels, cfg);
    return use(model, labels, "files", cfg);
  }

  // The model saved in this browser, or else the link in rules.js. A new link in rules.js replaces the saved model.
  async function restore(cfg) {
    try {
      const info = JSON.parse(localStorage.getItem(INFO));
      if (info && (!cfg.model_link || info.shared === cfg.model_link)) {
        checkLabels(info.labels, cfg);
        const model = await root.tf.loadLayersModel(STORE);
        current = { model, labels: info.labels, source: info.source };
        return current;
      }
    } catch (e) { console.warn("Saved model not used", e); }
    return cfg.model_link ? fromLink(cfg.model_link, cfg) : null;
  }

  // canvas: a square photo. Gives [{ label, p }], most likely first.
  async function predict(canvas) {
    const tf = root.tf;
    const out = tf.tidy(() => current.model.predict(
      tf.image.resizeBilinear(tf.browser.fromPixels(canvas).toFloat(), [SIZE, SIZE]).div(127).sub(1).expandDims(0)));
    const p = await out.data();
    out.dispose();
    return current.labels.map((label, i) => ({ label, p: p[i] })).sort((a, b) => b.p - a.p);
  }

  const api = { fromLink, fromFiles, restore, predict, classFor, baseUrl, checkLabels, get current() { return current; } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.StudentModel = api;
})(typeof self !== "undefined" ? self : this);
