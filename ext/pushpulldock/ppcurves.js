/* bitGen Studio — ext/pushpulldock/ppcurves.js (3.211.0): ⌒ CURVED EDGES in the 📏 Sketcher - C1, the sketch's own lines and faces
 * (window.PPCurves / require()).
 *
 * Tim (6 Dec, verbatim): "right click should work on edges too, edges cane be converted to bezier curve and edited in 3d or snap to
 * plane (options) the face . this will allow very flexible editing". Agreed: "go with 1 and 2 and name the face" - C1 (sketch edges)
 * first, then C2 (a 🧊 solid's edge); 📐 keep in the face's plane = the default, 🌐 free 3D by choice; the menu NAMES the face
 * (claude/PROPOSAL-CURVE-EDGES.md).
 *
 *   RIGHT-CLICK an edge of a face you drew, or a line:  ⌒ Curve - flat in the top face (📐: its handles stay in the face's plane,
 *     the face stays flat and its outline gets the curve) · ⌒ Curve - free 3D (🌐: the handles go anywhere - a face can't stay
 *     flat then, so it becomes lines) · on a curved edge: ✥ Handles · 📐 / 🌐 switch · ╱ Make straight.
 *   RIGHT-CLICK a node (a corner):  ◠ Smooth - the two edges through it get Bézier handles in line (a straight one becomes a curve)
 *     · ◣ Corner - the handles move on their own again.
 *   THE HANDLES: a curved edge that is clicked (or just made) shows two round handles on lines from its ends (the Pen's look);
 *     drag one in the 3D view - live, one undo step on letting go; Esc / a click elsewhere hides them.
 *   THE MODEL stays polygonal: a curve = {id, a, b, mid [vertex …], h [h1, h2], pa, pb, how "plane" | "free", n, sm [s0, s1], grp}
 *     in M.cv - its SAMPLED points (16 pieces) are real vertices in the face's loops / a chain of lines (cv = its id), so Push/Pull,
 *     snaps, Erase keep working; they are re-sampled when the handles move, and the handles follow when an end node moves
 *     (sync - run before every V.rebuild). ⬆ Extrude / ↻ Revolve / ⧖ Loft / ➰ Sweep read the TRUE curve: segsOf gives one Bézier
 *     segment {k: "B"} for the run (ppsolid profiles) - an exact solid. Saved (ppgeo toJson / fromJson, lib/pushPull.js), kept
 *     through gc.
 *
 * Pure (Node: scripts/test-pp321100.js): faceName, canCurve, makeCurve, curveAt, isMid, resample, sync, setHandle, setHow,
 * straighten, smooth, corner, nodeEdges, segsOf, bez.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const G = () => root.PPGeo || (isNode ? require("./ppgeo.js") : null);
  const N_SEG = 16;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const r9 = (x) => Math.round(x * 1e9) / 1e9, clean = (p) => [r9(p[0]), r9(p[1]), r9(p[2])];
  const inGrp = (x, grp) => (x.grp || null) === (grp || null);
  function bez(p0, h1, h2, p3, t) { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [0, 1, 2].map((k) => a * p0[k] + b * h1[k] + c * h2[k] + d * p3[k]); }
  const recs = (M) => (Array.isArray(M.cv) ? M.cv : (M.cv = []));
  const chainOf = (c) => [c.a].concat(c.mid, [c.b]);
  /** the face's name by its outward normal (Z up): top / bottom / front (−Y) / back / left / right, else slanted */
  function faceName(n) {
    const ax = [[2, 1, "top"], [2, -1, "bottom"], [1, -1, "front"], [1, 1, "back"], [0, 1, "right"], [0, -1, "left"]];
    for (const [k, s, nm] of ax) if (n[k] * s > 0.999) return "the " + nm + " face";
    return "the slanted face";
  }
  const isMid = (M, vi) => recs(M).some((c) => c.mid.includes(vi));
  /** the curve a piece (i, j) belongs to (two neighbours on its chain) | null */
  function curveAt(M, i, j) {
    for (const c of recs(M)) { const ch = chainOf(c); for (let k = 0; k < ch.length - 1; k++) if ((ch[k] === i && ch[k + 1] === j) || (ch[k] === j && ch[k + 1] === i)) return c; }
    return null;
  }
  const adjIn = (l, a, b) => l.some((x, i) => (x === a && l[(i + 1) % l.length] === b) || (x === b && l[(i + 1) % l.length] === a));
  /** what an edge (a, b) is: {faces, line, n (the plane its handles keep to), why (it can't be curved)} */
  function canCurve(M, a, b, grp) {
    const g = G();
    if (a === b || !M.v[a] || !M.v[b]) return { why: "no edge there" };
    if (isMid(M, a) || isMid(M, b) || curveAt(M, a, b)) return { why: "already a curve" };
    const faces = M.f.filter((F) => inGrp(F, grp) && F.loops.some((l) => adjIn(l, a, b)));
    const line = M.e.find((E) => inGrp(E, grp) && ((E.a === a && E.b === b) || (E.a === b && E.b === a))) || null;
    if (!faces.length && !line) return { why: "only the lines and faces you drew (a 🧊 solid's edges come next)" };
    if (M.f.some((F) => !inGrp(F, grp) && F.loops.some((l) => adjIn(l, a, b)))) return { why: "a 🧊 solid's / a group's edge - not yet (open the group, or wait for the solid's edges)" };
    const e = sub(M.v[b], M.v[a]);
    if (faces.length) {
      const n = g.faceNormal(M, faces[0]);
      if (faces.some((F) => Math.abs(dot(g.faceNormal(M, F), n)) < 0.999)) return { why: "an edge between two faces at an angle - a solid's edge (coming next: C2)" };
      return { faces, line, n, name: faceName(n) };
    }
    // a line: the flat plane is the level one (a level line) or the upright one through it
    const el = norm(e), n = Math.abs(el[2]) < 1e-6 ? [0, 0, 1] : (len(cross(el, [0, 0, 1])) < 1e-6 ? [1, 0, 0] : norm(cross(cross(el, [0, 0, 1]), el)));
    return { faces, line, n, name: Math.abs(n[2]) > 0.999 ? "the level plane" : "the upright plane" };
  }
  /** an edge made a curve (bulging 1/5 of its length, out of its face) -> the curve | null; o = {free, grp, straight} */
  function makeCurve(M, a, b, o) {
    const g = G(), opt = o || {}, grp = opt.grp || null, info = canCurve(M, a, b, grp); if (info.why) return null;
    const A = M.v[a], B = M.v[b], e = sub(B, A), L = len(e);
    let d = norm(cross(info.n, e));
    if (info.faces.length) {                                          // out of the face
      const F = info.faces[0], P = F.loops[0].map((i) => M.v[i]), c = mul(P.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / P.length);
      if (dot(d, sub(add(A, mul(e, 0.5)), c)) < 0) d = mul(d, -1);
    }
    const k = opt.straight ? 0 : 0.267 * L;
    const h1 = add(add(A, mul(e, 1 / 3)), mul(d, k)), h2 = add(add(A, mul(e, 2 / 3)), mul(d, k));
    const mid = [];
    for (let s = 1; s < N_SEG; s++) { M.v.push(clean(bez(A, h1, h2, B, s / N_SEG))); mid.push(M.v.length - 1); }
    // into every loop with the edge, in its own direction
    for (const F of info.faces) F.loops = F.loops.map((l) => {
      const out = [];
      l.forEach((x, i) => { out.push(x); const y = l[(i + 1) % l.length]; if (x === a && y === b) out.push(...mid); else if (x === b && y === a) out.push(...mid.slice().reverse()); });
      return out;
    });
    const c = { id: M.n++, a, b, mid, h: [clean(h1), clean(h2)], pa: A.slice(), pb: B.slice(), how: "plane", n: info.n.map(r9), sm: [false, false], grp };
    if (info.line) {                                                  // a line: a chain of lines through the samples
      const ch = chainOf(c), keep = info.line.id;
      M.e = M.e.filter((E) => E !== info.line);
      for (let s = 0; s < ch.length - 1; s++) M.e.push(Object.assign({ id: s ? M.n++ : keep, a: ch[s], b: ch[s + 1], grp, cv: c.id }));
    }
    recs(M).push(c);
    if (opt.free) setHow(M, c, "free");
    return c;
  }
  /** 📐 / 🌐: free 3D on a face's edge = the face can't stay flat - it becomes lines (its edges kept) */
  function setHow(M, c, how) {
    if (how === "plane") { if (!c.n) return false; c.how = "plane"; c.h = c.h.map((h) => clean(sub(h, mul(c.n, dot(sub(h, c.pa), c.n))))); resample(M, c); return true; }
    const g = G(), ch = chainOf(c), faces = M.f.filter((F) => inGrp(F, c.grp) && F.loops.some((l) => ch.slice(0, -1).every((x, k) => adjIn(l, x, ch[k + 1]))));
    for (const F of faces) {
      F.loops.forEach((l) => l.forEach((x, i) => {
        const y = l[(i + 1) % l.length], k = g.edgeKey(x, y);
        if (M.e.some((E) => g.edgeKey(E.a, E.b) === k)) return;
        const owner = curveAt(M, x, y);
        M.e.push(Object.assign({ id: M.n++, a: x, b: y, grp: c.grp }, owner ? { cv: owner.id } : {}));
      }));
    }
    M.f = M.f.filter((F) => !faces.includes(F));
    c.how = "free";
    return faces.length;
  }
  /** the samples moved onto the curve */
  function resample(M, c) { const A = M.v[c.a], B = M.v[c.b]; c.mid.forEach((vi, s) => { M.v[vi] = clean(bez(A, c.h[0], c.h[1], B, (s + 1) / N_SEG)); }); }
  /** before a rebuild: curves whose run was broken (an erase, a split) are dropped; an end node that moved takes its handle along */
  function sync(M) {
    if (!M || !Array.isArray(M.cv) || !M.cv.length) return 0;
    const g = G(), keys = new Set();
    M.f.forEach((F) => F.loops.forEach((l) => l.forEach((x, i) => keys.add(g.edgeKey(x, l[(i + 1) % l.length])))));
    M.e.forEach((E) => keys.add(g.edgeKey(E.a, E.b)));
    let n = 0;
    M.cv = M.cv.filter((c) => {
      const ch = chainOf(c);
      if (ch.some((i) => !M.v[i])) return false;
      for (let k = 0; k < ch.length - 1; k++) if (!keys.has(g.edgeKey(ch[k], ch[k + 1]))) return false;
      const da = sub(M.v[c.a], c.pa), db = sub(M.v[c.b], c.pb);
      if (len(da) > 1e-12 || len(db) > 1e-12) { c.h = [clean(add(c.h[0], da)), clean(add(c.h[1], db))]; c.pa = M.v[c.a].slice(); c.pb = M.v[c.b].slice(); n++; }
      resample(M, c);
      return true;
    });
    return n;
  }
  /** the other curve at node vi (not c) */
  const otherAt = (M, c, vi) => recs(M).find((x) => x !== c && (x.a === vi || x.b === vi)) || null;
  /** a handle moved (k 0 = by a, 1 = by b): kept in the plane when 📐; a smooth node turns the next curve's handle with it */
  function setHandle(M, c, k, p) {
    let q = p.slice();
    if (c.how === "plane" && c.n) q = sub(q, mul(c.n, dot(sub(q, M.v[k ? c.b : c.a]), c.n)));
    c.h[k] = clean(q); resample(M, c);
    if (c.sm && c.sm[k]) {
      const vi = k ? c.b : c.a, o = otherAt(M, c, vi);
      if (o) {
        const ko = o.a === vi ? 0 : 1, P = M.v[vi], dir = norm(sub(P, q)), l = len(sub(o.h[ko], P));
        if (len(sub(P, q)) > 1e-9) { o.h[ko] = clean(add(P, mul(dir, l))); resample(M, o); }
      }
    }
    return c;
  }
  /** a curve made straight again: its samples out of the loops, its chain one line again */
  function straighten(M, c) {
    const g = G(), mids = new Set(c.mid);
    M.f.forEach((F) => { F.loops = F.loops.map((l) => l.filter((x) => !mids.has(x))); });
    const ch = M.e.filter((E) => E.cv === c.id);
    if (ch.length) { const keep = ch[0].id; M.e = M.e.filter((E) => E.cv !== c.id); M.e.push({ id: keep, a: c.a, b: c.b, grp: c.grp }); }
    recs(M).forEach((x) => { if (x.sm) { if (x.a === c.a || x.a === c.b) x.sm[0] = false; if (x.b === c.a || x.b === c.b) x.sm[1] = false; } });
    M.cv = recs(M).filter((x) => x !== c);
    g.gc(M);
    return true;
  }
  /** the two edges through a node: [{o (the far node), c (its curve) | null}] - from the loops and the lines */
  function nodeEdges(M, vi, grp) {
    const out = [], seen = new Set(), addE = (o, c) => { const k = c ? "c" + c.id : "v" + o; if (seen.has(k)) return; seen.add(k); out.push({ o, c }); };
    const via = (x) => { if (!isMid(M, x)) { addE(x, curveAt(M, vi, x)); return; } const c = curveAt(M, vi, x); if (c) addE(c.a === vi ? c.b : c.a, c); };
    M.f.forEach((F) => { if (!inGrp(F, grp)) return; F.loops.forEach((l) => { const i = l.indexOf(vi); if (i >= 0) { via(l[(i + l.length - 1) % l.length]); via(l[(i + 1) % l.length]); } }); });
    M.e.forEach((E) => { if (!inGrp(E, grp)) return; if (E.a === vi) via(E.b); else if (E.b === vi) via(E.a); });
    return out;
  }
  /** ◠ Smooth: both edges through the node curves (a straight one gets straight handles first), their handles in one line */
  function smooth(M, vi, grp) {
    if (isMid(M, vi)) return { why: "a point of a curve - right-click its ends" };
    const E = nodeEdges(M, vi, grp); if (E.length !== 2) return { why: "a node where two edges meet" };
    for (const x of E) if (!x.c) { x.c = makeCurve(M, vi, x.o, { grp, straight: true }); if (!x.c) return { why: canCurve(M, vi, x.o, grp).why || "that edge can't curve" }; }
    const P = M.v[vi], p0 = M.v[E[0].o], p1 = M.v[E[1].o];
    let t = norm(sub(p1, p0)); const n = E[0].c.how === "plane" ? E[0].c.n : null;
    if (n) t = norm(sub(t, mul(n, dot(t, n))));
    const at = (c) => (c.a === vi ? 0 : 1);
    E[0].c.h[at(E[0].c)] = clean(sub(P, mul(t, len(sub(p0, P)) / 3)));
    E[1].c.h[at(E[1].c)] = clean(add(P, mul(t, len(sub(p1, P)) / 3)));
    E.forEach((x) => { x.c.sm = x.c.sm || [false, false]; x.c.sm[at(x.c)] = true; resample(M, x.c); });
    return { curves: E.map((x) => x.c) };
  }
  /** ◣ Corner: the handles at the node move on their own */
  function corner(M, vi) { let n = 0; recs(M).forEach((c) => { if (c.sm) { if (c.a === vi && c.sm[0]) { c.sm[0] = false; n++; } if (c.b === vi && c.sm[1]) { c.sm[1] = false; n++; } } }); return n; }
  /** a face loop as profile segments with its curves as ONE Bézier each: loc(world point) -> [x, y] (mm) | null (no curve in it) */
  function segsOf(M, loop, loc) {
    const cs = recs(M); if (!cs.length) return null;
    const mids = new Map(); cs.forEach((c) => c.mid.forEach((x) => mids.set(x, c)));
    if (!loop.some((x) => mids.has(x))) return null;
    const n = loop.length, s0 = loop.findIndex((x) => !mids.has(x)); if (s0 < 0) return null;
    const out = [];
    for (let k = 0; k < n;) {
      const i = (s0 + k) % n, v = loop[i], w = loop[(i + 1) % n], c = mids.get(w);
      if (c) {
        const fwd = v === c.a; if (!fwd && v !== c.b) return null;
        const e = fwd ? c.b : c.a, steps = c.mid.length + 1;
        if (loop[(i + steps) % n] !== e) return null;
        out.push({ k: "B", a: loc(M.v[v]), c1: loc(fwd ? c.h[0] : c.h[1]), c2: loc(fwd ? c.h[1] : c.h[0]), b: loc(M.v[e]) });
        k += steps;
      } else { out.push({ k: "L", a: loc(M.v[v]), b: loc(M.v[w]) }); k++; }
    }
    return out;
  }
  const pure = { N_SEG, bez, faceName, canCurve, makeCurve, curveAt, isMid, resample, sync, setHandle, setHow, straighten, smooth, corner, nodeEdges, segsOf };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; root.PPCurves = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null);
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const U = { active: null, drag: null, hud: null, raf: 0, down: null };
  const curOf = (M) => (U.active != null && M && Array.isArray(M.cv) ? M.cv.find((c) => c.id === U.active) || null : null);
  function hudCanvas() {
    const st = ST(), V = st && st.V, host = doc.getElementById("ppView"); if (!V || !V.canvas || !host) return null;
    if (!U.hud || !U.hud.isConnected) { U.hud = doc.createElement("canvas"); U.hud.id = "ppCurveHud"; U.hud.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;z-index:5"; host.appendChild(U.hud); }
    const r = V.canvas.getBoundingClientRect(), hr = host.getBoundingClientRect(), dpr = root.devicePixelRatio || 1, w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    U.hud.style.left = (r.left - hr.left - host.clientLeft + host.scrollLeft) + "px"; U.hud.style.top = (r.top - hr.top - host.clientTop + host.scrollTop) + "px"; U.hud.style.width = r.width + "px"; U.hud.style.height = r.height + "px";
    if (U.hud.width !== w || U.hud.height !== h) { U.hud.width = w; U.hud.height = h; }
    const g = U.hud.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height); return g;
  }
  /** the active curve's handles on screen: [{k, p (screen), end (screen)}] */
  function handles() {
    const st = ST(), c = curOf(st && st.M); if (!c || !st.V) return [];
    return [0, 1].map((k) => ({ k, p: st.V.screen(c.h[k]), end: st.V.screen(st.M.v[k ? c.b : c.a]) }));
  }
  function draw() {
    U.raf = 0;
    const g = hudCanvas(); if (!g) return;
    const st = ST(), c = curOf(st && st.M);
    if (!c) { U.active = null; return; }
    for (const h of handles()) {
      if (h.p[2] > 1 || h.end[2] > 1) continue;
      g.strokeStyle = "#2680eb"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(h.end[0], h.end[1]); g.lineTo(h.p[0], h.p[1]); g.stroke();
      g.fillStyle = "#2680eb"; g.fillRect(h.end[0] - 3, h.end[1] - 3, 6, 6);
      g.beginPath(); g.arc(h.p[0], h.p[1], 5.5, 0, Math.PI * 2); g.fillStyle = U.drag && U.drag.k === h.k ? "#f59e2c" : "#ffffff"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#2680eb"; g.stroke();
    }
    U.raf = root.requestAnimationFrame(draw);
  }
  function show(c) { U.active = c ? c.id : null; if (!U.raf) U.raf = root.requestAnimationFrame(draw); if (!c) { const g = hudCanvas(); if (g) { /* cleared */ } } }
  const mpos = (V, e) => { const r = V.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function grab(V, e) { const m = mpos(V, e); return handles().find((h) => h.p[2] <= 1 && Math.hypot(h.p[0] - m[0], h.p[1] - m[1]) <= 9) || null; }
  function planeHit(r, n, p) { const den = dot(n, r.d); if (Math.abs(den) < 1e-9) return null; const t = dot(sub(p, r.o), n) / den; return t > 0 ? add(r.o, mul(r.d, t)) : null; }
  /** the pieces of an edge under a pick (its key) -> [a, b] */
  function edgeOf(st, p) { const E = p && p.edge && st.V.edges ? st.V.edges().find((x) => x.key === p.edge) : null; return E ? [E.a, E.b] : null; }
  const rebuild = () => { const st = ST(); if (st && st.V) st.V.rebuild(); };
  function step(label, fn) {
    const st = ST(); if (!st || !st.M) return null;
    const before = P().snapshot(); let r;
    try { r = fn(st.M); } catch (e) { say("⚠ " + (e.message || e)); return null; }
    if (r === false || r == null) return r;
    P().commit(label, before); st.dirty = true; rebuild();
    return r;
  }
  /** the right-click menu for an edge / a node (ppfacemenu.js asks first) */
  function menuFor(p) {
    const st = ST(); if (!st || !st.M || !st.V || !p || !p.edge) return null;
    const ab = edgeOf(st, p); if (!ab) return null;
    const M = st.M, grp = st.group || null, sp = st.V.screen(p.point);
    // a node: the pick right by one end of the piece (not a curve's own sample)
    const nd = ab.filter((x) => !isMid(M, x)).map((x) => ({ x, s: st.V.screen(M.v[x]) })).find((q) => Math.hypot(q.s[0] - sp[0], q.s[1] - sp[1]) <= 10);
    if (nd) {
      const vi = nd.x;
      return { head: "◆ A node", items: [
        ["◠ Smooth (Bézier handles)", "The two edges through it curve smoothly through it - their handles in one line (a straight one becomes a curve)", () => {
          const r = step("smooth node", (m) => { const o = smooth(m, vi, grp); if (o.why) { say("◠ " + o.why); return null; } return o; });
          if (r) { show(r.curves[1]); say("◠ smooth - drag a round handle (the other one turns with it) · right-click ◣ Corner frees them"); } }],
        ["◣ Corner", "The handles at this node move on their own", () => { const n = step("corner node", (m) => corner(m, vi) || null); say(n ? "◣ a corner - each handle moves on its own" : "◣ already a corner"); }]] };
    }
    const c = curveAt(M, ab[0], ab[1]);
    if (c) {
      const items = [["✥ Handles", "Show its two round handles - drag them in the view", () => { show(c); say("⌒ drag a round handle" + (c.how === "plane" ? " (📐 it stays in the plane)" : " (🌐 anywhere)")); }]];
      if (c.how === "plane") items.push(["🌐 Free 3D", "The handles go anywhere - a face on this edge can't stay flat, it becomes lines", () => { const r = step("curve free 3D", (m) => { const x = m.cv.find((q) => q.id === c.id); const n = setHow(m, x, "free"); return n === false ? null : { n }; }); if (r) { show(c); say("🌐 free 3D" + (r.n ? " - the face became lines (it can't stay flat)" : "")); } }]);
      else if (c.n && !M.f.some((F) => F.loops.some((l) => l.includes(c.mid[0])))) items.push(["📐 Keep in the plane", "The handles back into the edge's plane and kept there", () => { if (step("curve flat", (m) => setHow(m, m.cv.find((q) => q.id === c.id), "plane") || null)) { show(c); say("📐 the handles stay in the plane"); } }]);
      items.push(["╱ Make straight", "A straight edge again", () => { if (step("make straight", (m) => straighten(m, m.cv.find((q) => q.id === c.id)))) { show(null); say("╱ straight again"); } }]);
      return { head: "⌒ A curved edge", items };
    }
    if (isMid(M, ab[0]) || isMid(M, ab[1])) return null;
    const info = canCurve(M, ab[0], ab[1], grp);
    const head = info.faces && info.faces.length ? "╱ An edge of a face" : "╱ A line";
    if (info.why) return { head, items: [["⌒ Curve - " + info.why, info.why, () => say("⌒ " + info.why)]] };
    const make = (free) => () => {
      const r = step("curve edge", (m) => makeCurve(m, ab[0], ab[1], { grp, free }));
      if (r) { show(r); say("⌒ a curve - drag its round handles" + (free ? " (🌐 anywhere)" : " (📐 they stay in " + info.name + ")") + " · right-click it for more · Esc hides them"); }
    };
    return { head, items: [
      ["⌒ Curve - flat in " + info.name, "A Bézier curve whose handles stay in " + info.name + (info.faces.length ? " - the face stays flat, its outline gets the curve" : ""), make(false)],
      ["⌒ Curve - free 3D", "A Bézier curve whose handles go anywhere" + (info.faces.length ? " - the face can't stay flat, it becomes lines" : ""), make(true)]] };
  }
  function install() {
    const st = ST(); if (!st || !st.V || !st.V.canvas) { root.setTimeout(install, 500); return; }
    const V = st.V;
    if (V.ppCurves) return; V.ppCurves = true;
    const rb = V.rebuild; V.rebuild = function () { try { sync(ST().M); } catch (e) { /* never stop a rebuild */ } return rb.apply(this, arguments); };
    if (root.PPFaceMenu) { const FM = root.PPFaceMenu.state; FM.extra = (FM.extra || []).concat([menuFor]); }
    const cv = V.canvas;
    cv.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      U.down = { x: e.clientX, y: e.clientY };
      const h = U.active != null ? grab(V, e) : null; if (!h) return;
      const s = ST(), c = curOf(s.M); if (!c) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const r0 = V.ray(e);
      U.drag = { k: h.k, before: P().snapshot(), n: c.how === "plane" && c.n ? c.n : norm(r0.d), p0: c.h[h.k].slice(), moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
    }, true);
    cv.addEventListener("pointermove", (e) => {
      if (!U.drag) return;
      e.stopImmediatePropagation();
      const s = ST(), c = curOf(s.M); if (!c) { U.drag = null; return; }
      const q = planeHit(V.ray(e), U.drag.n, U.drag.p0); if (!q) return;
      setHandle(s.M, c, U.drag.k, q); U.drag.moved = true; s.dirty = true; V.rebuild();
    }, true);
    const end = (e) => {
      if (!U.drag) {
        // a click on a curved edge shows its handles; a click elsewhere hides them
        if (e.type === "pointerup" && e.button === 0 && U.down && Math.hypot(e.clientX - U.down.x, e.clientY - U.down.y) < 4) {
          const s = ST(), p = V.pick(e, { group: s.group }), ab = p && edgeOf(s, p), c = ab ? curveAt(s.M, ab[0], ab[1]) : null;
          if (c) show(c); else if (U.active != null) show(null);
        }
        return;
      }
      e.stopImmediatePropagation();
      const d = U.drag; U.drag = null; try { cv.releasePointerCapture(e.pointerId); } catch (x) { /* fine */ }
      if (d.moved) { P().commit("curve handle", d.before); say("⌒ the curve changed - ↶ undoes it"); }
    };
    cv.addEventListener("pointerup", end, true); cv.addEventListener("pointercancel", end, true);
    root.addEventListener("keydown", (e) => { if (e.key === "Escape" && U.active != null && !U.drag) { show(null); } }, true);
  }
  root.PPCurves = Object.assign({}, pure, { state: U, menuFor, show, handles, install });
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", install); else root.setTimeout(install, 0);
})(typeof window !== "undefined" ? window : globalThis);
