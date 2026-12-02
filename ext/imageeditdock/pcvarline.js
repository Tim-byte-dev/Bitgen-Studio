/* pcvarline.js — VARIABLE-WIDTH OUTLINES, THE ARTISTIC BRUSH AND LIVESKETCH (3.95.0), window.PCVarLine.
 *
 * Tim (verbatim): "add the next items, and artistic brush tool" - docs/CORELDRAW-GAP.md Round A item 5 (node work +
 * variable-width outlines; elastic mode and LiveSketch) + CorelDRAW's Artistic Media Brush.
 *
 *   VARIABLE OUTLINE (F10 group, after the Shape tool): on a vector line / shape, click the outline = a WIDTH NODE there,
 *     drag it away from the line = how wide the outline is at that point (× the outline width); double-click a node takes
 *     it away; the bar: presets (Uniform, Taper, Thin start, Thin end, Bulge, Pinch), the picked node's width, ✕ off.
 *     L.shape.line.vw = [{t (0..1 along each part), w (× the width)}]; pcbezier.drawLine fills the outline as a band
 *     (drawVar) instead of stroking it (arrowheads as before).
 *   ARTISTIC BRUSH (F5 ▸ Artistic Media ▸ Brush): a brush stroke laid along what you draw - stretched and bent with it:
 *     built-in strokes (Brush, Dry brush, Ribbon, Rope, Arrow, Ink drop, Bubbles) and your own - ＋ Save the picked shape as
 *     a brush (kept in this browser), ↝ Brush the picked line (its path becomes the stroke). Width on the bar.
 *   LIVESKETCH (F5 group, last): draw rough strokes - each is smoothed into a curve; a stroke that starts / ends near
 *     the sketch's ends carries it on, one drawn along it pulls it there (Adjust), anything else is a new curve; the bar:
 *     Join distance, Smoothing, ☑ Adjust, ＋ New curve. L.shape.lsk = {pts} (the raw line the curve is fitted to).
 * Pure (Node: scripts/test-ie39500.js): PRESETS, widthAt, polyLen, along, varBand, BRUSHES, brushUnit, mapBrush, toBrush,
 * smooth, liveMerge, nearestOn.
 */
(function (root) {
  "use strict";
  const Q = (typeof module !== "undefined" && module.exports) ? require("./pcpath.js") : root.PCPath;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r3 = (v) => Math.round(v * 1000) / 1000;

  /* ================================ variable width ================================ */
  const PRESETS = [["uniform", "Uniform", [[0, 1], [1, 1]]], ["taper", "Taper", [[0, 0.1], [0.5, 1.4], [1, 0.1]]], ["start", "Thin start", [[0, 0.05], [1, 1.3]]],
    ["end", "Thin end", [[0, 1.3], [1, 0.05]]], ["bulge", "Bulge", [[0, 0.4], [0.5, 2], [1, 0.4]]], ["pinch", "Pinch", [[0, 1.4], [0.5, 0.2], [1, 1.4]]]];
  /** the width factor at t (between the nodes; held past the first / last) */
  function widthAt(vw, t) {
    const v = (vw || []).slice().sort((a, b) => a.t - b.t); if (!v.length) return 1;
    if (t <= v[0].t) return v[0].w;
    for (let i = 1; i < v.length; i++) if (t <= v[i].t) { const A = v[i - 1], B = v[i]; return A.w + (B.w - A.w) * (t - A.t) / Math.max(1e-9, B.t - A.t); }
    return v[v.length - 1].w;
  }
  /** cumulative lengths of a polyline [[x, y] …] */
  function polyLen(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }
  /** the point and unit direction at length s along a polyline (cum = polyLen) */
  function along(pts, cum, s) {
    const n = pts.length; if (n < 2) return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0 };
    const L = cum[n - 1], x = clamp(s, 0, L); let i = 1; while (i < n - 1 && cum[i] < x) i++;
    const a = pts[i - 1], b = pts[i], seg = Math.max(1e-9, cum[i] - cum[i - 1]), u = (x - cum[i - 1]) / seg, dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, dx: (b[0] - a[0]) / dl, dy: (b[1] - a[1]) / dl };
  }
  /** the outline of a polyline of width W with the profile vw, as rings: an open part = one ring; a closed part = the
   *  outer and the inner edge (filled even-odd) */
  function varBand(pts0, closed, W, vw) {
    let pts = pts0.filter((p, i) => i === 0 || Math.hypot(p[0] - pts0[i - 1][0], p[1] - pts0[i - 1][1]) > 1e-6);
    if (closed && pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) > 1e-6) pts = pts.concat([pts[0]]);
    if (pts.length < 2) return [];
    {                                                       // dense enough that the width nodes show between the corners
      const c0 = polyLen(pts), step = Math.max(0.5, c0[c0.length - 1] / 300), dense = [pts[0]];
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], k = Math.max(1, Math.ceil((c0[i] - c0[i - 1]) / step)); for (let j = 1; j <= k; j++) dense.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
      pts = dense;
    }
    const n = pts.length;
    const cum = polyLen(pts), L = cum[n - 1] || 1, left = [], right = [];
    for (let i = 0; i < n; i++) {
      const a = pts[closed && i === 0 ? n - 2 : Math.max(0, i - 1)], b = pts[closed && i === n - 1 ? 1 : Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const hw = Math.max(0, widthAt(vw, cum[i] / L)) * W / 2;
      left.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]); right.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
    }
    return closed ? [left, right.reverse()] : [left.concat(right.reverse())];
  }
  /** pcbezier.drawLine asks this: the line's outline filled as a band (true = drawn) */
  function drawVar(g, s, P, w) {
    const vw = P.L && P.L.vw; if (!Q || !Array.isArray(vw) || vw.length < 2 || w <= 0) return false;
    g.save(); g.fillStyle = s.stroke || "#000";
    const parts = P.closedStroke.subs.map((q) => [q, true]).concat(P.open.map((q) => [q, false]));
    for (const [q, closed] of parts) {
      const rings = varBand(Q.flatten(q, 0.3), closed, w, vw); if (!rings.length) continue;
      g.beginPath(); for (const ring of rings) { ring.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
      g.fill(closed ? "evenodd" : "nonzero");
    }
    g.restore();
    return true;
  }

  /* ================================ the artistic brush ================================ */
  /** a brush = rings in its own space: u 0..1 along, v -0.5..0.5 across */
  const BRUSHES = [["brush", "Brush"], ["dry", "Dry brush"], ["ribbon", "Ribbon"], ["rope", "Rope"], ["arrow", "Arrow"], ["ink", "Ink drop"], ["bubbles", "Bubbles"]];
  function brushUnit(name) {
    const N = 120, ring = (top, bot) => { const a = [], b = []; for (let k = 0; k <= N; k++) { const u = k / N; a.push([u, -top(u)]); b.push([u, bot(u)]); } return a.concat(b.reverse()); };
    const noise = (u, f, s) => Math.sin(u * f + s) * 0.5 + Math.sin(u * f * 2.3 + s * 1.7) * 0.3 + Math.sin(u * f * 5.1 + s * 0.3) * 0.2;
    switch (name) {
      case "dry": {                                         // a few bristle streaks
        const out = []; for (let j = 0; j < 7; j++) { const c = -0.42 + j * 0.14, h = 0.035 + 0.02 * ((j * 7) % 3); const env = (u) => Math.sin(Math.PI * clamp(u * (1.05 + j * 0.02), 0, 1));
          const a = [], b = []; for (let k = 0; k <= N; k++) { const u = k / N, e = env(u), y = c + noise(u, 9, j) * 0.03; a.push([u, y - h * e]); b.push([u, y + h * e]); } out.push(a.concat(b.reverse())); }
        return out;
      }
      case "ribbon": return [ring((u) => 0.08 + 0.42 * Math.abs(Math.cos(u * Math.PI * 3)), (u) => 0.08 + 0.42 * Math.abs(Math.cos(u * Math.PI * 3)))];
      case "rope": {
        const out = []; for (const ph of [0, Math.PI]) { const a = [], b = []; for (let k = 0; k <= N; k++) { const u = k / N, c = 0.25 * Math.sin(u * Math.PI * 16 + ph); a.push([u, c - 0.17]); b.push([u, c + 0.17]); } out.push(a.concat(b.reverse())); }
        return out;
      }
      case "arrow": return [[[0, -0.12], [0.78, -0.12], [0.78, -0.5], [1, 0], [0.78, 0.5], [0.78, 0.12], [0, 0.12]]];
      case "ink": return [ring((u) => 0.5 * Math.sqrt(Math.max(0, 1 - u)) * (u < 0.1 ? 0.4 + u * 6 : 1) * (1 + 0.08 * noise(u, 14, 2)), (u) => 0.5 * Math.sqrt(Math.max(0, 1 - u)) * (u < 0.1 ? 0.4 + u * 6 : 1) * (1 + 0.08 * noise(u, 14, 5)))];
      case "bubbles": {
        const out = []; for (let j = 0; j < 9; j++) { const cu = 0.05 + j * 0.11, r = 0.12 + 0.3 * Math.sin(Math.PI * cu), c = []; for (let k = 0; k < 24; k++) { const a = k * Math.PI * 2 / 24; c.push([cu + Math.cos(a) * r * 0.12, Math.sin(a) * r]); } out.push(c); }
        return out;
      }
      default: return [ring((u) => 0.5 * Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.85 + 0.15 * noise(u, 11, 1)) + 0.02, (u) => 0.5 * Math.sin(Math.PI * Math.pow(u, 0.8)) * (0.85 + 0.15 * noise(u, 11, 4)) + 0.02)];
    }
  }
  /** brush rings laid along a stroke [[x, y] …] at width W: u along its length, v across its normal */
  function mapBrush(rings, stroke, W) {
    const pts = stroke.map((p) => [p[0], p[1]]).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-6);
    if (pts.length < 2) return [];
    const cum = polyLen(pts), L = cum[cum.length - 1];
    return rings.map((ring) => {
      const dense = [];                                       // long brush edges bent with the stroke: split to ≤ 1 % steps
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 0.01)); for (let k = 0; k < n; k++) dense.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      return dense.map(([u, v]) => { const p = along(pts, cum, clamp(u, 0, 1) * L); return [r3(p.x - p.dy * v * W), r3(p.y + p.dx * v * W)]; });
    });
  }
  /** a path (its flattened parts) as a brush: its box made u 0..1, v -0.5..0.5 (the long side along) */
  function toBrush(path) {
    const rings = (path && path.subs || []).filter((q) => q.pts && q.pts.length > 1).map((q) => Q.flatten(q, 0.5));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    const w = x1 - x0, h = y1 - y0; if (!(w > 0) || !(h > 0)) return null;
    const tall = h > w * 1.2;                               // an upright object is laid along its height
    return rings.map((r) => r.map(([x, y]) => (tall ? [r3((y - y0) / h), r3((x - x0) / w - 0.5)] : [r3((x - x0) / w), r3((y - y0) / h - 0.5)])));
  }

  /* ================================ LiveSketch ================================ */
  /** a moving average over k points either side (the ends kept) */
  function smooth(pts, k) {
    const n = pts.length, K = Math.max(0, Math.round(k)); if (n < 3 || !K) return pts.map((p) => [p[0], p[1]]);
    return pts.map((p, i) => { if (i === 0 || i === n - 1) return [p[0], p[1]]; let sx = 0, sy = 0, c = 0; for (let j = Math.max(0, i - K); j <= Math.min(n - 1, i + K); j++) { sx += pts[j][0]; sy += pts[j][1]; c++; } return [sx / c, sy / c]; });
  }
  /** 3.112.0: LiveSketch's timer - a stroke started within `sec` seconds of the last one goes on the same curve (near =
   *  joined or reshaped as before, far = another part of it); after that a new curve starts. sec 0 = no timer (distance
   *  only, as before) -> "same" | "new" | "distance" */
  function timerSays(lastEnd, now, sec) { if (!(sec > 0)) return "distance"; return lastEnd && now - lastEnd <= sec * 1000 ? "same" : "new"; }
  /** the nearest point of a polyline to p: {d, i (the segment), x, y} */
  function nearestOn(pts, p) {
    let best = { d: Infinity, i: 0, x: pts[0][0], y: pts[0][1] };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2, 0, 1);
      const x = a[0] + dx * t, y = a[1] + dy * t, d = Math.hypot(p[0] - x, p[1] - y); if (d < best.d) best = { d, i, x, y };
    }
    return best;
  }
  /** a new stroke against the sketch so far: {kind: "join" | "adjust" | "new", pts} - join = it carries on from an end,
   *  adjust = it runs along the sketch (pulled half way to it there), new = neither */
  function liveMerge(old, stroke, join, adjust) {
    if (!old || old.length < 2 || stroke.length < 2) return { kind: "new", pts: stroke };
    const s0 = stroke[0], s1 = stroke[stroke.length - 1], o0 = old[0], o1 = old[old.length - 1], d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const near = stroke.filter((p) => nearestOn(old, p).d <= join).length / stroke.length;
    if (adjust !== false && near >= 0.6) {
      const out = old.map((p) => [p[0], p[1]]);
      for (let i = 0; i < out.length; i++) { const q = nearestOn(stroke, out[i]); if (q.d <= join * 1.5) { const w = 1 - q.d / (join * 1.5) * 0.5; out[i] = [out[i][0] + (q.x - out[i][0]) * 0.5 * w, out[i][1] + (q.y - out[i][1]) * 0.5 * w]; } }
      return { kind: "adjust", pts: out };
    }
    const opts = [[d(o1, s0), () => old.concat(stroke.slice(1))], [d(o1, s1), () => old.concat(stroke.slice(0, -1).reverse())], [d(o0, s1), () => stroke.concat(old.slice(1))], [d(o0, s0), () => stroke.slice().reverse().concat(old.slice(1))]];
    opts.sort((a, b) => a[0] - b[0]);
    if (opts[0][0] <= join) return { kind: "join", pts: opts[0][1]() };
    return { kind: "new", pts: stroke };
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, D = E.D, doc = E.doc || root.document, say = E.say, store = E.store, T = E.tools, V = E.vline;
    if (!T || !V || !Q) return;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const isLine = (L) => !!(L && L.type === "shape" && L.shape && L.shape.kind === "path" && L.shape.line && L.shape.path);
    const R = () => 9 / (S.zoom || 1);

    /* ---- the artistic brush: pcdraw's Artistic Media asks E.artBrush for the Brush mode */
    const mine = () => { try { return JSON.parse(root.localStorage.getItem("pc.artbrush") || "[]"); } catch (e) { return []; } };
    const keepMine = (list) => { try { root.localStorage.setItem("pc.artbrush", JSON.stringify(list.slice(-30))); } catch (e) { say("the brush could not be kept: " + e.message); } };
    const ringsOf = (name) => { if (/^my:/.test(name)) { const b = mine().find((x) => "my:" + x.name === name); return b ? b.rings : brushUnit("brush"); } return brushUnit(name); };
    function brushPath(pts, o) {
      const rings = mapBrush(ringsOf(o.brush || "brush"), pts, Math.max(2, +o.width || 30)).filter((r) => r.length > 2);
      return rings.length ? { subs: rings.map((r) => Q.fromPolygon(r, true, 0.4, 35)) } : null;
    }
    E.artBrush = {
      path: brushPath,
      bar(m) {
        const all = BRUSHES.map(([k, n]) => [k, n]).concat(mine().map((b) => ["my:" + b.name, "★ " + b.name]));
        return `<select id="cdMB" title="The brush stroke laid along what you draw">${all.map(([k, n]) => `<option value="${esc(k)}"${(m.brush || "brush") === k ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>`
          + `<button type="button" class="ghost kxsm" id="cdMBSave" title="＋ The picked shape as a brush stroke of your own (kept in this browser)">＋</button>`
          + `<button type="button" class="ghost kxsm" id="cdMBApply" title="↝ Brush the picked line - its path becomes the stroke">↝</button>`;
      },
      bind(o, set) {
        const sel = o.querySelector("#cdMB"); if (sel) sel.onchange = () => set("brush", "mbrush", sel.value);
        const sv = o.querySelector("#cdMBSave");
        if (sv) sv.onclick = () => {
          const L = E.layer(); if (!(L && L.type === "shape" && L.shape)) return say("＋ brush: pick a vector shape first");
          const p = L.shape.kind === "path" ? L.shape.path : Q.fromShape(L.shape), rings = toBrush(p); if (!rings) return say("＋ brush: that shape has no size");
          const name = String(L.name || "Brush").slice(0, 30), list = mine().filter((b) => b.name !== name); list.push({ name, rings }); keepMine(list);
          set("brush", "mbrush", "my:" + name); E.renderOptions(); say(`＋ brush “${name}” - draw with it, it is in the list (★)`);
        };
        const ap = o.querySelector("#cdMBApply");
        if (ap) ap.onclick = () => {
          const L = E.layer(); if (!isLine(L) || L.shape.media) return say("↝ pick a vector line (a Bézier / Freehand line) first");
          const q = L.shape.path.subs.find((x) => x.pts.length > 1); if (!q) return;
          const pts = Q.flatten(q, 0.5).map(([x, y]) => [x, y, 0.5]), oo = { mode: "brush", brush: S.cd.mbrush || "brush", width: S.cd.mwidth || 30 }, p = brushPath(pts, oo); if (!p) return;
          V.once("artistic brush", () => { L.shape.media = { pts: pts.map((x) => [r3(x[0]), r3(x[1]), 0.5]), o: oo }; L.shape.path = p; L.shape.fill = L.shape.stroke || S.fg; L.shape.fillOn = true; L.shape.strokeOn = false; Q.syncShape(L.shape); D.rasterize(L); });
          E.renderOptions(); say(`${L.name}: brushed along its path - change the brush / width on the bar`);
        };
      },
    };

    /* ---- the Variable Outline tool */
    let vd = null, lastDown = { t: 0, x: 0, y: 0 };
    const vwOf = (L) => (isLine(L) && Array.isArray(L.shape.line.vw) && L.shape.line.vw.length >= 2 ? L.shape.line.vw : null);
    let vsel = -1;
    /** where on the line a point is: {t, x, y, nx, ny, d} (each part's own 0..1; the nearest part) */
    function locate(L, fx, fy) {
      let best = null;
      for (const q of L.shape.path.subs) {
        const pts = Q.flatten(q, 0.4); if (pts.length < 2) continue;
        if (q.closed) pts.push(pts[0]);
        const nn = nearestOn(pts, [fx, fy]), cum = polyLen(pts), a = pts[nn.i - 1], b = pts[nn.i];
        const s = cum[nn.i - 1] + Math.hypot(nn.x - a[0], nn.y - a[1]), dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        if (!best || nn.d < best.d) best = { d: nn.d, t: s / (cum[cum.length - 1] || 1), x: nn.x, y: nn.y, nx: -(b[1] - a[1]) / dl, ny: (b[0] - a[0]) / dl, pts, cum };
      }
      return best;
    }
    function nodesXY(L) {
      const vw = vwOf(L); if (!vw) return [];
      const q = L.shape.path.subs.find((x) => x.pts.length > 1); if (!q) return [];
      const pts = Q.flatten(q, 0.4); if (q.closed) pts.push(pts[0]);
      const cum = polyLen(pts), W = Math.max(1, +L.shape.strokeW || 1);
      return vw.map((n) => { const p = along(pts, cum, n.t * cum[cum.length - 1]); const hw = n.w * W / 2; return { x: p.x, y: p.y, hx: p.x - p.dy * hw, hy: p.y + p.dx * hw, t: n.t, w: n.w }; });
    }
    const setVw = (L, vw) => { L.shape.line = Object.assign({}, L.shape.line, { vw: vw.map((n) => ({ t: r3(clamp(n.t, 0, 1)), w: r3(clamp(n.w, 0, 20)) })).sort((a, b) => a.t - b.t) }); if (!L.shape.strokeOn) { L.shape.strokeOn = true; L.shape.strokeW = L.shape.strokeW > 0 ? L.shape.strokeW : 4; } D.rasterize(L); };
    T.varline = {
      id: "varline", name: "Variable Outline", cursor: "crosshair",
      options() {
        const L = E.layer(), vw = vwOf(L), n = vw && vsel >= 0 && vw[vsel] ? vw[vsel] : null;
        return `<span style="color:var(--pc-dim)">${isLine(L) ? "Click the outline for a width node, drag it out / in; double-click a node takes it away" : "Pick a vector line or shape"}</span><span class="sep"></span>`
          + PRESETS.map(([k, nm]) => `<button type="button" class="ghost" data-vwp="${k}" title="${nm} outline">${nm}</button>`).join("")
          + (n ? `<span class="sep"></span><label title="The picked node's width (× the outline width)">Node ${vsel + 1} × <input type="number" id="vwW" min="0" max="20" step="0.1" value="${n.w}" style="width:52px"></label>` : "")
          + (vw ? `<button type="button" class="ghost" id="vwOff" title="Back to an even outline">✕ Even</button>` : "");
      },
      bindOptions(o) {
        o.querySelectorAll("[data-vwp]").forEach((b) => { b.onclick = () => { const L = E.layer(); if (!isLine(L)) return say("pick a vector line first"); const p = PRESETS.find(([k]) => k === b.dataset.vwp); V.once("variable outline", () => setVw(L, p[2].map(([t, w]) => ({ t, w })))); vsel = -1; E.renderOptions(); E.drawOverlay(); }; });
        const w = o.querySelector("#vwW"); if (w) { w.addEventListener("keydown", (e) => e.stopPropagation()); w.onchange = () => { const L = E.layer(), vw = vwOf(L); if (!vw) return; V.once("outline width node", () => setVw(L, vw.map((n, i) => (i === vsel ? { t: n.t, w: +w.value || 0 } : n)))); E.drawOverlay(); }; }
        const off = o.querySelector("#vwOff"); if (off) off.onclick = () => { const L = E.layer(); V.once("even outline", () => { L.shape.line = Object.assign({}, L.shape.line); delete L.shape.line.vw; D.rasterize(L); }); vsel = -1; E.renderOptions(); E.drawOverlay(); };
      },
      down(e, fx, fy) {
        const L = E.layer(); if (!isLine(L)) { say("Variable Outline: pick a vector line or shape first (a Bézier / Freehand line, a shape converted with Ctrl+Q)"); return false; }
        const now = Date.now(), dbl = now - lastDown.t < 380 && Math.hypot(fx - lastDown.x, fy - lastDown.y) < 6 / S.zoom; lastDown = { t: now, x: fx, y: fy };
        const ns = nodesXY(L), hi = ns.findIndex((n) => Math.hypot(n.x - fx, n.y - fy) <= R() || Math.hypot(n.hx - fx, n.hy - fy) <= R());
        if (hi >= 0 && dbl && ns.length > 2) { V.once("delete width node", () => setVw(L, vwOf(L).filter((_, i) => i !== hi))); vsel = -1; E.renderOptions(); E.drawOverlay(); return; }
        const loc = locate(L, fx, fy); if (!loc || (hi < 0 && loc.d > R() * 1.5)) { say("click on the outline"); return false; }
        let vw = vwOf(L) ? vwOf(L).map((n) => Object.assign({}, n)) : [{ t: 0, w: 1 }, { t: 1, w: 1 }], i = hi;
        if (i < 0) { vw.push({ t: loc.t, w: widthAt(vw, loc.t) }); vw.sort((a, b) => a.t - b.t); i = vw.findIndex((n) => n.t === loc.t); }
        vsel = i; vd = { L, i, vw, t: vw[i].t, W: Math.max(1, +L.shape.strokeW || 1), moved: false };
        E.liveSet(L, (x) => setVw(x, vw)); E.renderOptions(); E.drawOverlay();
      },
      move(e, fx, fy) {
        if (!vd) return; const d = vd, loc = locate(d.L, fx, fy); if (!loc) return;
        const p = nodesXY(d.L)[d.i]; if (!p) return;
        const dist = Math.hypot(fx - p.x, fy - p.y); d.moved = true;
        const vw = d.vw.map((n, k) => (k === d.i ? { t: n.t, w: r3(2 * dist / d.W) } : n));
        E.liveSet(d.L, (x) => setVw(x, vw)); E.drawOverlay();
      },
      up() { const d = vd; vd = null; if (!d) return; E.commitLive("variable outline"); E.renderOptions(); E.drawOverlay(); const n = vwOf(d.L)[d.i]; if (n) say(`width node ${d.i + 1}: × ${n.w} at ${Math.round(n.t * 100)} % - drag it out / in, double-click takes it away`); },
      key(ev) { if (ev.key === "Escape" && vd) { E.cancelLive(); vd = null; E.drawOverlay(); return true; } return false; },
      leave() { if (vd) { E.cancelLive(); vd = null; } },
    };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== "varline") return;
      const L = E.layer(); if (!isLine(L)) return;
      g.save(); g.strokeStyle = "#2680eb"; g.lineWidth = px;
      for (const q of L.shape.path.subs) { const pts = Q.flatten(q, 0.5); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (q.closed) g.closePath(); g.stroke(); }
      nodesXY(L).forEach((n, i) => {
        g.beginPath(); g.moveTo(n.x, n.y); g.lineTo(n.hx, n.hy); g.strokeStyle = "#f59e2c"; g.stroke();
        g.beginPath(); g.arc(n.x, n.y, (i === vsel ? 5 : 4) * px, 0, Math.PI * 2); g.fillStyle = i === vsel ? "#f59e2c" : "#fff"; g.fill(); g.strokeStyle = "#2680eb"; g.stroke();
        g.fillStyle = "#f59e2c"; g.fillRect(n.hx - 3 * px, n.hy - 3 * px, 6 * px, 6 * px);
      });
      g.restore();
    });

    /* ---- LiveSketch */
    const ls = Object.assign({ join: 20, smooth: 40, adjust: true, timer: 0 }, store.get("lsk", {}));
    let lk = null, fresh = false, lastEnd = 0;
    const keepLs = () => store.set("lsk", { join: ls.join, smooth: ls.smooth, adjust: ls.adjust, timer: ls.timer });
    /** the sketch's path: its main curve + the parts the timer added (shape.lsk.more) */
    const pathOf = (lsk) => ({ subs: [fit(lsk.pts)].concat((lsk.more || []).map((p) => fit(p))) });
    const fit = (pts) => Q.fromPolygon(pts, false, 0.6 + ls.smooth / 40, 35);
    T.livesketch = {
      id: "livesketch", name: "LiveSketch", cursor: "crosshair",
      options() {
        return `<span style="color:var(--pc-dim)">Draw rough strokes - each becomes a smooth curve; near an end it carries on, along the curve it reshapes it</span><span class="sep"></span>`
          + `<label title="How near a stroke must start / run to the sketch to join it (screen px)">Join <input type="number" id="lskJ" min="2" max="200" value="${ls.join}" style="width:48px"></label>`
          + `<label title="How much each stroke is smoothed">Smoothing <input type="range" id="lskS" min="0" max="100" value="${ls.smooth}" style="width:70px"></label>`
          + `<label title="A stroke drawn along the sketch pulls it there"><input type="checkbox" id="lskA"${ls.adjust ? " checked" : ""}> Adjust</label>`
          + `<label title="Timer (seconds): strokes started within this time of the last one go on the same curve, even away from it; after it, a new curve starts. 0 = off (joined by distance only)">Timer <input type="number" id="lskT" min="0" max="10" step="0.1" value="${ls.timer}" style="width:46px"> s</label>`
          + `<button type="button" class="ghost" id="lskN" title="The next stroke starts a new curve">＋ New curve</button>` + V.lineBar();
      },
      bindOptions(o) {
        V.bindLineBar(o);
        const q = (id) => o.querySelector("#" + id);
        q("lskJ").addEventListener("keydown", (e) => e.stopPropagation()); q("lskJ").onchange = () => { ls.join = clamp(+q("lskJ").value || 20, 2, 200); keepLs(); };
        q("lskS").onchange = () => { ls.smooth = +q("lskS").value; keepLs(); };
        q("lskA").onchange = () => { ls.adjust = q("lskA").checked; keepLs(); };
        q("lskT").addEventListener("keydown", (e) => e.stopPropagation()); q("lskT").onchange = () => { ls.timer = clamp(+q("lskT").value || 0, 0, 10); keepLs(); };
        q("lskN").onclick = () => { fresh = true; say("LiveSketch: the next stroke starts a new curve"); };
      },
      down(e, fx, fy) { if (!S.w) return false; lk = { pts: [[fx, fy]] }; },
      move(e, fx, fy) { if (!lk) return; const l = lk.pts[lk.pts.length - 1]; if (Math.hypot(fx - l[0], fy - l[1]) < 1.5 / (S.zoom || 1)) return; lk.pts.push([fx, fy]); E.drawOverlay(); },
      up() {
        const d = lk; lk = null; E.drawOverlay();
        if (!d || d.pts.length < 3) return;
        const stroke = smooth(d.pts, 1 + ls.smooth / 12).map(([x, y]) => [r3(x), r3(y)]), A = E.layer();
        const tm = timerSays(lastEnd, Date.now(), ls.timer); lastEnd = Date.now();   // 3.112.0: the timer
        const cur = !fresh && tm !== "new" && A && isLine(A) && A.shape.lsk ? A : null; fresh = false;
        const m = liveMerge(cur ? cur.shape.lsk.pts : null, stroke, ls.join / (S.zoom || 1), ls.adjust);
        if (cur && m.kind === "new" && tm === "same") {   // within the time, away from the curve: another part of it
          V.once("LiveSketch part", () => { cur.shape.lsk = Object.assign({}, cur.shape.lsk, { more: (cur.shape.lsk.more || []).concat([stroke]) }); cur.shape.path = pathOf(cur.shape.lsk); Q.syncShape(cur.shape); D.rasterize(cur); });
          return say(`LiveSketch: another part of the same curve (the timer - ${ls.timer} s)`);
        }
        if (cur && m.kind !== "new") {
          V.once(m.kind === "join" ? "LiveSketch join" : "LiveSketch adjust", () => { cur.shape.lsk = Object.assign({}, cur.shape.lsk, { pts: m.pts }); cur.shape.path = pathOf(cur.shape.lsk); Q.syncShape(cur.shape); D.rasterize(cur); });
          return say(m.kind === "join" ? "LiveSketch: carried on" : "LiveSketch: the curve reshaped along your stroke");
        }
        V.once("LiveSketch", () => { const L = V.newLine(fit(stroke), "Sketch " + (S.layers.filter((x) => x.shape && x.shape.lsk).length + 1), { fillOn: false }); L.shape.lsk = { pts: stroke }; Q.syncShape(L.shape); D.rasterize(L); });
      },
      leave() { lk = null; },
    };
    E.overlayHooks.push((g, px) => {
      if (!lk || S.tool !== "livesketch") return;
      g.save(); g.strokeStyle = "rgba(38,128,235,0.7)"; g.lineWidth = 2 * px; g.lineCap = "round"; g.beginPath(); lk.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
    });
    E.varline = { nodesXY, locate, brushPath, mine, live: () => Object.assign({}, ls) };
  }

  const api = { PRESETS, widthAt, polyLen, along, varBand, drawVar, BRUSHES, brushUnit, mapBrush, toBrush, smooth, nearestOn, liveMerge, timerSays, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCVarLine = api;
})(typeof window !== "undefined" ? window : globalThis);
