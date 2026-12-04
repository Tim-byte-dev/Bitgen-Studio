/* bitGen Studio — ext/pushpulldock/pppath.js (3.167.0): ✎ EDIT A SWEEP'S 3D PATH + 👁 ISOLATE in the 📏 Sketcher
 * (window.PPPath / require()) - Tim's flexible parts, release A2 (docs/FUSION-GAP.md).
 *
 * Tim (verbatim): "if we modify a path with a solid assigned, we can make the solid semi transparent, and move nodes on the path
 * with bezier curves and the solid changes in realtime as the curve changes. and we can isolate the curve and the solid so the
 * slicer slider can work on that solid and path only?"
 *
 * ✎ Path (a solid swept along a 3D path - its panel, or the bar): the solid turns see-through and its path shows - the curve the
 *   solid follows, its nodes (●) and their Bézier handles (◦). Drag a node or a handle: it moves on a plane facing you (hold X,
 *   Y or Z to keep it on that axis) and a live preview of the solid follows; letting go rebuilds the real solid (one undo step).
 *   Double-click the curve = a new node there (the curve keeps its shape); a picked node: ● Smooth (handles in line) / ◆ Corner
 *   (no handles - the sweep's Round corners rounds it) / ✕ (Delete) takes it out. Esc or ✓ Done ends it.
 * 👁 Isolate (any solid): only that solid is drawn - the ✂ section slider then cuts, snaps and fills only it. ✕ shows the rest.
 *
 * Pure (Node: scripts/test-pp316700.js): bezAt, splitSpan, smoothNode, sampleLoop, ringMesh, nearestOnPath, toLocalW.
 */
(function (root) {
  "use strict";
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), lerp = (a, b, t) => add(a, mul(sub(b, a), t));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const r6 = (v) => v.map((x) => Math.round(x * 1e6) / 1e6);
  const ctrl = (a, b) => { const P0 = a.p, P3 = b.p, th = mul(sub(P3, P0), 1 / 3); return [P0, a.o || add(P0, th), b.i || sub(P3, th), P3]; };
  /** a point on the span a → b at t */
  function bezAt(a, b, t) { const S = ctrl(a, b), u = 1 - t; return [0, 1, 2].map((k) => u * u * u * S[0][k] + 3 * u * u * t * S[1][k] + 3 * u * t * t * S[2][k] + t * t * t * S[3][k]); }
  /** the span a → b split at t (de Casteljau): [a', m, b'] - the curve keeps its shape (a straight span stays straight: no handles) */
  function splitSpan(a, b, t) {
    if (!a.o && !b.i) return [Object.assign({}, a), { p: r6(lerp(a.p, b.p, t)) }, Object.assign({}, b)];
    const [P0, P1, P2, P3] = ctrl(a, b), A = lerp(P0, P1, t), Bm = lerp(P1, P2, t), C = lerp(P2, P3, t), D = lerp(A, Bm, t), E = lerp(Bm, C, t), M = lerp(D, E, t);
    return [Object.assign({}, a, { o: r6(A) }), { p: r6(M), i: r6(D), o: r6(E) }, Object.assign({}, b, { i: r6(C) })];
  }
  /** node i made smooth: both handles in line with its neighbours, a third of the way to each */
  function smoothNode(nodes, i, closed) {
    const N = nodes.length, n = nodes[i], pv = closed ? nodes[(i - 1 + N) % N] : nodes[i - 1], nx = closed ? nodes[(i + 1) % N] : nodes[i + 1];
    const dir = sub(nx ? nx.p : n.p, pv ? pv.p : n.p), L = len(dir); if (!(L > 0)) return n;
    const u = mul(dir, 1 / L), out = { p: n.p.slice() };
    if (pv) out.i = r6(sub(n.p, mul(u, len(sub(n.p, pv.p)) / 3)));
    if (nx) out.o = r6(add(n.p, mul(u, len(sub(nx.p, n.p)) / 3)));
    return out;
  }
  /** a profile loop's pieces as 2D points (arcs and curves in steps) */
  function sampleLoop(segs, per) {
    const out = [], k = per || 12;
    for (const g of segs) {
      if (g.k === "A" && g.m) {
        const [ax, ay] = g.a, [bx, by] = g.m, [cx, cy] = g.b, d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
        if (Math.abs(d) < 1e-12) { out.push(g.a); continue; }
        const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d, uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
        const r = Math.hypot(ax - ux, ay - uy), t0 = Math.atan2(ay - uy, ax - ux), tm = Math.atan2(by - uy, bx - ux), t1 = Math.atan2(cy - uy, cx - ux);
        const norm = (t) => { while (t < t0) t += 2 * Math.PI; while (t > t0 + 2 * Math.PI) t -= 2 * Math.PI; return t; };
        let e = norm(t1); const m = norm(tm); if (m > e) e -= 2 * Math.PI;   // the way through the middle point
        for (let i = 0; i < k; i++) { const t = t0 + (e - t0) * (i / k); out.push([ux + r * Math.cos(t), uy + r * Math.sin(t)]); }
      } else if (g.k === "B" && g.c1) {
        for (let i = 0; i < k; i++) { const t = i / k, u = 1 - t; out.push([0, 1].map((j) => u * u * u * g.a[j] + 3 * u * u * t * g.c1[j] + 3 * u * t * t * g.c2[j] + t * t * t * g.b[j])); }
      } else out.push(g.a);
    }
    return out;
  }
  /** the preview solid: each station's ring of points (the loop at its place: o + X·x + Y·(n × x)) joined to the next by two
      triangles a side, the two ends closed - flat x y z × 3 a triangle */
  function ringMesh(stations, loop2) {
    const rings = stations.map((st) => { const y = cross(st.n, st.x), c = Math.cos(st.a), s = Math.sin(st.a);
      return loop2.map(([u, v]) => { const X = (u * st.s[0]) * c - (v * st.s[1]) * s, Y = (u * st.s[0]) * s + (v * st.s[1]) * c; return add(st.o, add(mul(st.x, X), mul(y, Y))); }); });
    const out = [], m = loop2.length, push = (...P) => P.forEach((p) => out.push(p[0], p[1], p[2]));
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < m; i++) { const j = (i + 1) % m, A = rings[r][i], B = rings[r][j], C = rings[r + 1][j], D = rings[r + 1][i]; push(A, B, C); push(A, C, D); }
    [0, rings.length - 1].forEach((r) => { const R = rings[r], c = R.reduce((q, p) => add(q, mul(p, 1 / m)), [0, 0, 0]); for (let i = 0; i < m; i++) push(c, R[i], R[(i + 1) % m]); });
    return out;
  }
  /** the place on the path nearest a screen point (toScreen(p) -> [x, y]): {span, t, d} */
  function nearestOnPath(nodes, closed, toScreen, mx, my) {
    let best = null; const N = nodes.length, spans = N - 1 + (closed && N > 2 ? 1 : 0);
    for (let s = 0; s < spans; s++) {
      const a = nodes[s], b = nodes[(s + 1) % N];
      for (let k = 1; k < 32; k++) { const t = k / 32, q = toScreen(bezAt(a, b, t)); if (!q) continue; const d = Math.hypot(q[0] - mx, q[1] - my); if (!best || d < best.d) best = { span: s, t, d }; }
    }
    return best;
  }
  /** a world point into a solid's own space (mm) */
  const toLocalW = (fr, w) => { const d = sub(w, fr.o); return [0, 1, 2].map((k) => dot(d, fr.R[k]) / fr.s); };

  const pure = { bezAt, splitSpan, smoothNode, sampleLoop, ringMesh, nearestOnPath, toLocalW };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ editing (the browser) ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), S = () => root.PPSolid, B3 = () => root.Body3D;
  const PE = { on: false, sid: null, fid: null, kp: null, nodes: [], closed: false, sel: null, drag: null, lock: null, group: null, raf: 0, iso: null };
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const num = (v, d) => { const x = parseFloat(v); return Number.isFinite(x) ? x : d; };

  /** the solid's first sweep with a 3D path: {f, kp, path} */
  function sweepOf(so) {
    for (const f of (so && so.body.features) || []) { if (f.type !== "sweep" || f.off) continue; const ps = so.sk[f.path]; if (ps && ps.shapePath3) return { f, kp: f.path, path: ps.shapePath3, ps }; }
    return null;
  }
  const solid = () => { const st = ST(); return st && st.M ? S().solidOf(st.M, PE.sid) : null; };
  function css() {
    if (doc.getElementById("ppPathCss")) return;
    const s = doc.createElement("style"); s.id = "ppPathCss";
    s.textContent = "#ppPathBar{position:absolute;left:8px;top:8px;z-index:7;display:flex;flex-wrap:wrap;align-items:center;gap:4px;max-width:calc(100% - 330px);background:var(--panel,#1f1c17);border:1px solid var(--tiger,#f59e2c);border-radius:6px;padding:4px 6px;font-size:11px;box-shadow:0 4px 16px #0007}"
      + "#ppPathBar button{font-size:11px;padding:1px 6px}#ppPathBar button.on{background:var(--tiger,#f59e2c);color:#111}#ppPathBar .t{color:var(--tiger,#f59e2c);font-weight:600}#ppPathBar .d{color:var(--dim,#999)}";
    doc.head.appendChild(s);
  }
  function bar() {
    const v = doc.getElementById("ppView"); let b = doc.getElementById("ppPathBar");
    if (!PE.on && !PE.iso) { if (b) b.remove(); return; }
    if (!v) return; css();
    if (!b) { b = el("div"); b.id = "ppPathBar"; b.dataset.ownkeys = "1"; ["pointerdown", "pointerup", "click", "dblclick", "wheel", "contextmenu"].forEach((t) => b.addEventListener(t, (e) => e.stopPropagation())); v.appendChild(b); }
    b.innerHTML = "";
    const btn = (txt, title, fn, on, dis) => { const x = el("button", "ghost" + (on ? " on" : ""), txt); x.type = "button"; x.title = title; x.disabled = !!dis; x.onclick = fn; b.appendChild(x); return x; };
    const so = solid();
    if (PE.on) {
      b.appendChild(el("span", "t", "✎ Path"));
      const n = PE.sel != null ? PE.nodes[PE.sel] : null;
      b.appendChild(el("span", "d", n ? "node " + (PE.sel + 1) + " of " + PE.nodes.length : PE.nodes.length + " nodes - drag one (X / Y / Z: on that axis), double-click the curve: a new node"));
      btn("● Smooth", "The picked node smooth - its handles in line", () => setNode("smooth"), n && n.i && n.o && !n.corner, !n);
      btn("◆ Corner", "The picked node a corner - no handles (the sweep's Round corners rounds it)", () => setNode("corner"), n && !n.i && !n.o, !n);
      btn("✕", "Take the picked node out (Delete)", () => delNode(), false, !n || PE.nodes.length <= 2);
    }
    if (so) btn(PE.iso ? "👁 " + so.name + " only ✕" : "👁 Isolate", PE.iso ? "Show the rest again" : "Show only this solid (the ✂ section slider then works on it alone)", () => isolate(!PE.iso), !!PE.iso);
    if (PE.on) btn("✓ Done", "Stop editing the path (Esc)", stop);
  }

  /* ---------------- the overlay: the curve, the nodes, the handles, the live preview */
  function frameW(so) { return (q) => S().toWorld(so.fr, q); }
  /** 3.174.0: the sweep's profile for the rings / the live preview - a ⊚ pipe's made from its size (it has no drawn sketch: its
      rings never showed), else the drawn one */
  function profOf(so, f) {
    let pr = null;
    if (f && f.pshape) { try { pr = B3().pipeProfile(f, {}); } catch (e) { pr = null; } }
    else { const sk = f && so.sk[f.sketch]; pr = sk && sk.shapeProfiles ? sk.shapeProfiles[0] : null; }
    // a full circle ("C") as two arcs - sampleLoop draws arcs; a round profile (a pipe, a drawn circle) threw here before
    return pr ? { outer: B3().placeSegs(pr.outer || [], 1, 1, 0), holes: (pr.holes || []).map((h) => B3().placeSegs(h, 1, 1, 0)) } : null;
  }
  /** 3.174.0: ◎ the stations' handles (solid space): [{i, kind x | y | xy | a, p, o, xr, yr, n, hx, hy, s0, s1, a}] - X / Y edges of its
      ring, the corner (both), a turn handle at −45° beyond the ring */
  function stHandles(so) {
    const sw = sweepOf(so); if (!sw || !(sw.f.stations || []).length) return [];
    const sts = stationsOf(so, PE.nodes), [w, h] = profSize(so, sw.f), out = [];
    sw.f.stations.forEach((q0, i) => {
      const q = sts.find((x) => x.key && Math.abs(x.t - q0.t) < 1e-6); if (!q) return;
      const y = cross(q.n, q.x), c = Math.cos(q.a), sn = Math.sin(q.a), xr = add(mul(q.x, c), mul(y, sn)), yr = add(mul(q.x, -sn), mul(y, c));
      const hx = (q0.shape === "round" ? num(q0.sd, w) : q0.shape === "rect" ? num(q0.sw, w) : w) / 2, hy = (q0.shape === "round" ? num(q0.sd, h) : q0.shape === "rect" ? num(q0.sh, h) : h) / 2;
      const ex = mul(xr, hx * q.s[0]), ey = mul(yr, hy * q.s[1]), R = 1.3 * Math.max(hx * q.s[0], hy * q.s[1]);
      const base = { i, o: q.o, xr, yr, n: q.n, x: q.x, y, hx, hy, s0: q.s[0], s1: q.s[1], a: q.a };
      out.push(Object.assign({ kind: "x", p: add(q.o, ex) }, base), Object.assign({ kind: "y", p: add(q.o, ey) }, base), Object.assign({ kind: "xy", p: add(q.o, add(ex, ey)) }, base),
        Object.assign({ kind: "a", p: add(q.o, mul(sub(xr, yr), R / Math.SQRT2)) }, base));
    });
    return out;
  }
  function stationsOf(so, nodes) {
    const sw = sweepOf(so); if (!sw) return [];
    const f = sw.f, path3 = { nodes: B3().roundCorners(nodes, num(f.round, 0), PE.closed), closed: PE.closed };
    const keys = (f.stations || []).map((q0, i) => { const q = PE.stOv && PE.stOv.i === i ? Object.assign({}, q0, PE.stOv) : q0;   // 3.174.0: a station handle being dragged
      return { t: +q.t, sx: num(q.sx, 100) / 100, sy: num(q.sy, 100) / 100, a: num(q.a, 0) }; });
    return B3().sweepStations(path3, sw.ps.px || [1, 0, 0], { twist: num(f.twist, 0), sx: num(f.scaleX, 100) / 100, sy: num(f.scaleY, 100) / 100, keys });
  }
  /** 3.168.0: where the section's planes cross the 3D sweeps' paths -> [{sid, name, t}] (one a plane a solid - the first) */
  function crossings(planes) {
    const st = ST(); if (!st || !st.M || !planes || !planes.length) return [];
    const out = [];
    S().solids(st.M).forEach((so) => {
      if (st.V && st.V.only && !st.V.only.has(so.gid)) return;
      const sw = sweepOf(so); if (!sw) return;
      const W = frameW(so), sts = stationsOf(so, sw.path.nodes).map((q) => ({ w: W(q.o), t: q.t }));
      planes.forEach((pl) => {
        const f = (w) => pl.n[0] * w[0] + pl.n[1] * w[1] + pl.n[2] * w[2] + pl.c;
        for (let i = 0; i + 1 < sts.length; i++) { const a = f(sts[i].w), b = f(sts[i + 1].w); if ((a > 0) !== (b > 0) && a !== b) { const t = sts[i].t + (sts[i + 1].t - sts[i].t) * (a / (a - b)); if (t > 0.001 && t < 0.999) out.push({ sid: so.id, name: so.name, t: Math.round(t * 1e4) / 1e4 }); return; } }
      });
    });
    return out;
  }
  /** ◎ a station added to a solid's sweep at t (one undo step) */
  function addStation(sid, t) {
    return S().now(sid, (so) => { const sw = sweepOf(so); if (!sw) return false; const L = (sw.f.stations || []).slice(); if (L.some((q) => Math.abs(q.t - t) < 0.005)) return false; L.push({ t, sx: "100", sy: "100", a: "0" }); L.sort((a, b) => a.t - b.t); sw.f.stations = L; }, "sweep station in", true)
      .then((ok) => { if (ok) say("◎ a station at " + Math.round(t * 100) + " % along the path - set its size / turn in the solid's panel"); draw(); return ok; });
  }
  /** 3.172.0: the sweep's own profile size (mm) - a shaped station starts from it: [w, h] */
  function profSize(so, f) {
    if (f.pshape === "round") return [num(f.dia, 50), num(f.dia, 50)];
    if (f.pshape === "rect") return [num(f.pw, 50), num(f.ph, 50)];
    const pr = so.sk && so.sk[f.sketch] && so.sk[f.sketch].shapeProfiles && so.sk[f.sketch].shapeProfiles[0]; if (!pr) return [50, 50];
    const P = sampleLoop(pr.outer || [], 8); if (!P.length) return [50, 50];
    const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].map((x) => Math.round(x * 100) / 100);
  }
  function setStation(sid, i, k, v) {
    return S().now(sid, (so) => { const sw = sweepOf(so); if (!sw || !sw.f.stations || !sw.f.stations[i]) return false; const q = sw.f.stations[i];
      if (k === "del") sw.f.stations.splice(i, 1);
      else if (k && typeof k === "object") Object.keys(k).forEach((kk) => { q[kk] = String(k[kk]); });   // 3.174.0: a handle's values in one step
      else if (k === "shape") {                                         // 3.172.0: its own shape (from here on) / the same again
        if (v !== "round" && v !== "rect") { delete q.shape; delete q.sd; delete q.sw; delete q.sh; }
        else { const [w, h] = profSize(so, sw.f); q.shape = v; q.sd = q.sd || String(Math.min(w, h)); q.sw = q.sw || String(w); q.sh = q.sh || String(h); }
      } else q[k] = String(v); }, k === "del" ? "sweep station out" : "sweep station", true).then((ok) => { draw(); return ok; });
  }
  function draw(preview) {
    const st = ST(), V = st && st.V; if (!V) return;
    if (PE.group) { PE.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.scene.remove(PE.group); PE.group = null; }
    const so = solid(); if (!PE.on || !so) { V.draw(); return; }
    const T = V.T, g = new T.Group(); g.name = "pp-path"; PE.group = g;
    const W = frameW(so), acc = new T.Color(V.theme && V.theme.accent ? V.theme.accent : "#f59e2c").getHex();
    const sts = stationsOf(so, PE.nodes);
    const line = []; sts.forEach((q, i) => { if (i) line.push(...W(sts[i - 1].o), ...W(q.o)); });
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(line, 3));
    g.add(new T.LineSegments(lg, new T.LineBasicMaterial({ color: acc, depthTest: false })));
    const hp = [], hl = [], np = [], sp = [];
    PE.nodes.forEach((n, i) => {
      (PE.sel === i ? sp : np).push(...W(n.p));
      ["i", "o"].forEach((k) => { if (n[k]) { hp.push(...W(n[k])); hl.push(...W(n.p), ...W(n[k])); } });
    });
    const pts = (arr, col, size) => { if (!arr.length) return; const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(arr, 3)); g.add(new T.Points(geo, new T.PointsMaterial({ color: col, size, sizeAttenuation: false, depthTest: false }))); };
    if (hl.length) { const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(hl, 3)); g.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x2680eb, depthTest: false }))); }
    pts(np, acc, 11); pts(sp, 0x2680eb, 13); pts(hp, 0x2680eb, 8);
    {                                                                  // 3.168.0: ◎ each station's ring (the profile at its size / turn)
      const sw = sweepOf(so), prof = sw && profOf(so, sw.f);
      if (prof) { const loop = sampleLoop(prof.outer, 10), rl = [];
        sts.filter((q) => q.key).forEach((q) => { const y = cross(q.n, q.x), c = Math.cos(q.a), sn = Math.sin(q.a);
          const P = loop.map(([u, v]) => { const X = u * q.s[0] * c - v * q.s[1] * sn, Y = u * q.s[0] * sn + v * q.s[1] * c; return W(add(q.o, add(mul(q.x, X), mul(y, Y)))); });
          P.forEach((p0, i) => rl.push(...p0, ...P[(i + 1) % P.length])); });
        if (rl.length) { const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(rl, 3)); const ln = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0x2680eb, depthTest: false })); ln.userData.station = true; g.add(ln); }
      }
    }
    {                                                                  // 3.174.0: ◎ the stations' handles - green: size (X / Y / both), violet: turn
      const H = stHandles(so), sz = [], tn = [], gl = [];
      H.forEach((hd) => { (hd.kind === "a" ? tn : sz).push(...W(hd.p)); if (hd.kind === "a") gl.push(...W(hd.o), ...W(hd.p)); });
      pts(sz, 0x22c55e, 10); pts(tn, 0xa855f7, 12);
      if (gl.length) { const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(gl, 3)); const ln = new T.LineSegments(geo, new T.LineDashedMaterial({ color: 0xa855f7, depthTest: false, dashSize: 0.01, gapSize: 0.01 })); ln.computeLineDistances(); ln.userData.stHandle = true; g.add(ln); }
    }
    if (preview) {                                                     // the live solid while a node / handle is dragged
      const sw = sweepOf(so), prof = sw && profOf(so, sw.f);
      if (prof && sts.length > 1) {
        const loop = sampleLoop(prof.outer, 10), tris = ringMesh(sts, loop), wpos = [];
        for (let i = 0; i < tris.length; i += 3) wpos.push(...W([tris[i], tris[i + 1], tris[i + 2]]));
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(wpos, 3)); geo.computeVertexNormals();
        const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: acc, transparent: true, opacity: 0.55, side: T.DoubleSide, roughness: 0.8, metalness: 0 })); m.userData.preview = true; g.add(m);
      }
    }
    V.scene.add(g); V.draw();
  }

  /* ---------------- start / stop / commit */
  function start(sid) {
    const st = ST(), so = S().solidOf(st.M, sid), sw = sweepOf(so); if (!sw) { say("✎ Path: this solid has no sweep along a 3D path"); return; }
    if (S().sess && S().sess()) S().cancel(true);
    Object.assign(PE, { on: true, sid, fid: sw.f.id, kp: sw.kp, nodes: JSON.parse(JSON.stringify(sw.path.nodes)), closed: !!sw.path.closed, sel: null });
    st.V.ghost = new Set([so.gid]); st.V.rebuild();
    say("✎ Path: drag a node ● or a handle ◦ (hold X / Y / Z for an axis); double-click the curve for a new node; Esc ends");
    bar(); draw();
  }
  function stop() {
    const st = ST(); PE.on = false; PE.sel = null; PE.drag = null;
    if (st && st.V) { st.V.ghost = null; st.V.rebuild(); }
    draw(); bar(); if (S()) S().paint();
  }
  /** the working nodes into the solid's feature - rebuilt (one undo step); refused (said) when it cannot be built */
  function commit(label) {
    const nodes = JSON.parse(JSON.stringify(PE.nodes)), kp = PE.kp;
    return S().now(PE.sid, (so) => { const ps = so.sk[kp]; if (!ps || !ps.shapePath3) return false; ps.shapePath3 = Object.assign({}, ps.shapePath3, { nodes }); }, label || "path edit", true).then((ok) => {
      const so = solid(), sw = sweepOf(so); if (sw) PE.nodes = JSON.parse(JSON.stringify(sw.path.nodes));   // back from the model (a refused change undone)
      if (!ok) say("✎ Path: the solid cannot follow that path - " + (S().state.err || "try a gentler bend"));
      const st = ST(); if (st && st.V && PE.on) { st.V.ghost = new Set([so.gid]); st.V.rebuild(); }
      draw(); bar(); return ok;
    });
  }
  function setNode(kind) {
    if (PE.sel == null) return; const i = PE.sel;
    PE.nodes[i] = kind === "smooth" ? smoothNode(PE.nodes, i, PE.closed) : { p: PE.nodes[i].p.slice() };
    commit(kind === "smooth" ? "path node smooth" : "path node corner");
  }
  function delNode() {
    if (PE.sel == null || PE.nodes.length <= 2) return;
    PE.nodes.splice(PE.sel, 1); PE.sel = null; commit("path node out");
  }
  function isolate(on) {
    const st = ST(), so = solid() || (st && st.M && S().solids(st.M).find((x) => st.sel.f.some((id) => { const F = root.PPGeo.face(st.M, id); return F && F.grp === x.gid; })));
    if (on && !so) return;
    PE.iso = on ? so.id : null; if (on) PE.sid = so.id;
    if (st && st.V) { st.V.only = on ? new Set([so.gid]) : null; st.V.rebuild(); }
    say(on ? "👁 only " + so.name + " is shown - the ✂ section slider works on it alone (✕ shows the rest)" : "👁 everything shown again");
    bar(); if (S()) S().paint();
  }

  /* ---------------- the pointer: grab a node / handle, drag it on a plane facing the camera (or an axis) */
  function hitPoint(ev) {
    const st = ST(), V = st.V, so = solid(); if (!so) return null;
    const W = frameW(so), r = V.canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let best = null;
    PE.nodes.forEach((n, i) => { ["p", "i", "o"].forEach((k) => { if (!n[k]) return; const s = V.screen(W(n[k])); if (s[2] > 1) return; const d = Math.hypot(s[0] - mx, s[1] - my); if (d < (k === "p" ? 10 : 8) && (!best || d < best.d - (k === "p" ? 0 : 2))) best = { i, part: k, d }; }); });
    return best;
  }
  function planeHit(ev, w0) {
    const st = ST(), V = st.V, r = V.ray(ev), cam = V.cam();
    if (PE.lock) {                                                       // X / Y / Z held: on that axis through the start
      const a = PE.lock === "x" ? [1, 0, 0] : PE.lock === "y" ? [0, 1, 0] : [0, 0, 1], w = sub(w0, r.o), b = dot(a, r.d), c = dot(r.d, r.d), d = dot(a, w), e = dot(r.d, w), den = 1 * c - b * b;
      const t = den > 1e-12 ? (b * e - c * d) / den : 0; return add(w0, mul(a, t));
    }
    const dv = cam.getWorldDirection(new V.T.Vector3()), n = [dv.x, dv.y, dv.z], den = dot(n, r.d);
    if (Math.abs(den) < 1e-9) return null;
    return add(r.o, mul(r.d, dot(n, sub(w0, r.o)) / den));
  }
  const onCanvas = (ev) => { const st = ST(); return PE.on && st && st.V && ev.target === st.V.canvas; };
  /** 3.174.0: a station handle under the pointer (9 px) */
  function hitStation(ev) {
    const st = ST(), V = st.V, so = solid(); if (!so) return null;
    const W = frameW(so), r = V.canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top; let best = null;
    stHandles(so).forEach((hd) => { const q = V.screen(W(hd.p)); if (q[2] > 1) return; const d = Math.hypot(q[0] - mx, q[1] - my); if (d < 9 && (!best || d < best.d)) best = Object.assign({ d }, hd); });
    return best;
  }
  /** 3.174.0: a station handle dragged to the pointer - the hit on the station's own plane -> its X / Y % or turn */
  function stDragTo(ev) {
    const D = PE.sdrag, so = solid(), V = ST().V; if (!D || !so) return;
    const r = V.ray(ev), a = toLocalW(so.fr, r.o), b = toLocalW(so.fr, add(r.o, r.d)), d = sub(b, a), den = dot(d, D.n); if (Math.abs(den) < 1e-12) return;
    const t = dot(sub(D.o, a), D.n) / den, v = sub(add(a, mul(d, t)), D.o), fine = ev.shiftKey, rnd = (x, st) => Math.round(x / st) * st, ov = { i: D.i };
    if (D.kind === "x") ov.sx = Math.max(1, rnd((dot(v, D.xr) / D.hx) * 100, fine ? 0.1 : 1));
    else if (D.kind === "y") ov.sy = Math.max(1, rnd((dot(v, D.yr) / D.hy) * 100, fine ? 0.1 : 1));
    else if (D.kind === "xy") { const e = add(mul(D.xr, D.hx * D.s0), mul(D.yr, D.hy * D.s1)), k = dot(v, e) / dot(e, e); ov.sx = Math.max(1, rnd(D.s0 * k * 100, fine ? 0.1 : 1)); ov.sy = Math.max(1, rnd(D.s1 * k * 100, fine ? 0.1 : 1)); }
    else { const ang = (Math.atan2(dot(v, D.y), dot(v, D.x)) + Math.PI / 4) * 180 / Math.PI; let deg = rnd(((ang + 540) % 360) - 180, fine ? 15 : 1); if (Object.is(deg, -0)) deg = 0; ov.a = deg; }
    PE.stOv = ov; D.moved = true;
    say("◎ station " + (D.i + 1) + ": " + (ov.a != null ? "turn " + ov.a + "°" : [ov.sx != null ? "X " + ov.sx + " %" : "", ov.sy != null ? "Y " + ov.sy + " %" : ""].filter(Boolean).join(" · ")));
    if (!PE.raf) PE.raf = root.requestAnimationFrame(() => { PE.raf = 0; draw(true); });
  }
  root.addEventListener("pointerdown", (ev) => {
    if (!onCanvas(ev) || ev.button !== 0) return;
    const hs = hitPoint(ev) ? null : hitStation(ev);                     // 3.174.0: a station's handle (nodes win)
    if (hs) { ev.preventDefault(); ev.stopImmediatePropagation(); PE.sdrag = Object.assign({ moved: false }, hs); PE.stOv = null; return; }
    const h = hitPoint(ev); if (!h) return;                             // not on a node / handle: the Sketcher (orbit, select …) as usual
    ev.preventDefault(); ev.stopImmediatePropagation();
    const so = solid(), W = frameW(so), n = PE.nodes[h.i];
    PE.sel = h.i; PE.drag = { i: h.i, part: h.part, w0: W(n[h.part]), start: JSON.parse(JSON.stringify(n)), moved: false };
    bar(); draw();
  }, true);
  root.addEventListener("pointermove", (ev) => {
    if (PE.sdrag) { ev.stopImmediatePropagation(); stDragTo(ev); return; }   // 3.174.0
    if (!PE.drag) return; ev.stopImmediatePropagation();
    const so = solid(); if (!so) return;
    const w = planeHit(ev, PE.drag.w0); if (!w) return;
    const q = toLocalW(so.fr, w), D = PE.drag, n0 = D.start, n = JSON.parse(JSON.stringify(n0));
    if (D.part === "p") { const d = sub(q, n0.p); n.p = r6(q); if (n0.i) n.i = r6(add(n0.i, d)); if (n0.o) n.o = r6(add(n0.o, d)); }
    else {
      n[D.part] = r6(q);
      const other = D.part === "i" ? "o" : "i";                          // a smooth node keeps its handles in line (the other keeps its length)
      if (n0[other] && n0.i && n0.o) { const a = sub(n0.i, n0.p), b = sub(n0.o, n0.p); if (len(cross(a, b)) < 1e-6 * (len(a) * len(b) + 1e-12)) { const u = sub(n0.p, q), L = len(u); if (L > 0) n[other] = r6(add(n0.p, mul(u, len(sub(n0[other], n0.p)) / L))); } }
    }
    PE.nodes[D.i] = n; D.moved = true;
    if (!PE.raf) PE.raf = root.requestAnimationFrame(() => { PE.raf = 0; draw(true); });
  }, true);
  root.addEventListener("pointerup", (ev) => {
    if (PE.sdrag) {                                                      // 3.174.0: the station's new values - one undo step
      ev.stopImmediatePropagation(); const D = PE.sdrag, ov = PE.stOv; PE.sdrag = null;
      if (!D.moved || !ov) { PE.stOv = null; draw(); return; }
      const vals = Object.assign({}, ov); delete vals.i;
      setStation(PE.sid, D.i, vals).then(() => { PE.stOv = null; draw(); });
      return;
    }
    if (!PE.drag) return; ev.stopImmediatePropagation();
    const moved = PE.drag.moved; PE.drag = null;
    if (moved) commit("path edit"); else draw();
  }, true);
  root.addEventListener("dblclick", (ev) => {
    if (!onCanvas(ev)) return;
    const st = ST(), V = st.V, so = solid(); if (!so) return;
    const W = frameW(so), r = V.canvas.getBoundingClientRect();
    const h = nearestOnPath(PE.nodes, PE.closed, (p) => { const s = V.screen(W(p)); return s[2] > 1 ? null : s; }, ev.clientX - r.left, ev.clientY - r.top);
    if (!h || h.d > 9) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const N = PE.nodes.length, a = PE.nodes[h.span], b = PE.nodes[(h.span + 1) % N], [a2, m, b2] = splitSpan(a, b, h.t);
    PE.nodes[h.span] = a2; PE.nodes[(h.span + 1) % N] = b2; PE.nodes.splice(h.span + 1, 0, m); PE.sel = h.span + 1;
    commit("path node in");
  }, true);
  root.addEventListener("keydown", (ev) => {
    if (!PE.on && !PE.iso) return;
    const a = doc.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    const k = ev.key.toLowerCase();
    if (PE.on && (k === "x" || k === "y" || k === "z") && PE.drag) { PE.lock = PE.lock === k ? null : k; ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    if (PE.on && (ev.key === "Delete" || ev.key === "Backspace") && PE.sel != null) { ev.preventDefault(); ev.stopImmediatePropagation(); delNode(); return; }
    if (ev.key === "Escape" && PE.on) { ev.preventDefault(); ev.stopImmediatePropagation(); stop(); }   // (isolate ends with its ✕ - Esc stays the tools')
  }, true);
  root.addEventListener("keyup", (ev) => { const k = (ev.key || "").toLowerCase(); if (PE.lock === k && !PE.drag) PE.lock = null; }, true);

  /* ---------------- the buttons in the solid's panel (ppsolid paint) */
  function panel(b, so) {
    const r = el("div", "sb");
    const sw = sweepOf(so);
    if (sw) { const x = el("button", "ghost" + (PE.on && PE.sid === so.id ? " on" : ""), "✎ Path"); x.type = "button"; x.title = "Edit the path the solid follows - drag its nodes / handles, the solid follows live"; x.onclick = () => (PE.on && PE.sid === so.id ? stop() : start(so.id)); r.appendChild(x); }
    const iso = el("button", "ghost" + (PE.iso === so.id ? " on" : ""), "👁 Isolate"); iso.type = "button"; iso.title = "Show only this solid (the ✂ section slider then works on it alone)";
    iso.onclick = () => { PE.sid = so.id; isolate(PE.iso !== so.id); }; r.appendChild(iso);
    b.appendChild(r);
    if (sw) {                                                          // 3.168.0: ◎ the sweep's stations - size / turn at a place along the path
      const L = sw.f.stations || [];
      const h = el("div", "sb"); h.appendChild(el("span", "", "◎ Stations (" + L.length + ")")); h.title = "A station = the profile's size and turn at a place along the path - add one with the ✂ section slider's ◎ (where it cuts the path)"; b.appendChild(h);
      L.forEach((q, i) => {
        const rw = el("div", "sb"); rw.dataset.station = i;                  // one line: t · X · Y · ↻ · ✕ (the boxes were wrapping)
        rw.style.cssText = "display:flex;flex-wrap:nowrap;align-items:center;gap:3px;font-size:11px;white-space:nowrap";
        const at = el("span", "", Math.round(q.t * 100) + " %"); at.style.cssText = "min-width:30px;opacity:.8"; rw.appendChild(at);
        const box = (k, label, title, w) => { const x = el("input"); x.type = "number"; x.step = k === "a" ? "15" : "5"; x.value = q[k]; x.title = title; x.dataset.k = k;
          x.style.cssText = "width:" + (w || 40) + "px;min-width:0;padding:1px 2px;font-size:11px;flex:0 0 auto";
          x.onchange = () => { const v = parseFloat(x.value); if (!Number.isFinite(v) || (k !== "a" && !(v > 0))) { x.value = q[k]; return; } setStation(so.id, i, k, v); }; rw.appendChild(el("span", "", label)); rw.appendChild(x); };
        box("sx", "X", "its width - % of the profile"); box("sy", "Y", "its height - % of the profile"); box("a", "↻", "its turn - degrees", 36);
        const del = el("button", "ghost", "✕"); del.type = "button"; del.style.cssText = "padding:0 4px;margin-left:auto"; del.title = "Take this station out"; del.onclick = () => setStation(so.id, i, "del"); rw.appendChild(del);
        // 3.172.0: a second line - the station's own SHAPE (◯ ⌀ / ▭ w × h, mm): the profile blends into it by here and keeps it on
        const r2 = el("div", "sb"); r2.dataset.stationShape = i; r2.style.cssText = "display:flex;flex-wrap:nowrap;align-items:center;gap:3px;font-size:11px;white-space:nowrap;padding-left:22px";
        const sh = el("select"); sh.dataset.k = "shape"; sh.title = "Its shape: the same, or the profile blends into a circle / rectangle by this station and keeps it from here on";
        sh.style.cssText = "font-size:11px;padding:0 2px;width:84px;flex:0 0 84px";
        [["", "Same"], ["round", "◯ Round"], ["rect", "▭ Rect"]].forEach(([vv, tt]) => { const o = el("option", "", tt); o.value = vv; sh.appendChild(o); });
        sh.value = q.shape || ""; sh.onchange = () => setStation(so.id, i, "shape", sh.value); r2.appendChild(sh);
        const mm = (k, label, title) => { const x = el("input"); x.type = "number"; x.step = "5"; x.min = "0.1"; x.value = q[k]; x.title = title; x.dataset.k = k;
          x.style.cssText = "width:46px;min-width:0;padding:1px 2px;font-size:11px;flex:0 0 auto";
          x.onchange = () => { const v = parseFloat(x.value); if (!(v > 0)) { x.value = q[k]; return; } setStation(so.id, i, k, v); }; r2.appendChild(el("span", "", label)); r2.appendChild(x); };
        if (q.shape === "round") mm("sd", "⌀", "its diameter (mm)");
        if (q.shape === "rect") { mm("sw", "W", "its width (mm) - across the profile's X"); mm("sh", "H", "its height (mm)"); }
        b.appendChild(rw); b.appendChild(r2);
      });
    }
  }
  root.PPPath = Object.assign({}, pure, { profSize, profOf, stHandles, state: PE, start, stop, commit, isolate, panel, draw, setNode, delNode, sweepOf, crossings, addStation, setStation });
})(typeof window !== "undefined" ? window : globalThis);
