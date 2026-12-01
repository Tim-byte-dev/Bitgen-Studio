/* pcmeshfill.js — MESH FILL (3.99.0), window.PCMeshFill.
 *
 * Tim (verbatim): "next please" - docs/CORELDRAW-GAP.md Round B item 3 (Mesh fill: a grid of colour points over a shape).
 *
 *   MESH FILL TOOL (the Gradient group, G): press on a filled vector shape = a grid of nodes over it (Columns x Rows on
 *   the bar), every node its own colour, the colours flowing smoothly between them. Click a node to pick it (Shift: more,
 *   a drag across empty space: a box), then click a palette colour (or drop one on a node, or the bar's Colour) and set
 *   its Opacity; drag picked nodes to bend the colour flow. Columns / Rows on the bar re-grid it (the colours kept), ✕
 *   Remove = the plain fill again. shape.meshFill = {cols, rows, P: [[u, v]] (0..1 over the shape's box), C: ["#rrggbb"],
 *   A: [0..1]} - pcdoc.gradStyle / pcpath.drawPathShape fill with it (a pattern drawn by a small exact rasterizer: smooth
 *   Catmull-Rom colour and position between the nodes, no seams).
 * Pure (Node: scripts/test-ie39900.js): grid, boxOf, cr, at, regrid, render, hitNode.
 */
(function (root) {
  "use strict";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hexRgb = (h) => { const n = parseInt(String(h || "#000000").slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbHex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const r4 = (v) => Math.round(v * 10000) / 10000;

  /** a flat grid: (cols + 1) x (rows + 1) nodes, all one colour */
  function grid(cols, rows, colour, alpha) {
    const c = clamp(Math.round(+cols || 3), 1, 24), r = clamp(Math.round(+rows || 3), 1, 24), P = [], C = [], A = [];
    for (let j = 0; j <= r; j++) for (let i = 0; i <= c; i++) { P.push([r4(i / c), r4(j / r)]); C.push(colour || "#808080"); A.push(alpha == null ? 1 : alpha); }
    return { cols: c, rows: r, P, C, A };
  }
  /** the box a shape's fill is laid over (the same box pcdoc / pcpath give gradStyle) */
  function boxOf(s, Q) {
    if (s && s.kind === "path") { const P = Q || root.PCPath, b = P && P.bbox ? P.bbox(s.path) : null; return b || { x: 0, y: 0, w: 1, h: 1 }; }
    return { x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w) || 1, h: Math.abs(s.h) || 1 };
  }
  /** Catmull-Rom through p0..p3 at t (0..1 between p1 and p2) */
  const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  /** the mesh's values at grid coordinates (gu 0..cols, gv 0..rows): [x, y (0..1), r, g, b, a] - smooth through every node */
  function at(m, gu, gv, cache) {
    const nc = m.cols + 1, nr = m.rows + 1;
    const V = cache || vals(m);
    const i = clamp(Math.floor(gu), 0, m.cols - 1), j = clamp(Math.floor(gv), 0, m.rows - 1), tu = gu - i, tv = gv - j;
    const node = (a, b, k) => V[clamp(b, 0, nr - 1) * nc + clamp(a, 0, nc - 1)][k];
    const ext = (a, b, k) => {   // past the edge: mirrored straight on (keeps the edge rows from bulging)
      if (a < 0) return 2 * node(0, b, k) - node(1, b, k); if (a > nc - 1) return 2 * node(nc - 1, b, k) - node(nc - 2, b, k);
      if (b < 0) return 2 * node(a, 0, k) - node(a, 1, k); if (b > nr - 1) return 2 * node(a, nr - 1, k) - node(a, nr - 2, k);
      return node(a, b, k);
    };
    const out = [];
    for (let k = 0; k < 6; k++) {
      const row = (b) => cr(ext(i - 1, b, k), ext(i, b, k), ext(i + 1, b, k), ext(i + 2, b, k), tu);
      // a row past the edge: from its mirrored nodes
      const rowE = (b) => (b < 0 || b > nr - 1 ? 2 * row(b < 0 ? 0 : nr - 1) - row(b < 0 ? 1 : nr - 2) : row(b));
      out.push(cr(rowE(j - 1), rowE(j), rowE(j + 1), rowE(j + 2), tv));
    }
    return out;
  }
  const vals = (m) => m.P.map((p, n) => { const c = hexRgb(m.C[n]); return [p[0], p[1], c[0], c[1], c[2], m.A && m.A[n] != null ? m.A[n] : 1]; });
  /** the same look on another grid (the new nodes sampled from the old mesh) */
  function regrid(m, cols, rows) {
    const g = grid(cols, rows), V = vals(m);
    for (let j = 0; j <= g.rows; j++) for (let i = 0; i <= g.cols; i++) {
      const v = at(m, i / g.cols * m.cols, j / g.rows * m.rows, V), n = j * (g.cols + 1) + i;
      g.P[n] = [r4(v[0]), r4(v[1])]; g.C[n] = rgbHex(v.slice(2, 5)); g.A[n] = r4(clamp(v[5], 0, 1));
    }
    return g;
  }
  /** the fill's pixels: W x H RGBA, the box's (0..1) mapped to (0..W, 0..H) - each cell cut into small triangles, each
   *  triangle filled exactly (pixel centres, shared edges drawn by both = no seams), colours blended across it */
  function render(m, W, H, sub) {
    const out = new Uint8ClampedArray(W * H * 4), V = vals(m), S = sub || Math.max(4, Math.min(16, Math.round(48 / Math.max(m.cols, m.rows))));
    const gw = m.cols * S, gh = m.rows * S, pts = new Array((gw + 1) * (gh + 1));
    for (let b = 0; b <= gh; b++) for (let a = 0; a <= gw; a++) { const v = at(m, a / S, b / S, V); pts[b * (gw + 1) + a] = [v[0] * W, v[1] * H, clamp(v[2], 0, 255), clamp(v[3], 0, 255), clamp(v[4], 0, 255), clamp(v[5], 0, 1)]; }
    const tri = (p, q, r) => {
      const x0 = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0], q[0], r[0])));
      const y0 = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(p[1], q[1], r[1])));
      const d = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]); if (Math.abs(d) < 1e-9) return;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((q[1] - r[1]) * (px - r[0]) + (r[0] - q[0]) * (py - r[1])) / d, w1 = ((r[1] - p[1]) * (px - r[0]) + (p[0] - r[0]) * (py - r[1])) / d, w2 = 1 - w0 - w1;
        if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
        const o = (y * W + x) * 4;
        out[o] = w0 * p[2] + w1 * q[2] + w2 * r[2]; out[o + 1] = w0 * p[3] + w1 * q[3] + w2 * r[3]; out[o + 2] = w0 * p[4] + w1 * q[4] + w2 * r[4];
        out[o + 3] = 255 * (w0 * p[5] + w1 * q[5] + w2 * r[5]);
      }
    };
    for (let b = 0; b < gh; b++) for (let a = 0; a < gw; a++) {
      const k = b * (gw + 1) + a, p = pts[k], q = pts[k + 1], r = pts[k + gw + 2], s = pts[k + gw + 1];
      tri(p, q, r); tri(p, r, s);
    }
    return out;
  }
  /** the node under (x, y) (picture px) within r, or -1 */
  function hitNode(m, box, x, y, r) {
    let best = -1, bd = r;
    m.P.forEach((p, n) => { const d = Math.hypot(box.x + p[0] * box.w - x, box.y + p[1] * box.h - y); if (d <= bd) { bd = d; best = n; } });
    return best;
  }

  /* ---- the canvas style (pcdoc.gradStyle asks first) */
  const cache = new Map();
  function style(g, s, box) {
    const m = s && s.meshFill, doc = root.document;
    if (!m || !doc || !g.createPattern || !box || !(box.w > 0) || !(box.h > 0)) return null;
    const k = Math.max(1, Math.max(box.w, box.h) / 800), W = Math.max(1, Math.ceil(box.w / k)), H = Math.max(1, Math.ceil(box.h / k));
    const key = JSON.stringify([W, H, m]);
    let c = cache.get(key);
    if (!c) {
      c = doc.createElement("canvas"); c.width = W; c.height = H;
      const cg = c.getContext("2d"), id = cg.createImageData(W, H); id.data.set(render(m, W, H)); cg.putImageData(id, 0, 0);
      cache.set(key, c); if (cache.size > 24) cache.delete(cache.keys().next().value);
    }
    const p = g.createPattern(c, "no-repeat");
    if (p.setTransform && root.DOMMatrix) p.setTransform(new root.DOMMatrix().translate(box.x, box.y).scale(box.w / W, box.h / H));
    return p;
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, T = E.tools;
    if (!T || !D) return;
    const ok = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.locked && L.shape.kind !== "line" && !L.shape.line);
    const opt = Object.assign({ cols: 3, rows: 3 }, E.store.get("meshfill", {}));
    const keep = () => E.store.set("meshfill", opt);
    let sel = [], drag = null;
    const cur = () => { const L = E.layer(); return ok(L) && L.shape.meshFill ? L : null; };
    function make(L) {
      const s = L.shape, col = s.fillOn === false ? "#808080" : s.fill || "#808080";
      E.setLayer(L, "mesh fill", (x) => { x.shape = Object.assign({}, x.shape, { meshFill: grid(opt.cols, opt.rows, col), fillOn: true }); });
      sel = []; E.renderOptions(); E.drawOverlay();
      say(`mesh fill: ${opt.cols} x ${opt.rows} - click a node, then a palette colour; drag nodes to bend the colours`);
    }
    function setSel(patch, label) {
      const L = cur(); if (!L || !sel.length) return say("Mesh fill: click a node first (Shift: more)");
      E.setLayer(L, label, (x) => { const m = JSON.parse(JSON.stringify(x.shape.meshFill)); for (const n of sel) { if (patch.c) m.C[n] = patch.c; if (patch.a != null) m.A[n] = patch.a; } x.shape = Object.assign({}, x.shape, { meshFill: m }); });
      E.renderOptions(); E.drawOverlay();
    }
    T.meshfill = {
      id: "meshfill", name: "Mesh Fill", cursor: "default",
      options() {
        const L = cur(), m = L && L.shape.meshFill;
        if (!m) return `<span style="color:var(--pc-dim)">Press on a filled vector shape - a grid of colour nodes over it</span><span class="sep"></span>`
          + `<label title="Columns of the grid">Columns <input type="number" id="mfC" min="1" max="24" value="${opt.cols}" style="width:44px"></label><label title="Rows of the grid">Rows <input type="number" id="mfR" min="1" max="24" value="${opt.rows}" style="width:44px"></label>`;
        const n = sel.length ? sel[0] : -1;
        return `<label title="Columns (the colours kept)">Columns <input type="number" id="mfC" min="1" max="24" value="${m.cols}" style="width:44px"></label><label title="Rows (the colours kept)">Rows <input type="number" id="mfR" min="1" max="24" value="${m.rows}" style="width:44px"></label><span class="sep"></span>`
          + (n >= 0 ? `<span title="The picked nodes">${sel.length} node${sel.length > 1 ? "s" : ""}</span><label title="The picked nodes' colour (a palette colour clicked sets it too)">Colour <input type="color" id="mfCol" value="${m.C[n]}"></label><label title="The picked nodes' opacity (%)">Opacity <input type="number" id="mfA" min="0" max="100" value="${Math.round((m.A[n] == null ? 1 : m.A[n]) * 100)}" style="width:48px"> %</label>`
            : `<span style="color:var(--pc-dim)">Click a node (Shift: more, drag a box) - then a palette colour</span>`)
          + `<span class="sep"></span><button type="button" class="ghost" id="mfAll" title="Pick every node">▦ All</button><button type="button" class="ghost" id="mfOff" title="The plain fill again">✕ Remove</button>`;
      },
      bindOptions(o) {
        const q = (id) => o.querySelector("#" + id), L = cur();
        o.querySelectorAll("input[type=number]").forEach((x) => x.addEventListener("keydown", (e) => e.stopPropagation()));
        const regridTo = () => {
          opt.cols = clamp(Math.round(+q("mfC").value || 3), 1, 24); opt.rows = clamp(Math.round(+q("mfR").value || 3), 1, 24); keep();
          if (L) { E.setLayer(L, "mesh grid", (x) => { x.shape = Object.assign({}, x.shape, { meshFill: regrid(x.shape.meshFill, opt.cols, opt.rows) }); }); sel = []; E.renderOptions(); E.drawOverlay(); }
        };
        q("mfC").onchange = regridTo; q("mfR").onchange = regridTo;
        if (q("mfCol")) q("mfCol").onchange = () => setSel({ c: q("mfCol").value.toLowerCase() }, "mesh node colour");
        if (q("mfA")) q("mfA").onchange = () => setSel({ a: clamp(+q("mfA").value || 0, 0, 100) / 100 }, "mesh node opacity");
        if (q("mfAll")) q("mfAll").onclick = () => { sel = L.shape.meshFill.P.map((_, i) => i); E.renderOptions(); E.drawOverlay(); };
        if (q("mfOff")) q("mfOff").onclick = () => { E.setLayer(L, "remove mesh fill", (x) => { const s = Object.assign({}, x.shape); delete s.meshFill; x.shape = s; }); sel = []; E.renderOptions(); E.drawOverlay(); };
      },
      down(e, fx, fy) {
        let L = cur(); const r = 7 / (S.zoom || 1);
        if (L) {
          const b = boxOf(L.shape), n = hitNode(L.shape.meshFill, b, fx, fy, r);
          if (n >= 0) {
            if (e.shiftKey) sel = sel.includes(n) ? sel.filter((x) => x !== n) : sel.concat([n]);
            else if (!sel.includes(n)) sel = [n];
            drag = { L, b, x0: fx, y0: fy, P0: L.shape.meshFill.P.map((p) => p.slice()), moved: false, nodes: sel.slice() };
            E.renderOptions(); E.drawOverlay(); return;
          }
        }
        const i = E.layerAt(Math.round(fx), Math.round(fy)), M = i >= 0 ? S.layers[i] : null;
        if (L && (M === L || !M)) { drag = { box: true, L, x0: fx, y0: fy, x1: fx, y1: fy, add: e.shiftKey }; return; }   // a box of nodes
        if (!ok(M)) { say("Mesh fill: press on a filled vector shape (a rectangle, an ellipse, a curve …)"); return false; }
        if (S.layers[S.active] !== M) E.setActive(i);
        if (!M.shape.meshFill) make(M); else { sel = []; E.renderOptions(); E.drawOverlay(); }
        return false;
      },
      move(e, fx, fy) {
        const d = drag; if (!d) return;
        if (d.box) { d.x1 = fx; d.y1 = fy; E.drawOverlay(); return; }
        const dx = (fx - d.x0) / d.b.w, dy = (fy - d.y0) / d.b.h; if (!d.moved && Math.hypot(fx - d.x0, fy - d.y0) < 2) return; d.moved = true;
        E.liveSet(d.L, (x) => { const m = JSON.parse(JSON.stringify(x.shape.meshFill)); for (const n of d.nodes) m.P[n] = [r4(d.P0[n][0] + dx), r4(d.P0[n][1] + dy)]; x.shape = Object.assign({}, x.shape, { meshFill: m }); });
        E.drawOverlay();
      },
      up() {
        const d = drag; drag = null; if (!d) return;
        if (d.box) {
          const b = boxOf(d.L.shape), x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1), y1 = Math.max(d.y0, d.y1);
          const inside = d.L.shape.meshFill.P.map((p, n) => [b.x + p[0] * b.w, b.y + p[1] * b.h, n]).filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1).map((q) => q[2]);
          sel = d.add ? Array.from(new Set(sel.concat(inside))) : inside; E.renderOptions(); E.drawOverlay(); return;
        }
        if (d.moved) { E.commitLive("mesh nodes"); E.drawOverlay(); }
      },
      key(ev) {
        if (ev.key === "Escape") { if (drag && drag.moved) E.cancelLive(); drag = null; if (sel.length) { sel = []; E.renderOptions(); E.drawOverlay(); return true; } }
        return false;
      },
      leave() { if (drag && drag.moved) E.cancelLive(); drag = null; },
    };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== "meshfill") return;
      const L = cur(); if (!L) return;
      const m = L.shape.meshFill, b = boxOf(L.shape), V = vals(m), pt = (gu, gv) => { const v = at(m, gu, gv, V); return [b.x + v[0] * b.w, b.y + v[1] * b.h]; };
      g.save(); g.lineWidth = px; g.strokeStyle = "rgba(38,128,235,.85)";
      for (let i = 0; i <= m.cols; i++) { g.beginPath(); for (let k = 0; k <= m.rows * 8; k++) { const [x, y] = pt(i, k / 8); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      for (let j = 0; j <= m.rows; j++) { g.beginPath(); for (let k = 0; k <= m.cols * 8; k++) { const [x, y] = pt(k / 8, j); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      m.P.forEach((p, n) => {
        const x = b.x + p[0] * b.w, y = b.y + p[1] * b.h, on = sel.includes(n), r = (on ? 5 : 3.5) * px;
        g.fillStyle = m.C[n]; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.lineWidth = (on ? 2 : 1) * px; g.strokeStyle = on ? "#ff7a00" : "#ffffff"; g.strokeRect(x - r, y - r, 2 * r, 2 * r);
      });
      if (drag && drag.box) { g.setLineDash([4 * px, 3 * px]); g.strokeStyle = "#2680eb"; g.strokeRect(Math.min(drag.x0, drag.x1), Math.min(drag.y0, drag.y1), Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); }
      g.restore();
    });
    /* ---- the palette: a click colours the picked nodes; a colour dropped on a node colours that node */
    const chips = doc && doc.getElementById("pcPalChips");
    if (chips) {
      let pd = null, swallow = false;
      chips.addEventListener("click", (e) => {
        if (swallow) { swallow = false; e.stopImmediatePropagation(); e.preventDefault(); return; }
        if (S.tool !== "meshfill" || !cur() || !sel.length) return;
        const b = e.target.closest(".c"); if (!b || !/^#[0-9a-f]{6}$/i.test(b.dataset.c || "")) return;
        e.stopImmediatePropagation(); e.preventDefault(); setSel({ c: b.dataset.c.toLowerCase() }, "mesh node colour");
      }, true);
      chips.addEventListener("pointerdown", (e) => { if (S.tool !== "meshfill" || e.button !== 0 || !cur()) return; const b = e.target.closest(".c"); if (b && /^#[0-9a-f]{6}$/i.test(b.dataset.c || "")) pd = { c: b.dataset.c.toLowerCase(), x: e.clientX, y: e.clientY, on: false }; });
      doc.addEventListener("pointermove", (e) => { if (pd && !pd.on && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 5) pd.on = true; });
      doc.addEventListener("pointerup", (e) => {
        const d = pd; pd = null; if (!d || !d.on) return; swallow = true; setTimeout(() => { swallow = false; }, 400);
        const L = cur(), st = E.stage; if (!L || !st) return; const rc = st.getBoundingClientRect();
        const fx = (e.clientX - rc.left - S.panX) / S.zoom, fy = (e.clientY - rc.top - S.panY) / S.zoom, n = hitNode(L.shape.meshFill, boxOf(L.shape), fx, fy, 9 / S.zoom);
        if (n < 0) return say("drop the colour on a mesh node"); sel = [n]; setSel({ c: d.c }, "mesh node colour");
      });
    }
    E.meshFill = { make, pick: (n) => { sel = Array.isArray(n) ? n.slice() : [n]; E.renderOptions(); E.drawOverlay(); }, picked: () => sel.slice(), set: setSel };
  }

  const api = { grid, boxOf, cr, at, regrid, render, hitNode, style, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCMeshFill = api;
})(typeof window !== "undefined" ? window : globalThis);
