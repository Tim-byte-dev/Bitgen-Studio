/* pcfacepush.js — ⇧ PUSH / PULL A 3D LAYER'S FACE WITH THE MOVE TOOL (3.287.0 - part 4a of claude/PROPOSAL-IE-3D-TRIM.md), window.PCFacePush.
 *
 * Tim (7 Dec): "click and drag, face extrude new shape on face etc will work like sketcher but with image-editor tools instead" + his
 * answer (7-8 Dec): "a plain drag on a body's FACE with the Move tool = PUSH / PULL that face (like the Sketcher). Moving the whole 3D
 * layer in 2D moves to Alt-drag (and the gizmo's white middle square still moves the body flat to the screen)".
 *   With the Move tool on a 3D layer (L.smart.scene3d), a press on a body's face (not on the gizmo - pcxf3d.js takes those first) and a
 *   drag = that face pushed out (a boss) or in (a pocket) along its normal: the face's outline and where it goes show live (orange,
 *   dashed, "⇧ 12.5"), and on release ONE `pushface` feature goes on that body (static/body3d.js - the Sketcher's own: ref {p, n} in
 *   the body's own space, dist > 0 joined, < 0 cut; OpenCascade builds it) - one undo step; the body is picked. Shift = whole units.
 *   A click without a drag = that body picked (as before); Alt-drag = the old 2D move of the layer; Esc during a drag cancels it.
 * Pure (Node: scripts/test-ie328700.js): faceHit (the nearest triangle under a picture point -> its point + outward normal in the
 * body's own space), faceTris (the triangles of the same flat face, joined), outline (its boundary edges), distOf (a drag -> a distance
 * along the normal's direction on the canvas). */
(function (root) {
  "use strict";
  const PB = () => root.PCBody || (typeof require === "function" ? require("./pcbody.js") : null);
  const r1 = (v) => Math.round(v * 10) / 10;
  /** the nearest triangle of a body's mesh under picture point (x, y): it = {mesh, pos, rot, piv, scl}, the scene's view / k /
   *  anchor -> {t (its first index), p (the point, the body's own space), n (its outward normal there - toward the viewer), z} | null */
  function faceHit(it, view, k, anchor, x, y) {
    const B = PB(); if (!it || !it.mesh) return null;
    const R = B.rotM(view), xf = B.itemXf(it), V = it.mesh.vertices, T = it.mesh.triangles, sx = (x - anchor[0]) / k, sy = (anchor[1] - y) / k;
    const pr = (i) => { const [a, b, c] = xf(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); return [R[0][0] * a + R[0][1] * b + R[0][2] * c, R[1][0] * a + R[1][1] * b + R[1][2] * c, R[2][0] * a + R[2][1] * b + R[2][2] * c]; };
    let best = null;
    for (let t = 0; t < T.length; t += 3) {
      const A = pr(T[t]), Bq = pr(T[t + 1]), C = pr(T[t + 2]);
      const d = (Bq[1] - C[1]) * (A[0] - C[0]) + (C[0] - Bq[0]) * (A[1] - C[1]); if (Math.abs(d) < 1e-12) continue;
      const l1 = ((Bq[1] - C[1]) * (sx - C[0]) + (C[0] - Bq[0]) * (sy - C[1])) / d, l2 = ((C[1] - A[1]) * (sx - C[0]) + (A[0] - C[0]) * (sy - C[1])) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const z = l1 * A[2] + l2 * Bq[2] + l3 * C[2]; if (best && z <= best.z) continue;
      const v = (i) => [V[T[i] * 3], V[T[i] * 3 + 1], V[T[i] * 3 + 2]], a = v(t), b = v(t + 1), c = v(t + 2);
      const p = [0, 1, 2].map((j) => l1 * a[j] + l2 * b[j] + l3 * c[j]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n); if (l < 1e-12) continue; n = n.map((q) => q / l);
      best = { t, p, n, z };
    }
    if (!best) return null;
    // outward = toward the viewer (a face you can click faces you): its turn into the scene's view decides
    const P0 = xf(0, 0, 0), P1 = xf(best.n[0], best.n[1], best.n[2]), wn = [P1[0] - P0[0], P1[1] - P0[1], P1[2] - P0[2]], vz = R[2][0] * wn[0] + R[2][1] * wn[1] + R[2][2] * wn[2];
    if (vz < 0) best.n = best.n.map((q) => -q);
    best.p = best.p.map((q) => Math.round(q * 1e5) / 1e5); best.n = best.n.map((q) => Math.round(q * 1e6) / 1e6);
    return best;
  }
  const key = (V, i) => `${Math.round(V[i * 3] * 1e4)},${Math.round(V[i * 3 + 1] * 1e4)},${Math.round(V[i * 3 + 2] * 1e4)}`;
  /** the triangles of the flat face triangle t0 is on: those with the same plane, joined to it through shared corners -> [t] */
  function faceTris(mesh, t0, tol) {
    const V = mesh.vertices, T = mesh.triangles, e = tol == null ? 1e-3 : tol, nt = T.length / 3;
    const nrm = (t) => { const a = T[t], b = T[t + 1], c = T[t + 2], u = [V[b * 3] - V[a * 3], V[b * 3 + 1] - V[a * 3 + 1], V[b * 3 + 2] - V[a * 3 + 2]], w = [V[c * 3] - V[a * 3], V[c * 3 + 1] - V[a * 3 + 1], V[c * 3 + 2] - V[a * 3 + 2]]; const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map((q) => q / l); };
    const n0 = nrm(t0), d0 = n0[0] * V[T[t0] * 3] + n0[1] * V[T[t0] * 3 + 1] + n0[2] * V[T[t0] * 3 + 2];
    const flat = (t) => { const n = nrm(t); if (Math.abs(Math.abs(n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2]) - 1) > e) return false; for (let k = 0; k < 3; k++) { const i = T[t + k]; if (Math.abs(n0[0] * V[i * 3] + n0[1] * V[i * 3 + 1] + n0[2] * V[i * 3 + 2] - d0) > e * 10) return false; } return true; };
    const byKey = new Map(); for (let q = 0; q < nt; q++) for (let k = 0; k < 3; k++) { const kk = key(V, T[q * 3 + k]); if (!byKey.has(kk)) byKey.set(kk, []); byKey.get(kk).push(q * 3); }
    const seen = new Set([t0]), out = [t0];
    for (let i = 0; i < out.length; i++) for (let k = 0; k < 3; k++) for (const t of byKey.get(key(V, T[out[i] + k])) || []) { if (seen.has(t)) continue; seen.add(t); if (flat(t)) out.push(t); }
    return out;
  }
  /** the boundary edges of a set of triangles (an edge used once) -> [[[x, y, z], [x, y, z]]] in the body's own space */
  function outline(mesh, tris) {
    const V = mesh.vertices, T = mesh.triangles, cnt = new Map(), pt = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]];
    for (const t of tris) for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + ((k + 1) % 3)], ka = key(V, a), kb = key(V, b), kk = ka < kb ? ka + "|" + kb : kb + "|" + ka; const c = cnt.get(kk); if (c) c.n++; else cnt.set(kk, { n: 1, a, b }); }
    return [...cnt.values()].filter((c) => c.n === 1).map((c) => [pt(c.a), pt(c.b)]);
  }
  /** a drag d (canvas px) -> the distance along the normal, whose canvas direction per unit is dir; seen end-on (dir tiny) the drag's
   *  UP is out, `unit` px per unit; shift = whole units */
  function distOf(d, dir, unit, shift) {
    const l2 = dir[0] * dir[0] + dir[1] * dir[1];
    let v = l2 > 0.04 * unit * unit ? (d[0] * dir[0] + d[1] * dir[1]) / l2 : -d[1] / Math.max(1e-6, unit);
    v = shift ? Math.round(v) : r1(v);
    return v === 0 ? 0 : v;
  }
  const api = { faceHit, faceTris, outline, distOf };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  function install(E) {
    const { S, doc } = E, stage = E.stage, say = E.say || (() => {});
    if (!stage || !E.body || !E.overlayHooks || !PB() || !root.Body3D) return;
    const B = PB(), BD = root.Body3D, clone = (v) => JSON.parse(JSON.stringify(v));
    const isSc = (L) => !!(L && E.body.isScene && E.body.isScene(L));
    const orbiting = () => !!(E.body.orbit && E.body.orbit());
    const cur = () => { if (!S.w || S.tool !== "move" || orbiting()) return null; const L = E.layer(); return isSc(L) && !(L.locks && (L.locks.pos || L.locks.all)) ? L : null; };
    let dr = null;
    /** the face under a canvas point of a 3D layer -> {L, b, hit, tris, out} | null */
    function faceUnder(L, pt) {
      const sm = L.smart, X = sm.scene3d, p = B.quadInv(sm.t.quad, sm.w, sm.h, pt), k = X.k || 2, a = X.anchor || [sm.w / 2, sm.h / 2];
      const id = E.body.bodyAt(L, pt); if (!id) return null; const b = X.bodies.find((x) => x.id === id), mesh = E.body.meshOf(L, b); if (!b || !mesh) return null;
      const hit = faceHit({ mesh, pos: b.pos, rot: b.rot, piv: b.piv, scl: b.scl }, X.view, k, a, p[0], p[1]); if (!hit) return null;
      const tris = faceTris(mesh, hit.t);
      return { L, b, id, mesh, hit, out: outline(mesh, tris) };
    }
    const wantsAt = (e) => { const L = cur(); if (!L || e.button !== 0 || e.altKey) return null; if (E.xf3d && E.xf3d.hit && E.xf3d.hit(E.pos(e))) return null; return faceUnder(L, E.pos(e)); };
    if (E.bar3d) { const w0 = E.bar3d.wants; E.bar3d.wants = (e) => (w0 && w0(e)) || !!wantsAt(e); }
    const onCanvas = (L, b, p) => E.body.pointOnCanvas(L, B.itemXf(b)(p[0], p[1], p[2]));
    stage.addEventListener("pointerdown", (e) => {
      const f = wantsAt(e); if (!f) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const P0 = onCanvas(f.L, f.b, f.hit.p), P1 = onCanvas(f.L, f.b, f.hit.p.map((v, i) => v + f.hit.n[i])), X = f.L.smart.scene3d;
      dr = Object.assign(f, { a0: E.pos(e), x: e.clientX, y: e.clientY, dir: [P1[0] - P0[0], P1[1] - P0[1]], unit: (X.k || 2) * B.sclOf(f.b), dist: 0, moved: false });
      try { stage.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
      E.drawOverlay();
    }, true);
    stage.addEventListener("pointermove", (e) => {
      if (!dr) return; if (!dr.moved && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) < 4) return;
      dr.moved = true; const p = E.pos(e); dr.dist = distOf([p[0] - dr.a0[0], p[1] - dr.a0[1]], dr.dir, dr.unit, e.shiftKey); E.drawOverlay();
    });
    stage.addEventListener("pointerup", () => {
      const o = dr; dr = null; if (!o) return; E.drawOverlay();
      if (!o.moved || !o.dist) { if (o.L.smart.scene3d.active !== o.id) E.body.pickBody(o.L, o.id); S.objSel = true; return; }   // a click: the body picked
      push(o.L, o.id, o.hit, o.dist);
    });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && dr) { e.stopImmediatePropagation(); dr = null; E.drawOverlay(); say("⇧ push / pull cancelled"); } }, true);
    /** one pushface feature on the body (one undo step) */
    function push(L, id, hit, dist) {
      const X2 = clone(L.smart.scene3d), b = X2.bodies.find((x) => x.id === id); if (!b) return false;
      const f = BD.normFeature({ type: "pushface", name: "Push/Pull", ref: { p: hit.p, n: hit.n }, dist: String(dist) }); if (!f) return false;
      b.features = (b.features || []).concat([f]); X2.active = id;
      E.body.redraw(L, X2, dist > 0 ? "⇧ pull a face" : "⇧ push a face");
      say(`⇧ ${b.name || "body"}: the face ${dist > 0 ? "pulled out" : "pushed in"} ${Math.abs(dist)} (${dist > 0 ? "a boss" : "a pocket"}) - a Push/Pull step in its features (🧊 Properties), Ctrl+Z undoes it; Alt-drag moves the layer`);
      return true;
    }
    /** the live preview: the face's outline (solid), where it goes (dashed), corner lines + the distance */
    E.overlayHooks.push((g, px) => {
      if (!dr || !dr.moved) return;
      const { L, b, out, hit, dist } = dr, n = hit.n, off = (q) => q.map((v, i) => v + n[i] * dist);
      g.save(); g.lineWidth = 2 * px; g.strokeStyle = "#f0a050";
      g.beginPath(); for (const [a, c] of out) { const A = onCanvas(L, b, a), C = onCanvas(L, b, c); g.moveTo(A[0], A[1]); g.lineTo(C[0], C[1]); } g.stroke();
      g.setLineDash([6 * px, 4 * px]); g.beginPath(); for (const [a, c] of out) { const A = onCanvas(L, b, off(a)), C = onCanvas(L, b, off(c)); g.moveTo(A[0], A[1]); g.lineTo(C[0], C[1]); } g.stroke();
      g.setLineDash([]); g.lineWidth = 1 * px; g.globalAlpha = 0.8; g.beginPath();
      const pts = []; for (const [a] of out) pts.push(a); const step = Math.max(1, Math.ceil(pts.length / 24));
      for (let i = 0; i < pts.length; i += step) { const A = onCanvas(L, b, pts[i]), C = onCanvas(L, b, off(pts[i])); g.moveTo(A[0], A[1]); g.lineTo(C[0], C[1]); } g.stroke();
      const T = onCanvas(L, b, off(hit.p)); g.globalAlpha = 1; g.font = `${12 * px}px sans-serif`; g.lineWidth = 3 * px; g.strokeStyle = "rgba(0,0,0,0.75)"; g.fillStyle = "#fff";
      const lab = `⇧ ${dist > 0 ? "+" : ""}${dist}`; g.strokeText(lab, T[0] + 8 * px, T[1] - 8 * px); g.fillText(lab, T[0] + 8 * px, T[1] - 8 * px);
      g.restore();
    });
    E.facePush = { faceUnder, push, dragging: () => !!dr };
  }
  api.install = install;
  root.PCFacePush = api;
})(typeof window !== "undefined" ? window : globalThis);
