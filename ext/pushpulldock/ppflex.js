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
 * Pure (Node: scripts/test-pp316900.js, test-pp317000.js): planeLocal, sidesOf, shiftSegs, flexOf, bendOptsOf.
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
  const pure = { planeLocal, sidesOf, shiftSegs, flexOf, bendOptsOf };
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
  root.PPFlex = Object.assign({}, pure, { crossed, cutSolid, sectionButtons, makeFlexible, panel, bendOpts, bendSet });
})(typeof window !== "undefined" ? window : globalThis);
