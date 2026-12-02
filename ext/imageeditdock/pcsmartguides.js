/* pcsmartguides.js — SMART GUIDES (3.123.0), window.PCSmartGuides.
 *
 * Tim (verbatim): "complete these and next please" - docs/ILLUSTRATOR-GAP.md Round F item 2 (Smart Guides).
 *
 *   VIEW ▸ SMART GUIDES (on at first): while the Move tool drags a layer, it SNAPS to the other layers' edges and centres
 *   (left / centre / right, top / middle / bottom) even when View ▸ Snap To ▸ Objects is off, and shows a solid magenta
 *   guide BETWEEN the layer and the ones it lines up with, named ("left", "centre", …). EQUAL SPACING: a gap to the next
 *   layer in the row (or column) that matches a gap between two other layers there snaps to it, and both gaps are drawn
 *   with their size. Snapping to guidelines / the grid (pcguides.js) wins where it already snapped; Alt while dragging =
 *   no smart snapping.
 * Pure (Node: scripts/test-ie312300.js): smartSnap.
 */
(function (root) {
  "use strict";
  const XK = ["left", "centre", "right"], YK = ["top", "middle", "bottom"];
  const xs = (b) => [b.x, b.x + b.w / 2, b.x + b.w], ys = (b) => [b.y, b.y + b.h / 2, b.y + b.h];
  /** a moved box b against the other boxes -> {dx, dy (the extra shift), lines: [{axis "x" | "y", v, a, b (its span), k}],
   *  gaps: [{axis, from, to, at (the cross position), size}]}. tol in picture px; skipX / skipY = that axis already snapped */
  function smartSnap(b, others, tol, skipX, skipY) {
    const out = { dx: 0, dy: 0, lines: [], gaps: [] };
    const best = (mine, theirs) => { let r = null; mine.forEach((c, i) => theirs.forEach((t) => { const d = t.v - c; if (Math.abs(d) <= tol && (!r || Math.abs(d) < Math.abs(r.d) - 1e-9)) r = { d, i, v: t.v }; })); return r; };
    const tx = [], ty = []; for (const o of others) { xs(o).forEach((v, i) => tx.push({ v, i })); ys(o).forEach((v, i) => ty.push({ v, i })); }
    const ax = skipX ? null : best(xs(b), tx), ay = skipY ? null : best(ys(b), ty);
    if (ax) out.dx = ax.d; if (ay) out.dy = ay.d;
    // equal spacing (an axis without an edge / centre match): the gap to the nearest neighbour in the row = a gap between two others in that row
    const spacing = (axis) => {
      const lo = axis === "x" ? "x" : "y", sz = axis === "x" ? "w" : "h", co = axis === "x" ? "y" : "x", cs = axis === "x" ? "h" : "w";
      const B = Object.assign({}, b, { x: b.x + out.dx, y: b.y + out.dy });
      const row = others.filter((o) => o[co] < B[co] + B[cs] && o[co] + o[cs] > B[co]).sort((p, q) => p[lo] - q[lo]);
      if (row.length < 2) return null;
      const known = []; for (let i = 0; i + 1 < row.length; i++) { const g = row[i + 1][lo] - (row[i][lo] + row[i][sz]); if (g > 0.5) known.push({ g, a: row[i], b: row[i + 1] }); }
      const before = row.filter((o) => o[lo] + o[sz] <= B[lo] + tol).pop(), after = row.find((o) => o[lo] >= B[lo] + B[sz] - tol);
      let r = null;
      for (const k of known) {
        if (before && k.a !== before) { const d = before[lo] + before[sz] + k.g - B[lo]; if (Math.abs(d) <= tol && (!r || Math.abs(d) < Math.abs(r.d))) r = { d, k, n: before, side: "before" }; }
        if (after && k.b !== after) { const d = after[lo] - k.g - (B[lo] + B[sz]); if (Math.abs(d) <= tol && (!r || Math.abs(d) < Math.abs(r.d))) r = { d, k, n: after, side: "after" }; }
      }
      return r;
    };
    if (!ax && !skipX) { const s = spacing("x"); if (s) { out.dx = s.d; out.eqX = s; } }
    if (!ay && !skipY) { const s = spacing("y"); if (s) { out.dy = s.d; out.eqY = s; } }
    // what to draw (after the shift): the lines through every match + the equal gaps
    const B = Object.assign({}, b, { x: b.x + out.dx, y: b.y + out.dy });
    const linesOn = (axis) => {
      const mine = axis === "x" ? xs(B) : ys(B), K = axis === "x" ? XK : YK;
      mine.forEach((v, i) => {
        const hits = others.filter((o) => (axis === "x" ? xs(o) : ys(o)).some((w) => Math.abs(w - v) < 0.01)); if (!hits.length) return;
        const span = hits.concat([B]).map((o) => (axis === "x" ? [o.y, o.y + o.h] : [o.x, o.x + o.w]));
        out.lines.push({ axis, v, a: Math.min(...span.map((s) => s[0])), b: Math.max(...span.map((s) => s[1])), k: K[i] });
      });
    };
    if (ax || out.eqX === undefined) linesOn("x"); if (ay || out.eqY === undefined) linesOn("y");
    for (const [axis, s] of [["x", out.eqX], ["y", out.eqY]]) {
      if (!s) continue;
      const lo = axis === "x" ? "x" : "y", sz = axis === "x" ? "w" : "h", co = axis === "x" ? "y" : "x", cs = axis === "x" ? "h" : "w";
      const mid = (p, q) => (Math.max(p[co], q[co]) + Math.min(p[co] + p[cs], q[co] + q[cs])) / 2;
      out.gaps.push({ axis, from: s.k.a[lo] + s.k.a[sz], to: s.k.b[lo], at: mid(s.k.a, s.k.b), size: Math.round(s.k.g * 100) / 100 });
      const [p, q] = s.side === "before" ? [s.n, B] : [B, s.n];
      out.gaps.push({ axis, from: p[lo] + p[sz], to: q[lo], at: mid(p, q), size: Math.round(s.k.g * 100) / 100 });
    }
    return out;
  }

  function install(E) {
    const S = E.S, D = E.D, say = E.say, store = E.store;
    if (!E.ui || !E.ui.addCmd || !E.snapPos || !E.dockers || !E.dockers.boxOf) return;
    const opt = Object.assign({ on: true }, store.get("smartguides", {}));
    let start = null, shown = null;
    /** the boxes to line up with: every shown layer but the one moved (and what is in it), groups, adjustments, fills and full-picture pixels */
    function others(L) {
      const skip = new Set([L].concat(L.type === "group" ? D.descendants(S.layers, L.id) : []));
      const out = [];
      for (const X of S.layers) {
        if (skip.has(X) || !D.shown(S.layers, X) || X.type === "group" || X.type === "adjust" || X.type === "fill") continue;
        if (E.isolate && !E.isolate.inside(X)) continue;                   // 3.125.0: isolated - only the group's parts
        const b = E.dockers.boxOf(X); if (b && b.w > 0 && b.h > 0 && !(X.type === "pixel" && b.w >= S.w - 1 && b.h >= S.h - 1)) out.push(b);
      }
      return out;
    }
    const tol = () => 7 / Math.max(0.05, S.zoom || 1);
    const prev = E.snapPos;
    E.snapPos = function (e, p) {
      const q = prev.apply(this, arguments);
      if (!opt.on || S.tool !== "move" || !S.w || !e) { shown = null; return q; }
      if (e.type === "pointerdown") { const L = E.layer(); const b = L ? E.dockers.boxOf(L) : null; start = L && b && b.w > 0 ? { L, b, x: p[0], y: p[1], others: others(L) } : null; shown = null; return q; }
      if (!start || !S.drag || e.altKey) { shown = null; if (e.type === "pointerup") start = null; return q; }
      // pcguides may have snapped an axis already (a guideline / the grid): leave that axis
      const sx = Math.abs(q[0] - p[0]) > 1e-6, sy = Math.abs(q[1] - p[1]) > 1e-6;
      const b = Object.assign({}, start.b, { x: start.b.x + q[0] - start.x, y: start.b.y + q[1] - start.y });
      const r = smartSnap(b, start.others, tol(), sx, sy);
      shown = r.lines.length || r.gaps.length ? r : null;
      if (e.type === "pointerup") { start = null; shown = null; }
      return [q[0] + r.dx, q[1] + r.dy];
    };
    (E.overlayHooks = E.overlayHooks || []).push((g, px) => {
      if (!shown || !opt.on || !S.drag) return;
      const z = px || 1 / Math.max(0.05, S.zoom || 1);
      g.save(); g.strokeStyle = g.fillStyle = "#ff2fa8"; g.lineWidth = z; g.font = `${11 * z}px sans-serif`; g.textBaseline = "bottom";
      for (const l of shown.lines) {
        g.beginPath(); if (l.axis === "x") { g.moveTo(l.v, l.a); g.lineTo(l.v, l.b); } else { g.moveTo(l.a, l.v); g.lineTo(l.b, l.v); } g.stroke();
        for (const t of [l.a, l.b]) { const [x, y] = l.axis === "x" ? [l.v, t] : [t, l.v]; g.beginPath(); g.moveTo(x - 3 * z, y - 3 * z); g.lineTo(x + 3 * z, y + 3 * z); g.moveTo(x + 3 * z, y - 3 * z); g.lineTo(x - 3 * z, y + 3 * z); g.stroke(); }
        const [tx, ty] = l.axis === "x" ? [l.v + 3 * z, l.a - 2 * z] : [l.a, l.v - 2 * z]; g.fillText(l.k, tx, ty);
      }
      for (const gp of shown.gaps) {
        g.beginPath(); if (gp.axis === "x") { g.moveTo(gp.from, gp.at); g.lineTo(gp.to, gp.at); } else { g.moveTo(gp.at, gp.from); g.lineTo(gp.at, gp.to); } g.stroke();
        const [tx, ty] = gp.axis === "x" ? [(gp.from + gp.to) / 2 - 10 * z, gp.at - 3 * z] : [gp.at + 4 * z, (gp.from + gp.to) / 2]; g.fillText("↔ " + gp.size, tx, ty);
      }
      g.restore();
    });
    E.ui.addCmd("view.smartguides", "Smart Guides", "", () => { opt.on = !opt.on; store.set("smartguides", opt); say("Smart Guides " + (opt.on ? "on - the Move tool lines layers up with each other (Alt = not now)" : "off")); }, { checked: () => opt.on });
    const M = E.ui.MENUS.find(([x]) => x === "View"); if (M) M[1].push("view.smartguides");
    E.smartGuides = { opt, state: () => shown, smartSnap };
  }

  const api = { smartSnap, install };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) root.PCSmartGuides = api;
})(typeof window !== "undefined" ? window : globalThis);
