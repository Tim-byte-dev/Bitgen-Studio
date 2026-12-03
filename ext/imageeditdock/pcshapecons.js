/* pcshapecons.js — 3.155.0: 2D CONSTRAINTS ON VECTOR SHAPES, no sketch mode (window.PCShapeCons).
 * Tim: "adding the 2d constraints will be good" (after "i would like constraints but i prefer our workstyle without the need to
 * go into a sketch mode"). A shape layer keeps its constraints in L.shape.cons = [{id, t, a, b?, v?, s?}] where a / b are
 * {s, i} - a SEGMENT (sub-path s, from anchor i to the next one) or a POINT (anchor i):
 *   horizontal / vertical (a seg) · parallel / perpendicular / equal (a, b segs) · len (a seg, v) · angle (a, b segs, v degrees,
 *   s = the side) · coincident (a, b points) · dist (a, b points, v) · fix (a point at its place, x / y)
 * They are solved by the CAD sketch's solver (pcsketch.js: the anchors as points, the segments as lines - a curved segment by
 * its chord), with the anchors just moved "heavy": drag an anchor with the Direct Selection / Pen tools (pcpen.js writePath ->
 * beforeWrite) and the others follow so every constraint still holds; an anchor's handles move with it.
 * The editor side: the 🧊 shape bar's 📐 Constraints (pcbodyshape.js calls renderBar) - click a segment / an anchor of the shape
 * (Shift = more), then ═ ‖ ∥ ⊥ = ↔ ∠ ● 📌; the constraints listed with their values (a value typed = the shape follows), ✕ takes
 * one off; glyphs beside the segments on the canvas. Pure: model / solvePath / measure / moved / glyphs (scripts/test-ie315500.js).
 */
(function (root) {
  "use strict";
  const K = () => root.PCSketch || (typeof require === "function" ? require("./pcsketch.js") : null);
  const Q = () => root.PCPath || (typeof require === "function" ? require("./pcpath.js") : null);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const KINDS = { horizontal: ["seg"], vertical: ["seg"], parallel: ["seg", "seg"], perpendicular: ["seg", "seg"], equal: ["seg", "seg"], len: ["seg"], angle: ["seg", "seg"], coincident: ["pt", "pt"], dist: ["pt", "pt"], fix: ["pt"] };
  const GLYPH = { horizontal: "═", vertical: "‖", parallel: "∥", perpendicular: "⊥", equal: "=", len: "↔", angle: "∠", coincident: "●", dist: "↔", fix: "📌" };
  const NAMES = { horizontal: "Horizontal", vertical: "Vertical", parallel: "Parallel", perpendicular: "Perpendicular", equal: "Equal length", len: "Length", angle: "Angle", coincident: "Coincident", dist: "Distance", fix: "Fixed" };
  const pid = (r) => "a" + r.s + "_" + r.i, sid = (r) => "g" + r.s + "_" + r.i;
  /** the segment {s, i} -> its two anchors (null when it is not there: an open sub's last anchor has no segment) */
  function segEnds(path, r) {
    const sub = path && path.subs && path.subs[r.s]; if (!sub || !(r.i >= 0) || r.i >= sub.pts.length) return null;
    const j = r.i + 1 < sub.pts.length ? r.i + 1 : sub.closed ? 0 : -1; return j < 0 || j === r.i ? null : [r.i, j];
  }
  const ptOk = (path, r) => !!(path && path.subs && path.subs[r.s] && r.i >= 0 && r.i < path.subs[r.s].pts.length);
  /** does the constraint still fit the path (its anchors / segments are there)? */
  function valid(path, c) { const k = KINDS[c.t]; if (!k) return false; return k.every((kind, n) => { const r = n ? c.b : c.a; return r && (kind === "seg" ? !!segEnds(path, r) : ptOk(path, r)); }); }
  /** the path + its constraints as a pcsketch model (every anchor a point, every segment a line) */
  function model(path, cons) {
    const s = { v: 1, seq: 0, pts: [], ents: [], cons: [], dims: [], style: {} };
    (path.subs || []).forEach((sub, si) => {
      sub.pts.forEach((a, i) => s.pts.push({ id: pid({ s: si, i }), x: a.x, y: a.y }));
      sub.pts.forEach((a, i) => { const e = segEnds(path, { s: si, i }); if (e) s.ents.push({ id: sid({ s: si, i }), t: "line", p1: pid({ s: si, i: e[0] }), p2: pid({ s: si, i: e[1] }) }); });
    });
    let n = 0;
    for (const c of cons || []) {
      if (!valid(path, c)) continue; const id = "c" + ++n;
      if (["horizontal", "vertical"].includes(c.t)) s.cons.push({ id, t: c.t, a: sid(c.a) });
      else if (["parallel", "perpendicular", "equal"].includes(c.t)) s.cons.push({ id, t: c.t, a: sid(c.a), b: sid(c.b) });
      else if (c.t === "coincident") s.cons.push({ id, t: "coincident", a: pid(c.a), b: pid(c.b) });
      else if (c.t === "fix") s.cons.push({ id, t: "fix", a: pid(c.a), x: +c.x, y: +c.y });
      else if (c.t === "len") s.dims.push({ id, t: "len", refs: [sid(c.a)], v: +c.v });
      else if (c.t === "dist") s.dims.push({ id, t: "dist", refs: [pid(c.a), pid(c.b)], v: +c.v });
      else if (c.t === "angle") s.dims.push({ id, t: "angle", refs: [sid(c.a), sid(c.b)], v: +c.v, s: c.s === -1 ? -1 : 1 });
    }
    return s;
  }
  /** solve: heavy = anchors [{s, i}] that keep (nearly) where they are -> {ok, path, err}; handles move with their anchor */
  function solvePath(path, cons, heavy, o) {
    const P = clone(path), s = model(P, cons);
    if (!s.cons.length && !s.dims.length) return { ok: true, path: P, err: 0 };
    const r = K().solve(s, { heavy: (heavy || []).map(pid), heavyW: (o && o.heavyW) || 1e6, maxIt: 120, always: false });
    if (!r.ok) return { ok: false, path: P, err: r.err };
    const at = new Map(s.pts.map((p) => [p.id, p]));
    P.subs.forEach((sub, si) => sub.pts.forEach((a, i) => {
      const q = at.get(pid({ s: si, i })); if (!q) return; const dx = q.x - a.x, dy = q.y - a.y; if (!dx && !dy) return;
      a.x = q.x; a.y = q.y; for (const [hx, hy] of [["ix", "iy"], ["ox", "oy"]]) if (a[hx] != null) { a[hx] += dx; a[hy] += dy; }
    }));
    return { ok: true, path: P, err: r.err };
  }
  /** the value a new length / angle / distance takes from the shape as it is (and the angle's side) */
  function measure(path, c) {
    const A = (r) => path.subs[r.s].pts[r.i], seg = (r) => { const e = segEnds(path, r); return [path.subs[r.s].pts[e[0]], path.subs[r.s].pts[e[1]]]; };
    if (c.t === "len") { const [p, q] = seg(c.a); return { v: Math.round(Math.hypot(q.x - p.x, q.y - p.y) * 1000) / 1000 }; }
    if (c.t === "dist") { const p = A(c.a), q = A(c.b); return { v: Math.round(Math.hypot(q.x - p.x, q.y - p.y) * 1000) / 1000 }; }
    if (c.t === "angle") {
      const [p1, q1] = seg(c.a), [p2, q2] = seg(c.b), u = [q1.x - p1.x, q1.y - p1.y], w = [q2.x - p2.x, q2.y - p2.y], cr = u[0] * w[1] - u[1] * w[0];
      return { v: Math.round(Math.abs(Math.atan2(cr, u[0] * w[0] + u[1] * w[1])) * 180 / Math.PI * 1000) / 1000, s: cr >= 0 ? 1 : -1 };
    }
    if (c.t === "fix") { const p = A(c.a); return { x: p.x, y: p.y }; }
    return {};
  }
  /** the anchors that moved from path a to path b (same layout) -> [{s, i}] */
  function moved(a, b, eps) {
    const out = [], e = eps == null ? 1e-6 : eps;
    (b.subs || []).forEach((sub, si) => sub.pts.forEach((p, i) => { const q = a.subs[si] && a.subs[si].pts[i]; if (!q || Math.abs(q.x - p.x) > e || Math.abs(q.y - p.y) > e) out.push({ s: si, i }); }));
    return out;
  }
  const sameLayout = (a, b) => !!(a && b && a.subs && b.subs && a.subs.length === b.subs.length && a.subs.every((s, i) => s.pts.length === b.subs[i].pts.length && !!s.closed === !!b.subs[i].closed));
  /** where each constraint's glyph goes: [{x, y, text, c}] - beside its first segment's middle, OUTSIDE the shape (away from its
   *  sub-path's middle); a 2nd / 3rd one on the same segment further out; a point's beside the point (outwards) */
  function glyphs(path, cons, off) {
    const out = [], d = off || 12, used = new Map();
    const mid = (si) => { const P = path.subs[si].pts; return [P.reduce((a, q) => a + q.x, 0) / P.length, P.reduce((a, q) => a + q.y, 0) / P.length]; };
    for (const c of cons || []) {
      if (!valid(path, c)) continue;
      const seg = KINDS[c.t][0] === "seg", key = (seg ? "g" : "a") + c.a.s + "_" + c.a.i, n = used.get(key) || 0; used.set(key, n + 1);
      const [cx, cy] = mid(c.a.s), k = d * (1 + 1.5 * n);
      let x, y;
      if (seg) {
        const e = segEnds(path, c.a), p = path.subs[c.a.s].pts[e[0]], q = path.subs[c.a.s].pts[e[1]], L = Math.hypot(q.x - p.x, q.y - p.y) || 1, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        let nx = -(q.y - p.y) / L, ny = (q.x - p.x) / L; if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
        x = mx + nx * k; y = my + ny * k;
      } else {
        const p = path.subs[c.a.s].pts[c.a.i], L = Math.hypot(p.x - cx, p.y - cy) || 1; x = p.x + (p.x - cx) / L * k; y = p.y + (p.y - cy) / L * k;
      }
      out.push({ x, y, text: GLYPH[c.t] + (c.v != null && ["len", "dist", "angle"].includes(c.t) ? " " + (Math.round(c.v * 100) / 100) + (c.t === "angle" ? "°" : "") : ""), c });
    }
    return out;
  }
  const pure = { KINDS, GLYPH, NAMES, segEnds, valid, model, solvePath, measure, moved, sameLayout, glyphs };

  /* ================================ the editor ================================ */
  function install(E) {
    const S = E.S, doc = E.doc || root.document;
    const CM = { on: false, picks: [], L: null };
    const rawOf = new WeakMap();                                         // the last path an edit wrote (before the solve)
    const say = (t) => (E.say ? E.say(t) : null);
    const shapeOf = (L) => (L && L.type === "shape" && L.shape && L.shape.kind !== "line" ? L.shape : null);
    const pathOf = (L) => { const sh = shapeOf(L); return sh ? (sh.kind === "path" ? sh.path : Q().fromShape(sh)) : null; };
    const consOf = (L) => { const sh = shapeOf(L); return sh && Array.isArray(sh.cons) ? sh.cons : []; };
    const repaint = () => { if (E.bar3d && E.bar3d.paint) E.bar3d.paint(); E.drawOverlay(); };
    /** pcpen.js writePath calls this first for a shape: the anchors that moved stay, the constraints move the rest */
    function beforeWrite(info, path, held) {
      const L = info && info.L, cons = consOf(L); if (!cons.length || !path) return path;
      const cur = L.shape.kind === "path" ? L.shape.path : null, last = rawOf.get(L);
      if (!cur || !sameLayout(cur, path)) { rawOf.delete(L); return path; }   // anchors added / taken away - written as it is
      const has = (list, r) => list.some((x) => x.s === r.s && x.i === r.i), fromCur = moved(cur, path);
      if (!fromCur.length) return path;                                   // no anchor moved (a handle, a corner / smooth switch)
      // the tools say which anchors the pointer moves (held, [[s, i]]): they stay where they are put. Otherwise: a drag writes the
      // path it started from + the move each time - the anchors under the pointer are the ones that changed since the last write
      // (the rest still sit where the drag began: the solve's places are kept, not those)
      let mv = fromCur;
      if (Array.isArray(held) && held.length) mv = held.map((h) => (Array.isArray(h) ? { s: h[0], i: h[1] } : { s: h.s, i: h.i })).filter((r) => ptOk(path, r));
      else if (last && sameLayout(last.raw, path)) { const fl = moved(last.raw, path); mv = fl.length ? fromCur.filter((r) => has(fl, r)) : last.mv.filter((r) => has(fromCur, r)); if (!mv.length) mv = last.mv.filter((r) => has(fromCur, r)); }
      rawOf.set(L, { raw: clone(path), mv });
      const n = path.subs.reduce((a, s) => a + s.pts.length, 0);
      if (!mv.length || mv.length >= n) return path;                     // nothing moved / the whole shape moved
      const base = clone(cur); for (const r of mv) base.subs[r.s].pts[r.i] = clone(path.subs[r.s].pts[r.i]);
      const res = solvePath(base, cons, mv); if (!res.ok) { say("📐 the constraints cannot all hold there - the anchor moves free"); return base; }
      return res.path;
    }
    /** pick on the canvas (📐 on): a segment / anchor of the active shape; Shift = add / take out */
    function pickAt(L, x, y) {
      const p = pathOf(L), z = S.zoom || 1; if (!p) return null;
      const a = Q().hitAnchor(p, x, y, 9 / z); if (a && a.part === "anchor") return { k: "pt", s: a.s, i: a.i };
      const g = Q().nearestSeg(p, x, y); if (g && g.d <= 7 / z) return { k: "seg", s: g.s, i: g.i };
      return null;
    }
    doc.addEventListener("pointerdown", (e) => {                         // on the document, capturing: before every stage tool
      if (!CM.on || e.button !== 0 || !E.pos || !S.w || !(e.target === E.stage || E.stage.contains(e.target))) return; const L = E.layer(); if (!shapeOf(L)) return;
      if (CM.L !== L.id) { CM.picks = []; CM.L = L.id; }
      const [x, y] = E.pos(e), h = pickAt(L, x, y); if (!h) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const i = CM.picks.findIndex((q) => q.k === h.k && q.s === h.s && q.i === h.i);
      if (e.shiftKey) { if (i >= 0) CM.picks.splice(i, 1); else CM.picks.push(h); } else CM.picks = [h];
      repaint();
    }, true);
    /** a constraint added to the active shape (one undo step) - solved at once (the first segment / point keeps its place) */
    function add(L, t) {
      const want = KINDS[t], P = CM.picks, segs = P.filter((q) => q.k === "seg"), pts = P.filter((q) => q.k === "pt");
      const need = { seg: want.filter((k) => k === "seg").length, pt: want.filter((k) => k === "pt").length };
      if (segs.length !== need.seg || pts.length !== need.pt) return say("📐 " + NAMES[t] + ": pick " + [need.seg && need.seg + " segment" + (need.seg > 1 ? "s" : ""), need.pt && need.pt + " anchor" + (need.pt > 1 ? "s" : "")].filter(Boolean).join(" + ") + " (Shift+click for the second)");
      const refs = (want[0] === "seg" ? segs : pts).map((q) => ({ s: q.s, i: q.i }));
      let ok = true;
      E.structOp("📐 " + NAMES[t].toLowerCase(), () => {
        if (L.shape.kind !== "path") L.shape = Q().toPathShape(L.shape);
        delete L.shape.gen; delete L.shape.media; if (L.shape.line && L.shape.line.spline) delete L.shape.line.spline;   // a live shape -> curves (as editing nodes does)
        const c = { id: "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t, a: refs[0] }; if (refs[1]) c.b = refs[1];
        Object.assign(c, measure(L.shape.path, c));
        const cons = (L.shape.cons || []).concat([c]), first = want[0] === "seg" ? (segEnds(L.shape.path, refs[0]) || []).map((i) => ({ s: refs[0].s, i })) : [refs[0]];
        const r = solvePath(L.shape.path, cons, ["parallel", "perpendicular", "equal", "angle", "coincident", "dist"].includes(t) ? first : []);
        if (!r.ok) { ok = false; return; }
        L.shape.cons = cons; L.shape.path = r.path; Q().syncShape(L.shape); E.D.rasterize(L);
      });
      if (!ok) return say("📐 " + NAMES[t] + " would fight the constraints already there - not added");
      rawOf.delete(L); CM.picks = []; E.refresh(); repaint(); say("📐 " + NAMES[t] + " - drag the anchors (Direct Selection) and it holds");
    }
    /** a value typed (length / distance / angle) or a constraint taken off - one undo step */
    function setCons(L, fn, label) {
      let ok = true;
      E.structOp(label, () => { const cons = clone(L.shape.cons || []); fn(cons); const r = solvePath(L.shape.path, cons, []); if (!r.ok) { ok = false; return; } L.shape.cons = cons; L.shape.path = r.path; Q().syncShape(L.shape); E.D.rasterize(L); });
      if (!ok) say("📐 that value cannot be met with the other constraints"); rawOf.delete(L); E.refresh(); repaint();
    }
    /** the 🧊 shape bar's 📐 part (pcbodyshape.js passes its box + btn / sep helpers) */
    function renderBar(box, L, btn, sep) {
      const shape = shapeOf(L); if (!shape) return false;
      btn(CM.on ? "📐 Constraints ✓" : "📐 Constraints", "2D constraints on this shape (no sketch mode): click a segment or an anchor, Shift+click another, then pick a constraint - dragging the anchors (Direct Selection) keeps them", () => { CM.on = !CM.on; CM.picks = []; CM.L = L.id; repaint(); }, "pcConsMode");
      if (!CM.on) return false;
      if (CM.L !== L.id) { CM.picks = []; CM.L = L.id; }
      const P = CM.picks, ns = P.filter((q) => q.k === "seg").length, np = P.filter((q) => q.k === "pt").length;
      box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: P.length ? (ns ? ns + " segment" + (ns > 1 ? "s" : "") : "") + (ns && np ? " + " : "") + (np ? np + " anchor" + (np > 1 ? "s" : "") : "") + " picked" : "click a segment / anchor (Shift = more)" }));
      const B = (t, need) => btn(GLYPH[t] + " " + NAMES[t], NAMES[t] + " - needs " + need, () => add(L, t), "pcCons_" + t);
      if (ns === 1 && !np) { B("horizontal", "1 segment"); B("vertical", "1 segment"); B("len", "1 segment (its length now - type another after)"); }
      if (ns === 2 && !np) { B("parallel", "2 segments"); B("perpendicular", "2 segments"); B("equal", "2 segments"); B("angle", "2 segments"); }
      if (np === 2 && !ns) { B("coincident", "2 anchors"); B("dist", "2 anchors"); }
      if (np === 1 && !ns) B("fix", "1 anchor");
      sep();
      const cons = consOf(L);
      cons.forEach((c, n) => {
        const w = doc.createElement("label"); w.className = "pcconsitem"; w.title = NAMES[c.t] + (valid(pathOf(L), c) ? "" : " - its anchors are gone (it is skipped)");
        w.appendChild(doc.createTextNode(GLYPH[c.t] + (["len", "dist", "angle"].includes(c.t) ? "" : " " + NAMES[c.t])));
        if (["len", "dist", "angle"].includes(c.t)) {
          const i = doc.createElement("input"); i.type = "text"; i.value = c.v; i.style.width = "52px"; i.id = "pcConsV" + n;
          i.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") i.blur(); if (e.key === "Escape") { i.value = c.v; i.blur(); } };
          i.onchange = () => { const v = parseFloat(i.value); if (!(v >= 0)) { i.value = c.v; return; } setCons(L, (cs) => { cs[n].v = v; }, "📐 " + NAMES[c.t].toLowerCase() + " " + v); };
          w.appendChild(i); if (c.t === "angle") w.appendChild(doc.createTextNode("°"));
        }
        const x = doc.createElement("button"); x.type = "button"; x.className = "kxsm"; x.textContent = "✕"; x.title = "Take this constraint off"; x.id = "pcConsX" + n;
        x.onclick = () => setCons(L, (cs) => { cs.splice(n, 1); }, "📐 take a constraint off"); w.appendChild(x); box.appendChild(w);
      });
      if (!cons.length) box.appendChild(Object.assign(doc.createElement("span"), { className: "pc3h", textContent: "no constraints yet" }));
      return true;
    }
    /* the canvas: the picks (orange) + every constraint's glyph (the active shape) */
    E.overlayHooks.push((g, px) => {
      const L = S.w ? E.layer() : null, sh = shapeOf(L); if (!sh) return; const p = pathOf(L), cons = consOf(L), z = px || 1 / (S.zoom || 1);
      if (!cons.length && !(CM.on && CM.picks.length)) return;
      g.save();
      if (CM.on && CM.L === L.id) for (const q of CM.picks) {
        g.strokeStyle = "#f5a623"; g.fillStyle = "#f5a623"; g.lineWidth = 3 * z;
        if (q.k === "seg") { const e = segEnds(p, q); if (!e) continue; const a = p.subs[q.s].pts[e[0]], b = p.subs[q.s].pts[e[1]]; g.beginPath(); g.moveTo(a.x, a.y); g.bezierCurveTo(a.ox, a.oy, b.ix, b.iy, b.x, b.y); g.stroke(); }
        else { const a = p.subs[q.s] && p.subs[q.s].pts[q.i]; if (!a) continue; g.beginPath(); g.arc(a.x, a.y, 5 * z, 0, Math.PI * 2); g.fill(); }
      }
      g.font = "bold " + Math.round(11 * z) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
      for (const gl of glyphs(p, cons, 12 * z)) { const w = g.measureText(gl.text).width + 6 * z; g.fillStyle = "rgba(38,128,235,.92)"; g.fillRect(gl.x - w / 2, gl.y - 8 * z, w, 16 * z); g.fillStyle = "#fff"; g.fillText(gl.text, gl.x, gl.y + 0.5 * z); }
      g.restore();
    });
    E.shapeCons = { beforeWrite, renderBar, key: (L) => [CM.on, CM.L === (L && L.id) ? CM.picks.map((q) => q.k + q.s + "_" + q.i).join() : "", JSON.stringify(consOf(L))], on: () => CM.on, set: (v) => { CM.on = !!v; CM.picks = []; repaint(); }, picks: () => CM.picks.slice(), pick: (h, add) => { if (add) CM.picks.push(h); else CM.picks = [h]; repaint(); }, add: (t) => add(E.layer(), t), setCons };
  }
  const api = Object.assign({ install }, pure);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PCShapeCons = api;
})(typeof window !== "undefined" ? window : globalThis);
