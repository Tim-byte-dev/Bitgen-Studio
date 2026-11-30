/* pcdepthblur.js — 3.54.0: ✨ DEPTH BLUR (IMAGE-EDITOR-GAP Round 2 item 8 - the neural set), window.PCDepthBlur.
 *
 * Tim (verbatim): "great, lets do the next round"
 *
 * Filter ▸ Neural ▸ ✨ Depth Blur…: a shallow depth of field after the shot - what you click stays sharp, everything
 * nearer or farther is blurred by how far it is from it, like a wide-open lens. Live on the canvas:
 *   Shape from     ✨ AI depth (Depth Anything V2 Small on this computer - the Download / Cancel box only when picked and
 *                  missing, E.depth / pcdepth.js) or ⚡ Quick (from the brightness)
 *   Focus          click the picture (or ✨ Focus on the subject - the subject's own depth, Select Subject)
 *   Blur           how strong the most-blurred parts are; Focal range - how deep the sharp part is;
 *                  ☐ Blur what is nearer too (off = only the background)
 *   Apply          a new "Depth Blur" layer on top (the layers under it untouched) - one undo step
 * Pure (Node: scripts/test-ie35400.js): boxBlur(rgba, w, h, r), blurAmount(d, focus, range, near), depthBlur(rgba, w, h, D,
 * o), focusAt(D, w, h, x, y), medianUnder(D, mask), DEFAULTS.
 */
(function (root) {
  "use strict";
  const DEFAULTS = { depth: "quick", blur: 50, range: 15, near: true };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** a box blur of RGBA (radius r, two passes each way - near a Gaussian), alpha blurred too */
  function boxBlur(s, w, h, r) {
    r = Math.round(r); const A = new Float32Array(s.length); for (let i = 0; i < s.length; i++) A[i] = s[i];
    if (r < 1) return Uint8ClampedArray.from(s);
    const B = new Float32Array(s.length), n = 2 * r + 1;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) for (let c = 0; c < 4; c++) { let t = 0; const o = y * w; for (let x = -r; x <= r; x++) t += A[(o + Math.min(w - 1, Math.max(0, x))) * 4 + c]; for (let x = 0; x < w; x++) { B[(o + x) * 4 + c] = t / n; t += A[(o + Math.min(w - 1, x + r + 1)) * 4 + c] - A[(o + Math.max(0, x - r)) * 4 + c]; } }
      for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { let t = 0; for (let y = -r; y <= r; y++) t += B[(Math.min(h - 1, Math.max(0, y)) * w + x) * 4 + c]; for (let y = 0; y < h; y++) { A[(y * w + x) * 4 + c] = t / n; t += B[(Math.min(h - 1, y + r + 1) * w + x) * 4 + c] - B[(Math.max(0, y - r) * w + x) * 4 + c]; } }
    }
    return Uint8ClampedArray.from(A);
  }
  /** how blurred a point at depth d is (0..1) with the focus at depth `focus` (nearer = bigger), the sharp zone `range`
   *  (0..1) deep; near = false keeps everything nearer than the focus sharp */
  function blurAmount(d, focus, range, near) {
    const delta = d - focus;                                 // > 0 = nearer than the focus
    if (delta > 0 && !near) return 0;
    const half = clamp(range, 0, 1) / 2, a = Math.abs(delta) - half;
    return a <= 0 ? 0 : clamp(a / Math.max(0.05, 0.6 - half), 0, 1);
  }
  /** the picture blurred by depth: five levels (sharp, then radius maxR / 8, / 4, / 2, maxR) blended per pixel.
   *  o = {focus 0..1 (a depth), range 0..1, maxR px, near} -> a new Uint8ClampedArray */
  function depthBlur(s, w, h, D, o) {
    const maxR = Math.max(0, +o.maxR || 0); if (maxR < 1) return Uint8ClampedArray.from(s);
    const L = [s].concat([0.125, 0.25, 0.5, 1].map((k) => boxBlur(s, w, h, Math.max(1, maxR * k))));
    const out = new Uint8ClampedArray(s.length);
    for (let j = 0, i = 0; j < w * h; j++, i += 4) {
      const t = blurAmount(D[j], o.focus, o.range, o.near !== false) * 4, a = Math.floor(t), f = t - a, A = L[a], B = L[Math.min(4, a + 1)];
      for (let c = 0; c < 4; c++) out[i + c] = A[i + c] + (B[i + c] - A[i + c]) * f;
    }
    return out;
  }
  /** the depth at (x, y) - the median of a small patch, so one stray pixel does not decide it */
  function focusAt(D, w, h, x, y) {
    const r = Math.max(1, Math.round(Math.min(w, h) * 0.01)), v = [];
    for (let yy = Math.max(0, Math.round(y) - r); yy <= Math.min(h - 1, Math.round(y) + r); yy++) for (let xx = Math.max(0, Math.round(x) - r); xx <= Math.min(w - 1, Math.round(x) + r); xx++) v.push(D[yy * w + xx]);
    v.sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0.5;
  }
  /** the median depth where the mask is on (the subject's own depth) - null when the mask is empty */
  function medianUnder(D, mask) {
    const v = []; for (let i = 0; i < D.length; i++) if (mask[i] > 127) v.push(D[i]);
    if (!v.length) return null; v.sort((a, b) => a - b); return v[v.length >> 1];
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, D0 = root.PCDoc, R = root.PCRelight;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.dblur." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.dblur." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    let st = null;
    const grid = (max) => { const k = Math.min(1, max / Math.max(S.w, S.h)); return { gw: Math.max(2, Math.round(S.w * k)), gh: Math.max(2, Math.round(S.h * k)), k }; };
    const pixels = (gw, gh) => { const t = doc.createElement("canvas"); t.width = gw; t.height = gh; const g = ctx(t); g.imageSmoothingQuality = "high"; g.drawImage(st.flat, 0, 0, gw, gh); return g.getImageData(0, 0, gw, gh).data; };
    function depthOn(gw, gh) {
      if (st.opts.depth === "ai" && st.ai) return R.resample(st.ai.D, st.ai.w, st.ai.h, gw, gh);
      const key = gw + "x" + gh; if (!st.quick[key]) st.quick[key] = E.depth.quick(st.flat, gw, gh);
      return st.quick[key];
    }
    /** the focus point's depth (0..1 in the picture -> the depth there) */
    function focusDepth() {
      if (st.subjectDepth != null) return st.subjectDepth;
      const { gw, gh } = grid(256), Dg = depthOn(gw, gh);
      return focusAt(Dg, gw, gh, st.fx * (gw - 1), st.fy * (gh - 1));
    }
    const optsFor = (k) => ({ focus: focusDepth(), range: st.opts.range / 100, near: st.opts.near, maxR: st.opts.blur / 100 * 0.025 * Math.max(S.w, S.h) * k });
    function compute() {
      const { gw, gh, k } = grid(640), Dg = depthOn(gw, gh), px = depthBlur(pixels(gw, gh), gw, gh, Dg, optsFor(k));
      const pv = doc.createElement("canvas"); pv.width = gw; pv.height = gh; const g = ctx(pv), id = g.createImageData(gw, gh); id.data.set(px); g.putImageData(id, 0, 0);
      st.preview = pv; if (E.drawOverlay) E.drawOverlay();
      return pv;
    }
    let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(() => { if (st) compute(); }, 50); };
    if (E.overlayHooks) E.overlayHooks.push((g) => {
      if (!st) return;
      g.save(); if (st.preview) { g.imageSmoothingQuality = "high"; g.drawImage(st.preview, 0, 0, S.w, S.h); }
      if (st.subjectDepth == null) { const r = 10 / (S.zoom || 1), x = st.fx * S.w, y = st.fy * S.h; g.lineWidth = 2 / (S.zoom || 1); g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r * 1.6, y); g.lineTo(x + r * 1.6, y); g.moveTo(x, y - r * 1.6); g.lineTo(x, y + r * 1.6); g.stroke(); }
      g.restore();
    });
    let pick = null;
    function arm(on) {
      const stage = E.stage || doc.getElementById("ieStage");
      if (pick) { win.removeEventListener("pointerdown", pick, true); pick = null; }
      if (!on || !stage) return;
      pick = (ev) => {
        if (!st || ev.button !== 0 || !stage.contains(ev.target)) return;
        const r = stage.getBoundingClientRect(), x = (ev.clientX - r.left - S.panX) / S.zoom, y = (ev.clientY - r.top - S.panY) / S.zoom;
        if (x < 0 || y < 0 || x > S.w || y > S.h) return;
        ev.stopPropagation(); ev.preventDefault();
        st.fx = x / S.w; st.fy = y / S.h; st.subjectDepth = null; later();
      };
      win.addEventListener("pointerdown", pick, true);
    }
    async function setDepth(mode) {
      if (!st) return false;
      if (mode === "ai" && !st.ai) {
        let got = null;
        try { got = E.depth ? await E.depth.ai(st.flat, "✨ Depth Blur - how far everything is, so what is far from the focus is blurred more") : null; } catch (e) { say("✨ Depth Blur: " + e.message + " - ⚡ Quick instead"); }
        if (!st) return false;
        if (!got) { st.opts.depth = "quick"; sync(); compute(); return false; }
        st.ai = got;
      }
      st.opts.depth = mode === "ai" ? "ai" : "quick"; store.set("depth", st.opts.depth); sync(); compute();
      return true;
    }
    async function focusSubject() {
      if (!st) return false;
      if (!E.subject || !E.subject.find) return say("Select Subject is not loaded (reload the page)"), false;
      let r = null; try { r = await (win.H3Busy ? win.H3Busy.task("✨ Finding the subject", () => E.subject.find()) : E.subject.find()); } catch (e) { say("✨ " + e.message); return false; }
      if (!st || !r || !r.mask) return false;
      const { gw, gh } = grid(256), small = new Uint8Array(gw * gh);
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) small[y * gw + x] = r.mask[Math.min(S.h - 1, Math.round(y * S.h / gh)) * S.w + Math.min(S.w - 1, Math.round(x * S.w / gw))];
      const md = medianUnder(depthOn(gw, gh), small); if (md == null) return say("no subject found"), false;
      st.subjectDepth = md; compute(); say("✨ Depth Blur: the focus is on the subject"); return true;
    }
    async function open(opts) {
      if (!S.w) return say("open a picture first"), null;
      if (!R || !E.depth) return say("the depth helpers are not loaded (reload the page)"), null;
      close();
      st = { flat: E.flatten(), opts: Object.assign({}, DEFAULTS, store.get("opts", {}), opts || {}), fx: 0.5, fy: 0.5, subjectDepth: null, quick: {}, ai: null, preview: null };
      const want = st.opts.depth; st.opts.depth = "quick";
      dialog(); compute(); arm(true);
      if (want === "ai" && await E.depth.installed()) await setDepth("ai");
      return st;
    }
    function apply() {
      if (!st) return null;
      const Dfull = depthOn(S.w, S.h), src = ctx(st.flat).getImageData(0, 0, S.w, S.h).data, px = depthBlur(src, S.w, S.h, Dfull, optsFor(1));
      const L = E.makeLayer("Depth Blur", S.w, S.h), g = ctx(L.canvas), id = g.createImageData(S.w, S.h); id.data.set(px); g.putImageData(id, 0, 0);
      store.set("opts", st.opts);
      E.structOp("✨ depth blur", () => { S.layers = D0.insert(S.layers, L, null, false); S.active = S.layers.indexOf(L); });
      close(); if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      say("✨ depth blur - a new \"Depth Blur\" layer on top (the layers under it are as they were)");
      return L;
    }
    function close() { arm(false); st = null; const el = doc.getElementById("pcDbDlg"); if (el) el.remove(); if (E.drawOverlay) E.drawOverlay(); }
    function sync() { const el = doc.getElementById("pcDbDlg"); if (el && st) el.querySelector("#dbDepth").value = st.opts.depth; }
    function dialog() {
      const o = st.opts, el = doc.createElement("div"); el.id = "pcDbDlg";
      el.style.cssText = "position:fixed;right:24px;top:110px;z-index:9000;width:300px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px";
      const Rg = (id, label, min, max, v, tip) => `<label style="display:flex;justify-content:space-between;gap:6px;align-items:center" title="${tip || ""}">${label}<input type="range" id="${id}" min="${min}" max="${max}" value="${v}" style="width:140px"></label>`;
      el.innerHTML = `<b>✨ Depth Blur</b> <span style="color:var(--pc-dim,#999)">click what should stay sharp</span>
        <div style="margin:8px 0;display:flex;flex-direction:column;gap:5px">
          <label style="display:flex;justify-content:space-between">Shape from <select id="dbDepth"><option value="ai">✨ AI depth (Depth Anything)</option><option value="quick">⚡ Quick (from the brightness)</option></select></label>
          <button type="button" class="ghost" id="dbSubj" title="Keep the main subject sharp (Select Subject finds it)">✨ Focus on the subject</button>
          ${Rg("dbBlur", "Blur", 0, 100, o.blur, "How strong the most-blurred parts are")}${Rg("dbRange", "Focal range", 0, 100, o.range, "How deep the sharp part is")}
          <label><input type="checkbox" id="dbNear"${o.near ? " checked" : ""}> Blur what is nearer too</label></div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="dbOk">Apply</button><button type="button" id="dbX">Cancel</button></div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id);
      q("dbDepth").value = o.depth;
      q("dbDepth").onchange = () => { setDepth(q("dbDepth").value); };
      q("dbSubj").onclick = () => { focusSubject(); };
      q("dbBlur").oninput = () => { st.opts.blur = +q("dbBlur").value; later(); };
      q("dbRange").oninput = () => { st.opts.range = +q("dbRange").value; later(); };
      q("dbNear").onchange = () => { st.opts.near = q("dbNear").checked; later(); };
      q("dbOk").onclick = () => { if (E.heavy) E.heavy("✨ Depth blur", () => apply()); else apply(); };
      q("dbX").onclick = () => close();
      el.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); });
    }
    E.depthBlur = { open, apply, close, setDepth, focusSubject, set: (o) => {
      if (!st || !o) return;
      if (o.fx != null || o.fy != null) { if (o.fx != null) st.fx = clamp(+o.fx, 0, 1); if (o.fy != null) st.fy = clamp(+o.fy, 0, 1); st.subjectDepth = null; }
      for (const k of ["blur", "range", "near"]) if (o[k] != null) st.opts[k] = o[k];
      compute();
    }, state: () => st };
  }
  const api = { DEFAULTS, boxBlur, blurAmount, depthBlur, focusAt, medianUnder, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCDepthBlur = api;
})(typeof window !== "undefined" ? window : globalThis);
