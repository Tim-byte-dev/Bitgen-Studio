/* pctrace.js — IMAGE TRACING: A PICTURE INTO VECTOR SHAPES (3.106.0), window.PCTrace.
 *
 * Tim (verbatim): "then do image tracinig (we could use controlnet lineart if the user has it installed)" -
 * docs/CORELDRAW-GAP.md Round D item 1.
 *
 *   LAYER ▸ TRACE PICTURE…  the picked picture layer (or the whole visible picture) as vector shapes, in a new group:
 *     COLOUR      the picture's colours merged to N (2 - 32, k-means), each colour one filled shape (its holes kept),
 *                 biggest at the back - logos, flat art, posters
 *     OUTLINE     black and white (a threshold): the dark parts as one filled shape - signs, stencils, scans
 *     CENTRELINE  line art as single strokes down the middle of each line (its width from the drawing) - drawings, plans,
 *                 handwriting; ✎ "ControlNet line art first" (when ComfyUI is running) turns a photo into line art first
 *     Smoothing (curve fitting: corners kept below the corner angle), Detail (the smallest speck kept), ⊘ Leave out the
 *     white background, ☐ Hide the picture after. The busy pill while it works; one undo step.
 * Pure (Node: scripts/test-ie310600.js): kmeans, labelsOf, fieldOf, ringArea, orient, traceColour, traceCentre.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const LZN = isNode ? require("./pclaser.js") : null;
  const LZf = () => LZN || root.PCLaser;   // looked up when used: pclaser.js loads after this file in the editor
  const hex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  /** a seeded random (the same trace every time) */
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  /** k colours for the opaque pixels (k-means++ on a sample, 10 rounds) -> [[r, g, b] …] */
  function kmeans(rgba, k, seed) {
    const R = rng(seed || 7), sample = [];
    const n = rgba.length / 4, step = Math.max(1, Math.floor(n / 20000));
    for (let i = 0; i < n; i += step) if (rgba[i * 4 + 3] > 127) sample.push([rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]]);
    if (!sample.length) return [];
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    const C = [sample[Math.floor(R() * sample.length)].slice()];
    while (C.length < k) {
      const ds = sample.map((p) => Math.min(...C.map((c) => d2(p, c)))), tot = ds.reduce((a, b) => a + b, 0);
      if (!tot) break;
      let r = R() * tot, i = 0; while (i < ds.length - 1 && (r -= ds[i]) > 0) i++; C.push(sample[i].slice());
    }
    for (let it = 0; it < 10; it++) {
      const acc = C.map(() => [0, 0, 0, 0]);
      for (const p of sample) { let bi = 0, bd = Infinity; for (let j = 0; j < C.length; j++) { const d = d2(p, C[j]); if (d < bd) { bd = d; bi = j; } } const a = acc[bi]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }
      acc.forEach((a, j) => { if (a[3]) C[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    }
    return C.map((c) => c.map(Math.round));
  }
  /** each pixel's nearest colour (255 = see-through) */
  function labelsOf(rgba, w, h, pal) {
    const out = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (rgba[i * 4 + 3] < 128) { out[i] = 255; continue; }
      let bi = 0, bd = Infinity; for (let j = 0; j < pal.length; j++) { const c = pal[j], d = (rgba[i * 4] - c[0]) ** 2 + (rgba[i * 4 + 1] - c[1]) ** 2 + (rgba[i * 4 + 2] - c[2]) ** 2; if (d < bd) { bd = d; bi = j; } }
      out[i] = bi;
    }
    return out;
  }
  /** a 0..1 field of one label (grown by `grow` px so neighbouring colours overlap - no hairline gaps), box-blurred by `blur` */
  function fieldOf(labels, w, h, idx, grow, blur) {
    let f = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) f[i] = labels[i] === idx ? 1 : 0;
    for (let g = 0; g < (grow || 0); g++) { const o = new Float32Array(f); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (f[y * w + x]) continue; if ((x > 0 && f[y * w + x - 1]) || (x < w - 1 && f[y * w + x + 1]) || (y > 0 && f[(y - 1) * w + x]) || (y < h - 1 && f[(y + 1) * w + x])) o[y * w + x] = 1; } f = o; }
    for (let b = 0; b < (blur || 0); b++) { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; s += f[yy * w + xx]; c++; } o[y * w + x] = s / c; } f = o; }
    return f;
  }
  const ringArea = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  /** rings turned so the filled ones go one way and the holes the other (non-zero fill = holes stay holes): a ring inside
   *  an odd number of the others is a hole */
  function orient(rings) {
    return rings.map((r, i) => {
      let depth = 0; for (let j = 0; j < rings.length; j++) if (j !== i && LZf().inside(r[0], rings[j])) depth++;
      const hole = depth % 2 === 1, a = ringArea(r);
      return { pts: (hole ? a > 0 : a < 0) ? r.slice().reverse() : r, hole };
    });
  }
  /** colour (or outline: k = 2 on a threshold) trace -> [{color, area, rings: [{pts, hole}]}] (the biggest first) */
  function traceColour(rgba, w, h, o) {
    const opt = o || {}, k = Math.max(2, Math.min(32, opt.colors || 8)), eps = opt.eps == null ? 1 : opt.eps, minA = opt.minArea == null ? 4 : opt.minArea;
    let pal, labels;
    if (opt.mode === "outline") {
      const t = opt.threshold == null ? 128 : opt.threshold; pal = [[0, 0, 0], [255, 255, 255]]; labels = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) labels[i] = rgba[i * 4 + 3] < 128 ? 255 : (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2] < t ? 0 : 1);
    } else { pal = kmeans(rgba, k, opt.seed); labels = labelsOf(rgba, w, h, pal); }
    const out = [];
    pal.forEach((c, idx) => {
      if (opt.mode === "outline" && idx === 1) return;                                  // outline: only the dark
      if (opt.dropWhite && c[0] > 235 && c[1] > 235 && c[2] > 235) return;              // the white background left out
      let count = 0; for (let i = 0; i < w * h; i++) if (labels[i] === idx) count++;
      if (!count) return;
      const f = fieldOf(labels, w, h, idx, opt.mode === "outline" ? 0 : 1, opt.blur == null ? 1 : opt.blur);
      const rings = LZf().isolines(f, w, h, 0.5).filter((r) => r.closed).map((r) => LZf().rdp(r.pts.slice(0, -1), eps)).filter((r) => r.length >= 3 && Math.abs(ringArea(r)) >= minA);
      if (rings.length) out.push({ color: hex(c), area: count, rings: orient(rings) });
    });
    return out.sort((a, b) => b.area - a.area);
  }
  /** centreline trace: dark (or line-art) pixels -> single strokes {paths: [{pts, closed}], width (px)} */
  function traceCentre(rgba, w, h, o) {
    const opt = o || {}, t = opt.threshold == null ? 128 : opt.threshold, mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) mask[i] = rgba[i * 4 + 3] >= 128 && 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2] < t ? 1 : 0;
    const dist = LZf().distance(mask, w, h), sk = LZf().thin(mask, w, h), ds = [];
    for (let i = 0; i < w * h; i++) if (sk[i]) ds.push(dist[i]);
    ds.sort((a, b) => a - b);
    const width = Math.max(1, (ds.length ? ds[Math.floor(ds.length / 4)] : 1) * 2 - 1);   // the thinner lines' width (a filled patch in the picture doesn't widen every stroke)
    const paths = LZf().skeletonPaths(sk, w, h, opt.minLen == null ? 4 : opt.minLen).map((p) => ({ pts: LZf().rdp(p.pts, opt.eps == null ? 0.8 : opt.eps), closed: !!p.closed })).filter((p) => p.pts.length >= 2);
    return { paths, width };
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const { S, D, doc, win, say, store } = E, Q = root.PCPath;
    if (!E.ui || !E.ui.addCmd || !doc || !Q) return;
    async function lineArtOf(canvas) {
      const api = E.api; if (!api || !api.preprocess) throw new Error("ComfyUI is not connected");
      const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png")), url = await api.preprocess(blob, "lineart", say);
      if (!url) throw new Error("the line-art preprocessor gave nothing back (is ComfyUI running, with the ControlNet preprocessors?)");
      const im = new root.Image(); im.src = url; await im.decode();
      const c = doc.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { const v = 255 - Math.max(d.data[i], d.data[i + 1], d.data[i + 2]); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }   // white lines on black -> dark lines on white
      g.putImageData(d, 0, 0); return c;
    }
    /** trace the picked picture (or the visible picture): o = {mode colour | outline | centre, colors, smooth 0..100, detail, dropWhite, lineart, hide} */
    async function trace(o) {
      if (!S.w) return say("open a picture first");
      const L0 = E.layer(), fromLayer = L0 && (L0.type === "pixel" || L0.type === "smart") && L0.canvas;
      let src = fromLayer ? L0.canvas : E.flatten();
      const run = async () => {
        if (o.lineart) { try { src = await lineArtOf(src); E.trace.lastError = ""; } catch (e) { E.trace.lastError = e.message; say("✎ line art: " + e.message + " - tracing the picture as it is"); } }
        const k = Math.min(1, 700 / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
        const c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(src, 0, 0, w, h);
        const rgba = g.getImageData(0, 0, w, h).data, sm = Math.max(0, Math.min(100, o.smooth == null ? 50 : +o.smooth)), up = 1 / k;
        const eps = 0.4 + sm / 100 * 1.6, corner = 30 + sm * 0.9, scale = (p) => p.map(([x, y]) => [x * up, y * up]);
        const layers = [];
        if (o.mode === "centre") {
          const r = traceCentre(rgba, w, h, { eps, minLen: 2 + Math.round((o.detail || 2) * 2) });
          if (!r.paths.length) return [];
          const L = E.makeLayer("Centreline", S.w, S.h, "shape");
          L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: r.paths.map((p) => { const s = Q.fromPolygon(scale(p.pts), p.closed, 0.5, corner); s.op = "add"; return s; }) }, fillOn: false, strokeOn: true, stroke: "#000000", strokeW: Math.round(r.width * up * 10) / 10 });
          Q.syncShape(L.shape); D.rasterize(L); layers.push(L);
        } else {
          const res = traceColour(rgba, w, h, { mode: o.mode, colors: o.colors, eps, minArea: Math.max(1, (o.detail || 2) ** 2), dropWhite: !!o.dropWhite, blur: sm > 30 ? 1 : 0 });
          for (const part of res) {
            const L = E.makeLayer((o.mode === "outline" ? "Outline " : "Colour ") + part.color, S.w, S.h, "shape");
            L.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: part.rings.map((r) => { const s = Q.fromPolygon(scale(r.pts), true, 0.5, corner); s.op = "add"; return s; }) }, fill: part.color, fillOn: true, strokeOn: false });
            Q.syncShape(L.shape); D.rasterize(L); layers.push(L);
          }
        }
        return layers;
      };
      const B = win.H3Busy, layers = await (B && B.heavy ? B.heavy("Tracing the picture", run) : run());
      if (!layers || !layers.length) return say("nothing to trace there (an empty picture, or everything left out)"), null;
      let G;
      E.structOp("trace picture", () => {
        const at = fromLayer ? S.layers.indexOf(L0) + 1 : S.layers.length;
        S.layers.splice(at, 0, ...layers.slice().reverse());   // the biggest colour at the back
        G = E.makeLayer("Traced " + (fromLayer ? L0.name : "picture"), S.w, S.h, "group"); S.layers = D.group(S.layers, layers.map((x) => x.id), G);
        if (o.hide && fromLayer) L0.visible = false;
        S.active = S.layers.indexOf(G);
      });
      E.renderLayersPanel && E.renderLayersPanel();
      const nodes = layers.reduce((t, L) => t + L.shape.path.subs.reduce((a, s) => a + s.pts.length, 0), 0);
      say(`traced: ${layers.length} shape layer(s), ${nodes} nodes - edit them like any vector (the Shape tool, fills, outlines)`);
      return G;
    }
    function dialog() {
      if (!S.w) return say("open a picture first");
      const old = doc.getElementById("pcTraceDlg"); if (old) old.remove();
      const v = Object.assign({ mode: "colour", colors: 8, smooth: 50, detail: 2, dropWhite: true, lineart: false, hide: true }, store.get("trace", {}));
      const d = doc.createElement("div"); d.id = "pcTraceDlg"; d.className = "pcdlg";
      d.style.cssText = "position:fixed;left:50%;top:20%;transform:translateX(-50%);z-index:9000;background:var(--pc-panel,#222);color:var(--pc-text,#eee);border:1px solid var(--pc-line,#444);border-radius:6px;padding:12px 14px;min-width:340px;font-size:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)";
      const L0 = E.layer(), src = L0 && (L0.type === "pixel" || L0.type === "smart") ? `the layer “${L0.name}”` : "the visible picture";
      d.innerHTML = `<div style="font-weight:600;margin-bottom:8px">Trace picture - ${src.replace(/[<>&"]/g, "")}</div>
        <div class="kxrow"><span style="width:76px">Trace as</span><select id="trMode"><option value="colour">Colour - filled shapes</option><option value="outline">Outline - black &amp; white</option><option value="centre">Centreline - line art strokes</option></select></div>
        <div class="kxrow" id="trColRow"><span style="width:76px">Colours</span><input type="number" id="trColors" min="2" max="32" value="${v.colors}" style="width:56px"></div>
        <div class="kxrow"><span style="width:76px">Smoothing</span><input type="range" id="trSmooth" min="0" max="100" value="${v.smooth}" style="flex:1"></div>
        <div class="kxrow"><span style="width:76px" title="The smallest speck kept (px)">Detail</span><input type="range" id="trDetail" min="1" max="10" value="${v.detail}" style="flex:1" title="Left = every speck, right = only the bigger parts"></div>
        <label class="kxrow" id="trWhiteRow"><input type="checkbox" id="trWhite"${v.dropWhite ? " checked" : ""}> Leave out the white background</label>
        <label class="kxrow" title="ComfyUI's ControlNet line-art preprocessor turns a photo into clean line art first (when ComfyUI is running)"><input type="checkbox" id="trLineart"${v.lineart ? " checked" : ""}> ✎ ControlNet line art first</label>
        <label class="kxrow"><input type="checkbox" id="trHide"${v.hide ? " checked" : ""}> Hide the picture layer after</label>
        <div class="kxrow" style="justify-content:flex-end;gap:6px"><button class="ghost" id="trCancel">Cancel</button><button id="trGo">Trace</button></div>`;
      doc.body.appendChild(d);
      const $ = (id) => doc.getElementById(id);
      $("trMode").value = v.mode; $("trColors").addEventListener("keydown", (e) => e.stopPropagation());
      const show = () => { const m = $("trMode").value; $("trColRow").style.display = m === "colour" ? "" : "none"; $("trWhiteRow").style.display = m === "colour" ? "" : "none"; };
      $("trMode").onchange = show; show();
      $("trCancel").onclick = () => d.remove();
      $("trGo").onclick = async () => {
        const o = { mode: $("trMode").value, colors: Math.max(2, Math.min(32, +$("trColors").value || 8)), smooth: +$("trSmooth").value, detail: +$("trDetail").value, dropWhite: $("trWhite").checked, lineart: $("trLineart").checked, hide: $("trHide").checked };
        store.set("trace", o); d.remove(); await trace(o);
      };
      return d;
    }
    E.ui.addCmd("layer.trace", "Trace Picture…", "", dialog, { enabled: () => !!S.w });
    const M = E.ui.MENUS.find(([x]) => x === "Layer"); if (M) M[1].push("layer.trace");
    E.trace = { trace, dialog };
  }

  const api = { kmeans, labelsOf, fieldOf, ringArea, orient, traceColour, traceCentre, install };
  if (isNode) module.exports = api;
  if (root && root.document) root.PCTrace = api;
})(typeof window !== "undefined" ? window : globalThis);
