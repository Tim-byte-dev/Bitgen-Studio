/* pcstar.js — THE STAR AND POLYGON EDITED THE USUAL VECTOR-SUITE WAY: SYMMETRIC NODES (3.239.0), window.PCStar.
 *
 * Tim (verbatim): "can you make the star tool like coreldraws star tool, so user can select number of points, all the points
 * move when 1 point moves, user can add a node to the segment and it is automatically added to all segments, when that node
 * moves all the nodes move, but also allow segments to be curved with bezier handles on the selected node"
 *
 * A live star / polygon (pcdraw.js L.shape.gen {type: "star" | "polygon", frame, points | sides, sharp}) keeps ONE WEDGE -
 * gen.unit: the nodes from one point up to the next, in the unit circle of its frame (the top point = (0, -1)) - and the
 * whole shape is that wedge turned n times (genPath -> path()). So:
 *   POINTS / SIDES   the bar's field (Star / Polygon tool, or the Shape tool on it): the wedge is re-spread for the new count
 *                    (retarget - each node keeps its distance from the middle and its handles' directions).
 *   SHARPNESS        the inner nodes (role "i") go to the sharpness's radius.
 *   DRAG A NODE      every copy of it moves the same way (turned with its copy); Ctrl = straight in / out (keeps its angle).
 *   ADD A NODE       double-click a segment (or right-click ▸ + Add node, or ＋ with a node picked = the middle of the segment
 *                    after it): the same node lands on EVERY segment; the curve keeps its shape (exact split).
 *   CURVES           the picked node shows its two handles - a straight side's handle sits a third of the way along it
 *                    (dashed): drag it and that side curves, on every copy. Alt = only that side (cusp); C / S / Y = cusp /
 *                    smooth / symmetrical; right-click ▸ ⌒ To curve / ╱ To line; drag a segment = bend it.
 *   DELETE           double-click a node / Delete: that node leaves every copy (one stays).
 *   ↺ RESET          back to the plain star (the nodes edited away); Ctrl+Q (Convert to curves) frees every node.
 * The Shape tool (F10) on a live star / polygon does all this instead of turning it into curves; the Star / Polygon tool does it
 * too on the picked one (a press away from its nodes still draws a new one). Every edit is one undo step.
 * Pure (Node: scripts/test-ie323900.js): nOf, irOf, unitDefault, unitOf, path, ctx, fromCtx, unitPt, moveNode, moveHandle, bend,
 * insert, remove, setType, segLine, segCurve, retarget, adapt, reset, handleSpots.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports;
  const Q = isNode ? require("./pcpath.js") : root.PCPath;
  const B = isNode ? require("./pcbezier.js") : root.PCBez;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const r7 = (v) => Math.round(v * 1e7) / 1e7;
  const KEYS = [["x", "y"], ["ix", "iy"], ["ox", "oy"]];

  /** the shape's count: a star's points, a polygon's sides */
  const nOf = (g) => clamp(Math.round(+(g.type === "polygon" ? g.sides : g.points) || 5), 3, 500);
  /** the inner nodes' distance from the middle for a sharpness 1..99 (pcdraw starPath's) */
  const irOf = (sharp) => clamp(1 - (+sharp || 53) / 100, 0.01, 0.99) * 0.95 + 0.02;
  /** an anchor turned by t about the middle (handles with it) */
  function rotA(a, t) {
    const o = clone(a); if (!t) return o;
    const c = Math.cos(t), s = Math.sin(t);
    for (const [kx, ky] of KEYS) { const x = a[kx], y = a[ky]; o[kx] = x * c - y * s; o[ky] = x * s + y * c; }
    return o;
  }
  /** the plain wedge: the top point (+ the inner point half a step on, for a star) */
  function unitDefault(g) {
    const top = Object.assign(Q.anchor(0, -1), { role: "o" });
    if (g.type === "polygon") return [top];
    const n = nOf(g), ir = irOf(g.sharp), a = -Math.PI / 2 + Math.PI / n;
    return [top, Object.assign(Q.anchor(r7(Math.cos(a) * ir), r7(Math.sin(a) * ir)), { role: "i" })];
  }
  const unitOf = (g) => (g.unit && g.unit.length ? g.unit : unitDefault(g));
  /** unit circle -> the canvas (the frame's size, turn and place) and back */
  function toF(f, u, v) {
    let x = u * f.w / 2, y = v * f.h / 2;
    if (f.rot) { const c = Math.cos(f.rot), s = Math.sin(f.rot); [x, y] = [x * c - y * s, x * s + y * c]; }
    return [f.cx + x, f.cy + y];
  }
  function fromF(f, x, y) {
    let dx = x - f.cx, dy = y - f.cy;
    if (f.rot) { const c = Math.cos(-f.rot), s = Math.sin(-f.rot); [dx, dy] = [dx * c - dy * s, dx * s + dy * c]; }
    return [f.w > 1e-9 ? dx / (f.w / 2) : 0, f.h > 1e-9 ? dy / (f.h / 2) : 0];
  }
  /** the whole outline: the wedge turned n times, in the frame */
  function path(g) {
    const n = nOf(g), U = unitOf(g), f = g.frame, pts = [];
    for (let k = 0; k < n; k++) for (const a of U) {
      const b = rotA(a, k * TAU / n), [x, y] = toF(f, b.x, b.y), [ix, iy] = toF(f, b.ix, b.iy), [ox, oy] = toF(f, b.ox, b.oy);
      const o = Q.anchor(r3(x), r3(y), r3(ix), r3(iy), r3(ox), r3(oy), !!a.smooth); if (a.sym && a.smooth) o.sym = true;
      pts.push(o);
    }
    return { subs: [{ closed: true, op: "add", pts }] };
  }
  /** the wedge as an open path WITH its neighbours: [the previous copy's last node, the wedge's nodes, the next copy's first] -
   *  node j of the wedge is index j + 1, so every edit sees both sides of it */
  function ctx(g) {
    const U = unitOf(g), T = TAU / nOf(g);
    return { subs: [{ closed: false, op: "add", pts: [rotA(U[U.length - 1], -T)].concat(U.map(clone), [rotA(U[0], T)]) }] };
  }
  const moved = (a, b, k) => Math.abs(a[k + "x"] - b[k + "x"]) > 1e-9 || Math.abs(a[k + "y"] - b[k + "y"]) > 1e-9;
  /** the wedge back from an edited ctx (c0 = before): the nodes between the two neighbours; a neighbour's changed handle
   *  (the side shared with the next / previous copy) goes onto the wedge's first / last node, turned back */
  function fromCtx(g, c0, c) {
    const T = TAU / nOf(g), p0 = c0.subs[0].pts, p = c.subs[0].pts, L = p.length;
    const main = p.slice(1, L - 1).map(clone); if (!main.length) return null;
    const first = p[0], first0 = p0[0], last = p[L - 1], last0 = p0[p0.length - 1];
    const flags = (dst, src, src0) => { if (!!src.smooth !== !!src0.smooth || !!src.sym !== !!src0.sym) { dst.smooth = !!src.smooth; if (src.sym) dst.sym = true; else delete dst.sym; } };
    if (moved(last, last0, "i")) { const r = rotA(last, -T); main[0].ix = r.ix; main[0].iy = r.iy; }
    flags(main[0], last, last0);
    const e = main[main.length - 1];
    if (moved(first, first0, "o")) { const r = rotA(first, T); e.ox = r.ox; e.oy = r.oy; }
    flags(e, first, first0);
    for (const a of main) for (const [kx, ky] of KEYS) { a[kx] = r7(a[kx]); a[ky] = r7(a[ky]); }
    return main;
  }
  function withCtx(g, fn) {
    const c0 = ctx(g), c = fn(Q.clone(c0)); if (!c) return null;
    const unit = fromCtx(g, c0, c); if (!unit) return null;
    const out = clone(g); out.unit = unit; return out;
  }
  /** a canvas point in copy k's place -> the wedge's own place (unit circle, turned back to copy 0) */
  function unitPt(g, k, x, y) {
    const [u, v] = fromF(g.frame, x, y), t = -k * TAU / nOf(g), c = Math.cos(t), s = Math.sin(t);
    return [u * c - v * s, u * s + v * c];
  }
  const delta = (g, k, x0, y0, x1, y1) => { const a = unitPt(g, k, x0, y0), b = unitPt(g, k, x1, y1); return [b[0] - a[0], b[1] - a[1]]; };
  /** node j dragged (x0, y0) -> (x1, y1) on copy k: every copy moves; radial = only in / out (it keeps its angle) */
  function moveNode(g, k, j, x0, y0, x1, y1, radial) {
    let [du, dv] = delta(g, k, x0, y0, x1, y1);
    const a = unitOf(g)[j]; if (!a) return null;
    if (radial) { const r = Math.hypot(a.x, a.y); if (r > 1e-9) { const ux = a.x / r, uy = a.y / r, d = du * ux + dv * uy; du = ux * d; dv = uy * d; } }
    return withCtx(g, (c) => Q.moveAnchors(c, [[0, j + 1]], du, dv));
  }
  /** node j's in / out handle put at (x, y) on copy k (a straight side's handle too: that side curves); cusp = only that side */
  function moveHandle(g, k, j, which, x, y, cusp) {
    const [u, v] = unitPt(g, k, x, y);
    return withCtx(g, (c) => Q.dragHandle(c, 0, j + 1, which, u, v, cusp));
  }
  /** segment j (node j -> the next) bent so its point at t follows the drag */
  function bend(g, k, j, t, x0, y0, x1, y1) {
    const [du, dv] = delta(g, k, x0, y0, x1, y1);
    return withCtx(g, (c) => B.bendSegment(c, 0, j + 1, t, du, dv));
  }
  /** a node at t on segment j - on every copy (the curve keeps its shape) */
  const insert = (g, j, t) => withCtx(g, (c) => Q.insertAt(c, 0, j + 1, t));
  /** node j off every copy (one node stays) */
  function remove(g, j) { const U = unitOf(g); if (U.length <= 1 || !U[j]) return null; const out = clone(g); out.unit = U.filter((_, i) => i !== j).map(clone); return out; }
  const setType = (g, j, type) => withCtx(g, (c) => B.nodeType(c, 0, j + 1, type));
  const segLine = (g, j) => withCtx(g, (c) => B.toLine(c, 0, j + 1));
  const segCurve = (g, j) => withCtx(g, (c) => B.toCurve(c, 0, j + 1));
  /** the wedge for a new count: each node's angle from the top scaled by n0 / n1 (handles turned with it, distances kept) */
  function retarget(U, n0, n1) { if (n0 === n1) return U.map(clone); return U.map((a) => { const rel = Math.atan2(a.x, -a.y); return rotA(a, rel * (n0 / n1 - 1)); }); }
  /** g1 = g0 with the bar's change: the wedge follows a new count / sharpness */
  function adapt(g0, g1) {
    if (!g1.unit || !g1.unit.length) return g1;
    const n0 = nOf(g0), n1 = nOf(g1);
    if (n0 !== n1) g1.unit = retarget(g1.unit, n0, n1);
    if (g1.type === "star" && +g1.sharp !== +g0.sharp) {
      const ir = irOf(g1.sharp);
      g1.unit = g1.unit.map((a) => {
        const r = Math.hypot(a.x, a.y); if (a.role !== "i" || r < 1e-9) return a;
        const dx = a.x * ir / r - a.x, dy = a.y * ir / r - a.y;
        return Object.assign({}, a, { x: r7(a.x + dx), y: r7(a.y + dy), ix: r7(a.ix + dx), iy: r7(a.iy + dy), ox: r7(a.ox + dx), oy: r7(a.oy + dy) });
      });
    }
    return g1;
  }
  const reset = (g) => { const o = clone(g); delete o.unit; return o; };
  /** the handles of node (k, j) on the canvas path P: real ones, or - on a straight side - a third of the way along it (ghost) */
  function handleSpots(P, m, k, j) {
    const pts = P.subs[0].pts, N = pts.length, i = k * m + j, a = pts[i]; if (!a) return [];
    const prev = pts[(i - 1 + N) % N], next = pts[(i + 1) % N], out = [];
    const has = (w) => Math.hypot(a[w + "x"] - a.x, a[w + "y"] - a.y) > 1e-6;
    out.push(has("i") ? { which: "in", x: a.ix, y: a.iy, ghost: false } : { which: "in", x: a.x + (prev.x - a.x) / 3, y: a.y + (prev.y - a.y) / 3, ghost: true });
    out.push(has("o") ? { which: "out", x: a.ox, y: a.oy, ghost: false } : { which: "out", x: a.x + (next.x - a.x) / 3, y: a.y + (next.y - a.y) / 3, ghost: true });
    return out;
  }
  const pure = { TAU, nOf, irOf, rotA, unitDefault, unitOf, toF, fromF, path, ctx, fromCtx, unitPt, moveNode, moveHandle, bend, insert, remove, setType, segLine, segCurve, retarget, adapt, reset, handleSpots };

  /* ================================ the editor (the Shape tool, the Star / Polygon tools) ================================ */
  function install(E) {
    const V = E.vline, T = E.tools;
    if (!Q || !B || !V || !T || !E.cdraw) return;
    const { S, D, say, doc } = E;
    const TOOLS = ["shapetool", "cstar", "cpolygon"];
    const R = () => 6 / (S.zoom || 1);
    const esc = (v) => String(v == null ? "" : v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const liveOf = (L) => (L && L.type === "shape" && L.shape && L.shape.kind === "path" && L.shape.gen && (L.shape.gen.type === "star" || L.shape.gen.type === "polygon") ? L : null);
    const cur = () => liveOf(E.layer());
    /** the shape's settings now (its frame follows a move / scale since it was made) */
    function genNow(L) { const g = clone(L.shape.gen); g.frame = E.cdraw.frameNow(L.shape.gen, L.shape.path); return g; }
    function apply(L, g) { L.shape.gen = g; L.shape.path = E.cdraw.genPath(g); Q.syncShape(L.shape); D.rasterize(L); }
    const once = (L, label, g) => { if (!g) return false; return V.once(label, () => apply(L, g)); };
    let took = false;         // the last press was the star's (pcselhl's click-picks-and-goes-to-Move leaves it alone)
    let sel = null;           // the picked node {id, k (the copy clicked), j (its place in the wedge)}
    let dr = null;            // a drag {type: node | handle | bend, L, g0, k, j, which, t, x0, y0, moved}
    const selOn = (L) => (sel && L && sel.id === L.id && sel.j < unitOf(L.shape.gen).length ? sel : null);
    /** what is under (x, y) on the live shape L: a handle of the picked node, a node, a segment */
    function hit(L, x, y) {
      const g = genNow(L), P = path(g), m = unitOf(g).length, r = R();
      const s = selOn(L);
      if (s) for (const h of handleSpots(P, m, s.k, s.j)) if (Math.hypot(h.x - x, h.y - y) <= r) return { part: "handle", which: h.which, k: s.k, j: s.j, g };
      const a = Q.hitAnchor(P, x, y, r);
      if (a && a.part === "anchor") return { part: "node", k: Math.floor(a.i / m), j: a.i % m, g };
      const ns = Q.nearestSeg(P, x, y);
      if (ns && ns.d <= r) return { part: "seg", k: Math.floor(ns.i / m), j: ns.i % m, t: ns.t, g };
      return null;
    }
    const word = (L) => (L.shape.gen.type === "polygon" ? "polygon" : "star");
    function down(e, x, y) {
      const L = cur(); if (!L || !S.w) return false;
      const h = hit(L, x, y); if (!h) return false;
      if (h.part === "node") { sel = { id: L.id, k: h.k, j: h.j }; E.renderOptions(); }
      if (h.part === "seg" && !(sel && sel.id === L.id)) sel = null;
      dr = { type: h.part === "seg" ? "bend" : h.part, L, g0: h.g, k: h.k, j: h.j, which: h.which, t: h.t, x0: x, y0: y, moved: false };
      E.drawOverlay(); return true;
    }
    function move(e, x, y) {
      if (!dr) return;
      // snapped against everything but this shape (its own nodes move with the pointer - they would hold it back)
      if (e && e.clientX != null && E.pos) { const raw = E.pos(e); [x, y] = E.snapPoint ? E.snapPoint(raw, dr.L) : raw; }
      if (!dr.moved && Math.hypot(x - dr.x0, y - dr.y0) < 2 / (S.zoom || 1)) return;
      dr.moved = true;
      const d = dr, g = d.type === "node" ? moveNode(d.g0, d.k, d.j, d.x0, d.y0, x, y, e.ctrlKey || e.metaKey)
        : d.type === "handle" ? moveHandle(d.g0, d.k, d.j, d.which, x, y, e.altKey)
          : bend(d.g0, d.k, d.j, d.t, d.x0, d.y0, x, y);
      if (g) { E.liveSet(d.L, (X) => apply(X, g)); E.drawOverlay(); }
    }
    function up() {
      const d = dr; dr = null; if (!d) return;
      if (!d.moved) { E.drawOverlay(); if (d.type === "node") say(`${word(d.L)}: node picked - drag it (every point follows), drag its handles to curve the sides, double-click a side to add a node`); return; }
      E.commitLive(d.type === "node" ? word(d.L) + ": move nodes" : d.type === "handle" ? word(d.L) + ": curve" : word(d.L) + ": bend sides");
      say(d.type === "node" ? `${word(d.L)}: every copy of that node moved (Ctrl = straight in / out)` : `${word(d.L)}: every side curved the same way (Alt = only that side of the node)`);
      E.renderOptions();
    }
    function addNodeAt(L, j, t) {
      const g = insert(genNow(L), j, t); if (!once(L, word(L) + ": add node", g)) return;
      const k = sel && sel.id === L.id ? sel.k : 0; sel = { id: L.id, k, j: j + 1 };
      say(`${word(L)}: a node on every side - drag it, or its handles to curve the sides`); E.drawOverlay(); E.renderOptions();
    }
    function delNode(L, j) {
      const g = remove(genNow(L), j); if (!g) return say(`${word(L)}: one node stays - ↺ Reset brings the plain ${word(L)} back`);
      once(L, word(L) + ": delete node", g); sel = null; E.drawOverlay(); E.renderOptions();
    }
    function dblclick(e, x, y) {
      const L = cur(); if (!L) return false;
      const h = hit(L, x, y); if (!h || h.part === "handle") return false;
      if (h.part === "node") delNode(L, h.j); else { sel = { id: L.id, k: h.k, j: h.j }; addNodeAt(L, h.j, h.t); }
      return true;
    }
    const picked = () => { const L = cur(), s = selOn(L); return L && s ? { L, s } : null; };
    function typeOf(p, type) { if (!p) return say("pick a node first - click it"); once(p.L, word(p.L) + ": " + type + " node", setType(genNow(p.L), p.s.j, type)); E.renderOptions(); }
    function seg(p, line) { if (!p) return say("pick a node first - the side after it changes"); once(p.L, word(p.L) + (line ? ": to line" : ": to curve"), (line ? segLine : segCurve)(genNow(p.L), p.s.j)); if (!line) say(`${word(p.L)}: the sides after that node are curves - drag their handles`); }
    function key(e) {
      const L = cur(); if (!L || e.ctrlKey || e.metaKey || e.altKey) return false;
      const s = selOn(L), k = e.key;
      if (!s) return false;
      if (k === "Delete" || k === "Backspace" || k === "-") { delNode(L, s.j); return true; }
      if (k === "+" || k === "Insert") { addNodeAt(L, s.j, 0.5); return true; }
      if (/^[csy]$/i.test(k)) { typeOf({ L, s }, { c: "cusp", s: "smooth", y: "symmetrical" }[k.toLowerCase()]); return true; }
      if (k === "Escape") { sel = null; E.drawOverlay(); E.renderOptions(); return true; }
      if (/^Arrow/.test(k)) {
        const n = e.shiftKey ? 10 : 1, g = genNow(L), P = path(g), a = P.subs[0].pts[s.k * unitOf(g).length + s.j];
        if (a) once(L, word(L) + ": nudge nodes", moveNode(g, s.k, s.j, a.x, a.y, a.x + (k === "ArrowLeft" ? -n : k === "ArrowRight" ? n : 0), a.y + (k === "ArrowUp" ? -n : k === "ArrowDown" ? n : 0)));
        return true;
      }
      return false;
    }
    function resetNodes() { const L = cur(); if (!L || !L.shape.gen.unit) return say("nothing to reset - the nodes are the plain " + (L ? word(L) : "star") + "'s"); once(L, word(L) + ": reset nodes", reset(genNow(L))); sel = null; E.renderOptions(); }
    /** the field's change from the Shape tool's bar: points / sides / sharpness, the wedge follows */
    function setField(k, v, L0) {
      const L = liveOf(L0) || cur(); if (!L) return;
      const g0 = genNow(L), g1 = clone(g0); g1[k] = v; if (JSON.stringify(g0[k]) === JSON.stringify(v)) return;
      once(L, word(L) + ": " + k, adapt(g0, g1)); E.renderOptions(); if (E.propbar && E.propbar.render) E.propbar.render();
    }
    const btn = (id, label, t, on) => `<button class="ghost vlb${on ? " on" : ""}" id="${id}" title="${esc(t)}">${label}</button>`;
    function nodeBar() {
      const p = picked(), a = p ? unitOf(p.L.shape.gen)[p.s.j] : null, t = a ? B.nodeTypeOf(a) : null;
      return btn("stAdd", "＋", "Add a node on every side - in the middle of the side after the picked node (+, or double-click a side)")
        + btn("stDel", "－", "Delete the picked node from every side (Delete, or double-click it)")
        + `<span class="sep"></span>` + btn("stLine", "⟋", "The sides after the picked node become straight") + btn("stCurve", "⌒", "The sides after the picked node become curves (drag their handles)")
        + `<span class="sep"></span>` + btn("stCusp", "∠", "Cusp: its handles move freely (C)", t === "cusp") + btn("stSmooth", "∿", "Smooth: its handles stay in line (S)", t === "smooth") + btn("stSym", "⇔", "Symmetrical: in line and the same length (Y)", t === "symmetrical")
        + `<span class="sep"></span>` + btn("stReset", "↺", "Reset: the plain star / polygon again (its nodes edited away)");
    }
    function bindNodeBar(o) {
      const on = (id, f) => { const b = o.querySelector("#" + id); if (b) b.onclick = f; };
      on("stAdd", () => { const p = picked(); if (!p) return say("pick a node first (or double-click a side)"); addNodeAt(p.L, p.s.j, 0.5); });
      on("stDel", () => { const p = picked(); if (!p) return say("pick a node first"); delNode(p.L, p.s.j); });
      on("stLine", () => seg(picked(), true)); on("stCurve", () => seg(picked(), false));
      on("stCusp", () => typeOf(picked(), "cusp")); on("stSmooth", () => typeOf(picked(), "smooth")); on("stSym", () => typeOf(picked(), "symmetrical"));
      on("stReset", () => resetNodes());
    }
    const HINT = "drag a node = every point moves (Ctrl = in / out only) · double-click a side = a node on every side · the picked node's handles curve the sides (dashed = a straight side's) · Alt = one side only · right-click for more · Ctrl+Q = plain curves";
    const hint = () => `<span class="pnhint" title="${esc(HINT)}">ⓘ</span>`;
    function shapeBar() {
      const L = cur(), g = L.shape.gen, pol = g.type === "polygon";
      const num = (id, v, min, max, title) => `<label title="${esc(title)}">${pol ? "⬠" : id === "stPts" ? "✦" : "◇"} <input type="number" id="${id}" min="${min}" max="${max}" step="1" value="${v}" style="width:52px"></label>`;
      return `<span style="color:var(--pc-dim)">${pol ? "Polygon" : "Star"}:</span>` + (pol ? num("stPts", g.sides, 3, 500, "Sides") : num("stPts", g.points, 3, 500, "Points") + num("stSh", g.sharp, 1, 99, "Sharpness"))
        + `<span class="sep"></span>` + nodeBar() + V.lineBar() + hint();
    }
    function bindShapeBar(o) {
      const L = cur(); if (!L) return;
      const pol = L.shape.gen.type === "polygon", p = o.querySelector("#stPts"), sh = o.querySelector("#stSh");
      if (p) p.onchange = () => setField(pol ? "sides" : "points", clamp(Math.round(+p.value || 5), 3, 500));
      if (sh) sh.onchange = () => setField("sharp", clamp(Math.round(+sh.value || 53), 1, 99));
      bindNodeBar(o); V.bindLineBar(o);
    }
    /* the tools: their own work unless the press is on the live star / polygon's nodes, handles or sides */
    for (const id of TOOLS) {
      const t = T[id]; if (!t || t._star) continue;
      const o = { down: t.down, move: t.move, up: t.up, dblclick: t.dblclick, key: t.key, options: t.options, bindOptions: t.bindOptions, leave: t.leave };
      const shapeTool = id === "shapetool", mineType = id === "cstar" ? "star" : id === "cpolygon" ? "polygon" : null;
      const owns = () => { const L = cur(); return !!L && (shapeTool || L.shape.gen.type === mineType); };
      Object.assign(t, {
        _star: true,
        down(e, x, y) { took = false; if (owns() && down(e, x, y)) { took = true; return; } return o.down ? o.down.call(this, e, x, y) : undefined; },
        move(e, x, y) { if (dr) return move(e, x, y); return o.move ? o.move.call(this, e, x, y) : undefined; },
        up(e, x, y) { if (dr) return up(e, x, y); return o.up ? o.up.call(this, e, x, y) : undefined; },
        dblclick(e, x, y) { if (owns() && dblclick(e, x, y)) return; return o.dblclick ? o.dblclick.call(this, e, x, y) : undefined; },
        key(e) { if (owns() && key(e)) return true; return o.key ? o.key.call(this, e) : false; },
        options() { if (shapeTool && owns()) return shapeBar(); const base = o.options ? o.options.call(this) : ""; return owns() ? base + `<span class="sep"></span>` + nodeBar() : base; },
        bindOptions(el) { if (shapeTool && owns()) return bindShapeBar(el); if (o.bindOptions) o.bindOptions.call(this, el); if (owns()) bindNodeBar(el); },
        leave() { if (dr) { if (dr.moved) E.cancelLive(); dr = null; } return o.leave ? o.leave.call(this) : undefined; },
      });
    }
    /* the nodes on the canvas: every node (the picked one's copies filled), the picked one's handles */
    E.overlayHooks.push((g, px) => {
      if (!TOOLS.includes(S.tool)) return;
      const L = cur(); if (!L) return;
      if (S.tool !== "shapetool" && L.shape.gen.type !== (S.tool === "cstar" ? "star" : "polygon")) return;
      if (E.cdraw.state && E.cdraw.state().dr) return;                   // drawing a new one
      const G = genNow(L), P = path(G), m = unitOf(G).length, s = selOn(L), blue = "#2680eb";
      g.strokeStyle = blue; g.lineWidth = 1.25 * px; Q.traceAll(g, P); g.stroke();
      if (s) for (const h of handleSpots(P, m, s.k, s.j)) {
        const a = P.subs[0].pts[s.k * m + s.j];
        g.setLineDash(h.ghost ? [3 * px, 3 * px] : []); g.strokeStyle = blue; g.lineWidth = px;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(h.x, h.y); g.stroke(); g.setLineDash([]);
        g.fillStyle = h.ghost ? "rgba(255,255,255,.7)" : "#fff"; g.beginPath(); g.arc(h.x, h.y, (h.ghost ? 3 : 3.5) * px, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      P.subs[0].pts.forEach((a, i) => {
        const j = i % m, k = Math.floor(i / m), grp = s && s.j === j, me = grp && s.k === k, z = (me ? 4.5 : 3.5) * px, t = B.nodeTypeOf(a);
        g.fillStyle = grp ? blue : "#fff"; g.strokeStyle = grp && !me ? "#fff" : blue; g.lineWidth = px;
        if (t === "cusp") { g.fillRect(a.x - z, a.y - z, 2 * z, 2 * z); g.strokeRect(a.x - z, a.y - z, 2 * z, 2 * z); }
        else if (t === "smooth") { g.beginPath(); g.arc(a.x, a.y, z, 0, Math.PI * 2); g.fill(); g.stroke(); }
        else { g.beginPath(); g.moveTo(a.x, a.y - z * 1.3); g.lineTo(a.x + z * 1.3, a.y); g.lineTo(a.x, a.y + z * 1.3); g.lineTo(a.x - z * 1.3, a.y); g.closePath(); g.fill(); g.stroke(); }
      });
    });
    /* right-click on its nodes / sides */
    let mctx = null;
    const mlive = () => { const L = cur(); return mctx && L && L.id === mctx.id ? L : null; };
    const CMDS = {
      "star.add": { label: "+ Add node (every side)", enabled: () => mlive() && mctx.part === "seg", run: () => { const L = mlive(); sel = { id: L.id, k: mctx.k, j: mctx.j }; addNodeAt(L, mctx.j, mctx.t); } },
      "star.curve": { label: "⌒ To curve (every side)", enabled: () => mlive() && mctx.part === "seg", run: () => { const L = mlive(); once(L, word(L) + ": to curve", segCurve(genNow(L), mctx.j)); sel = { id: L.id, k: mctx.k, j: mctx.j }; E.drawOverlay(); } },
      "star.line": { label: "╱ To line (every side)", enabled: () => mlive() && mctx.part === "seg", run: () => { const L = mlive(); once(L, word(L) + ": to line", segLine(genNow(L), mctx.j)); } },
      "star.smooth": { label: "◠ Smooth node", enabled: () => mlive() && mctx.part === "node", run: () => { const L = mlive(); once(L, word(L) + ": smooth node", setType(genNow(L), mctx.j, "smooth")); } },
      "star.cusp": { label: "◣ Cusp node", enabled: () => mlive() && mctx.part === "node", run: () => { const L = mlive(); once(L, word(L) + ": cusp node", setType(genNow(L), mctx.j, "cusp")); } },
      "star.sym": { label: "⇔ Symmetrical node", enabled: () => mlive() && mctx.part === "node", run: () => { const L = mlive(); once(L, word(L) + ": symmetrical node", setType(genNow(L), mctx.j, "symmetrical")); } },
      "star.del": { label: "✕ Delete node (every side)", enabled: () => mlive() && mctx.part === "node", run: () => delNode(mlive(), mctx.j) },
      "star.reset": { label: "↺ Reset to the plain shape", enabled: () => !!(mlive() && mlive().shape.gen.unit), run: () => resetNodes() },
    };
    if (E.ui && E.ui.addCmd) for (const [id, c] of Object.entries(CMDS)) E.ui.addCmd(id, c.label, "", () => { if (!c.enabled || c.enabled()) c.run(); }, { enabled: c.enabled });
    if (E.stage) E.stage.addEventListener("contextmenu", (e) => {
      if (!TOOLS.includes(S.tool) || !E.ui || !E.ui.menuAt) return;
      const L = cur(); if (!L || (S.tool !== "shapetool" && L.shape.gen.type !== (S.tool === "cstar" ? "star" : "polygon"))) return;
      const [x, y] = E.pos(e), h = hit(L, x, y); if (!h || h.part === "handle") return;
      mctx = { id: L.id, part: h.part, k: h.k, j: h.j, t: h.t };
      if (h.part === "node") { sel = { id: L.id, k: h.k, j: h.j }; E.drawOverlay(); }
      e.preventDefault(); e.stopImmediatePropagation();
      const kx = E.stage.closest ? E.stage.closest(".kx") : null, kr = (kx || E.stage).getBoundingClientRect(), sep = E.ui.sep || "-";
      const items = h.part === "node" ? ["star.smooth", "star.cusp", "star.sym", sep, "star.del", sep, "star.reset"] : ["star.add", "star.curve", "star.line", sep, "star.reset"];
      E.ui.menuAt(items, e.clientX - kr.left, e.clientY - kr.top, 0);
    }, true);
    /* 3.241.0 (Tim: "add an input to its properties panel and top properties bar for number of points"): the top bar's part */
    if (E.propbar && E.propbar.extras) E.propbar.extras.push((L, ob) => {
      const Lv = liveOf(L); if (!Lv) return;
      const g = Lv.shape.gen, pol = g.type === "polygon", sp = doc.createElement("span");
      sp.className = "pbstar"; sp.style.cssText = "display:flex;gap:4px;align-items:center";
      sp.innerHTML = `<span class="sep"></span><label title="${pol ? "Sides" : "Points"} - the edited nodes follow on every one">${pol ? "⬠" : "✦"} <input type="number" id="pbStN" min="3" max="500" step="1" value="${nOf(g)}" style="width:52px"></label>`
        + (pol ? "" : `<label title="Sharpness - how far in the inner points sit (1 - 99)">◇ <input type="number" id="pbStSh" min="1" max="99" step="1" value="${Math.round(+g.sharp || 53)}" style="width:48px"></label>`);
      ob.appendChild(sp);
      const n = sp.querySelector("#pbStN"), sh = sp.querySelector("#pbStSh");
      for (const x of [n, sh]) if (x) x.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") x.dispatchEvent(new Event("change")); });
      n.onchange = () => setField(pol ? "sides" : "points", clamp(Math.round(+n.value || 5), 3, 500), Lv);
      if (sh) sh.onchange = () => setField("sharp", clamp(Math.round(+sh.value || 53), 1, 99), Lv);
    });
    E.starNodes = { setField, owns: () => !!cur() && TOOLS.includes(S.tool), took: () => took, state: () => ({ sel: sel && Object.assign({}, sel), drag: !!dr, mctx }), pick(j, k) { const L = cur(); sel = L ? { id: L.id, k: k || 0, j } : null; E.drawOverlay(); E.renderOptions(); }, hit: (x, y) => { const L = cur(); return L ? hit(L, x, y) : null; }, run(id) { const c = CMDS[id]; if (c && (!c.enabled || c.enabled())) c.run(); } };
    if (doc && !doc.getElementById("pcstarCss")) { const st = doc.createElement("style"); st.id = "pcstarCss"; st.textContent = ".kx .vlb.on{border-color:var(--pc-accent);color:var(--pc-accent)}"; doc.head.appendChild(st); }
  }

  const api = Object.assign({ install }, pure);
  if (isNode) module.exports = api;
  if (root && root.document) root.PCStar = api;
})(typeof window !== "undefined" ? window : globalThis);
