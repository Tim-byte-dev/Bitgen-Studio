/* bitGen Studio — ext/pushpulldock/pprender.js (3.322.0): 🎥 RENDER - a finished picture of the view WITHOUT AI (window.PPRender / require()).
 * docs/FUSION-GAP.md item 11, M3 of claude/PROPOSAL-MATERIALS.md (Tim: "3- both" - the ✨ AI photo with the materials' words AND this).
 *
 *   The view drawn the photo way (V.shot: no lines, shadows on, the model's own backdrop / sky) bigger than asked (SS ×) and scaled down
 *   (smooth edges), with - only for that one picture, put back after:
 *     soft shadows fitted to the model (the sun's shadow camera round its box, a 4096 map) - the view's own spans ±30 m (blocky on a part);
 *     the studio environment (PPMaterials.envMap) lighting EVERY surface (scene.environment) - not only the ◈ metals.
 *   Background: "sky" (the photo's daylight / the model's backdrop), "studio" (white, the shadow on the floor), "clear" (transparent).
 *   The PNG goes to the project's Image assets (POST /api/passets) and the gallery (POST /api/sketcher/photo) - the ✨ photo's places.
 *   Framing: "model" (default - the camera moved to fill the picture with the model, from the view's angle; put back after) or "view".
 *   SIZES  sizeOf(key, view) -> [w, h]  superOf(w, h, max) -> the factor  fitShadow(box) -> the sun's shadow camera  fileName(model, w, h)
 *   render({size, bg}) -> {name, w, h, ss} (the busy pill while it works)   menu(anchor) the 🎥 Render popup
 * Pure (Node: scripts/test-pp332200.js): SIZES, BGS, sizeOf, superOf, fitShadow, fileName.
 */
(function (root) {
  "use strict";
  const SIZES = [
    { k: "view2", t: "The view × 2" },
    { k: "try", t: "960 × 540 (to try it out)", w: 960, h: 540 },
    { k: "hd", t: "1920 × 1080 (HD)", w: 1920, h: 1080 },
    { k: "qhd", t: "2560 × 1440", w: 2560, h: 1440 },
    { k: "uhd", t: "3840 × 2160 (4K)", w: 3840, h: 2160 },
    { k: "sq", t: "2048 × 2048 (square)", w: 2048, h: 2048 },
  ];
  const FRAMES = [{ k: "model", t: "The model, filling it" }, { k: "view", t: "The view as it is" }];
  const BGS = [{ k: "sky", t: "Sky / its backdrop" }, { k: "studio", t: "White studio" }, { k: "clear", t: "Transparent" }];
  /** the picture's size: a preset, or the view's own × 2 (even, at most 4096 a side) */
  function sizeOf(key, view) {
    const s = SIZES.find((x) => x.k === key) || SIZES.find((x) => x.k === "hd");
    if (s.w) return [s.w, s.h];
    const vw = Math.max(64, +(view && view[0]) || 960), vh = Math.max(64, +(view && view[1]) || 540), k = Math.min(2, 4096 / Math.max(vw, vh));
    return [2 * Math.round(vw * k / 2), 2 * Math.round(vh * k / 2)];
  }
  /** how many times bigger it is drawn before scaling down: 2, less when that passes the GPU's limit (max, a side), at least 1 */
  const superOf = (w, h, max) => Math.max(1, Math.min(2, Math.floor((+max || 8192) / Math.max(w, h) * 100) / 100));
  /** the sun's shadow camera round the model: box = {min, max} (world) and the sun's direction from the target -> {pos, target, half, near, far} */
  function fitShadow(box, dir) {
    const c = [0, 1, 2].map((i) => (box.min[i] + box.max[i]) / 2), r = Math.max(0.05, Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) / 2);
    const d0 = dir || [8, -6, 14], L = Math.hypot(d0[0], d0[1], d0[2]) || 1, d = d0.map((x) => x / L), D = r * 4;
    return { pos: c.map((x, i) => x + d[i] * D), target: c, half: r * 1.6, near: Math.max(0.001, D - r * 2.5), far: D + r * 3 };
  }
  /** the camera framing the model from where it looks now (pure): box, the camera's position + target, its vertical fov (degrees),
   *  the picture's aspect -> {pos, target, k (an orthographic half-height)} - the model's sphere fills ~85 % of the short side */
  function frame(box, pos, target, fov, aspect) {
    const c = [0, 1, 2].map((i) => (box.min[i] + box.max[i]) / 2), r = Math.max(1e-4, Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) / 2);
    let d = [0, 1, 2].map((i) => pos[i] - target[i]); const L = Math.hypot(d[0], d[1], d[2]); d = L > 1e-9 ? d.map((x) => x / L) : [0.5, -0.65, 0.57];
    const vf = (fov || 35) * Math.PI / 360, hf = Math.atan(Math.tan(vf) * (aspect || 1)), D = r * 1.18 / Math.sin(Math.min(vf, hf));
    return { pos: c.map((x, i) => x + d[i] * D), target: c, k: r * 1.18 * Math.max(1, 1 / (aspect || 1)), dist: D, r };
  }
  /** the file's name: "<model> render 3840x2160.png" - letters (any language), digits, space . _ - only */
  const fileName = (model, w, h, word) => (String(model || "model").replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) || "model") + " " + (word || "render") + " " + w + "x" + h + ".png";

  /* ---------------- the page */
  const doc = root.document;
  const ST = () => root.H3PushPull && root.H3PushPull.state;
  const say = (t) => { try { if (root.H3PushPull && root.H3PushPull.msg) root.H3PushPull.msg(t); } catch (e) { /* fine */ } };
  /** scale a canvas down to w × h in halves (each step a smooth 2 → 1), the last step straight */
  function down(src, w, h) {
    let c = src;
    while (c.width / 2 >= w && c.height / 2 >= h) { const n = doc.createElement("canvas"); n.width = Math.round(c.width / 2); n.height = Math.round(c.height / 2); const g = n.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, n.width, n.height); c = n; }
    if (c.width === w && c.height === h) return c;
    const o = doc.createElement("canvas"); o.width = w; o.height = h; const g = o.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h); return o;
  }
  /** the model's box in the world (its meshes that cast shadows, shown) */
  function modelBox(V, T) {
    const B = new T.Box3(), b = new T.Box3(); let any = false;
    V.scene.traverse((x) => { if (x.isMesh && x.castShadow && x.visible && x.geometry) { b.setFromObject(x); if (!b.isEmpty()) { B.union(b); any = true; } } });
    return any ? { min: B.min.toArray(), max: B.max.toArray() } : null;
  }
  /** draw it -> canvas (the view as it was after) */
  function draw(o) {
    const st = ST(), V = st && st.V, T = root.H3THREE; if (!V || !T || !V.shot) throw new Error("the Sketcher's 3D view is not ready");
    const view = [V.canvas.clientWidth || V.canvas.width, V.canvas.clientHeight || V.canvas.height], [w, h] = sizeOf(o.size, view);
    const R = V.R, sun = V.sun, sc = V.scene, max = Math.min(R.capabilities.maxTextureSize || 8192, (R.getContext().getParameter(R.getContext().MAX_RENDERBUFFER_SIZE)) || 8192, 8192);
    const ss = superOf(w, h, max), W = Math.round(w * ss), H = Math.round(h * ss);
    const sh = sun.shadow, keep = { pos: sun.position.clone(), tg: sun.target.position.clone(), l: sh.camera.left, r: sh.camera.right, t: sh.camera.top, b: sh.camera.bottom, n: sh.camera.near, f: sh.camera.far, ms: sh.mapSize.clone(), rad: sh.radius, env: sc.environment, bias: sh.normalBias };
    const box = modelBox(V, T), cam0 = V.state ? V.state() : null, gm = V.ground && V.ground.material, gOp = gm ? gm.opacity : null, envI = sc.environmentIntensity, hemiI = V.hemi ? V.hemi.intensity : null, C0 = V.cam ? V.cam() : null, nf = C0 ? [C0.near, C0.far] : null;
    try {
      if (box && o.frame !== "view" && cam0) {                            // the model filling the picture, seen from where the view looks
        const C = V.cam(), f = frame(box, C.position.toArray(), V.controls.target.toArray(), C.fov, w / h);
        C.position.fromArray(f.pos); V.controls.target.fromArray(f.target);
        if (C.isOrthographicCamera) { C.userData.k = f.k; C.top = f.k; C.bottom = -f.k; C.zoom = 1; } else { C.near = Math.max(1e-4, f.dist - f.r * 3, f.dist * 0.002); C.far = f.dist + f.r * 50 + 400; }
        C.lookAt(V.controls.target); C.updateProjectionMatrix(); C.updateMatrixWorld();
      }
      if (box) {
        const f = fitShadow(box, keep.pos.clone().sub(keep.tg).toArray());
        sun.position.fromArray(f.pos); sun.target.position.fromArray(f.target); sun.target.updateMatrixWorld();
        Object.assign(sh.camera, { left: -f.half, right: f.half, top: f.half, bottom: -f.half, near: f.near, far: f.far }); sh.camera.updateProjectionMatrix();
        sh.normalBias = Math.min(keep.bias, f.half * 0.002);
      }
      sh.mapSize.set(4096, 4096); sh.radius = 4; if (sh.map) { sh.map.dispose(); sh.map = null; }
      if (root.PPMaterials && root.PPMaterials.envMap) { const env = root.PPMaterials.envMap(T, R); if (env) { sc.environment = env; sc.environmentIntensity = 0.45; if (V.hemi) V.hemi.intensity = hemiI * 0.6; } }   // the lights already there - the environment adds, not doubles
      if (gm && o.bg === "studio") gm.opacity = 0.32;                    // the shadow on the white floor seen
      if (V.setSel) V.setSel({ f: [], e: [], k: [] });
      const big = V.shot(W, H, o.bg === "clear" ? { clean: true, photo: true, transparent: true } : o.bg === "studio" ? { clean: true, photo: true, clear: 0xffffff } : { clean: true, photo: true });
      return { c: down(big, w, h), w, h, ss };
    } finally {
      sun.position.copy(keep.pos); sun.target.position.copy(keep.tg); sun.target.updateMatrixWorld();
      Object.assign(sh.camera, { left: keep.l, right: keep.r, top: keep.t, bottom: keep.b, near: keep.n, far: keep.f }); sh.camera.updateProjectionMatrix();
      sh.mapSize.copy(keep.ms); sh.radius = keep.rad; sh.normalBias = keep.bias; if (sh.map) { sh.map.dispose(); sh.map = null; }
      sc.environment = keep.env; sc.environmentIntensity = envI; if (V.hemi && hemiI != null) V.hemi.intensity = hemiI; if (gm && gOp != null) gm.opacity = gOp;
      if (C0 && nf) { C0.near = nf[0]; C0.far = nf[1]; C0.updateProjectionMatrix(); }
      if (cam0 && V.restore) V.restore(cam0);
      if (V.setSel) V.setSel(st.sel); if (V.draw) V.draw();
    }
  }
  /** a finished picture into the project's Image assets and the gallery (3.562.0: the ray traced one too) -> {name, gallery} */
  async function file(blob, w, h, word) {
      const nm = fileName(root.H3PushPull && root.H3PushPull.nameNow ? root.H3PushPull.nameNow() : "model", w, h, word);
      const up = new FormData(); up.append("file", new root.File([blob], nm, { type: "image/png" }), nm);
      const saved = await (await root.fetch("/api/passets", { method: "POST", body: up })).json();
      if (!saved || !saved.name) throw new Error((saved && saved.error) || "it could not be filed in the Image assets");
      let gal = null;
      try { const gf = new FormData(); gf.append("file", new root.File([blob], nm, { type: "image/png" }), nm); gf.append("name", nm); gf.append("drop", "[]"); gal = await (await root.fetch("/api/sketcher/photo", { method: "POST", body: gf })).json(); } catch (e) { gal = null; }
      ["refreshAssets", "loadPAssets", "refreshGallery"].forEach((f) => { if (typeof root[f] === "function") try { root[f](); } catch (e) { /* fine */ } });
      return { name: saved.name, gallery: gal && gal.name };
  }
  /** 🎥 the render, filed -> {name, gallery, w, h, ss} */
  async function render(o) {
    o = Object.assign({ size: "hd", bg: "sky" }, o || {});
    const run = async () => {
      await new Promise((ok) => root.setTimeout(ok, 30));                 // the busy pill shows first
      const r = draw(o), blob = await new Promise((ok, no) => r.c.toBlob((b) => (b ? ok(b) : no(new Error("the picture could not be made"))), "image/png"));
      const f = await file(blob, r.w, r.h); return { name: f.name, gallery: f.gallery, w: r.w, h: r.h, ss: r.ss, canvas: r.c };
    };
    const B = root.H3Busy;
    try {
      const r = await (B && B.heavy ? B.heavy("Rendering the view", run) : run());
      say("🎥 a render of the view (" + r.w + " × " + r.h + ") - in the Image assets as " + r.name + (r.gallery ? " and in the gallery" : ""));
      PR.last = { name: r.name, gallery: r.gallery, w: r.w, h: r.h, ss: r.ss, bg: o.bg, frame: o.frame || "model" };
      try { if (root.H3TestEvent) root.H3TestEvent("sketcher_render", r.name); } catch (e) { /* fine */ }
      return PR.last;
    } catch (e) { say("🎥 the render did not work: " + (e.message || e)); throw e; }
  }
  const KEY = "h3.pp.render";
  const prefs = () => { try { return Object.assign({ size: "hd", bg: "sky" }, JSON.parse(root.localStorage.getItem(KEY) || "{}")); } catch (e) { return { size: "hd", bg: "sky" }; } };
  /** the 🎥 popup: size, background, Render */
  function menu(anchor) {
    const old = doc.getElementById("ppRenderPop"); if (old) { old.remove(); return; }
    const P = prefs(), pop = doc.createElement("div"); pop.id = "ppRenderPop";
    pop.style.cssText = "position:fixed;z-index:10050;background:var(--panel,#222);color:var(--fg,#ddd);border:1px solid var(--line,#555);border-radius:6px;padding:8px 10px;font-size:12px;box-shadow:0 6px 24px rgba(0,0,0,.45);display:grid;grid-template-columns:auto 1fr;gap:6px 8px;align-items:center;min-width:250px;max-width:330px";
    const sel = (list, v, id) => { const s = doc.createElement("select"); s.id = id; s.dataset.ownkeys = "1"; list.forEach((x) => { const op = doc.createElement("option"); op.value = x.k; op.textContent = x.t; s.appendChild(op); }); s.value = v; return s; };
    const lab = (t) => { const l = doc.createElement("span"); l.textContent = t; return l; };
    const ss = sel(SIZES, P.size, "ppRendSize"), bs = sel(BGS, P.bg, "ppRendBg"), fs = sel(FRAMES, P.frame || "model", "ppRendFrame");
    // 3.562.0 (Tim, 28 Dec: "build the ray traced render first"): how the light is worked out
    const RY = root.PPRay, how = sel([{ k: "quick", t: "Quick (soft shadows, reflections)" }, { k: "ray", t: "✨ Ray traced (real light)" }], P.how === "ray" && RY ? "ray" : "quick", "ppRendHow"), ls = sel(RY ? RY.lights() : [], P.light || "sun", "ppRendLight"), qs = sel(RY ? RY.QUALITY : [], P.rays || "good", "ppRendRays"), l1 = lab("Light"), l2 = lab("Rays");
    const go = doc.createElement("button"); go.type = "button"; go.id = "ppRendGo"; go.textContent = "🎥 Render"; go.style.gridColumn = "1 / 3";
    const note = doc.createElement("div"); note.style.cssText = "grid-column:1/3;opacity:.7;line-height:1.35"; const show = () => { const on = how.value === "ray"; [ls, qs, l1, l2].forEach((x) => { x.style.display = on ? "" : "none"; }); note.textContent = on ? "No AI: light is followed as it really travels - it bounces, goes through glass and shows in what is shiny. It takes seconds to minutes on a graphics card; you can work on meanwhile. It goes to the Image assets and the gallery." : "No AI: the view with soft shadows and reflections, drawn twice the size and smoothed. It goes to the Image assets and the gallery."; go.textContent = on ? "✨ Ray trace it" : "🎥 Render"; place(); };
    const place = () => { if (!pop.isConnected) return; const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: 200, bottom: 120 }; pop.style.left = Math.max(4, Math.min(root.innerWidth - pop.offsetWidth - 4, r.left)) + "px"; pop.style.top = Math.max(4, Math.min(root.innerHeight - pop.offsetHeight - 4, r.bottom + 4)) + "px"; };
    go.onclick = () => { const v = { size: ss.value, bg: bs.value, frame: fs.value, how: how.value, light: ls.value, rays: qs.value }; try { root.localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* fine */ } pop.remove(); (v.how === "ray" ? RY.start(v) : render({ size: v.size, bg: v.bg, frame: v.frame })).catch(() => {}); };
    [lab("How"), how, lab("Size"), ss, lab("Background"), bs, lab("Framing"), fs, l1, ls, l2, qs, note, go].forEach((x) => pop.appendChild(x)); how.onchange = show; show();
    doc.body.appendChild(pop);
    place();
    const off = (ev) => { if (!pop.isConnected) return doc.removeEventListener("pointerdown", off, true); if (!pop.contains(ev.target) && ev.target !== anchor) { pop.remove(); doc.removeEventListener("pointerdown", off, true); } };
    doc.addEventListener("pointerdown", off, true);
    const esc = (ev) => { if (ev.key === "Escape") { pop.remove(); doc.removeEventListener("keydown", esc, true); } }; doc.addEventListener("keydown", esc, true);
    return pop;
  }
  const PR = { SIZES, BGS, FRAMES, sizeOf, superOf, fitShadow, frame, fileName, render, menu, draw, file, modelBox, last: null };
  if (typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById)) module.exports = PR;
  else {
    root.PPRender = PR;
    doc.addEventListener("click", (ev) => { const b = ev.target && ev.target.closest && ev.target.closest("#ppRender"); if (b) { ev.preventDefault(); menu(b); } });   // the toolbar's 🎥 Render (dock.html)
  }
})(typeof window !== "undefined" ? window : globalThis);
