/* pcharmonize.js — 3.51.0: ✨ HARMONIZE (IMAGE-EDITOR-GAP Round 2 item 6), window.PCHarmonize.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2).
 *
 * Layer ▸ ✨ Harmonize… (also the layer's right-click menu and a Properties button): a pasted layer - a person, an object,
 * a cut-out - takes on the scene's light and colour, with a shadow on the ground. All on this computer, live while you
 * move the sliders:
 *   Amount       how much of the change is kept (0..100 %)
 *   Light        the layer's brightness and contrast moved toward the scene around it (Lab L - mean + spread)
 *   Colour       the scene's colour cast taken on (Lab a / b - the mean moves, the layer keeps its own colours)
 *   Shading      the side the scene is lit from comes out brighter, the other side darker (direction: ◉ Auto - found
 *                from where the scene around the layer is brighter - or an angle you set)
 *   Shadow       a soft shadow on the ground below the layer, thrown away from the light (Opacity, Length, Softness) -
 *                its own "Shadow" layer (Multiply) under the result
 *   Output       ◉ a new "Harmonized" layer (the original is hidden - 👁 compares) or ○ replace the layer
 *   ☐ ✨ AI pass  then a light ✨ Refine of the layer and its edge with your image model (the result is a new layer)
 * The scene is everything visible BELOW the layer; "around" is the layer's box grown by 60 % (at least 32 px).
 * Apply = one undo step.
 * Pure (Node: scripts/test-ie35100.js): alphaBox(alpha, w, h), ringBox(box, w, h), labStatsIn(rgba, w, box, alpha),
 * lightDir(rgba, w, h, box), dirFromAngle(deg), harmonizePixels(rgba, alpha, w, h, box, scene, own, dir, o),
 * shadowMask(alpha, w, h, box, dir, o), DEFAULTS.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const F2 = isNode ? require("./filters2.js") : root.IEFilters2;
  const DEFAULTS = { amount: 100, light: 70, colour: 70, shading: 50, auto: true, angle: 135, shadow: true, sOpacity: 55, sLength: 50, sSoft: 40, output: "copy", ai: false };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const c255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  /** the box of the pixels with alpha over 8 -> {x, y, w, h} | null */
  function alphaBox(a, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) if (a[o + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  /** the box grown by 60 % of its size (at least 32 px) each way, inside the picture */
  function ringBox(b, w, h) {
    const mx = Math.max(32, Math.round(b.w * 0.6)), my = Math.max(32, Math.round(b.h * 0.6));
    const x = Math.max(0, b.x - mx), y = Math.max(0, b.y - my), x1 = Math.min(w, b.x + b.w + mx), y1 = Math.min(h, b.y + b.h + my);
    return { x, y, w: x1 - x, h: y1 - y };
  }
  /** Lab means + spreads of the pixels in box (alpha given: weighted by it; else every opaque pixel) -> {mean, sd, n} | null */
  function labStatsIn(d, w, box, alpha) {
    const step = Math.max(1, Math.floor(Math.sqrt(box.w * box.h / 120000)));
    let n = 0; const m = [0, 0, 0], q = [0, 0, 0];
    for (let y = box.y; y < box.y + box.h; y += step) for (let x = box.x; x < box.x + box.w; x += step) {
      const j = y * w + x, o = j * 4, wt = alpha ? alpha[j] / 255 : d[o + 3] > 8 ? 1 : 0;
      if (wt <= 0.03) continue;
      const v = F2.rgb2lab(d[o], d[o + 1], d[o + 2]);
      for (let c = 0; c < 3; c++) { m[c] += v[c] * wt; q[c] += v[c] * v[c] * wt; }
      n += wt;
    }
    if (n < 1) return null;
    const mean = m.map((x) => x / n), sd = q.map((x, c) => Math.sqrt(Math.max(1e-4, x / n - mean[c] * mean[c])));
    return { mean, sd, n };
  }
  /** where the light comes from, seen in the scene around box: {x, y} points TOWARD the light (y < 0 = from above),
   *  k 0..1 = how clear it is. The brightness-weighted centre against the plain centre */
  function lightDir(d, w, h, box) {
    const r = ringBox(box, w, h), cx = r.x + r.w / 2, cy = r.y + r.h / 2, step = Math.max(1, Math.floor(Math.sqrt(r.w * r.h / 60000)));
    let sL = 0, n = 0;
    const lum = (o) => 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2];
    for (let y = r.y; y < r.y + r.h; y += step) for (let x = r.x; x < r.x + r.w; x += step) { const o = (y * w + x) * 4; if (d[o + 3] < 8) continue; sL += lum(o); n++; }
    if (!n) return { x: -0.5, y: -0.85, k: 0 };
    const mL = sL / n; let gx = 0, gy = 0, sd = 0;
    for (let y = r.y; y < r.y + r.h; y += step) for (let x = r.x; x < r.x + r.w; x += step) {
      const o = (y * w + x) * 4; if (d[o + 3] < 8) continue;
      const v = lum(o) - mL; gx += v * (x - cx) / (r.w / 2); gy += v * (y - cy) / (r.h / 2); sd += Math.abs(v);
    }
    const len = Math.hypot(gx, gy);
    if (len < 1e-6 || !sd) return { x: -0.5, y: -0.85, k: 0 };
    return { x: gx / len, y: gy / len, k: clamp(len / sd * 1.6, 0, 1) };
  }
  /** an angle (degrees, 0 = from the right, 90 = from above - the way Photoshop's light angle reads) -> {x, y, k: 1} */
  function dirFromAngle(deg) { const a = (+deg || 0) * Math.PI / 180; return { x: Math.cos(a), y: -Math.sin(a), k: 1 }; }

  /** the layer's pixels (RGBA, picture-sized) moved toward the scene: scene / own = labStatsIn results, dir = lightDir;
   *  o = {amount, light, colour, shading} 0..100 -> a new Uint8ClampedArray (alpha kept) */
  function harmonizePixels(d, alpha, w, h, box, scene, own, dir, o) {
    const out = Uint8ClampedArray.from(d);
    if (!scene || !own || !box) return out;
    const am = clamp((o.amount == null ? 100 : +o.amount) / 100, 0, 1), wl = clamp((+o.light || 0) / 100, 0, 1), wc = clamp((+o.colour || 0) / 100, 0, 1), ws = clamp((+o.shading || 0) / 100, 0, 1);
    if (!am) return out;
    const rL = clamp(scene.sd[0] / own.sd[0], 0.6, 1.6), ra = clamp(scene.sd[1] / own.sd[1], 0.75, 1.3), rb = clamp(scene.sd[2] / own.sd[2], 0.75, 1.3);
    const dL = (scene.mean[0] - own.mean[0]) * 0.65, da = (scene.mean[1] - own.mean[1]) * 0.85, db = (scene.mean[2] - own.mean[2]) * 0.85;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, hw = Math.max(1, box.w / 2), hh = Math.max(1, box.h / 2), shade = 14 * ws * (dir ? dir.k == null ? 1 : dir.k : 0);
    for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
      const j = y * w + x; if (alpha[j] < 2) continue;
      const i = j * 4, v = F2.rgb2lab(d[i], d[i + 1], d[i + 2]);
      let L = v[0] + wl * ((v[0] - own.mean[0]) * (rL - 1) + dL);
      const A = v[1] + wc * ((v[1] - own.mean[1]) * (ra - 1) + da), B = v[2] + wc * ((v[2] - own.mean[2]) * (rb - 1) + db);
      if (shade && dir) L += shade * clamp(((x - cx) / hw) * dir.x + ((y - cy) / hh) * dir.y, -1, 1);
      const c = F2.lab2rgb(clamp(L, 0, 100), A, B);
      for (let k = 0; k < 3; k++) out[i + k] = c255(d[i + k] + (c[k] - d[i + k]) * am);
    }
    return out;
  }

  /** box blur of a Float32 field, radius r (two passes each way) -> a new Float32Array */
  function blurF(a, w, h, r) {
    r = Math.round(r); const A = Float32Array.from(a); if (r < 1) return A;
    const B = new Float32Array(w * h), n = 2 * r + 1;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += A[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { B[o + x] = s / n; s += A[o + Math.min(w - 1, x + r + 1)] - A[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += B[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { A[y * w + x] = s / n; s += B[Math.min(h - 1, y + r + 1) * w + x] - B[Math.max(0, y - r) * w + x]; } }
    }
    return A;
  }
  /** the shadow on the ground: the layer's shape laid down from its bottom edge, thrown away from the light, fading with
   *  distance, blurred; plus a darker contact patch where it stands. o = {sOpacity, sLength, sSoft} 0..100 -> Uint8Array 0..255 */
  function shadowMask(alpha, w, h, box, dir, o) {
    const out = new Uint8Array(w * h);
    if (!box) return out;
    const len = clamp((o.sLength == null ? 50 : +o.sLength) / 100, 0, 1), soft = clamp((o.sSoft == null ? 40 : +o.sSoft) / 100, 0, 1);
    const yb = box.y + box.h - 1, sy = 0.08 + 0.42 * len;                       // how tall the laid-down shape is
    const dx = dir ? -dir.x : 0.5, sx = clamp(dx, -1, 1) * (0.25 + 1.1 * len);  // away from the light, sideways
    const F = new Float32Array(w * h);
    for (let y = box.y; y <= yb; y++) for (let x = box.x; x < box.x + box.w; x++) {
      const a = alpha[y * w + x]; if (a < 8) continue;
      const up = yb - y, X = Math.round(x + up * sx), Y = Math.round(yb - up * sy);
      if (X < 0 || X >= w || Y < 0 || Y >= h) continue;
      const v = (a / 255) * (1 - 0.65 * up / Math.max(1, box.h)), k = Y * w + X;
      if (v > F[k]) F[k] = v;
    }
    // where it stands: the bottom rows' extent -> a squashed ellipse
    let fx0 = w, fx1 = -1; const rows = Math.max(1, Math.round(box.h * 0.05));
    for (let y = yb - rows + 1; y <= yb; y++) for (let x = box.x; x < box.x + box.w; x++) if (alpha[y * w + x] > 60) { if (x < fx0) fx0 = x; if (x > fx1) fx1 = x; }
    const blur = blurF(F, w, h, Math.max(1, box.h * (0.01 + 0.05 * soft)));
    if (fx1 >= fx0) {
      const ecx = (fx0 + fx1) / 2, erx = Math.max(2, (fx1 - fx0) / 2 * 1.15), ery = Math.max(2, box.h * 0.03 + 2);
      for (let y = Math.max(0, Math.floor(yb - ery)); y <= Math.min(h - 1, Math.ceil(yb + ery)); y++) for (let x = Math.max(0, Math.floor(ecx - erx)); x <= Math.min(w - 1, Math.ceil(ecx + erx)); x++) {
        const t = ((x - ecx) / erx) ** 2 + ((y - yb) / ery) ** 2; if (t >= 1) continue;
        const v = (1 - t) * (1 - t) * 0.9, k = y * w + x; if (v > blur[k]) blur[k] = v;
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = Math.round(clamp(blur[i], 0, 1) * 255);
    return out;
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, D = root.PCDoc;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.harm." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.harm." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    let st = null;
    const ok = (L) => !!(L && (L.type === "pixel" || L.type === "smart") && L.canvas);
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    const newC = () => { const c = doc.createElement("canvas"); c.width = S.w; c.height = S.h; return c; };
    /** the layer by itself at the picture's size (its mask and opacity taken in) */
    function layerPixels(L) {
      const c = newC(), g = ctx(c); g.drawImage(L.canvas, L.x || 0, L.y || 0);
      const id = g.getImageData(0, 0, S.w, S.h);
      if (L.mask && L.mask.on !== false && L.mask.canvas) {
        const m = ctx(L.mask.canvas).getImageData(0, 0, S.w, S.h).data;
        for (let i = 0; i < S.w * S.h; i++) id.data[i * 4 + 3] = Math.round(id.data[i * 4 + 3] * m[i * 4] / 255);
      }
      const op = L.opacity == null ? 1 : L.opacity; if (op < 1) for (let i = 3; i < id.data.length; i += 4) id.data[i] = Math.round(id.data[i] * op);
      return id;
    }
    /** what is visible below L (L, everything above it and outside its groups hidden for a moment) */
    function sceneBelow(L) {
      const i = S.layers.indexOf(L), keep = new Set(); let p = L.parent;
      while (p != null) { keep.add(p); const P = S.layers.find((x) => x.id === p); p = P ? P.parent : null; }
      const hid = [];
      S.layers.forEach((x, k) => { if (k >= i && !keep.has(x.id) && x.visible) { hid.push(x); x.visible = false; } });
      let c; try { c = E.flatten(); } finally { hid.forEach((x) => { x.visible = true; }); }
      return ctx(c).getImageData(0, 0, S.w, S.h);
    }
    function compute() {
      const o = st.opts, w = S.w, h = S.h;
      const dir = o.auto ? st.dirAuto : dirFromAngle(o.angle);
      const px = harmonizePixels(st.obj.data, st.alpha, w, h, st.box, st.scene, st.own, dir, o);
      const pic = newC(), g = ctx(pic), id = g.createImageData(w, h); id.data.set(px); g.putImageData(id, 0, 0);
      let shadow = null;
      if (o.shadow && o.sOpacity > 0) {
        const m = shadowMask(st.alpha, w, h, st.box, dir, o), sc = newC(), sg = ctx(sc), sd = sg.createImageData(w, h);
        const col = st.shadowCol;
        for (let i = 0; i < m.length; i++) { sd.data[i * 4] = col[0]; sd.data[i * 4 + 1] = col[1]; sd.data[i * 4 + 2] = col[2]; sd.data[i * 4 + 3] = m[i]; }
        sg.putImageData(sd, 0, 0); shadow = sc;
      }
      st.built = { pic, shadow, dir };
      if (E.drawOverlay) E.drawOverlay();
      return st.built;
    }
    if (E.overlayHooks) E.overlayHooks.push((g) => {
      if (!st || !st.built) return;
      g.save();
      if (st.built.shadow) { g.globalAlpha = st.opts.sOpacity / 100 * 0.85; g.drawImage(st.built.shadow, 0, 0); }
      g.globalAlpha = 1; g.drawImage(st.built.pic, 0, 0); g.restore();
    });
    function open(opts) {
      if (!S.w) return say("open a picture first"), null;
      const L = E.layer && E.layer();
      if (!ok(L)) return say("✨ Harmonize: pick the pasted layer (a pixel layer or a smart object)"), null;
      if (S.layers.indexOf(L) <= 0) return say("✨ Harmonize: nothing below this layer to match - it needs a scene under it"), null;
      const obj = layerPixels(L), alpha = new Uint8Array(S.w * S.h);
      for (let i = 0; i < alpha.length; i++) alpha[i] = obj.data[i * 4 + 3];
      const box = alphaBox(alpha, S.w, S.h);
      if (!box) return say("✨ Harmonize: the layer is empty"), null;
      const scene = sceneBelow(L), ring = ringBox(box, S.w, S.h);
      const sStats = labStatsIn(scene.data, S.w, ring, null), oStats = labStatsIn(obj.data, S.w, box, alpha);
      if (!sStats || !oStats) return say("✨ Harmonize: no scene under the layer to match (the layers below are empty there)"), null;
      // the shadow's colour: the scene's own, much darker (a shadow is never pure black)
      const sc = F2.lab2rgb(Math.max(4, sStats.mean[0] * 0.18), sStats.mean[1] * 0.5, sStats.mean[2] * 0.5).map((v) => Math.round(c255(v)));
      st = { L, obj, alpha, box, scene: sStats, own: oStats, dirAuto: lightDir(scene.data, S.w, S.h, box), shadowCol: sc,
             opts: Object.assign({}, DEFAULTS, store.get("opts", {}), opts || {}) };
      dialog(); compute();
      return st;
    }
    function maskOf(alpha, box) {      // grown by a few pixels - the ✨ AI pass works on the layer and its edge
      const r = Math.max(4, Math.round(Math.max(box.w, box.h) * 0.03)), w = S.w, h = S.h, out = new Uint8Array(w * h);
      const F = new Float32Array(w * h); for (let i = 0; i < F.length; i++) F[i] = alpha[i] > 20 ? 1 : 0;
      const b = blurF(F, w, h, r); for (let i = 0; i < out.length; i++) out[i] = b[i] > 0.02 ? 255 : 0;
      return out;
    }
    function apply() {
      if (!st) return null;
      const b = st.built || compute(), o = st.opts, L = st.L;
      store.set("opts", Object.assign({}, o, { ai: o.ai }));
      const N = E.makeLayer(o.output === "replace" ? L.name : L.name + " (harmonized)", S.w, S.h);
      ctx(N.canvas).drawImage(b.pic, 0, 0);
      N.blend = L.blend || "normal"; N.clip = !!L.clip;
      let Sh = null;
      if (b.shadow) {
        Sh = E.makeLayer("Shadow", S.w, S.h); ctx(Sh.canvas).drawImage(b.shadow, 0, 0);
        Sh.blend = "multiply"; Sh.opacity = Math.round(o.sOpacity) / 100;
      }
      const alpha = st.alpha, aiMask = o.ai && E.runAI ? maskOf(alpha, st.box) : null;
      E.structOp("✨ harmonize", () => {
        if (Sh) S.layers = D.insert(S.layers, Sh, L.id, false);     // the shadow just above the original, the result above it
        S.layers = D.insert(S.layers, N, Sh ? Sh.id : L.id, false);
        if (o.output === "replace") S.layers = S.layers.filter((x) => x !== L);
        else L.visible = false;
        S.active = S.layers.indexOf(N);
      });
      close();
      if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      say(`✨ harmonized${Sh ? " with a shadow (its own layer, Multiply)" : ""}${o.output === "replace" ? "" : " - the original is hidden below it (👁 to compare)"}`);
      if (aiMask) E.runAI({ mode: "refine", strength: 30, mask: aiMask, direct: true, keep: N, label: "✨ harmonize",
                            prompt: "the same object, lit and coloured exactly like the scene around it, natural shadows, seamless, photographic" });
      return { layer: N, shadow: Sh };
    }
    function close() { st = null; const el = doc.getElementById("pcHarmDlg"); if (el) el.remove(); if (E.drawOverlay) E.drawOverlay(); }
    function dialog() {
      const old = doc.getElementById("pcHarmDlg"); if (old) old.remove();
      const o = st.opts, el = doc.createElement("div"); el.id = "pcHarmDlg";
      el.style.cssText = "position:fixed;right:24px;top:110px;z-index:9000;width:310px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px";
      const R = (id, label, min, max, v, tip) => `<label style="display:flex;justify-content:space-between;gap:6px;align-items:center" title="${tip || ""}">${label}<input type="range" id="${id}" min="${min}" max="${max}" value="${v}" style="width:140px"></label>`;
      const dirTxt = () => { const d = st.dirAuto; const a = Math.round(((Math.atan2(-d.y, d.x) * 180 / Math.PI) + 360) % 360); return `found: ${a}°${d.k < 0.15 ? " (faint)" : ""}`; };
      el.innerHTML = `<b>✨ Harmonize</b> <span style="color:var(--pc-dim,#999)">${(st.L.name || "layer").replace(/[<&]/g, "")}</span>
        <div style="margin:8px 0;display:flex;flex-direction:column;gap:5px">
          ${R("phAm", "Amount", 0, 100, o.amount, "How much of the change is kept")}
          ${R("phLi", "Light", 0, 100, o.light, "Brightness and contrast moved toward the scene around the layer")}
          ${R("phCo", "Colour", 0, 100, o.colour, "The scene's colour cast taken on - the layer keeps its own colours")}
          ${R("phSh", "Shading", 0, 100, o.shading, "The side the scene is lit from comes out brighter")}
          <label style="display:flex;justify-content:space-between;align-items:center">Light from <span><label><input type="checkbox" id="phAuto"${o.auto ? " checked" : ""}> Auto</label> <span id="phDirTxt" style="color:var(--pc-dim,#999)">${dirTxt()}</span></span></label>
          ${R("phAng", "Angle", 0, 359, o.angle, "0° = from the right, 90° = from above")}
          <label><input type="checkbox" id="phShOn"${o.shadow ? " checked" : ""}> Shadow on the ground</label>
          ${R("phSO", "Opacity", 0, 100, o.sOpacity)}${R("phSL", "Length", 0, 100, o.sLength)}${R("phSS", "Softness", 0, 100, o.sSoft)}
          <label style="display:flex;justify-content:space-between">Output <select id="phOut"><option value="copy"${o.output !== "replace" ? " selected" : ""}>A new layer (hide the original)</option><option value="replace"${o.output === "replace" ? " selected" : ""}>Replace the layer</option></select></label>
          <label title="A light ✨ Refine of the layer and its edge with your image model - the result comes in as a new layer"><input type="checkbox" id="phAi"${o.ai ? " checked" : ""}> ✨ AI pass after (Refine 30 %)</label></div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="phOk">Apply</button><button type="button" id="phX">Cancel</button></div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id);
      const angOn = () => { q("phAng").disabled = !!st.opts.auto; };
      let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(() => { if (st) compute(); }, S.w * S.h > 4e6 ? 220 : 60); };
      for (const [id, k] of [["phAm", "amount"], ["phLi", "light"], ["phCo", "colour"], ["phSh", "shading"], ["phAng", "angle"], ["phSO", "sOpacity"], ["phSL", "sLength"], ["phSS", "sSoft"]]) q(id).oninput = () => { st.opts[k] = +q(id).value; later(); };
      q("phAuto").onchange = () => { st.opts.auto = q("phAuto").checked; angOn(); later(); };
      q("phShOn").onchange = () => { st.opts.shadow = q("phShOn").checked; later(); };
      q("phOut").onchange = () => { st.opts.output = q("phOut").value; };
      q("phAi").onchange = () => { st.opts.ai = q("phAi").checked; };
      angOn();
      q("phOk").onclick = () => { if (E.heavy) E.heavy("✨ Harmonizing", () => apply()); else apply(); };
      q("phX").onclick = () => close();
      el.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); if (e.key === "Enter") q("phOk").click(); });
    }
    E.sceneBelow = sceneBelow;                                      // 3.52.0: the ☼ Light layer's ✨ Auto looks under itself too (pclightai.js)
    E.harmonize = { open, apply, close, set: (o) => { if (st) { Object.assign(st.opts, o || {}); compute(); } }, state: () => st };
    const can = () => { const L = E.layer && E.layer(); return ok(L) && S.layers.indexOf(L) > 0; };
    if (E.ui && E.ui.addCmd) {
      E.ui.addCmd("layer.harmonize", "✨ Harmonize…", "", () => open(), { enabled: can }, ["Layer", "layer.clip"]);   // pcsubject adds Remove Background after Create Clipping Mask later -> clip, Remove Background, ✨ Harmonize
      E.ui.layerCtxItems = (E.ui.layerCtxItems || []).concat(["layer.harmonize"]);
      E.ui.propsExtra = (E.ui.propsExtra || []).concat([(A, box) => {
        if (!ok(A) || S.layers.indexOf(A) <= 0) return;
        const row = doc.createElement("div"); row.className = "kxrow"; row.id = "ppHarm"; row.style.marginTop = "6px";
        row.innerHTML = `<button class="ghost" id="ppHarmBtn" title="Match this layer's light and colour to the scene under it, with a shadow">✨ Harmonize…</button>`;
        box.appendChild(row);
        row.querySelector("#ppHarmBtn").onclick = () => open();
      }]);
    }
  }

  const api = { DEFAULTS, alphaBox, ringBox, labStatsIn, lightDir, dirFromAngle, harmonizePixels, shadowMask, blurF, install };
  if (isNode) module.exports = api;
  else root.PCHarmonize = api;
})(typeof window !== "undefined" ? window : globalThis);
