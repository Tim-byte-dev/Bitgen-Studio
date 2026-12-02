/* pcenvelope.js — ENVELOPE AND DISTORT (3.98.0), window.PCEnvelope.
 *
 * Tim (verbatim): "good stuff, go next" - docs/CORELDRAW-GAP.md Round B item 2 (Envelope + Distort).
 *
 *   ENVELOPE TOOL (the Gradient group, G): on a shape or a TEXT layer - a box of nodes round it: drag a corner (□), the
 *     middle of a side (◇ - that side bends as one arc) or a handle (•) and the object bends to the envelope. The text
 *     stays text (type into it, change its font - the envelope follows). The bar: the presets (Arch, Arch down, Bulge,
 *     Pinch, Flag, Perspective, Slant), Free / Straight sides, ⤓ Apply (a shape: the envelope baked into its outline - a
 *     vector path again), ✕ Remove. It is the layer's live warp grid (pclivewarp.js: holder.mesh, one 4 x 4 patch) - the
 *     inner points follow the sides (a Coons patch), so the middle bends with them.
 *   DISTORT TOOL (the Gradient group): on a vector shape / line - ⇔ Push / pull (drag right = the sides bulge out and the
 *     nodes go in, left = the other way), ⩘ Zipper (drag away = the zigzag's size; Frequency, Smooth, Random on the bar),
 *     ꩜ Twister (drag round the middle = turns). It stays live while it is the last thing done to the shape (Amount etc.
 *     on the bar, ⊙ Centre, ✕ Clear = the outline as it was); the result is an ordinary vector path.
 *     shape.distort = {kind, amount, freq, smooth, random, cx, cy, src (the path before), out (a hash of the path after)}
 * Pure (Node: scripts/test-ie39800.js): flatP, coons, preset, edgeMid, moveCorner, moveMid, mapPath, pushPull, zipper,
 *   twister, distortPath, hashOf.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const Q = isNode ? require("./pcpath.js") : root.PCPath;
  const X = isNode ? require("./pcmesh.js") : root.PCMesh;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const cl = (o) => JSON.parse(JSON.stringify(o));

  /* ================================ envelope - pure ================================ */
  // the 4 x 4 patch (row-major): corners TL 0, TR 3, BR 15, BL 12; sides top 0-1-2-3, right 3-7-11-15, bottom 12-13-14-15, left 0-4-8-12
  const SIDES = { top: [0, 1, 2, 3], right: [3, 7, 11, 15], bottom: [12, 13, 14, 15], left: [0, 4, 8, 12] };
  const CORNERS = { 0: [1, 4], 3: [2, 7], 15: [14, 11], 12: [13, 8] };   // a corner and its two handles
  /** the flat patch over box b */
  function flatP(b) { const o = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) o.push([b.x + b.w * x / 3, b.y + b.h * y / 3]); return o; }
  /** the inner four from the sides (a Coons patch) - the middle bends with the sides */
  function coons(P) {
    const O = P.map((p) => [p[0], p[1]]);
    for (const y of [1, 2]) for (const x of [1, 2]) {
      const u = x / 3, v = y / 3, k = y * 4 + x;
      for (const c of [0, 1]) {
        O[k][c] = (1 - v) * P[x][c] + v * P[12 + x][c] + (1 - u) * P[y * 4][c] + u * P[y * 4 + 3][c]
          - ((1 - u) * (1 - v) * P[0][c] + u * (1 - v) * P[3][c] + (1 - u) * v * P[12][c] + u * v * P[15][c]);
      }
    }
    return O;
  }
  /** the middle of a side (a cubic at t = 0.5) */
  function edgeMid(P, side) { const [a, b, c, d] = SIDES[side].map((i) => P[i]); return [(a[0] + 3 * b[0] + 3 * c[0] + d[0]) / 8, (a[1] + 3 * b[1] + 3 * c[1] + d[1]) / 8]; }
  /** the side's handles back on its straight line (1/3, 2/3) */
  function straighten(P, side) { const [a, , , d] = SIDES[side], O = P.map((p) => p.slice()); O[SIDES[side][1]] = [P[a][0] + (P[d][0] - P[a][0]) / 3, P[a][1] + (P[d][1] - P[a][1]) / 3]; O[SIDES[side][2]] = [P[a][0] + (P[d][0] - P[a][0]) * 2 / 3, P[a][1] + (P[d][1] - P[a][1]) * 2 / 3]; return O; }
  /** a corner moved by (dx, dy): its handles go with it (straight sides: they stay straight) */
  function moveCorner(P, k, dx, dy, straight) {
    let O = P.map((p) => p.slice());
    for (const i of [k].concat(CORNERS[k])) O[i] = [O[i][0] + dx, O[i][1] + dy];
    if (straight) for (const s of Object.keys(SIDES)) if (SIDES[s].includes(k)) O = straighten(O, s);
    return coons(O);
  }
  /** the middle of a side moved by (dx, dy): its two handles by 4/3 of it (the side passes through the new point) */
  function moveMid(P, side, dx, dy) { const O = P.map((p) => p.slice()); for (const i of [SIDES[side][1], SIDES[side][2]]) O[i] = [O[i][0] + dx * 4 / 3, O[i][1] + dy * 4 / 3]; return coons(O); }
  function moveHandle(P, i, dx, dy) { const O = P.map((p) => p.slice()); O[i] = [O[i][0] + dx, O[i][1] + dy]; return coons(O); }
  const PRESETS = [["arch", "◠ Arch"], ["archdown", "◡ Arch down"], ["bulge", "◯ Bulge"], ["pinch", "⧗ Pinch"], ["flag", "∿ Flag"], ["persp", "⏢ Perspective"], ["slant", "▱ Slant"]];
  /** a preset envelope over box b */
  function preset(name, b) {
    let P = flatP(b);
    const h = b.h, w = b.w, sh = (i, dx, dy) => { P[i] = [P[i][0] + dx, P[i][1] + dy]; };
    if (name === "arch" || name === "archdown") { const d = (name === "arch" ? -1 : 1) * h * 0.4; for (const i of [1, 2, 13, 14]) sh(i, 0, d); }
    else if (name === "bulge" || name === "pinch") { const s = name === "bulge" ? 1 : -1, dh = 0.3 * h * s, dw = 0.3 * w * s; sh(1, 0, -dh); sh(2, 0, -dh); sh(13, 0, dh); sh(14, 0, dh); sh(4, -dw, 0); sh(8, -dw, 0); sh(7, dw, 0); sh(11, dw, 0); }
    else if (name === "flag") for (const [i, d] of [[1, -0.3], [2, 0.3], [13, -0.3], [14, 0.3]]) sh(i, 0, d * h);
    else if (name === "persp") { sh(0, w * 0.25, 0); sh(3, -w * 0.25, 0); P = straighten(straighten(straighten(P, "top"), "left"), "right"); }
    else if (name === "slant") { for (const i of [0, 1, 2, 3]) sh(i, w * 0.25, 0); P = straighten(straighten(P, "left"), "right"); }
    return coons(P);
  }
  /** a polyline with points at most `step` apart (a straight side must bend too) */
  function dens(f, closed, step) {
    const out = [];
    for (let i = 0; i < f.length; i++) {
      out.push(f[i]); const nx = f[i + 1] || (closed ? f[0] : null); if (!nx) continue;
      const m = Math.ceil(Math.hypot(nx[0] - f[i][0], nx[1] - f[i][1]) / step);
      for (let k = 1; k < m; k++) out.push([f[i][0] + (nx[0] - f[i][0]) * k / m, f[i][1] + (nx[1] - f[i][1]) * k / m]);
    }
    return out;
  }
  /** a path mapped through the patch P (16 points) over box b - each sub flattened, mapped, back to Béziers */
  function mapPath(path, P, b) {
    if (!Q || !X || !path) return path;
    return { subs: path.subs.map((s) => {
      const pts = dens(Q.flatten(s, 0.25), s.closed, 3).map(([x, y]) => X.patchPoint ? X.patchPoint(P, (x - b.x) / Math.max(1e-9, b.w), (y - b.y) / Math.max(1e-9, b.h)) : X.latPoint(P, null, (x - b.x) / b.w, (y - b.y) / b.h));
      const o = Q.fromPolygon(pts.map(([x, y]) => [r3(x), r3(y)]), s.closed, 0.3, 40); o.op = s.op || "add"; return o;
    }) };
  }

  /* ================================ distort - pure ================================ */
  const segs = (s) => { const n = s.pts.length, out = []; for (let i = 0; i < (s.closed ? n : n - 1); i++) out.push([s.pts[i], s.pts[(i + 1) % n]]); return out; };
  /** push (amount > 0: the sides bulge out, the nodes go in) / pull (< 0) round (cx, cy); amount in % (-200 .. 200) */
  function pushPull(path, amount, cx, cy) {
    const k = clamp(+amount || 0, -200, 200) / 100;
    return { subs: path.subs.map((s) => {
      const pts = s.pts.map((a) => Object.assign({}, a)), n = pts.length;
      // straight segments get handles (1/3, 2/3) - else there is nothing to bulge
      for (let i = 0; i < (s.closed ? n : n - 1); i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if (a.ox === a.x && a.oy === a.y && b.ix === b.x && b.iy === b.y) { a.ox = a.x + (b.x - a.x) / 3; a.oy = a.y + (b.y - a.y) / 3; b.ix = a.x + (b.x - a.x) * 2 / 3; b.iy = a.y + (b.y - a.y) * 2 / 3; }
      }
      const sc = (x, y, f) => [cx + (x - cx) * f, cy + (y - cy) * f];
      return Object.assign({}, s, { pts: pts.map((a) => {
        const [x, y] = sc(a.x, a.y, 1 - k * 0.5), [ix, iy] = sc(a.ix, a.iy, 1 + k), [ox, oy] = sc(a.ox, a.oy, 1 + k);
        return Q.anchor(r3(x), r3(y), r3(ix), r3(iy), r3(ox), r3(oy), false);
      }) });
    }) };
  }
  /** a seeded random (the same zigzag every redraw) */
  const rnd = (i) => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };
  /** zipper: each segment of the outline a zigzag (or a wave: smooth) of `freq` teeth, `amount` px tall */
  function zipper(path, amount, freq, smooth, random) {
    const A = Math.max(0, +amount || 0), F = clamp(Math.round(+freq || 5), 1, 100);
    return { subs: path.subs.map((s) => {
      const out = [];
      segs(s).forEach(([a, b], si) => {
        const dense = Q.flatten({ closed: false, pts: [a, b] }, 0.2), cum = [0];
        for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
        const L = cum[cum.length - 1] || 1, n = F * (smooth ? 12 : 4);
        let j = 1;
        for (let k = 0; k < n; k++) {
          const sd = (k / n) * L; while (j < dense.length - 1 && cum[j] < sd) j++;
          const p = dense[j - 1], q = dense[j], u = (sd - cum[j - 1]) / Math.max(1e-9, cum[j] - cum[j - 1]);
          const x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / len, ny = (q[0] - p[0]) / len;
          const t = k / n, amp = A * (random ? 0.25 + 0.75 * rnd(si * 131 + Math.floor(t * F)) : 1);
          const w = smooth ? Math.sin(2 * Math.PI * F * t) : [0, 1, 0, -1][k % 4];   // F waves per segment: a sine, or a zigzag through its quarter points
          out.push([r3(x + nx * amp * w), r3(y + ny * amp * w)]);
        }
      });
      if (!s.closed) { const e = s.pts[s.pts.length - 1]; out.push([e.x, e.y]); }
      const o = Q.fromPolygon(out, s.closed, 0.15, smooth ? 70 : 15); o.op = s.op || "add"; return o;
    }) };
  }
  /** twister: the outline turned round (cx, cy) - more the further out, `amount` whole turns at the rim */
  function twister(path, amount, cx, cy) {
    const T = clamp(+amount || 0, -10, 10) * 2 * Math.PI, polys = path.subs.map((s) => {
      return dens(Q.flatten(s, 0.25), s.closed, 3);
    });
    let R = 1; for (const p of polys) for (const [x, y] of p) R = Math.max(R, Math.hypot(x - cx, y - cy));
    return { subs: path.subs.map((s, si) => {
      const o = Q.fromPolygon(polys[si].map(([x, y]) => { const r = Math.hypot(x - cx, y - cy), a = T * r / R, c = Math.cos(a), sn = Math.sin(a); return [r3(cx + (x - cx) * c - (y - cy) * sn), r3(cy + (x - cx) * sn + (y - cy) * c)]; }), s.closed, 0.25, 50);
      o.op = s.op || "add"; return o;
    }) };
  }
  const KINDS = [["pushpull", "⇔ Push / pull"], ["zipper", "⩘ Zipper"], ["twister", "꩜ Twister"]];
  function distortPath(src, d) {
    if (!src || !d) return src;
    if (d.kind === "zipper") return zipper(src, d.amount, d.freq, d.smooth, d.random);
    if (d.kind === "twister") return twister(src, d.amount, d.cx, d.cy);
    return pushPull(src, d.amount, d.cx, d.cy);
  }
  function hashOf(p) { const s = JSON.stringify(p && p.subs ? p.subs.map((q) => q.pts.map((a) => [a.x, a.y, a.ix, a.iy, a.ox, a.oy])) : p); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return String(h >>> 0); }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, say = E.say, T = E.tools, LW = root.PCLiveWarp;
    if (!T || !D || !Q || !X || !LW) return;
    const holder = (L) => LW.holder(L);
    const envOk = (L) => !!(L && (L.type === "text" || (L.type === "shape" && L.shape && !L.shape.dim && !L.vblend)) && !L.locked);
    const envOf = (L) => { const h = holder(L); return h && h.mesh && Array.isArray(h.mesh.P) && h.mesh.P.length === 16 && !(h.mesh.G && h.mesh.G.c) ? h.mesh : null; };
    const eopt = Object.assign({ straight: false }, E.store.get("envelope", {}));
    /** the envelope in canvas pixels + its box (the unwarped picture's) */
    function absOf(L) { const b = LW.base(L); if (!b) return null; const m = envOf(L); return { box: b.box, P: m ? LW.toAbs(m.P, b.box) : flatP(b.box) }; }
    function setEnv(x, P, box) { LW.set(x, P, null, box); }
    /** the overlay's envelope: the base box looked up once per change of the layer (base() may repaint) */
    const boxes = new WeakMap();
    function absCached(L) {
      const h = holder(L), key = JSON.stringify(h, (k, v) => (k === "mesh" || k === "_wbox" ? undefined : v)) + "|" + L.canvas.width;
      let c = boxes.get(L);
      if (!c || c.key !== key) { const b = LW.base(L); if (!b) return null; c = { key, box: b.box }; boxes.set(L, c); }
      const m = envOf(L); return { box: c.box, P: m ? LW.toAbs(m.P, c.box) : flatP(c.box) };
    }

    let ed = null;   // the drag: {L, box, P0, what: "corner"|"mid"|"handle", k | side, x0, y0}
    const hitEnv = (P, fx, fy, r) => {
      for (const k of [0, 3, 15, 12]) if (Math.hypot(P[k][0] - fx, P[k][1] - fy) <= r) return { what: "corner", k };
      for (const s of Object.keys(SIDES)) { const m = edgeMid(P, s); if (Math.hypot(m[0] - fx, m[1] - fy) <= r) return { what: "mid", side: s }; }
      for (const k of [1, 2, 7, 11, 14, 13, 8, 4]) if (Math.hypot(P[k][0] - fx, P[k][1] - fy) <= r) return { what: "handle", k };
      return null;
    };
    function applyPreset(L, name) {
      if (!envOk(L)) return say("Envelope: pick a shape or a text first");
      const b = LW.base(L); if (!b) return;
      E.setLayer(L, "envelope " + name, (x) => { setEnv(x, preset(name, b.box), b.box); });
      E.renderOptions(); E.drawOverlay();
    }
    /** 3.109.0: a text's envelope applied - the text becomes curves (its outlines from the font file), bent by the envelope */
    async function bakeText(L) {
      const m = envOf(L), TY = root.PCType; if (!m || !TY || !TY.outlinesOf) return say("⤓ Apply: the type engine is not loaded");
      const b = LW.base(L); if (!b) return;
      const P = LW.toAbs(m.P, b.box), cv = E.doc.createElement("canvas"); cv.width = 4; cv.height = 4;
      say("⤓ Apply: the text's outlines - reading the font file…");
      const r = await TY.outlinesOf(L.text, cv.getContext("2d"));
      if (r.err) return say("⤓ Apply: " + r.err + " - the envelope stays live on the text");
      if (!r.path || !r.path.subs.length) return say("⤓ Apply: the text has nothing to outline");
      const t = L.text; let N = null;
      E.structOp("apply envelope (text to curves)", () => {
        N = E.makeLayer(L.name, S.w, S.h, "shape");
        N.shape = Object.assign({}, D.SHAPE_DEFAULT, { kind: "path", path: mapPath(r.path, P, b.box), fill: t.color || "#000000", fillOn: true, stroke: t.color || "#000000", strokeW: 0, strokeOn: false });
        for (const k of ["opacity", "blend", "visible", "parent", "styles", "fillOpacity", "clip"]) if (L[k] !== undefined) N[k] = JSON.parse(JSON.stringify(L[k]));
        Q.syncShape(N.shape); D.rasterize(N);
        S.layers = D.insert(S.layers, N, L.id, false); S.layers = D.remove(S.layers, L.id); S.active = S.layers.indexOf(N);
      });
      E.renderLayersPanel && E.renderLayersPanel(); E.renderOptions(); E.drawOverlay();
      say(`envelope applied: “${L.name}” is curves now (${N.shape.path.subs.length} contours) - edit them with the Shape tool`);
      return N;
    }
    function bake(L) {
      if (L && L.type === "text" && envOf(L)) return bakeText(L);   // 3.109.0
      const m = envOf(L); if (!m || L.type !== "shape") return say("⤓ Apply: a shape's envelope becomes its outline (a text keeps its envelope live)");
      const b = LW.base(L); if (!b) return;
      const P = LW.toAbs(m.P, b.box);
      E.setLayer(L, "apply envelope", (x) => {
        const s = x.shape.kind === "path" ? x.shape : Q.toPathShape(x.shape);
        s.path = mapPath(s.path, P, b.box); delete s.mesh; delete s.distort; Q.syncShape(s); x.shape = s; if (LW.dirty) LW.dirty(x);
      });
      E.renderOptions(); E.drawOverlay(); say("envelope applied: the shape's outline is a vector path again");
    }
    T.envelope = {
      id: "envelope", name: "Envelope", cursor: "default",
      options() {
        const L = E.layer(), on = !!envOf(L);
        return (on ? "" : `<span style="color:var(--pc-dim)">${envOk(L) ? "Press on the layer for its envelope, or pick a preset" : "Pick a shape or a text"}</span><span class="sep"></span>`)
          + PRESETS.map(([k, n]) => `<button type="button" class="ghost" data-envp="${k}" title="${n.slice(2)}">${n}</button>`).join("")
          + `<span class="sep"></span><button type="button" class="ghost${eopt.straight ? "" : " on"}" data-envm="free" title="Every node and handle moves freely">⌇ Free</button><button type="button" class="ghost${eopt.straight ? " on" : ""}" data-envm="straight" title="Moving a corner keeps the sides straight">▱ Straight</button>`
          + (on ? `<span class="sep"></span>${L.type === "shape" ? `<button type="button" class="ghost" id="envApply" title="Bake the envelope into the shape's outline (a vector path again)">⤓ Apply</button>` : `<button type="button" class="ghost" id="envApply" title="The text becomes curves (its outlines from the font file), bent by the envelope - no longer editable as text">⤓ Apply</button>`}<button type="button" class="ghost" id="envOff" title="Take the envelope off">✕ Remove</button>` : "");
      },
      bindOptions(o) {
        o.querySelectorAll("[data-envp]").forEach((b) => { b.onclick = () => applyPreset(E.layer(), b.dataset.envp); });
        o.querySelectorAll("[data-envm]").forEach((b) => { b.onclick = () => { eopt.straight = b.dataset.envm === "straight"; E.store.set("envelope", eopt); E.renderOptions(); }; });
        const a = o.querySelector("#envApply"); if (a) a.onclick = () => bake(E.layer());
        const off = o.querySelector("#envOff"); if (off) off.onclick = () => { const L = E.layer(); E.setLayer(L, "remove envelope", (x) => { const h = holder(x); delete h.mesh; }); E.renderOptions(); E.drawOverlay(); };
      },
      down(e, fx, fy) {
        let L = E.layer(); const r = 7 / (S.zoom || 1);
        if (envOk(L)) { const h0 = holder(L); if (h0.mesh && h0.mesh.G && h0.mesh.G.c) { say("Envelope: this layer has a warp grid - Edit ▸ Transform ▸ Warp edits it (or remove it first)"); return false; } }
        let A = envOk(L) ? absOf(L) : null, hit = A && hitEnv(A.P, fx, fy, r);
        if (!hit) {
          const i = E.layerAt(Math.round(fx), Math.round(fy)), M = i >= 0 ? S.layers[i] : null;
          if (!envOk(M)) { say("Envelope: press on a shape or a text"); return false; }
          if (M !== L) { E.setActive(i); L = M; E.renderOptions(); }
          E.drawOverlay(); return false;   // its envelope shows - drag a node
        }
        ed = Object.assign({ L, box: A.box, P0: A.P, x0: fx, y0: fy, moved: false }, hit);
      },
      move(e, fx, fy) {
        if (!ed) return; const dx = fx - ed.x0, dy = fy - ed.y0; if (!ed.moved && Math.hypot(dx, dy) < 1) return; ed.moved = true;
        const P = ed.what === "corner" ? moveCorner(ed.P0, ed.k, dx, dy, eopt.straight) : ed.what === "mid" ? moveMid(ed.P0, ed.side, dx, dy) : moveHandle(ed.P0, ed.k, dx, dy);
        ed.P = P; E.liveSet(ed.L, (x) => setEnv(x, P, ed.box)); E.drawOverlay();
      },
      up() { const d = ed; ed = null; if (!d || !d.moved) return; E.commitLive("envelope"); E.renderOptions(); E.drawOverlay(); },
      key(ev) { if (ev.key === "Escape" && ed) { if (ed.moved) E.cancelLive(); ed = null; E.drawOverlay(); return true; } return false; },
      leave() { if (ed) { if (ed.moved) E.cancelLive(); ed = null; } },
    };

    /* ---- the Distort tool */
    const dopt = Object.assign({ kind: "pushpull", freq: 5, smooth: false, random: false }, E.store.get("distort", {}));
    const keepD = () => E.store.set("distort", dopt);
    const dOk = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.locked && L.shape.kind !== "line");
    const liveD = (L) => { const d = dOk(L) && L.shape.distort; return d && d.src && d.out === hashOf(L.shape.path) ? d : null; };
    const centreOf = (p) => { const b = Q.bbox(p) || { x: 0, y: 0, w: 0, h: 0 }; return [b.x + b.w / 2, b.y + b.h / 2]; };
    /** the shape's distortion set to d (from its source path) */
    function apply(x, d) { const s = x.shape.kind === "path" ? x.shape : Q.toPathShape(x.shape); s.path = distortPath(d.src, d); d.out = hashOf(s.path); s.distort = d; delete s.mesh; Q.syncShape(s); x.shape = s; }
    function begin(L) { const live = liveD(L); if (live) return cl(live); const src = L.shape.kind === "path" ? cl(L.shape.path) : Q.fromShape(L.shape); const [cx, cy] = centreOf(src); return { kind: dopt.kind, amount: 0, freq: dopt.freq, smooth: dopt.smooth, random: dopt.random, cx, cy, src }; }
    let dd = null;
    T.distort = {
      id: "distort", name: "Distort", cursor: "crosshair",
      options() {
        const L = E.layer(), d = liveD(L), k = d ? d.kind : dopt.kind;
        const amt = d ? d.amount : "";
        return (d ? "" : `<span style="color:var(--pc-dim)">Press on a vector shape and drag</span><span class="sep"></span>`)
          + KINDS.map(([id, n]) => `<button type="button" class="ghost${k === id ? " on" : ""}" data-dk="${id}" title="${n.slice(2)}">${n}</button>`).join("")
          + (d ? `<label title="${k === "pushpull" ? "% (+ push: the sides out, - pull: the sides in)" : k === "zipper" ? "The zigzag's size (px)" : "Whole turns at the rim (- = the other way)"}">Amount <input type="number" id="dsA" step="${k === "twister" ? 0.05 : 1}" value="${r3(amt)}" style="width:60px"></label>` : "")
          + (k === "zipper" ? `<label title="Teeth per segment">Frequency <input type="number" id="dsF" min="1" max="100" value="${d ? d.freq : dopt.freq}" style="width:48px"></label><button type="button" class="ghost${(d ? d.smooth : dopt.smooth) ? " on" : ""}" id="dsSm" title="Waves instead of zigzags">∿ Smooth</button><button type="button" class="ghost${(d ? d.random : dopt.random) ? " on" : ""}" id="dsRn" title="Teeth of random sizes">⁂ Random</button>` : "")
          + (d ? `<span class="sep"></span>${k !== "zipper" ? `<button type="button" class="ghost" id="dsC" title="The distortion's middle back to the shape's middle">⊙ Centre</button>` : ""}<button type="button" class="ghost" id="dsOff" title="The outline as it was before the distortion">✕ Clear</button>` : "");
      },
      bindOptions(o) {
        const L = E.layer(), d = liveD(L), q = (id) => o.querySelector("#" + id);
        o.querySelectorAll("input[type=number]").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
        const upd = (patch, label) => { if (!d) return; E.setLayer(L, label, (x) => apply(x, Object.assign(cl(x.shape.distort), patch))); E.renderOptions(); };
        o.querySelectorAll("[data-dk]").forEach((b) => { b.onclick = () => { dopt.kind = b.dataset.dk; keepD(); if (d && d.kind !== dopt.kind) upd({ kind: dopt.kind, amount: dopt.kind === "pushpull" ? 30 : dopt.kind === "zipper" ? 6 : 0.5 }, "distort kind"); else E.renderOptions(); }; });
        if (q("dsA")) q("dsA").onchange = () => upd({ amount: +q("dsA").value || 0 }, "distort amount");
        if (q("dsF")) q("dsF").onchange = () => { dopt.freq = clamp(Math.round(+q("dsF").value || 1), 1, 100); keepD(); if (d) upd({ freq: dopt.freq }, "zipper frequency"); };
        if (q("dsSm")) q("dsSm").onclick = () => { dopt.smooth = !(d ? d.smooth : dopt.smooth); keepD(); if (d) upd({ smooth: dopt.smooth }, "zipper smooth"); else E.renderOptions(); };
        if (q("dsRn")) q("dsRn").onclick = () => { dopt.random = !(d ? d.random : dopt.random); keepD(); if (d) upd({ random: dopt.random }, "zipper random"); else E.renderOptions(); };
        if (q("dsC")) q("dsC").onclick = () => { const [cx, cy] = centreOf(d.src); upd({ cx, cy }, "distort centre"); };
        if (q("dsOff")) q("dsOff").onclick = () => { E.setLayer(L, "clear distortion", (x) => { x.shape.path = cl(x.shape.distort.src); delete x.shape.distort; Q.syncShape(x.shape); }); E.renderOptions(); E.drawOverlay(); };
      },
      down(e, fx, fy) {
        const i = E.layerAt(Math.round(fx), Math.round(fy)); let L = i >= 0 ? S.layers[i] : null;
        if (!dOk(L)) { const A = E.layer(); if (dOk(A) && liveD(A)) L = A; else { say("Distort: press on a vector shape (a rectangle, an ellipse, a curve …) and drag; a text: make it a shape first"); return false; } }
        if (S.layers[S.active] !== L) E.setActive(S.layers.indexOf(L));
        const d = begin(L); if (d.kind !== dopt.kind) { d.kind = dopt.kind; d.amount = 0; }
        d.freq = dopt.freq; d.smooth = dopt.smooth; d.random = dopt.random;
        const b = Q.bbox(d.src) || { w: 100, h: 100 };
        dd = { L, d, x0: fx, y0: fy, a0: d.amount || 0, ang: Math.atan2(fy - d.cy, fx - d.cx), sweep: 0, half: Math.max(10, b.w / 2), moved: false };
      },
      move(e, fx, fy) {
        if (!dd) return; const g = dd, dx = fx - g.x0, dy = fy - g.y0; if (!g.moved && Math.hypot(dx, dy) < 2) return; g.moved = true;
        const d = g.d;
        if (d.kind === "pushpull") d.amount = clamp(r3(g.a0 + dx / g.half * 100), -200, 200);
        else if (d.kind === "zipper") d.amount = r3(Math.hypot(dx, dy) / 3);
        else { const a = Math.atan2(fy - d.cy, fx - d.cx); let da = a - g.ang; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; g.sweep += da; g.ang = a; d.amount = clamp(r3(g.a0 + g.sweep / (2 * Math.PI)), -10, 10); }
        g.x1 = fx; g.y1 = fy;
        E.liveSet(g.L, (x) => apply(x, cl(d))); E.drawOverlay();
      },
      up() { const g = dd; dd = null; if (!g || !g.moved) return; E.commitLive("distort"); E.renderOptions(); E.drawOverlay(); say(`distort ${g.d.kind}: ${r3(g.d.amount)} - Amount on the bar, ✕ Clear puts the outline back`); },
      key(ev) { if (ev.key === "Escape" && dd) { if (dd.moved) E.cancelLive(); dd = null; E.drawOverlay(); return true; } return false; },
      leave() { if (dd) { if (dd.moved) E.cancelLive(); dd = null; } },
    };

    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool === "envelope") {
        const L = E.layer(); if (!envOk(L)) return;
        const h = holder(L); if (h.mesh && h.mesh.G && h.mesh.G.c) return;
        const A = ed && ed.P ? { P: ed.P } : absCached(L);
        if (!A) return; const P = A.P;
        g.save(); g.lineWidth = 1.2 * px; g.strokeStyle = "#2680eb"; g.setLineDash([5 * px, 3 * px]);
        g.beginPath(); g.moveTo(P[0][0], P[0][1]);
        for (const s of ["top", "right"]) { const [, b, c, d] = SIDES[s]; g.bezierCurveTo(P[b][0], P[b][1], P[c][0], P[c][1], P[d][0], P[d][1]); }
        g.bezierCurveTo(P[14][0], P[14][1], P[13][0], P[13][1], P[12][0], P[12][1]); g.bezierCurveTo(P[8][0], P[8][1], P[4][0], P[4][1], P[0][0], P[0][1]);
        g.stroke(); g.setLineDash([]); g.lineWidth = px; g.strokeStyle = "rgba(38,128,235,.6)";
        for (const k of [0, 3, 15, 12]) for (const hh of CORNERS[k]) { g.beginPath(); g.moveTo(P[k][0], P[k][1]); g.lineTo(P[hh][0], P[hh][1]); g.stroke(); }
        g.fillStyle = "#2680eb";
        for (const k of [1, 2, 7, 11, 14, 13, 8, 4]) { g.beginPath(); g.arc(P[k][0], P[k][1], 3 * px, 0, 7); g.fill(); }
        g.fillStyle = "#fff"; g.strokeStyle = "#2680eb"; g.lineWidth = 1.2 * px;
        for (const k of [0, 3, 15, 12]) { g.fillRect(P[k][0] - 4 * px, P[k][1] - 4 * px, 8 * px, 8 * px); g.strokeRect(P[k][0] - 4 * px, P[k][1] - 4 * px, 8 * px, 8 * px); }
        for (const s of Object.keys(SIDES)) { const [x, y] = edgeMid(P, s), r = 4.5 * px; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke(); }
        g.restore();
      }
      if (S.tool === "distort" && dd && dd.moved) {
        g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = px; g.setLineDash([4 * px, 3 * px]);
        g.beginPath(); if (dd.d.kind === "zipper") g.moveTo(dd.x0, dd.y0); else g.moveTo(dd.d.cx, dd.d.cy); g.lineTo(dd.x1, dd.y1); g.stroke();
        g.setLineDash([]); g.beginPath(); g.arc(dd.d.cx, dd.d.cy, 4 * px, 0, 7); g.stroke(); g.restore();
      }
    });
    E.envelope = { preset: applyPreset, bake, absOf };
    E.distort = { begin, apply };
  }

  const api = { SIDES, PRESETS, KINDS, flatP, coons, edgeMid, straighten, moveCorner, moveMid, moveHandle, preset, mapPath, pushPull, zipper, twister, distortPath, hashOf, install };
  if (isNode) module.exports = api;
  if (root && root.document) root.PCEnvelope = api;
})(typeof window !== "undefined" ? window : globalThis);
