/* pcrelight.js — 3.52.0: ✨ RELIGHT (IMAGE-EDITOR-GAP Round 2 item 6, second half), window.PCRelight.
 *
 * Tim (verbatim): "continue please" (the Photoshop catch-up, Round 2: Relight).
 *
 * Image ▸ ✨ Relight…: add lights to a finished picture and move them - the picture's own SHAPE decides where the light
 * falls, so a face lit from the left gets a bright cheek and a shaded one, not a flat glow. Live on the canvas:
 *   Shape from   ✨ AI depth  Depth Anything V2 Small on this computer (the 🎯 Focus add-on's depth part, ~190 MB once -
 *                             downloaded only when you pick this and it is missing: the Download / Cancel box)
 *                ⚡ Quick     from the picture's brightness (nothing to download - softer, good for broad light)
 *   Lights       up to 4: click the picture to put one there (drag its ring to move it); each has a Colour,
 *                Brightness, Height (how far in front of the picture) and Reach (how far its light goes)
 *   Dim the picture's own light (0..100 - for a night or a single-lamp look), Shine (highlights on what faces the light),
 *   Shape (how much the depth bends the light), ☐ Cast shadows (what stands up blocks the light behind it)
 *   Apply        a new "Relight" layer on top (the layers below stay as they were) - one undo step
 * The light is worked out on a grid (≤ 512 px live, ≤ 1024 px for Apply) and laid over the full picture, so it stays quick.
 * Pure (Node: scripts/test-ie35200.js): quickDepth(rgba, w, h), decodeDepth(rgba, w, h), resample(D, w, h, W, H),
 * normals(D, w, h, shape), lightMap(D, N, w, h, lights, o), relightPixels(src, w, h, map, gw, gh), hex3(c), LIGHT, DEFAULTS.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const DEFAULTS = { depth: "quick", dim: 35, shine: 25, shape: 60, shadows: true };
  const LIGHT = { color: "#ffe2b8", intensity: 100, height: 35, reach: 70 };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hex3 = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || "")); const n = m ? parseInt(m[1], 16) : 0xffffff; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

  function blurF(a, w, h, r) {
    r = Math.round(r); const A = Float32Array.from(a); if (r < 1) return A;
    const B = new Float32Array(w * h), n = 2 * r + 1;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += A[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { B[o + x] = s / n; s += A[o + Math.min(w - 1, x + r + 1)] - A[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += B[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { A[y * w + x] = s / n; s += B[Math.min(h - 1, y + r + 1) * w + x] - B[Math.max(0, y - r) * w + x]; } }
    }
    return A;
  }
  /** stretched so 0.5 % .. 99.9 % of the values span 0..1 (a wider top end would flatten the nearest part into a plateau) */
  function normalise(D) {
    const s = Array.from(D).sort((a, b) => a - b), lo = s[Math.floor(s.length * 0.005)], hi = s[Math.min(s.length - 1, Math.floor(s.length * 0.999))];
    const k = hi - lo > 1e-6 ? 1 / (hi - lo) : 0, out = new Float32Array(D.length);
    for (let i = 0; i < D.length; i++) out[i] = k ? clamp((D[i] - lo) * k, 0, 1) : 0.5;
    return out;
  }
  /** ⚡ Quick: a shape from the brightness (brighter = nearer), smoothed - no model */
  function quickDepth(d, w, h) {
    const L = new Float32Array(w * h);
    for (let i = 0; i < L.length; i++) L[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    return normalise(blurF(L, w, h, Math.max(1, Math.max(w, h) * 0.02)));
  }
  /** the server's depth PNG (16 bits: R = high byte, G = low byte) -> 0..1, nearer = bigger */
  function decodeDepth(d, w, h) {
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 65535;
    return out;
  }
  /** a field w x h resampled to W x H (bilinear) */
  function resample(D, w, h, W, H) {
    if (w === W && h === H) return Float32Array.from(D);
    const out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      const fy = clamp((y + 0.5) * h / H - 0.5, 0, h - 1), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = clamp((x + 0.5) * w / W - 0.5, 0, w - 1), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
        const a = D[y0 * w + x0] + (D[y0 * w + x1] - D[y0 * w + x0]) * tx, b = D[y1 * w + x0] + (D[y1 * w + x1] - D[y1 * w + x0]) * tx;
        out[y * W + x] = a + (b - a) * ty;
      }
    }
    return out;
  }
  const zScale = (w, h, shape) => (clamp(+shape, 0, 100) / 100) * 0.35 * Math.max(w, h);
  /** the surface's facing at each point (unit vectors, 3 per point) from the depth bent by `shape` (0..100) */
  function normals(D, w, h, shape) {
    const zs = zScale(w, h, shape), N = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xl = Math.max(0, x - 1), xr = Math.min(w - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(h - 1, y + 1);
      const dx = (D[y * w + xr] - D[y * w + xl]) * zs / Math.max(1, xr - xl), dy = (D[yd * w + x] - D[yu * w + x]) * zs / Math.max(1, yd - yu);
      const nx = -dx, ny = -dy, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * w + x) * 3;
      N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
    }
    return N;
  }
  /** the light at each grid point: f = what the picture is multiplied by (RGB), s = the shine added (RGB, 0..1).
   *  lights = [{x, y (0..1 of the picture), color, intensity 0..200, height 0..100, reach 5..150}];
   *  o = {dim 0..100, shine 0..100, shape 0..100, shadows} */
  function lightMap(D, N, w, h, lights, o) {
    const n = w * h, f = new Float32Array(n * 3), s = new Float32Array(n * 3), M = Math.max(w, h), zs = zScale(w, h, o.shape);
    const base = 1 - clamp(+o.dim || 0, 0, 100) / 100 * 0.85, shine = clamp(+o.shine || 0, 0, 100) / 100;
    f.fill(base);
    const Ls = (lights || []).map((L) => {
      const lx = clamp(+L.x, 0, 1) * (w - 1), ly = clamp(+L.y, 0, 1) * (h - 1), c = hex3(L.color || LIGHT.color);
      const dz = D[Math.round(ly) * w + Math.round(lx)] * zs;
      return { x: lx, y: ly, z: dz + clamp(L.height == null ? LIGHT.height : +L.height, 0, 100) / 100 * 0.8 * M + 1,
               r: c[0] / 255, g: c[1] / 255, b: c[2] / 255, I: clamp(L.intensity == null ? LIGHT.intensity : +L.intensity, 0, 200) / 100,
               R: Math.max(1, clamp(L.reach == null ? LIGHT.reach : +L.reach, 5, 150) / 100 * M) };
    });
    // each light: its direct light (k) and its shine per point, and how much of it gets there (lit - blurred, so the
    // shadows' edges are soft and the marching steps never show as rings)
    const eps = 0.012 * M, STEPS = 16, K = new Float32Array(n), Sh = new Float32Array(n), lit = new Float32Array(n);
    for (const L of Ls) {
      K.fill(0); Sh.fill(0); lit.fill(1);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const j = y * w + x, pz = D[j] * zs, i3 = j * 3, nx = N[i3], ny = N[i3 + 1], nz = N[i3 + 2];
        let vx = L.x - x, vy = L.y - y, vz = L.z - pz; const dist = Math.hypot(vx, vy, vz) || 1;
        vx /= dist; vy /= dist; vz /= dist;
        const ndl = nx * vx + ny * vy + nz * vz; if (ndl <= 0) continue;
        const att = 1 / (1 + (dist / L.R) * (dist / L.R));
        K[j] = L.I * ndl * att * 1.6;
        if (shine) {
          const hz = vz + 1, hl = Math.hypot(vx, vy, hz) || 1, ndh = Math.max(0, (nx * vx + ny * vy + nz * hz) / hl);
          Sh[j] = Math.pow(ndh, 32) * L.I * att * shine * 0.6;
        }
        if (o.shadows) {
          let occ = 0; const ex = L.x - x, ey = L.y - y, ez = L.z - pz;
          for (let k = 1; k <= STEPS && occ < 1; k++) {
            const t = k / (STEPS + 1) * 0.9, qx = Math.round(x + ex * t), qy = Math.round(y + ey * t);
            if (qx < 0 || qy < 0 || qx >= w || qy >= h) break;
            const over = D[qy * w + qx] * zs - (pz + ez * t);
            if (over > 0) occ += clamp(over / eps, 0, 1) * 0.5;
          }
          lit[j] = 1 - clamp(occ, 0, 1);
        }
      }
      const soft = o.shadows ? blurF(lit, w, h, Math.max(1, M * 0.012)) : lit;
      for (let j = 0, i3 = 0; j < n; j++, i3 += 3) {
        const k = K[j] * soft[j], sp = Sh[j] * soft[j]; if (!k && !sp) continue;
        f[i3] += L.r * k; f[i3 + 1] += L.g * k; f[i3 + 2] += L.b * k;
        s[i3] += L.r * sp; s[i3 + 1] += L.g * sp; s[i3 + 2] += L.b * sp;
      }
    }
    return { f, s };
  }
  /** the full picture (RGBA w x h) lit by a map worked out on a gw x gh grid (bilinear) -> a new Uint8ClampedArray */
  function relightPixels(src, w, h, map, gw, gh) {
    const out = new Uint8ClampedArray(src.length), F = map.f, Sp = map.s;
    for (let y = 0; y < h; y++) {
      const fy = clamp((y + 0.5) * gh / h - 0.5, 0, gh - 1), y0 = Math.floor(fy), y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = clamp((x + 0.5) * gw / w - 0.5, 0, gw - 1), x0 = Math.floor(fx), x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
        const a = (y0 * gw + x0) * 3, b = (y0 * gw + x1) * 3, c = (y1 * gw + x0) * 3, d = (y1 * gw + x1) * 3, o = (y * w + x) * 4;
        for (let k = 0; k < 3; k++) {
          const ff = (F[a + k] * (1 - tx) + F[b + k] * tx) * (1 - ty) + (F[c + k] * (1 - tx) + F[d + k] * tx) * ty;
          const ss = (Sp[a + k] * (1 - tx) + Sp[b + k] * tx) * (1 - ty) + (Sp[c + k] * (1 - tx) + Sp[d + k] * tx) * ty;
          out[o + k] = src[o + k] * ff + ss * 255;
        }
        out[o + 3] = src[o + 3];
      }
    }
    return out;
  }

  /* ---------------- the page ---------------- */
  function install(E) {
    const S = E.S, doc = E.doc || root.document, win = doc.defaultView || root, D = root.PCDoc;
    const say = (t) => (E.say ? E.say(t) : null);
    const store = { get: (k, d) => { try { const v = root.localStorage.getItem("h3.ie.relight." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { root.localStorage.setItem("h3.ie.relight." + k, JSON.stringify(v)); } catch (e) { /* private */ } } };
    const ctx = (c) => c.getContext("2d", { willReadFrequently: true });
    let st = null;
    const grid = (max) => { const k = Math.min(1, max / Math.max(S.w, S.h)); return { gw: Math.max(2, Math.round(S.w * k)), gh: Math.max(2, Math.round(S.h * k)) }; };
    const small = (c, gw, gh) => { const t = doc.createElement("canvas"); t.width = gw; t.height = gh; const g = ctx(t); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, gw, gh); return g.getImageData(0, 0, gw, gh).data; };
    /** the depth on the live grid: the AI's (kept at its own size) or the quick one */
    function depthOn(gw, gh) {
      if (st.opts.depth === "ai" && st.ai) return resample(st.ai.D, st.ai.w, st.ai.h, gw, gh);
      const key = gw + "x" + gh; if (!st.quick[key]) st.quick[key] = quickDepth(small(st.flat, gw, gh), gw, gh);
      return st.quick[key];
    }
    function compute() {
      const { gw, gh } = grid(512), Dg = depthOn(gw, gh), N = normals(Dg, gw, gh, st.opts.shape);
      const map = lightMap(Dg, N, gw, gh, st.lights, st.opts), src = small(st.flat, gw, gh);
      const px = relightPixels(src, gw, gh, map, gw, gh);
      const pv = doc.createElement("canvas"); pv.width = gw; pv.height = gh; const g = ctx(pv), id = g.createImageData(gw, gh); id.data.set(px); g.putImageData(id, 0, 0);
      st.preview = pv;
      if (E.drawOverlay) E.drawOverlay();
      return pv;
    }
    let tm = null; const later = () => { clearTimeout(tm); tm = setTimeout(() => { if (st) compute(); }, 40); };
    if (E.overlayHooks) E.overlayHooks.push((g) => {
      if (!st) return;
      g.save();
      if (st.preview) { g.imageSmoothingQuality = "high"; g.drawImage(st.preview, 0, 0, S.w, S.h); }
      const r = 9 / (S.zoom || 1);
      st.lights.forEach((L, i) => {
        const x = L.x * S.w, y = L.y * S.h;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = L.color; g.globalAlpha = 0.9; g.fill();
        g.lineWidth = (i === st.sel ? 3 : 1.5) / (S.zoom || 1); g.strokeStyle = i === st.sel ? "#ffffff" : "#000000"; g.globalAlpha = 1; g.stroke();
        g.font = `${Math.round(11 / (S.zoom || 1))}px sans-serif`; g.fillStyle = "#000"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), x, y);
      });
      g.restore();
    });
    async function depthInstalled() {
      try { return !!(await (await win.fetch("/api/clipfx/look/status?part=depth")).json()).installed; } catch (e) { return false; }
    }
    /** ✨ AI depth: the picture (≤ 1024 px) to the depth model; missing = the Download / Cancel box, then again */
    async function fetchDepth(again) {
      const k = Math.min(1, 1024 / Math.max(S.w, S.h)), w = Math.max(2, Math.round(S.w * k)), h = Math.max(2, Math.round(S.h * k));
      const c = doc.createElement("canvas"); c.width = w; c.height = h; ctx(c).drawImage(st.flat, 0, 0, w, h);
      const png = await new Promise((ok) => c.toBlob(ok, "image/png"));
      const go = async () => {
        const r = await win.fetch("/api/imageedit/depth", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: png });
        if (r.status === 409) { const j = await r.json().catch(() => ({})); return { need: j.need || "look_depth", error: j.error }; }
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "the depth model did not answer");
        const bmp = await (win.createImageBitmap ? win.createImageBitmap(await r.blob()) : null);
        const t = doc.createElement("canvas"); t.width = w; t.height = h; const g = ctx(t); g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0, w, h);
        return { D: decodeDepth(g.getImageData(0, 0, w, h).data, w, h), w, h };
      };
      const res = await (win.H3Busy && win.H3Busy.task ? win.H3Busy.task("✨ Finding the shape of the picture (depth)", go) : go());
      if (res && res.need) {
        if (again || !win.H3NeedInstall) throw new Error(res.error || "the depth model is not installed");
        const ok = await win.H3NeedInstall.ensure(res.need, "✨ Relight - the shape of the picture, so the light falls on it as it would");
        if (!ok) return null;
        return fetchDepth(true);
      }
      return res;
    }
    async function setDepth(mode) {
      if (!st) return false;
      if (mode !== "ai") { st.opts.depth = "quick"; store.set("depth", "quick"); compute(); syncDlg(); return true; }
      if (!st.ai) {
        say("✨ Relight: finding the shape of the picture…");
        let got = null;
        try { got = await fetchDepth(false); } catch (e) { say("✨ Relight: " + e.message + " - ⚡ Quick instead"); }
        if (!st) return false;
        if (!got) { st.opts.depth = "quick"; syncDlg(); compute(); return false; }
        st.ai = got;
      }
      st.opts.depth = "ai"; store.set("depth", "ai"); compute(); syncDlg();
      say("✨ Relight: the AI depth is in - click the picture to put a light, drag its ring to move it");
      return true;
    }
    async function open(opts) {
      if (!S.w) return say("open a picture first"), null;
      close();
      st = { flat: E.flatten(), opts: Object.assign({}, DEFAULTS, store.get("opts", {}), opts || {}), lights: [], sel: 0, quick: {}, ai: null, preview: null };
      st.lights.push(Object.assign({ x: 0.25, y: 0.3 }, LIGHT, store.get("light", {})));
      const want = st.opts.depth;
      st.opts.depth = "quick";
      dialog(); compute(); arm(true);
      if (want === "ai" && await depthInstalled()) await setDepth("ai");        // picked before and here: straight in
      return st;
    }
    function apply() {
      if (!st) return null;
      const { gw, gh } = grid(1024), Dg = depthOn(gw, gh), N = normals(Dg, gw, gh, st.opts.shape), map = lightMap(Dg, N, gw, gh, st.lights, st.opts);
      const src = ctx(st.flat).getImageData(0, 0, S.w, S.h), px = relightPixels(src.data, S.w, S.h, map, gw, gh);
      const L = E.makeLayer("Relight", S.w, S.h), g = ctx(L.canvas), id = g.createImageData(S.w, S.h); id.data.set(px); g.putImageData(id, 0, 0);
      store.set("opts", st.opts); if (st.lights[0]) store.set("light", { color: st.lights[0].color, intensity: st.lights[0].intensity, height: st.lights[0].height, reach: st.lights[0].reach });
      const n = st.lights.length, how = st.opts.depth === "ai" ? "AI depth" : "quick shape";
      E.structOp("✨ relight", () => { S.layers = D.insert(S.layers, L, null, false); S.active = S.layers.indexOf(L); });
      close();
      if (E.refresh) E.refresh(); if (E.renderLayersPanel) E.renderLayersPanel();
      say(`✨ relit with ${n} light${n === 1 ? "" : "s"} (${how}) - a new "Relight" layer on top; the layers below are as they were`);
      return L;
    }
    /* clicking the picture: on a ring = drag it; elsewhere = a new light there (4 at most - then the picked one moves) */
    let pick = null, drag = null;
    function arm(on) {
      const stage = E.stage || doc.getElementById("ieStage");
      if (pick) { win.removeEventListener("pointerdown", pick, true); win.removeEventListener("pointermove", moveH, true); win.removeEventListener("pointerup", upH, true); pick = null; }
      if (!on || !stage) return;
      const posOf = (ev) => { const r = stage.getBoundingClientRect(); return [(ev.clientX - r.left - S.panX) / S.zoom, (ev.clientY - r.top - S.panY) / S.zoom]; };
      pick = (ev) => {
        if (!st || ev.button !== 0 || !stage.contains(ev.target)) return;
        const [x, y] = posOf(ev); if (x < 0 || y < 0 || x > S.w || y > S.h) return;
        ev.stopPropagation(); ev.preventDefault();
        const r = 12 / (S.zoom || 1);
        let hit = st.lights.findIndex((L) => Math.hypot(L.x * S.w - x, L.y * S.h - y) <= r);
        if (hit < 0) {
          if (st.lights.length < 4) { st.lights.push(Object.assign({}, st.lights[st.sel] || LIGHT, { x: x / S.w, y: y / S.h })); hit = st.lights.length - 1; }
          else { hit = st.sel; Object.assign(st.lights[hit], { x: x / S.w, y: y / S.h }); }
        }
        st.sel = hit; drag = { i: hit, posOf }; syncDlg(); later();
      };
      win.addEventListener("pointerdown", pick, true); win.addEventListener("pointermove", moveH, true); win.addEventListener("pointerup", upH, true);
    }
    function moveH(ev) { if (!drag || !st) return; const [x, y] = drag.posOf(ev); const L = st.lights[drag.i]; if (!L) return; L.x = clamp(x / S.w, 0, 1); L.y = clamp(y / S.h, 0, 1); ev.stopPropagation(); later(); }
    function upH() { drag = null; }
    function close() { arm(false); st = null; drag = null; const el = doc.getElementById("pcRelDlg"); if (el) el.remove(); if (E.drawOverlay) E.drawOverlay(); }
    function syncDlg() {
      const el = doc.getElementById("pcRelDlg"); if (!el || !st) return;
      const q = (id) => el.querySelector("#" + id), L = st.lights[st.sel] || st.lights[0];
      q("prDepth").value = st.opts.depth;
      q("prTabs").innerHTML = st.lights.map((x, i) => `<button type="button" class="ghost${i === st.sel ? " on" : ""}" data-li="${i}" style="${i === st.sel ? "outline:1px solid var(--tiger,#f59e2c)" : ""}"><span style="color:${x.color}">●</span> ${i + 1}</button>`).join("")
        + (st.lights.length < 4 ? `<button type="button" class="ghost" id="prAdd" title="Another light (or click the picture)">+</button>` : "");
      if (L) { q("prCol").value = L.color; q("prInt").value = L.intensity; q("prHt").value = L.height; q("prReach").value = L.reach; }
      q("prDel").disabled = st.lights.length <= 1;
      q("prTabs").querySelectorAll("[data-li]").forEach((b) => { b.onclick = () => { st.sel = +b.dataset.li; syncDlg(); if (E.drawOverlay) E.drawOverlay(); }; });
      const add = q("prAdd"); if (add) add.onclick = () => { st.lights.push(Object.assign({}, L || LIGHT, { x: 0.5, y: 0.35 })); st.sel = st.lights.length - 1; syncDlg(); later(); };
    }
    function dialog() {
      const old = doc.getElementById("pcRelDlg"); if (old) old.remove();
      const o = st.opts, el = doc.createElement("div"); el.id = "pcRelDlg";
      el.style.cssText = "position:fixed;right:24px;top:110px;z-index:9000;width:310px;background:var(--pc-panel,#2b2b2b);color:var(--pc-text,#ddd);border:1px solid var(--pc-line,#444);border-radius:6px;box-shadow:0 6px 24px rgba(0,0,0,.5);font-size:12px;padding:10px";
      const R = (id, label, min, max, v, tip) => `<label style="display:flex;justify-content:space-between;gap:6px;align-items:center" title="${tip || ""}">${label}<input type="range" id="${id}" min="${min}" max="${max}" value="${v}" style="width:140px"></label>`;
      el.innerHTML = `<b>✨ Relight</b> <span style="color:var(--pc-dim,#999)">click the picture to put a light</span>
        <div style="margin:8px 0;display:flex;flex-direction:column;gap:5px">
          <label style="display:flex;justify-content:space-between" title="Where the light falls follows the picture's shape">Shape from <select id="prDepth"><option value="ai">✨ AI depth (Depth Anything)</option><option value="quick">⚡ Quick (from the brightness)</option></select></label>
          <div style="display:flex;gap:4px;align-items:center">Lights <span id="prTabs" style="display:flex;gap:3px;flex-wrap:wrap"></span><button type="button" class="ghost" id="prDel" title="Remove this light" style="margin-left:auto">✕</button></div>
          <label style="display:flex;justify-content:space-between;align-items:center">Colour <input type="color" id="prCol" value="${LIGHT.color}"></label>
          ${R("prInt", "Brightness", 0, 200, LIGHT.intensity)}${R("prHt", "Height", 0, 100, LIGHT.height, "How far in front of the picture the light is - low = raking light, high = from the front")}${R("prReach", "Reach", 5, 150, LIGHT.reach, "How far its light goes")}
          <hr style="border:0;border-top:1px solid var(--pc-line,#444);margin:3px 0">
          ${R("prDim", "Dim its own light", 0, 100, o.dim, "Darken the picture's own light - for a night or a single-lamp look")}${R("prShine", "Shine", 0, 100, o.shine, "Highlights where the surface faces the light")}
          ${R("prShape", "Shape", 0, 100, o.shape, "How much the picture's shape bends the light")}
          <label><input type="checkbox" id="prShadows"${o.shadows ? " checked" : ""}> Cast shadows (what stands up blocks the light)</label></div>
        <div style="display:flex;gap:6px;justify-content:flex-end"><button type="button" id="prOk">Apply</button><button type="button" id="prX">Cancel</button></div>`;
      doc.body.appendChild(el);
      const q = (id) => el.querySelector("#" + id), cur = () => st.lights[st.sel];
      q("prDepth").onchange = () => { setDepth(q("prDepth").value); };
      for (const [id, k] of [["prInt", "intensity"], ["prHt", "height"], ["prReach", "reach"]]) q(id).oninput = () => { const L = cur(); if (L) { L[k] = +q(id).value; later(); } };
      q("prCol").oninput = () => { const L = cur(); if (L) { L.color = q("prCol").value; syncDlg(); later(); } };
      for (const [id, k] of [["prDim", "dim"], ["prShine", "shine"], ["prShape", "shape"]]) q(id).oninput = () => { st.opts[k] = +q(id).value; later(); };
      q("prShadows").onchange = () => { st.opts.shadows = q("prShadows").checked; later(); };
      q("prDel").onclick = () => { if (st.lights.length <= 1) return; st.lights.splice(st.sel, 1); st.sel = Math.max(0, st.sel - 1); syncDlg(); later(); };
      q("prOk").onclick = () => { if (E.heavy) E.heavy("✨ Relighting", () => apply()); else apply(); };
      q("prX").onclick = () => close();
      el.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); });
      syncDlg();
    }
    E.relight = { open, apply, close, setDepth, set: (o) => { if (st) { Object.assign(st.opts, o || {}); compute(); syncDlg(); } }, lights: () => (st ? st.lights : null),
                  setLights: (ls) => { if (st) { st.lights = ls.map((L) => Object.assign({}, LIGHT, L)); st.sel = 0; syncDlg(); compute(); } }, state: () => st, compute };
    if (E.ui && E.ui.addCmd) E.ui.addCmd("image.relight", "✨ Relight…", "", () => open(), { enabled: () => !!S.w }, ["Image", "image.upscale"]);
  }

  const api = { DEFAULTS, LIGHT, hex3, blurF, normalise, quickDepth, decodeDepth, resample, normals, lightMap, relightPixels, install };
  if (isNode) module.exports = api;
  else root.PCRelight = api;
})(typeof window !== "undefined" ? window : globalThis);
