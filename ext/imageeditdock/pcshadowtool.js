/* bitGen Studio — image editor: the INTERACTIVE DROP SHADOW TOOL (2.829.0). Tim: "make the gradient and dropshadow tool interactive
 * just like coreldraws tools (user clicks in a shape and drags the gradient or drop-shadow)" (the gradient half went in 2.821.0) +
 * "do the image-editor additions".
 *
 *   The Drop Shadow tool (in the Gradient tool's group, G): press in a layer (a shape, text, a picture, a WP layer …) and drag -
 *   the shadow follows the pointer: its offset from the press = the layer style's Drop Shadow distance + angle (pcdoc
 *   STYLE_DEFAULTS.shadow {on, color, opacity, angle, distance, size}; dx = -cos(angle) * distance, dy = sin(angle) * distance).
 *   One undo step per drag (E.liveSet -> E.commitLive). The active layer's shadow shows a line from where it was pulled to a
 *   square handle at its end - drag the handle to move it again. The options bar: Blur (size), Opacity, Colour (they change the
 *   active layer's shadow at once) and ✕ Remove. Esc lets go; nothing else is changed.
 *   2.830.0 (Tim: "add a slider to the interactive line ... do this for both gradient types and drop shadow"): a diamond on the
 *   line is the shadow's OPACITY (CorelDRAW's shadow slider) - at the far end = solid, at the start = none; drag it along the line.
 *
 *   3.93.0 (CorelDRAW-GAP Round A item 3, Tim: "lets go next"): the tool has three kinds - ◪ Drop, ◩ Inner, ▰ Block:
 *   - DROP from the middle = flat, as before. Press near an EDGE of the layer (the bottom, top, left or right band) and drag =
 *     a PERSPECTIVE shadow: the layer's silhouette lies on the ground from that edge (sheared + squashed so the edge stays
 *     where it is and the far side goes where the pointer is) - shadow.persp {on, edge, kx, ky, fade, stretch}. The bar: Fade
 *     (how much it thins out away from the edge), Stretch (its length), and for every drop shadow the FEATHER direction
 *     (Average / Inside / Outside - shadow.fdir) as well as Blur, Opacity, Colour.
 *   - INNER: the drag sets the Inner Shadow style (its distance and angle) - the same handle and line.
 *   - BLOCK: a solid shadow swept from the layer along the drag (styles.blockShadow {on, color, angle, depth}) - for signs and
 *     vinyl; no blur.
 *   pcdoc.styled draws them through this file's castShadow / blockShadow / featherShadow.
 *   3.110.0 (Tim: "finish up the corel gap please"): the drop shadow's FEATHER EDGE (shadow.fedge: linear | squared |
 *   invsquared | flat - how the blur fades: as it is, faster, slower, or a flat even band) and the block shadow ⤓ To shape:
 *   the swept shadow traced (pctrace.js) into a vector shape layer of its own under the layer (the style goes off).
 * Pure (Node: scripts/test-829.js, test-ie39300.js): geom, offset, perspMatrix, perspHandle, perspFrom, edgeAt, sweepSteps;
 *   (scripts/test-ie311000.js) edgeCurve, EDGE_TYPES.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** a drag from (x0, y0) to (x1, y1) as a shadow's {distance, angle} (the angle Photoshop-style: degrees, the light's side) */
  function geom(x0, y0, x1, y1) {
    const ox = x1 - x0, oy = y1 - y0, d = Math.hypot(ox, oy);
    let a = Math.atan2(oy, -ox) * 180 / Math.PI; if (a < 0) a += 360;
    return { distance: Math.round(d), angle: Math.round(a) % 360 };
  }
  /** 3.324.0: a start point as kept in the style - from the layer's box's top left (px, one decimal) */
  const startAt = (box, x, y) => [Math.round((x - box.x0) * 10) / 10, Math.round((y - box.y0) * 10) / 10];
  /** a shadow's offset {dx, dy} from its {distance, angle} (as pcdoc draws it) */
  function offset(sh) { const a = (sh.angle || 0) * Math.PI / 180, d = sh.distance || 0; return { dx: -Math.cos(a) * d, dy: Math.sin(a) * d }; }

  /* ---- 3.93.0: the perspective shadow - box {x0, y0, x1, y1} (what the layer draws), p {edge, kx, ky, stretch} */
  const EDGES = ["bottom", "top", "left", "right"];
  /** the canvas matrix [a, b, c, d, e, f] that lays the silhouette on the ground from its edge (that edge stays put) */
  function perspMatrix(box, p) {
    const s = (p.stretch == null ? 100 : +p.stretch) / 100, kx = (+p.kx || 0) * s, ky = (+p.ky || 0) * s;
    switch (p.edge) {
      case "top": { const t = box.y0; return [1, 0, kx, ky, -kx * t, t * (1 - ky)]; }
      case "left": { const l = box.x0; return [kx, ky, 0, 1, l * (1 - kx), -ky * l]; }
      case "right": { const r = box.x1; return [kx, -ky, 0, 1, r * (1 - kx), ky * r]; }
      default: { const b = box.y1; return [1, 0, -kx, ky, kx * b, b * (1 - ky)]; }
    }
  }
  const apply = (m, x, y) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] });
  /** the edge's middle (the anchor) and where the far side's middle lands (the handle) */
  function perspHandle(box, p) {
    const m = perspMatrix(box, p), cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    const far = { bottom: [cx, box.y0], top: [cx, box.y1], left: [box.x1, cy], right: [box.x0, cy] }[p.edge] || [cx, box.y0];
    const anc = { bottom: [cx, box.y1], top: [cx, box.y0], left: [box.x0, cy], right: [box.x1, cy] }[p.edge] || [cx, box.y1];
    const h = apply(m, far[0], far[1]);
    return { ax: anc[0], ay: anc[1], x: h.x, y: h.y };
  }
  /** kx / ky from where the far side's middle should land (the pointer) - the inverse of perspHandle (stretch taken out) */
  function perspFrom(box, edge, px, py, stretch) {
    const s = (stretch == null ? 100 : +stretch) / 100 || 1, w = Math.max(1, box.x1 - box.x0), h = Math.max(1, box.y1 - box.y0), cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    let kx, ky;
    if (edge === "top") { kx = (px - cx) / h; ky = (py - box.y0) / h; }
    else if (edge === "left") { kx = (px - box.x0) / w; ky = (py - cy) / w; }
    else if (edge === "right") { kx = (box.x1 - px) / w; ky = (py - cy) / w; }
    else { kx = (px - cx) / h; ky = (box.y1 - py) / h; }
    return { kx: kx / s, ky: ky / s };
  }
  /** which edge band a press is in (null = the middle): within a fifth of the side, at most 40 px, at least `min` px */
  function edgeAt(box, x, y, min) {
    const w = box.x1 - box.x0, h = box.y1 - box.y0; if (w <= 0 || h <= 0) return null;
    if (x < box.x0 - min || x > box.x1 + min || y < box.y0 - min || y > box.y1 + min) return null;
    const bh = clamp(h / 5, min || 0, 40), bw = clamp(w / 5, min || 0, 40);
    const d = { bottom: Math.abs(y - box.y1), top: Math.abs(y - box.y0), left: Math.abs(x - box.x0), right: Math.abs(x - box.x1) };
    const band = { bottom: bh, top: bh, left: bw, right: bw };
    let best = null; for (const e of EDGES) if (d[e] <= band[e] && (!best || d[e] < d[best])) best = e;
    return best;
  }
  /** the block shadow's sweep: offsets to draw the silhouette at so 0..depth is covered with as few draws as possible
   *  (doubling: each pass draws what is there again, shifted by the length covered so far) */
  function sweepSteps(depth) { const n = Math.max(0, Math.round(depth)), out = []; let have = 1; while (have <= n) { const step = Math.min(have, n + 1 - have); out.push(step); have += step; } return out; }

  /** 3.110.0: the feather edge - a blurred alpha (0..1) remapped: linear (as it is), squared (fades faster - a tighter
   *  shadow), invsquared (fades slower - a wider glow), flat (an even band: solid inside, gone past the middle of the blur) */
  const EDGE_TYPES = [["linear", "Linear"], ["squared", "Squared"], ["invsquared", "Inverse squared"], ["flat", "Flat"]];
  function edgeCurve(a, type) {
    const x = clamp(a, 0, 1);
    if (type === "squared") return x * x;
    if (type === "invsquared") return 1 - (1 - x) * (1 - x);
    if (type === "flat") return clamp((x - 0.42) / 0.16, 0, 1);
    return x;
  }
  /* ---- drawing (pcdoc.styled calls these; env.newCanvas) */
  function silBox(c, W, H) {
    const d = c.getContext("2d").getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x0, y0, x1: Math.min(W, x1 + 2), y1: Math.min(H, y1 + 2) };
  }
  /** a drop shadow (flat or in perspective, its feather direction and fade) as a canvas at full strength - the caller draws it
   *  at the shadow's opacity. sil = the layer's silhouette in the shadow's colour */
  function castShadow(env, sil, s1, W, H) {
    const t = env.newCanvas(W, H), g = t.getContext("2d"), blur = s1.size > 0 ? `blur(${(s1.size / 2).toFixed(1)}px)` : "none";
    const P = s1.persp && s1.persp.on ? s1.persp : null, box = P ? silBox(sil, W, H) : null;
    const place = (gg) => { if (P && box) { const m = perspMatrix(box, P); gg.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); } else { const o = offset(s1); gg.setTransform(1, 0, 0, 1, o.dx, o.dy); } };
    g.save(); place(g); g.filter = blur; g.drawImage(sil, 0, 0); g.restore();
    const fd = s1.fdir || "average";
    if (fd !== "average" && s1.size > 0) {
      const hard = env.newCanvas(W, H), hg = hard.getContext("2d"); hg.save(); place(hg); hg.drawImage(sil, 0, 0); hg.restore();
      if (fd === "inside") { g.globalCompositeOperation = "destination-in"; g.drawImage(hard, 0, 0); g.globalCompositeOperation = "source-over"; }
      else if (fd === "outside") g.drawImage(hard, 0, 0);
    }
    if (s1.fedge && s1.fedge !== "linear" && s1.size > 0) {   // 3.110.0: the feather edge's curve on the blurred alpha
      const id = g.getImageData(0, 0, W, H), d = id.data, T = new Uint8Array(256);
      for (let i = 0; i < 256; i++) T[i] = Math.round(edgeCurve(i / 255, s1.fedge) * 255);
      for (let i = 3; i < d.length; i += 4) d[i] = T[d[i]];
      g.putImageData(id, 0, 0);
    }
    if (P && box && (+P.fade || 0) > 0) {                 // fade: thins out from the edge to the far side
      const h = perspHandle(box, P), G = g.createLinearGradient(h.ax, h.ay, h.x, h.y);
      G.addColorStop(0, "rgba(0,0,0,1)"); G.addColorStop(1, `rgba(0,0,0,${(1 - clamp(+P.fade, 0, 100) / 100).toFixed(3)})`);
      g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
    }
    return t;
  }
  /** the block shadow: the silhouette swept along its angle for `depth` px, solid */
  function blockShadow(env, sil, bs, W, H) {
    const a = (bs.angle || 0) * Math.PI / 180, ux = -Math.cos(a), uy = Math.sin(a);
    let c = env.newCanvas(W, H); c.getContext("2d").drawImage(sil, 0, 0);
    for (const k of sweepSteps(bs.depth || 0)) { const n = env.newCanvas(W, H), ng = n.getContext("2d"); ng.drawImage(c, 0, 0); ng.drawImage(c, ux * k, uy * k); c = n; }
    return c;
  }

  function install(E) {
    const S = E.S, D = root.PCDoc, win = root;
    if (!E.tools || !D) return;
    const store = { get: (k, d) => { try { const v = win.localStorage.getItem("pc.ds." + k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { win.localStorage.setItem("pc.ds." + k, String(v)); } catch (e) { /* fine */ } } };
    const opt = { size: +store.get("size", 10), opacity: +store.get("opacity", 75), color: store.get("color", "#000000"), kind: store.get("kind", "drop"), fdir: store.get("fdir", "average"), fedge: store.get("fedge", "linear"), fade: +store.get("fade", 50), stretch: +store.get("stretch", 100), bcolor: store.get("bcolor", "#333333") };
    if (!["drop", "inner", "block"].includes(opt.kind)) opt.kind = "drop";
    const KEY = { drop: "shadow", inner: "innerShadow", block: "blockShadow" };
    const anchors = new WeakMap();                        // where each layer's shadow was pulled from (the handle's line starts there)
    let drag = null;
    const say = (t) => (E.say ? E.say(t) : E.ui && E.ui.status ? E.ui.status(t) : null);
    const L = () => E.layer();
    const styleOf = (Ly, kind) => { const s = Ly && Ly.styles && Ly.styles[KEY[kind || opt.kind]]; return s && s.on ? s : null; };
    const shadowOf = (Ly) => styleOf(Ly, "drop");
    function boxOf(Ly) {
      if (Ly.doc) return { x0: Ly.doc.x, y0: Ly.doc.y, x1: Ly.doc.x + Ly.doc.w, y1: Ly.doc.y + Ly.doc.h };
      const c = Ly.canvas; if (!c) return { x0: 0, y0: 0, x1: S.w, y1: S.h };
      try {                                               // what the layer draws (a coarse look, every 2nd pixel)
        const b = silBox(c, c.width, c.height); if (b) return b;
      } catch (e) { /* fine */ }
      return { x0: 0, y0: 0, x1: S.w, y1: S.h };
    }
    function centre(Ly) { const b = boxOf(Ly); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; }
    // 3.324.0: the start kept in the style (sh.at = [dx, dy] from the layer's box) - it moves with the layer and is saved with it
    const anchorOf = (Ly, sh) => { if (sh && Array.isArray(sh.at) && sh.at.length === 2) { const b = boxOf(Ly); return { x: b.x0 + +sh.at[0], y: b.y0 + +sh.at[1] }; } return anchors.get(Ly) || centre(Ly); };
    /** the active kind's line: anchor -> handle (+ the opacity diamond for a drop / inner shadow) */
    function handleOf(Ly, kind) {
      const k = kind || opt.kind, sh = styleOf(Ly, k); if (!sh) return null;
      if (k === "drop" && sh.persp && sh.persp.on) { const h = perspHandle(boxOf(Ly), sh.persp), op = sh.opacity == null ? 0.75 : sh.opacity; return Object.assign(h, { op, persp: sh.persp.edge, sx: h.ax + (h.x - h.ax) * op, sy: h.ay + (h.y - h.ay) * op }); }
      const a = anchorOf(Ly, sh), o = k === "block" ? offset({ angle: sh.angle, distance: sh.depth }) : offset(sh), op = k === "block" ? 1 : sh.opacity == null ? 0.75 : sh.opacity;
      return { ax: a.x, ay: a.y, x: a.x + o.dx, y: a.y + o.dy, op, sx: a.x + o.dx * op, sy: a.y + o.dy * op, block: k === "block" };
    }
    /** 2.830.0: how far along the anchor -> handle line a point lies (0..1) = the opacity the slider gives */
    function along(h, x, y) { const dx = h.x - h.ax, dy = h.y - h.ay, L2 = dx * dx + dy * dy || 1; return Math.max(0, Math.min(1, ((x - h.ax) * dx + (y - h.ay) * dy) / L2)); }
    const near = (x, y, h) => h && Math.hypot(x - h.x, y - h.y) <= 9 / (S.zoom || 1);
    function put(Ly, d, x1, y1) {
      const kind = d.kind, k = KEY[kind];
      E.liveSet(Ly, (x) => {
        const st = x.styles = Object.assign({}, x.styles || {});
        if (kind === "block") { const gm = geom(d.x0, d.y0, x1, y1); st.blockShadow = Object.assign({ color: opt.bcolor }, st.blockShadow || {}, { on: true, angle: gm.angle, depth: gm.distance }, d.at ? { at: d.at } : {}); return; }
        const old = st[k] || D.STYLE_DEFAULTS[k];
        const base = Object.assign({}, D.STYLE_DEFAULTS[k], old, { on: true, size: opt.size, opacity: opt.opacity / 100, color: opt.color });
        if (kind === "drop" && d.edge) {
          const pp = old && old.persp && old.persp.on && old.persp.edge === d.edge ? old.persp : { fade: opt.fade, stretch: opt.stretch };
          const f = perspFrom(d.box, d.edge, x1, y1, pp.stretch);
          st[k] = Object.assign(base, { fdir: opt.fdir, persp: { on: true, edge: d.edge, kx: +f.kx.toFixed(4), ky: +f.ky.toFixed(4), fade: pp.fade == null ? opt.fade : pp.fade, stretch: pp.stretch == null ? 100 : pp.stretch } });
        } else {
          const gm = geom(d.x0, d.y0, x1, y1);
          st[k] = Object.assign(base, { angle: gm.angle, distance: gm.distance }, kind === "drop" ? { fdir: opt.fdir, persp: Object.assign({}, base.persp || {}, { on: false }) } : {}, d.at ? { at: d.at } : {});
        }
      });
    }
    /** 3.110.0: the block shadow as a vector shape layer of its own (traced from the swept silhouette), under the layer */
    function blockToShape(Ly) {
      const bs = Ly && Ly.styles && Ly.styles.blockShadow, TR = root.PCTrace, Q = root.PCPath;
      if (!bs || !bs.on || !TR || !Q || !Ly.canvas) return E.say("⤓ To shape: pick a layer with a block shadow");
      const W = S.w, H = S.h, env = { newCanvas: (w, h) => { const c = E.doc.createElement("canvas"); c.width = w; c.height = h; return c; } };
      const sil = env.newCanvas(W, H), sg = sil.getContext("2d"); sg.drawImage(Ly.canvas, 0, 0);
      const c = blockShadow(env, sil, bs, W, H), k = Math.min(1, 1400 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
      const t = env.newCanvas(w, h), tg = t.getContext("2d"); tg.drawImage(c, 0, 0, w, h);
      const d = tg.getImageData(0, 0, w, h).data, rgba = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) { const v = d[i * 4 + 3] >= 128 ? 0 : 255; rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v; rgba[i * 4 + 3] = 255; }
      const res = TR.traceColour(rgba, w, h, { mode: "outline", eps: 0.6, minArea: 4 });
      if (!res.length) return E.say("⤓ To shape: the block shadow is empty");
      const up = 1 / k, N = E.makeLayer(Ly.name + " block shadow", W, H, "shape");
      N.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: { subs: res[0].rings.map((r) => { const s = Q.fromPolygon(r.pts.map(([x, y]) => [x * up, y * up]), true, 0.5, 40); s.op = "add"; return s; }) }, fill: bs.color || "#333333", fillOn: true, strokeOn: false });
      Q.syncShape(N.shape); D.rasterize(N);
      E.structOp("block shadow to shape", () => {
        N.parent = Ly.parent == null ? null : Ly.parent; S.layers.splice(S.layers.indexOf(Ly), 0, N);   // under the layer, in its group
        Ly.styles = Object.assign({}, Ly.styles); Ly.styles.blockShadow = Object.assign({}, bs, { on: false }); D.rasterize(Ly);
        S.active = S.layers.indexOf(N);
      });
      E.renderLayersPanel && E.renderLayersPanel(); E.renderOptions();
      E.say(`block shadow → “${N.name}”: a vector shape under the layer (${N.shape.path.subs.length} outline(s)) - edit its nodes, recolour it, cut it`);
      return N;
    }
    function setOpt(label, patch) {                       // the options bar changes the active layer's shadow at once
      const Ly = L(), k = KEY[opt.kind]; if (!styleOf(Ly)) return;
      E.setLayer(Ly, label, (x) => {
        x.styles = Object.assign({}, x.styles);
        if (opt.kind === "block") { x.styles.blockShadow = Object.assign({}, x.styles.blockShadow, { color: opt.bcolor }); return; }
        const s = Object.assign({}, x.styles[k], { size: opt.size, opacity: opt.opacity / 100, color: opt.color });
        if (opt.kind === "drop") { s.fdir = opt.fdir; s.fedge = opt.fedge; if (s.persp && s.persp.on) s.persp = Object.assign({}, s.persp, { fade: opt.fade, stretch: opt.stretch }); }
        x.styles[k] = Object.assign(s, patch || {});
      });
    }
    const rng = (id, label, v, min, max, title, unit) => `<label title="${title}">${label} <input type="range" id="${id}" min="${min}" max="${max}" value="${v}" style="width:80px"> <span id="${id}V">${v}${unit || ""}</span></label>`;
    E.tools.dropshadow = {
      id: "dropshadow", name: "Drop Shadow", cursor: "crosshair",
      options() {
        const sh = styleOf(L()), kind = opt.kind;
        if (sh && kind !== "block") { opt.size = sh.size || 0; opt.opacity = Math.round((sh.opacity == null ? 0.75 : sh.opacity) * 100); opt.color = sh.color || "#000000"; if (kind === "drop") { opt.fdir = sh.fdir || "average"; if (sh.persp && sh.persp.on) { opt.fade = sh.persp.fade == null ? 50 : sh.persp.fade; opt.stretch = sh.persp.stretch == null ? 100 : sh.persp.stretch; } } }
        if (sh && kind === "block") opt.bcolor = sh.color || "#333333";
        const persp = kind === "drop" && sh && sh.persp && sh.persp.on;
        let h = [["drop", "◪", "Drop shadow - drag from the middle = flat; from an edge (the bottom, top, left or right band) = in perspective, lying on the ground"], ["inner", "◩", "Inner shadow - drag inside the layer"], ["block", "▰", "Block shadow - a solid shadow swept along the drag"]]
          .map(([k, g, t]) => `<button class="ghost kxsm${kind === k ? " on" : ""}" type="button" data-dsk="${k}" title="${t}">${g}</button>`).join("") + `<span class="sep"></span>`;
        if (!sh) h += `<span style="color:var(--pc-dim)">${kind === "block" ? "Press in a layer and drag - the block shadow follows" : kind === "inner" ? "Press in a layer and drag - the inner shadow moves the other way" : "Press in a layer and drag where its shadow falls (from an edge: in perspective)"}</span><span class="sep"></span>`;
        if (kind === "block") h += `<label title="The block shadow's colour">Colour <input type="color" id="pdsBColor" value="${opt.bcolor}"></label>` + (sh ? `<span id="pdsNow" style="color:var(--pc-dim)">${Math.round(sh.depth || 0)} px at ${Math.round(sh.angle || 0)}°</span><button class="ghost" type="button" id="pdsBShape" title="The block shadow becomes a vector shape layer of its own, under this layer (to cut as vinyl, recolour, edit its nodes)">⤓ To shape</button>` : "");
        else {
          h += rng("pdsSize", "Blur", opt.size, 0, 100, "How soft the shadow is (px)") + rng("pdsOp", "Opacity", opt.opacity, 0, 100, "How dark the shadow is", "%")
            + `<label title="The shadow's colour">Colour <input type="color" id="pdsColor" value="${opt.color}"></label>`;
          if (kind === "drop") h += `<label title="Feather direction: Average = soft both ways; Inside = soft only inward (the shadow's edge stays); Outside = a hard core, soft outward">Feather <select id="pdsFd">${[["average", "Average"], ["inside", "Inside"], ["outside", "Outside"]].map(([v, n]) => `<option value="${v}"${opt.fdir === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
          if (kind === "drop") h += `<label title="Feather edge: how the blur fades - Linear as it is, Squared faster (tighter), Inverse squared slower (a wider glow), Flat an even band">Edge <select id="pdsFe">${EDGE_TYPES.map(([v, n]) => `<option value="${v}"${(sh && sh.fedge || opt.fedge) === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
          if (persp) h += rng("pdsFade", "Fade", opt.fade, 0, 100, "How much the shadow thins out away from its edge (%)", "%") + rng("pdsStr", "Stretch", opt.stretch, 10, 300, "The shadow's length (%)", "%");
          if (sh && !persp) h += `<span id="pdsNow" style="color:var(--pc-dim)">${Math.round(sh.distance || 0)} px at ${Math.round(sh.angle || 0)}°</span>`;
          if (persp) h += `<span id="pdsNow" style="color:var(--pc-dim)">in perspective from the ${sh.persp.edge}</span>`;
        }
        if (sh) h += `<button class="ghost" type="button" id="pdsOff" title="Take the ${kind === "block" ? "block" : kind === "inner" ? "inner" : "drop"} shadow off this layer">✕ Remove</button>`;
        return h;
      },
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id);
        o.querySelectorAll("[data-dsk]").forEach((b) => { b.onclick = () => { opt.kind = b.dataset.dsk; store.set("kind", opt.kind); E.renderOptions(); E.drawOverlay(); }; });
        const live = (id, k, label, unit) => { const r = q(id); if (!r) return; r.oninput = () => { opt[k] = +r.value; q(id + "V").textContent = r.value + (unit || ""); }; r.onchange = () => { store.set(k, opt[k]); setOpt(label); }; };
        live("pdsSize", "size", "shadow blur"); live("pdsOp", "opacity", "shadow opacity", "%"); live("pdsFade", "fade", "shadow fade", "%"); live("pdsStr", "stretch", "shadow stretch", "%");
        if (q("pdsColor")) q("pdsColor").onchange = (e) => { opt.color = e.target.value; store.set("color", opt.color); setOpt("shadow colour"); };
        if (q("pdsBColor")) q("pdsBColor").onchange = (e) => { opt.bcolor = e.target.value; store.set("bcolor", opt.bcolor); setOpt("block shadow colour"); };
        if (q("pdsFd")) q("pdsFd").onchange = (e) => { opt.fdir = e.target.value; store.set("fdir", opt.fdir); setOpt("shadow feather"); };
        if (q("pdsFe")) q("pdsFe").onchange = (e) => { opt.fedge = e.target.value; store.set("fedge", opt.fedge); setOpt("shadow feather edge"); };
        if (q("pdsBShape")) q("pdsBShape").onclick = () => blockToShape(L());
        if (q("pdsOff")) q("pdsOff").onclick = () => { const Ly = L(), k = KEY[opt.kind]; E.setLayer(Ly, `remove ${opt.kind === "drop" ? "drop" : opt.kind} shadow`, (x) => { x.styles = Object.assign({}, x.styles); x.styles[k] = Object.assign({}, x.styles[k], { on: false }); }); E.renderOptions(); E.drawOverlay(); };
      },
      down(e, fx, fy) {
        const cur = L(), h = handleOf(cur);
        if (h && !h.block && Math.hypot(fx - h.sx, fy - h.sy) <= 9 / (S.zoom || 1) && Math.hypot(fx - h.sx, fy - h.sy) < Math.hypot(fx - h.x, fy - h.y)) { drag = { Ly: cur, slider: true, h, kind: opt.kind }; return; }   // 2.830.0: the opacity slider
        // 3.324.0 (Tim: "allow user to move the start point of ... the dropshadow tool"): the START square - drag it to another point of the
        // layer; the shadow's end stays where it is, so the shadow is aimed again from there (distance + angle)
        if (h && !h.persp && Math.hypot(fx - h.ax, fy - h.ay) <= 8 / (S.zoom || 1) && Math.hypot(fx - h.ax, fy - h.ay) < Math.hypot(fx - h.x, fy - h.y)) { drag = { Ly: cur, kind: opt.kind, start: true, end: { x: h.x, y: h.y }, box: boxOf(cur), x0: fx, y0: fy }; return; }
        if (near(fx, fy, h)) {
          if (h.persp) { drag = { Ly: cur, kind: "drop", edge: h.persp, box: boxOf(cur), handle: true }; return; }
          drag = { Ly: cur, x0: h.ax, y0: h.ay, handle: true, kind: opt.kind }; return;
        }
        const i = E.layerAt(Math.round(fx), Math.round(fy));
        const Ly = i >= 0 ? S.layers[i] : cur;
        // 3.93.0: an edge band of the active / pressed layer = a perspective shadow (just outside the edge counts too)
        const box = Ly && Ly.type !== "group" && Ly.type !== "adjust" ? boxOf(Ly) : null, edge = opt.kind === "drop" && box ? edgeAt(box, fx, fy, 6 / (S.zoom || 1)) : null;
        if (i < 0 && !edge) { say("press in a layer (a shape, text, a picture …) and drag where its shadow should fall"); return false; }
        if (Ly.locked || Ly.type === "adjust" || Ly.type === "group") { say("that layer cannot have a shadow"); return false; }
        const ix = S.layers.indexOf(Ly); if (S.active !== ix) E.setActive(ix);
        drag = { Ly, x0: fx, y0: fy, kind: opt.kind, edge, box, at: box ? startAt(box, fx, fy) : null };   // 3.324.0: + where it was pressed, kept
      },
      move(e, fx, fy) {
        if (!drag) return;
        if (drag.slider) { const op = Math.round(along(drag.h, fx, fy) * 100) / 100, k = KEY[drag.kind]; drag.moved = true; opt.opacity = Math.round(op * 100); E.liveSet(drag.Ly, (x) => { x.styles = Object.assign({}, x.styles); x.styles[k] = Object.assign({}, x.styles[k], { opacity: op }); }); E.drawOverlay(); return; }
        if (!drag.moved && !drag.handle && Math.hypot(fx - drag.x0, fy - drag.y0) < 2) return;
        if (drag.start) { drag.moved = true; drag.last = [fx, fy]; put(drag.Ly, { kind: drag.kind, x0: fx, y0: fy, at: startAt(drag.box, fx, fy) }, drag.end.x, drag.end.y); anchors.set(drag.Ly, { x: fx, y: fy }); E.drawOverlay(); return; }   // 3.324.0
        drag.moved = true;
        put(drag.Ly, drag, fx, fy);
        if (!drag.handle && !drag.edge) anchors.set(drag.Ly, { x: drag.x0, y: drag.y0 });
        E.drawOverlay();
      },
      up(e, fx, fy) {
        const d = drag; drag = null; if (!d) return;
        if (!d.moved) { E.drawOverlay(); E.renderOptions(); return; }
        if (d.start) { E.commitLive(d.kind === "block" ? "block shadow start" : "shadow start"); E.renderOptions(); E.drawOverlay(); const s0 = styleOf(d.Ly, d.kind); say("the shadow now starts there: " + Math.round(d.kind === "block" ? s0.depth : s0.distance) + " px at " + s0.angle + "° - drag the white square or the end again, Ctrl+Z takes it back"); return; }   // 3.324.0
        if (d.slider) { E.commitLive("shadow opacity"); store.set("opacity", opt.opacity); E.renderOptions(); E.drawOverlay(); say(`shadow opacity ${opt.opacity} % - the diamond on the line, Ctrl+Z takes it back`); return; }
        put(d.Ly, d, fx, fy);
        E.commitLive(d.kind === "block" ? "block shadow" : d.kind === "inner" ? "inner shadow" : d.edge ? "perspective shadow" : "drop shadow");
        E.renderOptions(); E.drawOverlay();
        const s = styleOf(d.Ly, d.kind);
        if (d.kind === "block") say(`block shadow: ${Math.round(s.depth)} px at ${s.angle}° - drag its handle to change it, Ctrl+Z takes it back`);
        else if (d.edge) say(`perspective shadow from the ${d.edge} edge - drag its handle; Fade and Stretch are on the bar; Ctrl+Z takes it back`);
        else say(`${d.kind === "inner" ? "inner" : "drop"} shadow: ${s.distance} px at ${s.angle}° - drag its square handle to move it, Ctrl+Z takes it back`);
      },
      key(ev) { if (ev.key === "Escape" && drag) { drag = null; E.cancelLive(); E.drawOverlay(); return true; } return false; },
      leave() { if (drag) { drag = null; E.cancelLive(); } },
    };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== "dropshadow") return;
      const Ly = L(), h = handleOf(Ly); if (!h) return;
      g.save();
      if (h.persp) {                                      // the edge it lies from
        const b = boxOf(Ly), seg = { bottom: [b.x0, b.y1, b.x1, b.y1], top: [b.x0, b.y0, b.x1, b.y0], left: [b.x0, b.y0, b.x0, b.y1], right: [b.x1, b.y0, b.x1, b.y1] }[h.persp];
        g.strokeStyle = "#f59e2c"; g.lineWidth = 2 * px; g.beginPath(); g.moveTo(seg[0], seg[1]); g.lineTo(seg[2], seg[3]); g.stroke();
      }
      g.strokeStyle = "#2680eb"; g.lineWidth = px; g.setLineDash([4 * px, 3 * px]);
      g.beginPath(); g.moveTo(h.ax, h.ay); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#ffffff"; g.fillRect(h.ax - 3 * px, h.ay - 3 * px, 6 * px, 6 * px); g.strokeRect(h.ax - 3 * px, h.ay - 3 * px, 6 * px, 6 * px);
      g.fillStyle = h.block ? "#555" : "#2680eb"; g.fillRect(h.x - 5 * px, h.y - 5 * px, 10 * px, 10 * px); g.strokeStyle = "#ffffff"; g.strokeRect(h.x - 5 * px, h.y - 5 * px, 10 * px, 10 * px);
      if (!h.block) { const r = 5 * px; g.beginPath(); g.moveTo(h.sx, h.sy - r); g.lineTo(h.sx + r, h.sy); g.lineTo(h.sx, h.sy + r); g.lineTo(h.sx - r, h.sy); g.closePath(); g.fillStyle = "#ffd166"; g.fill(); g.strokeStyle = "#1a1a1a"; g.stroke();   // 2.830.0: the opacity slider
        if (drag && drag.slider) { g.font = `${11 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "#fff"; g.fillStyle = "#000"; const t = Math.round(h.op * 100) + "%"; g.strokeText(t, h.sx + 8 * px, h.sy - 6 * px); g.fillText(t, h.sx + 8 * px, h.sy - 6 * px); } }
      g.restore();
    });
    E.shadowTool = { geom, offset, handleOf, anchors, along, boxOf, kind: () => opt.kind, setKind: (k) => { opt.kind = k; E.renderOptions(); E.drawOverlay(); } };
  }
  const PCShadowTool = { install, geom, offset, startAt, EDGES, perspMatrix, perspHandle, perspFrom, edgeAt, sweepSteps, castShadow, blockShadow, EDGE_TYPES, edgeCurve };
  if (typeof module !== "undefined" && module.exports) module.exports = PCShadowTool;
  if (root && root.document) root.PCShadowTool = PCShadowTool;
})(typeof window !== "undefined" ? window : globalThis);
