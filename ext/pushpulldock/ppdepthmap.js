/* bitGen Studio — ext/pushpulldock/ppdepthmap.js (3.242.0): 🗺 A DEPTH MAP ON A SOLID'S FACES (Blender's Displace), window.PPDepth.
 *
 * Tim (verbatim): "can we add a depth map to a face in sketcher and mold the face or faces to the depth map like blender does?"
 * His answers: the map from a picture file, ✨ AI depth from a photo, a 🖼 canvas, painted in the image editor; detail both (picked
 * per face); edges both; several faces both - "context menu choose (remember context menu choices)". The plan with its releases:
 * claude/PROPOSAL-DEPTHMAP.md - this is D1.
 *   Right-click a 🧊 solid's face ▸ 🗺 Depth map… (the picked faces when it is one of them) -> the `displace` step's panel:
 *     📁 Picture… (a grey heightmap: white up, black down) · ✨ From a photo… (Depth Anything V2 on this computer -
 *     /api/imageedit/depth, the install box when it is missing) · 🖼 a canvas of the model (its picture as the map) - the map kept
 *     with the step (grey, ≤ 256 px), its thumbnail shown; Strength (a minus sinks), Midlevel (0.5 = grey is no change), Invert,
 *     Smooth (px), Points (4 … 48 across), Edge fade %; Several faces: One map across / Each face its own; Edges: Stay put / Move
 *     too (3.290.0 D2 - the edges and corners follow the map, the faces beside it rebuilt); Detail: Smooth solid / Every pixel
 *     (3.291.0 D3 - a height per pixel, flat faces, holes too). The choices are REMEMBERED (localStorage pp.depth) for the next one.
 *   🎨 Paint… (3.291.0 D3): the map opens in the image editor as its own picture; 💾 / Ctrl+S there puts it back (paintMap /
 *   saveBack - the open panel, else the step whose map has the same key).
 *   The engine: static/body3docc.js displaceFaces (MakeFilling through the face's edges + the moved points, sewn back - a real
 *   solid: booleans, fillets, holes, print, STEP).
 * Pure (Node: scripts/test-pp324200.js): greyOf, encode, lastOf, defaultsOf. */
(function (root) {
  "use strict";
  const MAXPX = 256;
  /** RGBA pixels -> grey bytes (luminance, alpha over white) */
  function greyOf(px, w, h) { const g = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) { const a = px[i * 4 + 3] / 255, l = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]; g[i] = Math.round(l * a + 255 * (1 - a)); } return g; }
  /** grey bytes -> base64 (browser and Node) */
  function encode(g) { if (typeof Buffer !== "undefined") return Buffer.from(g).toString("base64"); let s = ""; for (let i = 0; i < g.length; i += 8192) s += String.fromCharCode.apply(null, g.subarray(i, i + 8192)); return btoa(s); }
  const KEEP = ["spread", "rim", "detail", "grid", "mid", "smooth", "fade", "invert"];
  /** the remembered choices (a stored JSON) cleaned */
  function lastOf(txt) { let o = {}; try { o = JSON.parse(txt || "{}") || {}; } catch (e) { o = {}; } const r = {}; for (const k of KEEP) if (o[k] != null) r[k] = o[k]; return r; }
  /** a new step's settings: the remembered choices over the defaults; strength = 3 % of the solid's size */
  function defaultsOf(refs, span, last) {
    return Object.assign({ refs, map: null, strength: String(Math.round(Math.max(0.1, (+span || 100) * 0.03) * 100) / 100), mid: 0.5, invert: false, smooth: 1, grid: 20, fade: 0.08, spread: "one", rim: "fixed", detail: "smooth" }, last || {});
  }
  const pure = { greyOf, encode, lastOf, defaultsOf, KEEP, MAXPX };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }

  const doc = root.document;
  const store = { get: () => { try { return root.localStorage.getItem("pp.depth"); } catch (e) { return null; } }, set: (o) => { try { root.localStorage.setItem("pp.depth", JSON.stringify(o)); } catch (e) { /* fine */ } } };
  const say = (t) => { if (root.PPSolid && root.PPSolid.say) root.PPSolid.say(t); else if (typeof root.logLine === "function") root.logLine("[sketcher] " + t); };
  function remember(d) { const o = lastOf(store.get()); for (const k of KEEP) if (d[k] != null) o[k] = d[k]; store.set(o); }
  /** right-click ▸ 🗺 Depth map… */
  function start(so, refs, span) {
    if (!root.PPSolid || !so) return;
    root.PPSolid.startPick(so.id, "displace", defaultsOf(refs, span, lastOf(store.get())));
  }
  /** a picture (an <img> / canvas / bitmap) -> the map {w, h, g, name, src} (≤ 256 px, grey) */
  function mapFrom(img, name, src) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, MAXPX / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    return { w, h, g: encode(greyOf(g.getImageData(0, 0, w, h).data, w, h)), name: String(name || "map").slice(0, 120), src };
  }
  const loadImg = (url) => new Promise((ok, bad) => { const i = new root.Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("the picture could not be read")); i.src = url; });
  const pickFile = () => new Promise((ok) => { const i = doc.createElement("input"); i.type = "file"; i.accept = "image/*"; i.onchange = () => ok(i.files && i.files[0] || null); i.click(); });
  /** ✨ Depth Anything V2 on this computer: nearer = whiter */
  async function aiDepth(file) {
    const r = await root.fetch("/api/imageedit/depth", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: file });
    if (r.status === 409) {
      const j = await r.json().catch(() => ({}));
      if (root.H3NeedInstall && await root.H3NeedInstall.ensure(j.need || "look_depth", "the shape of the photo for the 🗺 depth map")) return aiDepth(file);
      throw new Error(j.error || "the depth model is not installed");
    }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "the depth model did not answer");
    const bmp = await root.createImageBitmap(await r.blob()), W = bmp.width, H = bmp.height, k = Math.min(1, MAXPX / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
    const c = doc.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, W, H).data, out = new Uint8Array(w * h);           // 16 bits over R / G -> 8-bit grey, resampled
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sx = Math.min(W - 1, Math.floor(x / k)), sy = Math.min(H - 1, Math.floor(y / k)), i = (sy * W + sx) * 4; out[y * w + x] = Math.round((px[i] * 256 + px[i + 1]) / 65535 * 255); }
    return { w, h, g: encode(out) };
  }
  function thumb(m) {
    const c = doc.createElement("canvas"); c.width = m.w; c.height = m.h; c.style.cssText = "width:96px;height:auto;max-height:96px;border:1px solid var(--line,#444);background:#000;image-rendering:auto";
    const g = c.getContext("2d"), id = g.createImageData(m.w, m.h), bin = atob(m.g);
    for (let i = 0; i < m.w * m.h; i++) { const v = bin.charCodeAt(i); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0); return c;
  }
  /* ---- 3.291.0 D3: 🎨 PAINT THE MAP IN THE IMAGE EDITOR. The map (or a midlevel-grey one) opens there as its own picture; the
     document remembers where it came from (S.depthBack {sid, key} - a per-document key in pcdocs.js) and 💾 / Ctrl+S puts it back
     (E.depthSave, first in imageedit.js saveToImages): into the open 🗺 panel, else into the step whose map has that key (featSet -
     rebuilt, one undo step). The key goes with the map (body3d keeps map.key). */
  const newKey = () => "dm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function showDock(id, btn) {
    const el = doc.getElementById(id); if (!el) return false;
    try { if (el.classList.contains("dockgone") && typeof root.toggleDockGone === "function") root.toggleDockGone(id, btn); if (el.classList.contains("collapsed") && typeof root.toggleCollapse === "function") root.toggleCollapse(id); } catch (e) { /* fine */ }
    return true;
  }
  function editor() {
    if (!showDock("imageeditdock", "tIE")) throw new Error("the image editor is not installed (its extension)");
    if (typeof root.mountImageEditor === "function") try { root.mountImageEditor(); } catch (e) { /* fine */ }
    const E = root.imageEditorInstance && root.imageEditorInstance.E; if (!E) throw new Error("the image editor did not start");
    return E;
  }
  /** a map's picture (grey) as a canvas */
  function canvasOf(m) {
    const c = doc.createElement("canvas"); c.width = m.w; c.height = m.h; const g = c.getContext("2d"), id = g.createImageData(m.w, m.h), bin = atob(m.g);
    for (let i = 0; i < m.w * m.h; i++) { const v = bin.charCodeAt(i); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0); return c;
  }
  /** a flat grey map (nothing painted yet: the midlevel grey = no change) */
  function greyMap(w, h, v) { const g = new Uint8Array(w * h).fill(Math.max(0, Math.min(255, Math.round(v)))); return { w, h, g: encode(g), name: "🎨 painted", src: "paint" }; }
  /** 🎨 Paint…: the step's map in the image editor (set = the panel's set, so the map keeps its key in the step) */
  function paintMap(d, so, set) {
    const s = root.PPSolid && root.PPSolid.sess(); if (!s) throw new Error("open the 🗺 Depth map panel first");
    const key = (d.map && d.map.key) || newKey();
    const m = d.map && d.map.g ? Object.assign({}, d.map, { key }) : Object.assign(greyMap(MAXPX, MAXPX, 255 * (Number.isFinite(+d.mid) ? +d.mid : 0.5)), { key });
    if (!d.map || d.map.key !== key) set("map", m);
    const E = editor(), name = "🗺 depth map · " + ((so && so.name) || "solid");
    E.openImage(canvasOf(m), name);
    E.S.depthBack = { sid: s.sid, key, name };
    if (!E.depthSave) E.depthSave = () => saveBack(E);
    say("🎨 the depth map is open in the image editor - paint it (white up, black down; the Midlevel grey stays); 💾 / Ctrl+S puts it back on the solid");
    return key;
  }
  /** the image editor's 💾 on a depth-map picture: back into the open panel, else into its step */
  async function saveBack(E) {
    const t = E.S.depthBack; if (!t || !E.S.w) return null;
    if (E.endText) E.endText();
    const m = Object.assign(mapFrom(E.flatten(), "🎨 " + (E.S.name || "painted").replace(/^🗺 depth map · /, ""), "paint"), { key: t.key });
    const P = root.PPSolid, s = P && P.sess();
    if (s && s.type === "displace" && s.sid === t.sid && s.d.map && s.d.map.key === t.key) { P.setField("map", m); say("🎨 the painted map is in the 🗺 panel - ✓ to keep it"); return t.name; }
    const M = root.H3PushPull && root.H3PushPull.state && root.H3PushPull.state.M;
    for (const so of (M && M.solids) || []) {
      const f = ((so.body && so.body.features) || []).find((x) => x.type === "displace" && x.map && x.map.key === t.key);
      if (!f) continue;
      const ok = await P.featSet(so.id, f.id, { map: m }, "🗺 depth map painted");
      say(ok ? "🎨 the painted map is on " + so.name + " (one step - ↶ takes it back)" : "🎨 the painted map did not fit - see the 🗺 step's warning");
      return ok ? t.name : null;
    }
    say("🎨 the 🗺 step this map belongs to is gone (undone or deleted) - load the picture again from 📁 Picture…");
    return null;
  }
  /** the step's panel (ppsolid's paintSess asks every helper file) */
  function fields(T, f) {
    if (T !== "displace") return false;
    const { d, b, row, lenIn, selIn, M } = f, set = (k, v, again) => { f.set(k, v); if (KEEP.includes(k)) remember(Object.assign({}, d, { [k]: v })); if (again) f.paint(); };
    const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    const n = (d.refs || []).length;
    b.appendChild(el("div", "sw", "🗺 " + n + " face" + (n === 1 ? "" : "s") + " - white goes up, black down (a minus Strength the other way)"));
    const src = el("div", "sr"); src.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;align-items:center";
    const btn = (t, title, fn) => { const x = el("button", "ghost", t); x.type = "button"; x.title = title; x.onclick = async () => { try { x.disabled = true; const m = await fn(); if (m) { set("map", m, true); say("🗺 the depth map: " + m.name + " (" + m.w + " × " + m.h + ")"); } } catch (e) { say("🗺 " + e.message); } finally { x.disabled = false; } }; src.appendChild(x); return x; };
    btn("📁 Picture…", "A grey heightmap picture - white up, black down", async () => { const file = await pickFile(); if (!file) return null; const url = URL.createObjectURL(file); try { return mapFrom(await loadImg(url), file.name, "file"); } finally { URL.revokeObjectURL(url); } });
    btn("✨ From a photo…", "Any photo - Depth Anything V2 on this computer finds its shape (nearer = higher)", async () => { const file = await pickFile(); if (!file) return null; say("✨ finding the shape of " + file.name + "…"); const m = await aiDepth(file); return Object.assign(m, { name: "✨ " + file.name, src: "ai" }); });
    const cvs = (M && M.canvases) || [];
    if (cvs.length) {
      const s = el("select"); s.title = "A 🖼 canvas of the model - its picture as the map"; s.innerHTML = '<option value="">🖼 A canvas…</option>' + cvs.map((c) => `<option value="${c.id}">${String(c.name).replace(/[<&"]/g, "")}</option>`).join("");
      s.onchange = async () => { const c = cvs.find((x) => String(x.id) === s.value); s.value = ""; if (!c) return; try { set("map", mapFrom(await loadImg(c.src), "🖼 " + c.name, "canvas"), true); } catch (e) { say("🗺 " + e.message); } };
      src.appendChild(s);
    }
    const paintB = el("button", "ghost", "🎨 Paint…"); paintB.type = "button"; paintB.title = "Paint the map in the image editor (white up, black down) - 💾 / Ctrl+S there puts it back on the solid"; src.appendChild(paintB);
    paintB.onclick = () => { try { paintMap(d, f.so, (k, v) => set(k, v, true)); } catch (e) { say("🎨 " + e.message); } };
    b.appendChild(src);
    if (d.map && d.map.g) { const r = el("div", "sr"); r.style.cssText = "display:flex;gap:6px;align-items:center"; r.appendChild(thumb(d.map)); r.appendChild(el("span", "", (d.map.name || "map") + " · " + d.map.w + " × " + d.map.h)); b.appendChild(r); }
    else b.appendChild(el("div", "sw", "⬆ load a depth map first"));
    lenIn("Strength", "strength", "how far white goes up (a minus = down) - grey at the Midlevel stays");
    const num = (label, k, min, max, step, title, scale) => { const i = el("input"); i.type = "number"; i.min = String(min); i.max = String(max); i.step = String(step); i.value = String(Math.round((+d[k]) * (scale || 1) * 1000) / 1000); i.dataset.k = k; i.onchange = () => { let v = parseFloat(i.value); if (!Number.isFinite(v)) { i.value = String((+d[k]) * (scale || 1)); return; } v = Math.max(min, Math.min(max, v)); set(k, v / (scale || 1)); }; return row(label, i, title); };
    num("Midlevel", "mid", 0, 1, 0.05, "the grey that stays where it is (0.5 = middle grey; 0 = black stays)");
    const inv = el("input"); inv.type = "checkbox"; inv.checked = !!d.invert; inv.onchange = () => set("invert", inv.checked); row("Invert", inv, "black up, white down");
    num("Smooth (px)", "smooth", 0, 40, 1, "blurs the map first - softer shapes, a calmer surface");
    const gridIn = num("Points across", "grid", 4, 48, 1, d.detail === "pixel" ? "not used with Every pixel (one height per pixel of the map)" : "how many depth points across the face - more = finer, slower (it stays a solid)");
    if (d.detail === "pixel" && gridIn) gridIn.disabled = true;
    const fadeRow = num("Edge fade %", "fade", 0, 50, 1, d.rim === "move" ? "not used while the edges move with the map" : "the band along the face's edges where the map eases to nothing, so the edges stay", 100);
    if (d.rim === "move" && fadeRow) fadeRow.disabled = true;   // row() hands back the input
    // the choices below are REMEMBERED for the next depth map (Tim: "remember context menu choices") - set() keeps them
    const pick = (label, k, opts, title) => { const x = el("select"); x.dataset.k = k; opts.forEach(([v, t]) => { const o = el("option", "", t); o.value = v; x.appendChild(o); }); x.value = d[k]; x.onchange = () => set(k, x.value, true); return row(label, x, title); };
    if (n > 1) pick("Several faces", "spread", [["one", "One map across them"], ["each", "Each face its own"]], "one picture flowing over all the faces, or the whole picture on each");
    pick("Edges", "rim", [["fixed", "Stay put"], ["move", "Move too"]], "Stay put: the face's edges hold and the map eases out along them (the faces beside it untouched). Move too: the edges and corners follow the map as well and the faces beside it are rebuilt to meet them (flat faces)");
    if (d.rim === "move") b.appendChild(el("div", "sw", "↕ the edges follow the map - the faces beside it stretch to meet them"));
    pick("Detail", "detail", [["smooth", "Smooth solid"], ["pixel", "Every pixel"]], "Smooth solid: a smooth surface through the Points across. Every pixel: one height for each pixel of the map (up to 128 across a face) - all its detail, faces with holes too (flat faces). Both stay a solid for booleans, fillets and printing; every pixel is heavier");
    if (d.detail === "pixel") b.appendChild(el("div", "sw", "▦ every pixel of the map" + (d.map && d.map.w ? " (" + d.map.w + " × " + d.map.h + ")" : "") + ", up to 128 across a face - flat faces; heavier, still a solid"));
    return true;
  }
  root.PPDepth = Object.assign({ start, fields, mapFrom, aiDepth, remember, last: () => lastOf(store.get()), paintMap, saveBack, canvasOf }, pure);
})(typeof window !== "undefined" ? window : globalThis);
