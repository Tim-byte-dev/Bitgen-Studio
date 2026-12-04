/* bitGen Studio — ext/pushpulldock/ppflex.js (3.169.0): ⌿ MAKE THE CUT REAL + ⇔ MAKE FLEXIBLE in the 📏 Sketcher
 * (window.PPFlex / require()) - Tim's flexible parts, release A3a (docs/FUSION-GAP.md).
 *
 * Tim (verbatim): "i also would like to pick the faces the slicer stops on to scale or rotate, thereby making a fully
 * flexible part"
 *
 * ⌿ Keep (the ✂ section panel, when its cut crosses a solid): the part of each solid the cut shows is kept - a ⌿ Cut step goes
 *   into its timeline (a split by that plane, in the solid's own space - it moves with the solid, edit / suppress / delete it
 *   like any step). ⌿ Split (one cut plane): the solid is cut in two - the part shown stays, the other part becomes a new solid
 *   (a copy of its steps with the other side kept). One undo step a solid.
 * ⇔ Make flexible (a solid's panel, an extruded solid): its extrusion becomes a sweep along a straight 3D path (the same
 *   solid) - so ✎ Path (bend it), ◎ stations (size / turn along it) and the sweep's twist / end size work on it.
 *
 * 3.170.0 ⤳ Sweep face (◇ Pick faces ▸ ⤳ Sweep): the picked face swept out (or in - a cut) a distance, bent toward a way in its
 *   plane (Bend toward: the world's axes as they lie in the face - → +X, ↑ up …), its end scaled - bendOpts / bendSet here.
 *
 * 3.173.0 ⤳ HANDLES on the model while Sweep face is open (ppsolid's on-canvas handles): a blue arrow = Distance (along the
 *   way it goes), an arc handle = Bend (°), arrows on the end's two sides = End width / End height %, a corner arrow = both.
 *
 * Pure (Node: scripts/test-pp316900.js, test-pp317000.js, test-pp317300.js): planeLocal, sidesOf, shiftSegs, flexOf, bendOptsOf,
 * facePts, sweepFrame, sweepEnd, extentOf.
 */
(function (root) {
  "use strict";
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const r9 = (x) => Math.round(x * 1e9) / 1e9, r6 = (x) => Math.round(x * 1e6) / 1e6;
  /** a world plane {n, c} (n · w + c ≥ 0 = the side the section shows) -> the same plane in a solid's own space (mm) */
  function planeLocal(fr, pl) {
    const n = [0, 1, 2].map((i) => dot(fr.R[i], pl.n)), l = Math.hypot(n[0], n[1], n[2]) || 1;
    return { n: n.map((x) => r9(x / l)), c: r6((dot(pl.n, fr.o) + pl.c) / fr.s / l) };
  }
  /** points (world) against a plane -> {pos, neg} counts beyond eps (both > 0 = the plane crosses them) */
  function sidesOf(pts, pl, eps) {
    let pos = 0, neg = 0; const e = eps == null ? 1e-6 : eps;
    for (const w of pts) { const d = dot(pl.n, w) + pl.c; if (d > e) pos++; else if (d < -e) neg++; }
    return { pos, neg };
  }
  /** a profile loop's pieces moved by dx, dy (L / C / A / B pieces) */
  function shiftSegs(segs, dx, dy) {
    const m = (p) => (Array.isArray(p) ? [r6(p[0] + dx), r6(p[1] + dy)] : p);
    return (segs || []).map((g) => { const o = Object.assign({}, g); ["a", "b", "m", "c", "c1", "c2"].forEach((k) => { if (o[k]) o[k] = m(o[k]); }); return o; });
  }
  const bboxSegs = (segs) => {
    const b = [Infinity, Infinity, -Infinity, -Infinity], take = (p) => { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); };
    segs.forEach((g) => { if (g.k === "C") { take([g.c[0] - g.r, g.c[1] - g.r]); take([g.c[0] + g.r, g.c[1] + g.r]); } else ["a", "b", "m", "c1", "c2"].forEach((k) => { if (g[k]) take(g[k]); }); });
    return b;
  };
  /** ⇔ the solid's first extrusion -> {i (its index), f (the sweep in its place), prof, path3} | {why} - the profile centred on a
      straight path up its normal (low end first: the sweep's frame then keeps the profile's X / Y the same way round) */
  function flexOf(so) {
    const L = (so && so.body && so.body.features) || [], i = L.findIndex((f) => f && f.type === "extrude" && !f.off);
    if (i < 0) return { why: "⇔ needs a solid made by ⬆ Extrude" };
    const f = L[i], s = so.sk && so.sk[f.sketch];
    if (!s || !Array.isArray(s.shapeProfiles) || !s.shapeProfiles.length) return { why: "⇔ the extrusion's profile is gone" };
    if (s.shapeProfiles.length > 1) return { why: "⇔ works on an extrusion of ONE outline (this one has " + s.shapeProfiles.length + ")" };
    if (Math.abs(parseFloat(f.taper) || 0) > 1e-9) return { why: "⇔ a tapered extrusion cannot be made flexible - set its Taper to 0 first" };
    const num = (v) => { const x = parseFloat(v); return String(v).trim() !== "" && Number.isFinite(x) && /^-?[\d.]+(e-?\d+)?$/i.test(String(v).trim()) ? x : null; };
    const d = num(f.dist), d2 = f.dir === "two" ? num(f.dist2) : 0, z = num(f.z == null ? "0" : f.z);
    if (d == null || d2 == null || z == null) return { why: "⇔ the extrusion's distance must be a number (not a parameter)" };
    const [a, b] = f.dir === "sym" ? [z - d / 2, z + d / 2] : f.dir === "two" ? [z - d2, z + d] : [z, z + d];
    const z0 = Math.min(a, b), z1 = Math.max(a, b); if (!(z1 - z0 > 1e-6)) return { why: "⇔ the extrusion has no length" };
    const P = s.shapeProfiles[0], bx = bboxSegs(P.outer || []), cx = (bx[0] + bx[2]) / 2, cy = (bx[1] + bx[3]) / 2;
    const prof = { outer: shiftSegs(P.outer, -cx, -cy), holes: (P.holes || []).map((h) => shiftSegs(h, -cx, -cy)), area: P.area };
    const path3 = { nodes: [{ p: [r6(cx), r6(cy), r6(z0)] }, { p: [r6(cx), r6(cy), r6(z1)] }], closed: false };
    return { i, prof, path3, f: { type: "sweep", id: f.id, name: (f.name || "Extrude") + " (flexible)", mode: f.mode, off: false, twist: "0", scaleX: "100", scaleY: "100", round: "0" } };
  }
  /** 3.170.0: ⤳ the ways a face can bend - the world's axes as they lie in its plane (one near its normal left out), each with
      its direction in the solid's own space: [{key (+x | -x | +y | -y | +z | -z), label, bv}] (fr = the solid's frame, nL = the
      face's normal in its space) */
  function bendOptsOf(fr, nL) {
    const nw = [0, 1, 2].map((j) => nL[0] * fr.R[0][j] + nL[1] * fr.R[1][j] + nL[2] * fr.R[2][j]), l = Math.hypot(nw[0], nw[1], nw[2]) || 1, n = nw.map((x) => x / l);
    const W = [["+x", "→ +X", [1, 0, 0]], ["-x", "← −X", [-1, 0, 0]], ["+y", "↗ +Y", [0, 1, 0]], ["-y", "↙ −Y", [0, -1, 0]], ["+z", "↑ up", [0, 0, 1]], ["-z", "↓ down", [0, 0, -1]]];
    const out = [];
    for (const [key, label, v] of W) {
      const p = v.map((x, i) => x - dot(v, n) * n[i]), pl = Math.hypot(p[0], p[1], p[2]); if (pl < 0.5) continue;   // nearly along the normal
      const u = p.map((x) => x / pl), bv = [0, 1, 2].map((i) => r9(dot(fr.R[i], u)));
      out.push({ key, label, bv });
    }
    return out;
  }
  /* 3.173.0: ⤳ the face sweep's geometry as the engine builds it (body3docc faceSweep) - for the handles in the view */
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-12 ? v.map((x) => x / l) : null; };
  /** the picked face's corner points (a solid's mesh, its own mm): the face group of the triangle the ref point is on */
  function facePts(mesh, ref) {
    if (!mesh || !mesh.triangles || !ref || !Array.isArray(ref.p)) return [];
    const V = mesh.vertices, T = mesh.triangles, n = unit3(ref.n || [0, 0, 1]) || [0, 0, 1], vt = (i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]];
    const inTri = (p, a, b, c) => { const N = cross3(sub3(b, a), sub3(c, a)), L = Math.hypot(...N); if (!(L > 1e-12) || Math.abs(dot(N, n)) / L < 0.995) return false;
      if (Math.abs(dot(sub3(p, a), N)) / L > 0.01) return false;
      const s1 = dot(cross3(sub3(b, a), sub3(p, a)), N), s2 = dot(cross3(sub3(c, b), sub3(p, b)), N), s3 = dot(cross3(sub3(a, c), sub3(p, c)), N);
      return (s1 >= -1e-9 && s2 >= -1e-9 && s3 >= -1e-9) || (s1 <= 1e-9 && s2 <= 1e-9 && s3 <= 1e-9); };
    let tri = -1; for (let t = 0; t + 2 < T.length && tri < 0; t += 3) if (inTri(ref.p, vt(T[t]), vt(T[t + 1]), vt(T[t + 2]))) tri = t;
    if (tri < 0) return [];
    const g = (mesh.faceGroups || []).find((x) => tri >= x[0] && tri < x[0] + x[1]), from = g ? g[0] : tri, to = g ? g[0] + g[1] : tri + 3;
    const seen = new Set(), out = [];
    for (let t = from; t < to; t++) { const i = T[t]; if (seen.has(i)) continue; seen.add(i); out.push(vt(i).map((x) => Math.round(x * 1e4) / 1e4)); if (out.length >= 256) break; }
    return out;
  }
  /** the sweep's frame (the engine's rules): Z = the normal (a minus distance: into the solid), X = the bend way in the face (else
      its own X; a minus angle flips it), Y = Z × X */
  function sweepFrame(ref, bv, angle, dist) {
    let n = unit3(ref && ref.n ? ref.n : [0, 0, 1]) || [0, 0, 1];
    const Z = dist < 0 ? n.map((x) => -x) : n, inPlane = (v) => (v ? unit3(v.map((x, i) => x - dot(v, Z) * Z[i])) : null);
    let X = Math.abs(angle) > 1e-9 ? inPlane(bv) : null; if (!X) X = inPlane(Math.abs(Z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
    if (angle < 0) X = X.map((x) => -x);
    return { X, Y: cross3(Z, X), Z };
  }
  /** a face's points in a frame from the ref point -> {c (the middle, as the engine centres it), hx, hy (half sizes)} */
  function extentOf(pts, ref, X, Y) {
    if (!pts.length) return null;
    const xs = pts.map((p) => dot(sub3(p, ref.p), X)), ys = pts.map((p) => dot(sub3(p, ref.p), Y)), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    return { c: [0, 1, 2].map((i) => ref.p[i] + X[i] * cx + Y[i] * cy), hx: (Math.max(...xs) - Math.min(...xs)) / 2, hy: (Math.max(...ys) - Math.min(...ys)) / 2 };
  }
  /** the end of the sweep: its middle E and its turned X / Z (an arc of length L turning th° toward X; straight: up Z) */
  function sweepEnd(c, fr3, L, thDeg) {
    const th = (Math.abs(thDeg) * Math.PI) / 180, { X, Z } = fr3;
    if (th < 1e-9) return { E: c.map((v, i) => v + Z[i] * L), Xe: X, Ze: Z };
    const r = L / th, cs = Math.cos(th), sn = Math.sin(th);
    return { E: c.map((v, i) => v + X[i] * r * (1 - cs) + Z[i] * r * sn), Xe: X.map((v, i) => v * cs - Z[i] * sn), Ze: X.map((v, i) => v * sn + Z[i] * cs) };
  }
  const pure = { planeLocal, sidesOf, shiftSegs, flexOf, bendOptsOf, facePts, sweepFrame, sweepEnd, extentOf };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), S = () => root.PPSolid, B3 = () => root.Body3D;
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  let seq = 0;
  const fid = () => "f" + Date.now().toString(36) + "x" + (++seq).toString(36);

  /** the solids a set of world planes crosses (shown ones: 👁 Isolate respected) -> [{so, planes: [the planes that cross it]}] */
  function crossed(planes) {
    const st = ST(); if (!st || !st.M || !planes || !planes.length) return [];
    const out = [];
    S().solids(st.M).forEach((so) => {
      if (st.V && st.V.only && !st.V.only.has(so.gid)) return;
      const ids = new Set(); st.M.f.forEach((F) => { if (F.grp === so.gid) F.loops[0].forEach((i) => ids.add(i)); });
      if (!ids.size) return;
      const pts = [...ids].map((i) => st.M.v[i]);
      const hit = planes.filter((pl) => { const s = sidesOf(pts, pl, 1e-6); return s.pos > 0 && s.neg > 0; });
      if (hit.length) out.push({ so, planes: hit });
    });
    return out;
  }
  /** ⌿ the cut made real on one solid: "keep" (the side shown, every plane that crosses it) | "both" (one plane - the other side
      a new solid). One undo step. -> Promise<bool> */
  function cutSolid(sid, planes, how) {
    const ids = [], name = { v: "" };
    return S().now(sid, (so, M) => {
      const loc = planes.map((pl) => planeLocal(so.fr, pl));
      const add = (x, keep) => loc.forEach((q) => { const id = fid(); ids.push(id); S().insertFeat(x, B3().normFeature({ type: "split", id, name: "Cut", plane: "any", n: q.n, c: String(q.c), keep })); });
      if (how !== "both") { add(so, "pos"); return true; }
      if (loc.length !== 1) return false;
      const cp = JSON.parse(JSON.stringify(so)); cp.id = M.n++; cp.gid = M.n++; delete cp.an;
      cp.name = name.v = String(so.name || "Solid").slice(0, 48) + " (cut off)";
      add(so, "pos"); add(cp, "neg");
      (M.solids = M.solids || []).push(cp);
      return [cp];
    }, how === "both" ? "solid split at the cut" : "solid cut at the section", true, { own: ids })
      .then((ok) => { if (ok) say(how === "both" ? "⌿ cut in two - the other part is " + name.v + " (the section hides it: ↺ shows it)" : "⌿ the part the section shows is kept - a ⌿ Cut step in its timeline (suppress or delete it to get the rest back)"); return ok; });
  }
  /** ⌿ the section panel's buttons (ppsection paint) - when its cut crosses a solid */
  function sectionButtons(b, planes) {
    const X = crossed(planes); if (!X.length) return;
    const names = X.map((x) => x.so.name).join(", ");
    const run = (how) => X.reduce((p, x) => p.then(() => cutSolid(x.so.id, x.planes, how)), Promise.resolve());
    const k = el("button", "ghost", "⌿ Keep"); k.type = "button"; k.dataset.cut = "keep";
    k.title = "Make the cut real: keep the part of " + names + " the section shows (a ⌿ Cut step in its timeline - one undo step a solid)";
    k.onclick = () => run("keep"); b.appendChild(k);
    if (planes.length === 1) {
      const t = el("button", "ghost", "⌿ Split"); t.type = "button"; t.dataset.cut = "both";
      t.title = "Cut " + names + " in two here: the part shown stays, the other part becomes a new solid";
      t.onclick = () => run("both"); b.appendChild(t);
    }
  }
  /** 3.170.0: ⤳ the session's Bend toward options (ppsolid's panel) */
  function bendOpts(so, ref) { return so && ref && Array.isArray(ref.n) ? bendOptsOf(so.fr, ref.n) : []; }
  /** 3.170.0: ⤳ a field set (ppsolid setD): Bend toward -> its bv; a bend angle with no way picked = the first way */
  function bendSet(so, d, k) {
    if (k === "angle" && Math.abs(parseFloat(d.angle) || 0) > 1e-9 && (!d.bend || d.bend === "none")) { const o = bendOpts(so, d.ref)[0]; if (o) d.bend = o.key; }
    if (k === "angle" || k === "bend") { const o = bendOpts(so, d.ref).find((x) => x.key === d.bend); d.bv = o ? o.bv : null; if (!o) d.bend = "none"; }
  }
  /** 3.173.0: ⤳ the open Sweep face's handles (ppsolid handles()): [{kind arrow | arc, k, v, word, at(v) -> world, min, max, zero,
      fmt, set}] - the face's points come from d.fpts (kept on the feature: read off the solid when ⤳ Sweep was pressed) */
  function sweepHandles(f, so, setField) {
    const ref = f.ref, pts = Array.isArray(f.fpts) ? f.fpts : []; if (!ref || !Array.isArray(ref.p) || !pts.length) return [];
    const num = (x, d) => { const v = parseFloat(x); return Number.isFinite(v) ? v : d; };
    const L = num(f.dist, 0), A = num(f.angle, 0), sx = num(f.scaleX, 100), sy = num(f.scaleY, 100); if (!L) return [];
    let bv = f.bv; if (!bv && Math.abs(A) < 1e-9) { const o = bendOptsOf(so.fr, ref.n)[0]; bv = o ? o.bv : null; }   // the way a first bend will take (bendSet)
    const toW = (q) => root.PPSolid.toWorld(so.fr, q), frameAt = (dist, ang) => sweepFrame(ref, bv, ang, dist);   // straight: the face's own X (as the engine); bent: the bend's way
    const ex = (fr) => extentOf(pts, ref, fr.X, fr.Y), end = (dist, ang) => { const fr = frameAt(dist, ang), e = ex(fr); return e ? Object.assign(sweepEnd(e.c, fr, Math.abs(dist), ang), { e, fr }) : null; };
    const e0 = end(L, A); if (!e0) return [];
    const pct = (v) => Math.round(v) + " %", sameWay = Math.abs(sx - sy) < 1e-9;
    const out = [
      { kind: "arrow", k: "dist", v: L, word: "Distance", at: (v) => { const q = end(Math.abs(v) < 1e-6 ? (L < 0 ? -1e-6 : 1e-6) : v, A); return toW(q ? q.E : ref.p); } },
      { kind: "arc", k: "angle", v: A, word: "Bend", zero: true, max: 179, at: (deg) => { const q = end(L, deg); return toW(q ? q.E : ref.p); } },
      { kind: "arrow", k: "scaleX", v: sx, word: "End width", min: 1, fmt: pct, at: (v) => toW(e0.E.map((x, i) => x + e0.Xe[i] * e0.e.hx * (v / 100))) },
      { kind: "arrow", k: "scaleY", v: sy, word: "End height", min: 1, fmt: pct, at: (v) => toW(e0.E.map((x, i) => x + e0.fr.Y[i] * e0.e.hy * (v / 100))) },
    ];
    if (e0.e.hx > 1e-6 && e0.e.hy > 1e-6) out.push({ kind: "arrow", k: "scaleXY", v: sx, word: sameWay ? "End size" : "End size (both)", min: 1, fmt: pct,
      at: (v) => toW(e0.E.map((x, i) => x + (e0.Xe[i] * e0.e.hx + e0.fr.Y[i] * e0.e.hy * (sy / sx)) * (v / 100))),
      set: (v) => { setField("scaleX", String(v)); setField("scaleY", String(Math.max(1, Math.round(v * (sy / sx) * 100) / 100))); } });
    return out;
  }
  /** ⇔ an extruded solid made a sweep along a straight 3D path (one undo step) */
  function makeFlexible(sid) {
    let why = "";
    return S().now(sid, (so) => {
      const r = flexOf(so); if (r.why) { why = r.why; return false; }
      const k = "k" + Date.now().toString(36) + "p" + (++seq).toString(36), kp = k + "q";
      so.sk[k] = { shapeProfiles: [r.prof] }; so.sk[kp] = { shapePath3: r.path3, px: [1, 0, 0] };
      so.body.features[r.i] = B3().normFeature(Object.assign(r.f, { sketch: k, path: kp }));
    }, "solid made flexible", true)
      .then((ok) => { if (!ok && why) say(why); else if (ok) say("⇔ now a sweep along a straight path - ✎ Path bends it, ◎ stations (the ✂ section) size / turn it"); return ok; });
  }
  /** ⇔ in the solid's panel (ppsolid paint, after PPPath's row) - a solid made by Extrude, not swept yet */
  function panel(b, so) {
    if (!so || (root.PPPath && root.PPPath.sweepOf(so))) return;
    const r = flexOf(so); if (r.why && /needs a solid made by/.test(r.why)) return;
    const x = el("button", "ghost", "⇔ Make flexible"); x.type = "button"; x.dataset.flex = "1";
    x.title = r.why ? r.why : "Turn its extrusion into a sweep along a straight path - then ✎ Path bends it and ◎ stations (the ✂ section) size / turn it";
    x.disabled = !!r.why; x.onclick = () => makeFlexible(so.id);
    const row = el("div", "sb"); row.appendChild(x); b.appendChild(row);
  }
  root.PPFlex = Object.assign({}, pure, { crossed, cutSolid, sectionButtons, makeFlexible, panel, bendOpts, bendSet, sweepHandles });
})(typeof window !== "undefined" ? window : globalThis);
