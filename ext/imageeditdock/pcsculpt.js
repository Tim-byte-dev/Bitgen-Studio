/* pcsculpt.js — VECTOR SCULPT BRUSHES (3.108.0), window.PCSculpt.
 *
 * Tim (verbatim): "finish up the corel gap please" - docs/CORELDRAW-GAP.md section 2's 🟡 row: roughen / smear / twirl /
 * attract-repel / smooth brushes on vectors.
 *
 *   THE DISTORT TOOL'S BRUSHES (the Gradient group): beside Push / pull, Zipper and Twister, six brushes you paint over
 *   the edge of a vector shape (or a line / curve) - only the outline under the round brush changes:
 *     ☞ Smear      drag = the edge is pulled along with the brush (soft at the brush's rim)
 *     ꩜ Twirl      hold or drag = the edge turns round the brush's middle (Alt: the other way)
 *     ⊕ Attract    the edge is drawn in to the brush's middle (Alt = Repel)
 *     ⊖ Repel      the edge is pushed out from the brush's middle (Alt = Attract)
 *     ⌇ Roughen    the edge under the brush becomes a jagged one (Size of the teeth, Spacing) - once a stroke
 *     〰 Smooth     the bumps under the brush are evened out
 *   Brush (radius, px), Strength (%) on the bar; [ and ] change the brush. A stroke is one undo step; the shape stays an
 *   ordinary vector path (its nodes rebuilt from the outline - curves where it is smooth, corners kept).
 * Pure (Node: scripts/test-ie310800.js): polysOf, densify, dab, roughen, smoothPolys, falloff.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const Qn = isNode ? require("./pcpath.js") : null;
  const Qf = () => Qn || root.PCPath;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const BRUSHES = [["smear", "☞ Smear"], ["twirl", "꩜ Twirl"], ["attract", "⊕ Attract"], ["repel", "⊖ Repel"], ["roughen", "⌇ Roughen"], ["smooth", "〰 Smooth"]];
  const isBrush = (k) => BRUSHES.some(([id]) => id === k);

  /** a soft brush: 1 at the middle, 0 at the rim (smooth) */
  const falloff = (d, r) => d >= r ? 0 : (1 - (d / r) ** 2) ** 2;
  /** a vector path -> polylines [{pts: [[x, y] …], closed, op}] (curves flattened, points about `step` px apart) */
  function polysOf(path, step) {
    const Q = Qf();
    return path.subs.map((s) => ({ pts: densify(Q.flatten(s, 0.25), s.closed, step || 3), closed: !!s.closed, op: s.op || "add" }));
  }
  /** points put in where two are more than `max` apart (a stretched edge stays smooth) */
  function densify(pts, closed, max) {
    const o = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[i]; o.push([a[0], a[1]]);
      if (!closed && i === n - 1) break;
      const b = pts[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.floor(d / max);
      for (let j = 1; j <= k; j++) { const t = j / (k + 1); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    if (closed && o.length > 1) { const a = o[0], z = o[o.length - 1]; if (Math.hypot(a[0] - z[0], a[1] - z[1]) < 1e-6) o.pop(); }
    return o;
  }
  /** one dab of a brush on the polylines (changed in place): op smear (dx, dy = the brush's move), twirl (s = radians a dab,
   *  - = the other way), attract (s 0..1 a dab; - = repel), smooth (s 0..1) -> how many points moved */
  function dab(polys, op, cx, cy, r, s, dx, dy) {
    let n = 0;
    for (const P of polys) {
      const pts = P.pts, m = pts.length, prev = op === "smooth" ? pts.map((p) => p.slice()) : null;
      for (let i = 0; i < m; i++) {
        const p = pts[i], f = falloff(Math.hypot(p[0] - cx, p[1] - cy), r); if (!f) continue;
        if (op === "smear") { p[0] += dx * f; p[1] += dy * f; }
        else if (op === "twirl") { const a = s * f, c = Math.cos(a), sn = Math.sin(a), x = p[0] - cx, y = p[1] - cy; p[0] = cx + x * c - y * sn; p[1] = cy + x * sn + y * c; }
        else if (op === "attract") { const k = clamp(s * f, -1, 0.9); p[0] += (cx - p[0]) * k; p[1] += (cy - p[1]) * k; }
        else if (op === "smooth") {
          if (!P.closed && (i === 0 || i === m - 1)) continue;
          const a = prev[(i - 1 + m) % m], b = prev[(i + 1) % m], k = clamp(s * f, 0, 1);
          p[0] += ((a[0] + b[0]) / 2 - p[0]) * k; p[1] += ((a[1] + b[1]) / 2 - p[1]) * k;
        } else continue;
        n++;
      }
      if (op === "smear" || op === "repel" || op === "attract" || op === "twirl") P.pts = densify(pts, P.closed, 4);
    }
    return n;
  }
  /** roughen the edge under the brush: the outline there resampled every `spacing` px and every other point pushed out
   *  along the edge's normal by ±size (soft at the rim). Once a stroke: each polyline keeps P.rough (a flag a point -
   *  roughened this stroke; points put in between two roughened ones are too), so painting over it again adds nothing.
   *  `done` (optional) = a Set: P.rough is cleared for polylines not seen in it yet (a new stroke) */
  function roughen(polys, cx, cy, r, size, spacing, done) {
    let n = 0; const sp = Math.max(1, spacing || 6);
    for (const P of polys) {
      if (done && !done.has(P)) { done.add(P); P.rough = null; }
      const F = P.rough && P.rough.length === P.pts.length ? P.rough : P.pts.map(() => 0);
      // resample to sp / 2, flags carried: a point between two roughened ones is roughened
      const src = [], fl = [], m0 = P.pts.length;
      for (let i = 0; i < m0; i++) {
        const a = P.pts[i], fa = F[i]; src.push(a); fl.push(fa);
        if (!P.closed && i === m0 - 1) break;
        const b = P.pts[(i + 1) % m0], fb = F[(i + 1) % m0], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.floor(d / (sp / 2));
        for (let j = 1; j <= k; j++) { const t = j / (k + 1); src.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); fl.push(fa && fb ? 1 : 0); }
      }
      const m = src.length, out = [], of = [];
      let run = 0, last = null;
      for (let i = 0; i < m; i++) {
        const p = src[i], f = falloff(Math.hypot(p[0] - cx, p[1] - cy), r);
        if (!f || fl[i] || (!P.closed && (i === 0 || i === m - 1))) { out.push(p); of.push(fl[i]); if (!fl[i]) { run = 0; last = null; } continue; }
        if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < sp * 0.9) continue;   // spaced out under the brush
        const a = src[(i - 1 + m) % m], b = src[(i + 1) % m], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1;
        const k = size * f * (run % 2 ? -1 : 1);
        out.push([r3(p[0] - ty / L * k), r3(p[1] + tx / L * k)]); of.push(1); run++; last = p; n++;
      }
      P.pts = out; P.rough = of;
    }
    return n;
  }
  /** a few passes of Smooth over every point (the tests' and Smooth's own) */
  function smoothPolys(polys, passes, k) { for (let i = 0; i < (passes || 1); i++) for (const P of polys) { const m = P.pts.length, prev = P.pts.map((p) => p.slice()); for (let j = 0; j < m; j++) { if (!P.closed && (j === 0 || j === m - 1)) continue; const a = prev[(j - 1 + m) % m], b = prev[(j + 1) % m], p = P.pts[j]; p[0] += ((a[0] + b[0]) / 2 - p[0]) * (k || 0.5); p[1] += ((a[1] + b[1]) / 2 - p[1]) * (k || 0.5); } } return polys; }
  /** polylines -> a vector path again (curves where smooth, corners kept) */
  function pathOf(polys) {
    const Q = Qf();
    return { subs: polys.filter((P) => P.pts.length >= 2).map((P) => { const o = Q.fromPolygon(P.pts.map(([x, y]) => [r3(x), r3(y)]), P.closed, 0.35, 40); o.op = P.op; return o; }) };
  }

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, T = E.tools, Q = Qf(), D0 = T && T.distort;
    if (!D0 || !Q || !E.liveSet) return;
    const bopt = Object.assign({ brush: "", size: 40, strength: 50, tooth: 6, spacing: 8 }, E.store.get("sculpt", {}));
    const keep = () => E.store.set("sculpt", bopt);
    const ok = (L) => !!(L && L.type === "shape" && L.shape && !L.shape.dim && !L.vblend && !L.locked);
    const kind = () => (isBrush(bopt.brush) ? bopt.brush : "");   // "" = the Distort tool's own kinds (Push / pull, Zipper, Twister)
    const setKind = (k) => { bopt.brush = isBrush(k) ? k : ""; keep(); };
    let st = null, hov = null, hold = null;
    const base = { options: D0.options, bindOptions: D0.bindOptions, down: D0.down, move: D0.move, up: D0.up, key: D0.key, leave: D0.leave };
    D0.options = function () {
      const k = kind(), on = isBrush(k);
      const brushes = `<span class="sep"></span><span style="color:var(--pc-dim)" title="Brushes: paint over a shape's edge">Brush</span>` + BRUSHES.map(([id, n]) => `<button type="button" class="ghost${k === id ? " on" : ""}" data-scb="${id}" title="${{ smear: "Drag the edge along", twirl: "Hold or drag: the edge turns round the brush (Alt: the other way)", attract: "The edge drawn in to the brush (Alt: repel)", repel: "The edge pushed out (Alt: attract)", roughen: "A jagged edge under the brush", smooth: "The bumps evened out" }[id]}">${n}</button>`).join("");
      if (!on) return base.options.call(this) + brushes;
      return `<span style="color:var(--pc-dim)">Paint over a vector shape's edge</span><span class="sep"></span>`
        + `<button type="button" class="ghost" data-scb="" title="Back to Push / pull, Zipper and Twister">⇔ ⩘ ꩜</button>` + brushes.replace('<span class="sep"></span>', "")
        + `<span class="sep"></span><label title="The brush's radius ([ and ])">Brush <input type="number" id="scR" min="2" max="1000" value="${bopt.size}" style="width:52px"></label>`
        + `<label title="How much each dab does">Strength <input type="number" id="scS" min="1" max="100" value="${bopt.strength}" style="width:46px">%</label>`
        + (k === "roughen" ? `<label title="How far the teeth stick out (px)">Size <input type="number" id="scT" min="1" max="200" value="${bopt.tooth}" style="width:46px"></label><label title="The teeth's spacing (px)">Spacing <input type="number" id="scP" min="2" max="200" value="${bopt.spacing}" style="width:46px"></label>` : "");
    };
    D0.bindOptions = function (o) {
      if (!isBrush(kind())) base.bindOptions.call(this, o);
      o.querySelectorAll("[data-scb]").forEach((b) => { b.onclick = () => { setKind(b.dataset.scb); E.renderOptions(); E.drawOverlay(); }; });
      const num = (id, key, a, z) => { const x = o.querySelector("#" + id); if (!x) return; x.addEventListener("keydown", (e) => e.stopPropagation()); x.onchange = () => { bopt[key] = clamp(Math.round(+x.value || bopt[key]), a, z); keep(); }; };
      num("scR", "size", 2, 1000); num("scS", "strength", 1, 100); num("scT", "tooth", 1, 200); num("scP", "spacing", 2, 200);
    };
    function dabAt(g, x, y, alt) {
      const k = g.k, r = bopt.size, s = bopt.strength / 100;
      if (k === "smear") { const dx = x - g.lx, dy = y - g.ly; if (!dx && !dy) return 0; return dab(g.polys, "smear", g.lx, g.ly, r, 0, dx, dy); }
      if (k === "twirl") return dab(g.polys, "twirl", x, y, r, (alt ? -1 : 1) * 0.12 * s);
      if (k === "attract" || k === "repel") return dab(g.polys, "attract", x, y, r, ((k === "repel") !== !!alt ? -1 : 1) * 0.15 * s);
      if (k === "smooth") return dab(g.polys, "smooth", x, y, r, 0.6 * s);
      if (k === "roughen") return roughen(g.polys, x, y, r, bopt.tooth * (0.4 + 0.6 * s), bopt.spacing, g.done);
      return 0;
    }
    const show = (g) => E.liveSet(g.L, (x) => { const sh = x.shape.kind === "path" ? x.shape : Q.toPathShape(x.shape); sh.path = pathOf(g.polys); delete sh.distort; delete sh.mesh; Q.syncShape(sh); x.shape = sh; });
    D0.down = function (e, fx, fy) {
      const k = kind(); if (!isBrush(k)) return base.down.call(this, e, fx, fy);
      const i = E.layerAt(Math.round(fx), Math.round(fy)); let L = i >= 0 ? S.layers[i] : null;
      const A = E.layer(); if (ok(A)) L = A;   // the picked shape keeps the brush (the edge is often just outside it)
      if (!ok(L)) { E.say("Brushes: pick a vector shape (a rectangle, an ellipse, a curve …), then paint over its edge; a text: make it a shape first"); return false; }
      if (S.layers[S.active] !== L) E.setActive(S.layers.indexOf(L));
      const path = L.shape.kind === "path" ? L.shape.path : Q.fromShape(L.shape);
      st = { L, k, polys: polysOf(path, 3), lx: fx, ly: fy, done: new Set(), n: 0, alt: e && e.altKey };   // polysOf makes new polylines: no P.rough left from a stroke before
      st.n += dabAt(st, fx, fy, st.alt); show(st);
      if (k === "twirl" || k === "attract" || k === "repel" || k === "smooth") hold = root.setInterval(() => { if (st) { st.n += dabAt(st, st.lx, st.ly, st.alt); show(st); E.drawOverlay(); } }, 60);
      E.drawOverlay();
    };
    D0.move = function (e, fx, fy) {
      if (!st) return base.move.call(this, e, fx, fy);
      const g = st, step = Math.max(1, bopt.size / 6), dist = Math.hypot(fx - g.lx, fy - g.ly); g.alt = e && e.altKey;
      if (dist < step && g.k !== "smear") { hov = [fx, fy]; return; }
      const n = Math.max(1, Math.ceil(dist / step)), x0 = g.lx, y0 = g.ly;
      for (let j = 1; j <= n; j++) { const x = x0 + (fx - x0) * j / n, y = y0 + (fy - y0) * j / n; g.n += dabAt(g, x, y, g.alt); g.lx = x; g.ly = y; }
      hov = [fx, fy]; show(g); E.drawOverlay();
    };
    D0.up = function () {
      if (!st) return base.up.call(this);
      if (hold) { root.clearInterval(hold); hold = null; }
      const g = st; st = null;
      if (!g.n) { E.cancelLive(); return; }
      E.commitLive(g.k); E.renderOptions(); E.drawOverlay();
      E.say(`${g.k}: ${g.L.shape.path.subs.reduce((a, s) => a + s.pts.length, 0)} nodes - [ ] change the brush, Ctrl+Z undoes the stroke`);
    };
    D0.hover = function (e, fx, fy) { hov = [fx, fy]; };
    D0.key = function (ev) {
      if (isBrush(kind()) && (ev.key === "[" || ev.key === "]")) { bopt.size = clamp(Math.round(bopt.size * (ev.key === "]" ? 1.2 : 1 / 1.2)), 2, 1000); keep(); E.renderOptions(); E.drawOverlay(); return true; }
      if (st && ev.key === "Escape") { if (hold) { root.clearInterval(hold); hold = null; } st = null; E.cancelLive(); E.drawOverlay(); return true; }
      return base.key ? base.key.call(this, ev) : false;
    };
    D0.leave = function () { hov = null; if (st) D0.up(); else if (base.leave) base.leave.call(this); E.drawOverlay(); };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (S.tool !== "distort" || !isBrush(kind()) || !hov) return;
      g.save(); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2.5 * px; g.beginPath(); g.arc(hov[0], hov[1], bopt.size, 0, 7); g.stroke();
      g.strokeStyle = "#2680eb"; g.lineWidth = 1.2 * px; g.beginPath(); g.arc(hov[0], hov[1], bopt.size, 0, 7); g.stroke();
      g.beginPath(); g.arc(hov[0], hov[1], 2 * px, 0, 7); g.stroke(); g.restore();
    });
    E.sculpt = { opt: bopt, setKind, kind, polysOf, pathOf };
  }

  const api = { BRUSHES, isBrush, falloff, polysOf, densify, dab, roughen, smoothPolys, pathOf, install };
  if (isNode) module.exports = api;
  if (root && root.document) root.PCSculpt = api;
})(typeof window !== "undefined" ? window : globalThis);
