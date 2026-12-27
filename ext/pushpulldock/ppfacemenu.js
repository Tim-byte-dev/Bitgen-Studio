/* bitGen Studio — ext/pushpulldock/ppfacemenu.js (3.206.0): RIGHT-CLICK A SHAPE YOU DREW in the 📏 Sketcher (window.PPFaceMenu /
 * require()). Tim (6 Dec): "when user selects a face that was drawn on a face and right clicks, open a context for loft or sweep,
 * remove outside, remove inside, which will let the user choose the face to loft or sweep to or remove the outside of the sketch
 * through the entire object or inside". Agreed with him ("yes, i like all 3 points"):
 *   1. a shape lying on a 🧊 solid's face: ⧖ Loft to… / ➰ Sweep to / along… / ✂ Remove outside / ✂ Remove inside - ONLY there;
 *      a loose shape anywhere else (the ground, a plane in the air): ⬆ Extrude / ⧖ Loft to… / ➰ Sweep along… (no dead entries)
 *   2. ✂ Remove outside / inside go THROUGH ALL (both ways along the face's normal) at once - ONE step in the solid's ⏱ timeline;
 *      a depth typed in the Measurements box right after (+ Enter) = that step changed to the depth (0 = through all again)
 *   3. ⧖ Loft to… / ➰ Sweep to… wait for a second click with a status line ("click the face to loft to"); Esc cancels.
 *      Loft to: another drawn shape or a flat face of a solid (parallel) -> the ⧖ Loft panel with Into = Join into the solid
 *      (Cut when the loft runs through it). Sweep: a line of a path -> the ➰ Sweep panel along the joined lines; a parallel
 *      face -> ⬆ Extrude up to that face's plane.
 *   The drawn shape is used up afterwards (Keep the profile in the panels keeps it).
 * The engine: Remove inside = a ⊕ combine Cut of the outline's prism; Remove outside = a combine Intersect with it (through all)
 * or a Cut of a frame round the solid with the outline as its hole (a depth) - both kept in the combine (remove, depth, thru).
 * Right-click = press and let go without moving (a right DRAG still pans the view).
 *
 * Pure (Node: scripts/test-pp320600.js): hostOf, boundaryLoops, profilesOn, frameProfiles, thruOf, removeParts, loftSecs,
 * insideSolid, chainAt, gapAlong, isRightClick.
 */
(function (root) {
  "use strict";
  const isNode = typeof module !== "undefined" && module.exports && !(root.document && root.document.getElementById);
  const G = () => root.PPGeo || (isNode ? require("./ppgeo.js") : null);
  const SO = () => root.PPSolid || (isNode ? require("./ppsolid.js") : null);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const ZTOL = 0.5;                                                   // mm off the plane still counts as in it (ppsolid's)

  /* ================================ pure ================================ */
  const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const inTri = (p, q) => { const s1 = side(p, q[0], q[1]), s2 = side(p, q[1], q[2]), s3 = side(p, q[2], q[0]); return (s1 >= -1e-9 && s2 >= -1e-9 && s3 >= -1e-9) || (s1 <= 1e-9 && s2 <= 1e-9 && s3 <= 1e-9); };
  function inPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function area2(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  /** the solid a loose (drawn) face lies on: a triangle of a solid in the face's plane under it (the hit point, a corner of the
   *  shape, or a corner of the triangle inside the shape) -> {so, n (the solid's face's OUTWARD normal), tri} | null.
   *  M the model, fid the drawn face, hit = the right-click's world point (optional) */
  function hostOf(M, fid, hit) {
    const g = G(), S = SO(), F = g.face(M, fid); if (!F || F.grp) return null;
    const fr = S.frameOf(g.faceNormal(M, F), M.v[F.loops[0][0]]), loc = (p) => S.toLocal(fr, p);
    const mine = F.loops[0].map((i) => loc(M.v[i]));
    if (mine.some((p) => Math.abs(p[2]) > ZTOL)) return null;          // not flat
    const h = hit ? loc(hit) : null, P2 = mine.map((p) => [p[0], p[1]]);
    let best = null;
    for (const so of S.solids(M)) {
      for (const T of M.f) {
        if (T.grp !== so.gid || T.loops[0].length !== 3) continue;
        const q = T.loops[0].map((i) => loc(M.v[i])); if (!q.every((p) => Math.abs(p[2]) < ZTOL)) continue;
        const q2 = q.map((p) => [p[0], p[1]]);
        const score = h && inTri([h[0], h[1]], q2) ? 3 : P2.some((p) => inTri(p, q2)) ? 2 : q2.some((p) => inPoly(p, P2)) ? 1 : 0;
        if (score && (!best || score > best.score)) best = { so, tri: T.id, score };
        if (score === 3) break;
      }
      if (best && best.score === 3) break;
    }
    if (!best) return null;
    return { so: best.so, n: g.faceNormal(M, g.face(M, best.tri)), tri: best.tri };
  }
  /** the outline(s) of some triangles of the model (a solid's real face): the edges used once, chained -> [[vertex index …]] (the
   *  biggest first, each as the triangles wind it) */
  function boundaryLoops(M, ids) {
    const g = G(), want = new Set(ids), cnt = new Map(), dir = new Map();
    M.f.forEach((F) => { if (!want.has(F.id)) return; g.loopEdges(F.loops[0]).forEach(([a, b]) => { const k = g.edgeKey(a, b); cnt.set(k, (cnt.get(k) || 0) + 1); dir.set(k, [a, b]); }); });
    const next = new Map();
    cnt.forEach((c, k) => { if (c === 1) { const [a, b] = dir.get(k); next.set(a, b); } });
    const loops = [], seen = new Set();
    next.forEach((_, s) => {
      if (seen.has(s)) return;
      const L = []; let at = s;
      while (at != null && !seen.has(at)) { seen.add(at); L.push(at); at = next.get(at); }
      if (L.length > 2 && at === s) loops.push(L);
    });
    const big = (L) => len(g.newell(L.map((i) => M.v[i])));          // the area in the loop's own plane (Newell)
    return loops.sort((a, b) => big(b) - big(a));
  }
  /** a drawn face's loops in a frame (mm) -> body3d profiles [{outer, holes}] (an even 16+ sided loop = a true circle) */
  function profilesOn(M, F, fr) {
    const S = SO(), P = F.loops.map((l) => l.map((i) => { const q = S.toLocal(fr, M.v[i]); return [r6(q[0]), r6(q[1])]; }));
    return [{ outer: S.loopSegs(P[0]), holes: P.slice(1).map(S.loopSegs), pts: P }];
  }
  /** the solid's corners in the frame (mm) -> {x0, y0, z0, x1, y1, z1} */
  function boxIn(M, so, fr) {
    const S = SO(), b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity }, seen = new Set();
    M.f.forEach((F) => { if (F.grp !== so.gid) return; F.loops[0].forEach((i) => { if (seen.has(i)) return; seen.add(i); const q = S.toLocal(fr, M.v[i]); b.x0 = Math.min(b.x0, q[0]); b.y0 = Math.min(b.y0, q[1]); b.z0 = Math.min(b.z0, q[2]); b.x1 = Math.max(b.x1, q[0]); b.y1 = Math.max(b.y1, q[1]); b.z1 = Math.max(b.z1, q[2]); }); });
    return b;
  }
  /** through all, both ways: [out (along the normal), in] mm - past the solid's far side by a margin */
  function thruOf(b) {
    const span = Math.max(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, 1), m = Math.max(1, span * 0.05);
    return [r6(Math.max(0, b.z1) + m), r6(Math.max(0, -b.z0) + m)];
  }
  /** ✂ Remove outside to a depth: a frame round the solid (and the shape) with the shape's outline as its hole; the shape's own
   *  holes are outside it too (each its own profile) */
  function frameProfiles(prof, b) {
    const pts = []; prof.forEach((p) => p.pts[0].forEach((q) => pts.push(q)));
    const x0 = Math.min(b.x0, ...pts.map((p) => p[0])), x1 = Math.max(b.x1, ...pts.map((p) => p[0])), y0 = Math.min(b.y0, ...pts.map((p) => p[1])), y1 = Math.max(b.y1, ...pts.map((p) => p[1]));
    const m = Math.max(2, Math.max(x1 - x0, y1 - y0) * 0.1), R = [[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]].map((p) => p.map(r6));
    const frame = { outer: R.map((a, i) => ({ k: "L", a, b: R[(i + 1) % 4] })), holes: prof.map((p) => p.outer) };
    return [frame].concat(...prof.map((p) => p.holes.map((h) => ({ outer: h, holes: [] }))));
  }
  /** the combine's mode + its extrude's values for a ✂ Remove: which "inside" | "outside", depth mm (0 = through all),
   *  thru [out, in] mm, sketches {inS (the shape), outS (the frame)} */
  function removeParts(which, depth, thru, sks) {
    const d = +depth || 0;
    if (d > 0) return { mode: "cut", ext: { sketch: which === "outside" ? sks.outS : sks.inS, dir: "one", dist: String(r6(-d)), dist2: "0" } };
    return { mode: which === "outside" ? "intersect" : "cut", ext: { sketch: sks.inS, dir: "two", dist: String(thru[0]), dist2: String(thru[1]) } };
  }
  /** ⧖ two outlines (world points) facing the same way -> {fr, secs [{prof, z}] (the lowest at 0)} | {why} - as ppsolid loftFrom */
  function loftSecs(A, B, nA) {
    const g = G(), S = SO(), nB = g.v3.norm(g.newell(B));
    if (Math.abs(dot(nA, nB)) < 0.999) return { why: "⧖ Loft to: the two faces must be parallel (facing each other or one above the other)" };
    const fr = S.frameOf(nA, A[0]);
    const secs = [A, B].map((L0) => {
      const L = L0.map((p) => S.toLocal(fr, p)), z = L.reduce((a, p) => a + p[2], 0) / L.length, P = L.map((p) => [r6(p[0]), r6(p[1])]);
      return { prof: { outer: S.loopSegs(P), holes: [], area: Math.abs(area2(P)) }, z: r6(z), flat: L.every((p) => Math.abs(p[2] - z) < ZTOL) };
    });
    if (secs.some((s) => !s.flat)) return { why: "⧖ Loft to: that face is not flat" };
    if (Math.abs(secs[1].z - secs[0].z) < ZTOL) return { why: "⧖ Loft to: the two are in the same plane - pick a face above, below or across from the shape" };
    secs.sort((a, b) => a.z - b.z);
    const z0 = secs[0].z; fr.o = S.toWorld(fr, [0, 0, z0]).map((x) => Math.round(x * 1e9) / 1e9); secs.forEach((s) => { s.z = r6(s.z - z0); });
    return { fr, secs };
  }
  /** is a world point inside a solid (its triangles in the model) - a ray's crossings counted */
  function insideSolid(M, gid, p) {
    const d = [0.5773, 0.5774, 0.57735 + 1e-4], e = 1e-12; let n = 0;
    M.f.forEach((F) => {
      if (F.grp !== gid || F.loops[0].length !== 3) return;
      const [a, b, c] = F.loops[0].map((i) => M.v[i]), e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
      if (Math.abs(det) < e) return;
      const f = 1 / det, s = sub(p, a), u = f * dot(s, h); if (u < 0 || u > 1) return;
      const q = cross(s, e1), v = f * dot(d, q); if (v < 0 || u + v > 1) return;
      if (f * dot(e2, q) > 1e-9) n++;
    });
    return n % 2 === 1;
  }
  /** a loose line and the loose lines joined to it end to end (through corners where only two meet) -> line ids */
  function chainAt(M, lineId) {
    const g = G(), loose = M.e.filter((E) => !E.grp), at = new Map();
    loose.forEach((E) => [E.a, E.b].forEach((v) => (at.get(v) || at.set(v, []).get(v)).push(E)));
    const E0 = loose.find((E) => E.id === lineId); if (!E0) return [];
    const out = new Set([E0.id]), todo = [E0.a, E0.b];
    while (todo.length) {
      const v = todo.pop(), L = at.get(v) || []; if (L.length !== 2) continue;
      L.forEach((E) => { if (out.has(E.id)) return; out.add(E.id); todo.push(E.a === v ? E.b : E.a); });
    }
    void g;
    return [...out];
  }
  /** how far a face's plane is from a point along n (metres) */
  const gapAlong = (p, n, q) => dot(sub(q, p), n);
  /** a press + release of the RIGHT button that did not move (a right drag pans the view) */
  const isRightClick = (down, up) => !!(down && up && up.button === 2 && Math.hypot(up.x - down.x, up.y - down.y) <= 5 && up.t - down.t < 900);

  const pure = { hostOf, boundaryLoops, profilesOn, boxIn, thruOf, frameProfiles, removeParts, loftSecs, insideSolid, chainAt, gapAlong, isRightClick };
  const doc = root.document;
  if (!doc || !doc.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), B3 = () => root.Body3D;
  const $ = (id) => doc.getElementById(id);
  const el = (tag, cls, txt) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const fmt = (mm) => (G() ? G().fmtLen((+mm || 0) / 1000) : (+mm / 1000) + " m");
  const U = { menu: null, wait: null, last: null, down: null, extra: [] };
  let kseq = 0;
  const kid = () => "k" + Date.now().toString(36) + "m" + (++kseq).toString(36);
  const fidNew = () => "f" + Date.now().toString(36) + "m" + (++kseq).toString(36);

  function css() {
    if ($("ppFaceMenuCss")) return;
    const s = el("style"); s.id = "ppFaceMenuCss";
    s.textContent = "#ppFaceMenu{position:absolute;z-index:9;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:4px;font-size:11px;box-shadow:0 6px 20px #0009;min-width:190px}"
      + "#ppFaceMenu button{display:block;width:100%;text-align:left;font-size:11px;padding:3px 8px;margin:1px 0}#ppFaceMenu .h{color:var(--tiger,#f59e2c);font-weight:600;padding:2px 6px 4px}";
    doc.head.appendChild(s);
  }
  function closeMenu() { if (U.menu) { U.menu.remove(); U.menu = null; } }
  /** the menu for a right-click at a pick (V.pick) - null when there is nothing for it there */
  function itemsFor(p, at) {
    for (const f of U.extra || []) { try { const r = f(p, at); if (r) return r; } catch (e) { /* an extension's menu failed */ } }   // 3.211.0: ⌒ edges / ◆ nodes (ppcurves.js)
    const st = ST(); if (!st || !st.M || !p || !p.face) return null;
    const F = G().face(st.M, p.face); if (!F) return null;
    if (F.grp) return F.grp !== st.group ? solidFaceMenu(st, F, at, p.point || st.M.v[F.loops[0][0]]) : null;   // 3.215.0: a 🧊 solid's face - ⬍ Offset face / ⇧ Push/Pull / ⧈ Inset   (a group's own faces: none)
    const host = hostOf(st.M, p.face, p.point);
    if (host) return { head: "✏ A shape on " + host.so.name, items: [
      ["⧖ Loft to…", "Then click the face to loft to - another shape you drew, or a flat face of a solid (Esc cancels)", () => wait("loft", p.face, host)],
      ["➰ Sweep to / along…", "Then click a line of the path to sweep along, or a parallel face to sweep up to (Esc cancels)", () => wait("sweep", p.face, host)],
      ["✂ Remove outside", "Keep only what lies inside the shape's outline - straight through the whole solid (type a depth after it + Enter)", () => remove("outside", p.face, host)],
      ["✂ Remove inside", "Cut the shape's outline through the whole solid (type a depth after it + Enter)", () => remove("inside", p.face, host)]] };
    return { head: "✏ A shape you drew", items: [
      ["⬆ Extrude", "A solid from it - a distance, a new solid or Join / Cut into one", () => { pick(p.face); SO().run("sx_extrude"); }],
      ["⧖ Loft to…", "Then click the face to loft to - another shape you drew, or a flat face of a solid (Esc cancels)", () => wait("loft", p.face, null)],
      ["➰ Sweep along…", "Then click a line of the path to sweep along, or a parallel face to sweep up to (Esc cancels)", () => wait("sweep", p.face, null)]] };
  }
  /** 3.215.0 (Tim: "add a tool to offset the selected face"): right-click a 🧊 solid's face - the picked faces (when it is one of
      them) or just this one: ⬍ Offset face (they move along their normals, the faces round them follow), ⇧ Push/Pull, ⧈ Inset */
  function solidFaceMenu(st, F, at, q) {
    const S = SO(), BR = root.PPBrep, so = S && S.solidByGroup(st.M, F.grp); if (!so || !BR || !at) return null;
    const h = BR.under({ clientX: at[0], clientY: at[1] }, so, "face");
    const panel = root.PPPanel ? [["✂ Make this panel…", "This flat face as a board to laser cut or 3D print: what stands on it becomes openings, round holes for knobs, and engraved words", () => root.PPPanel.open({ gid: F.grp, n: G().faceNormal(st.M, F), p: q })]] : [];   // 3.558.0 (pppanel.js)
    if (!h) return S.meshCached(so) ? null : { head: "🧊 " + so.name, keepSel: true, items: [["⏳ Reading the solid - right-click again", "", () => say("🧊 reading " + so.name + "'s faces - right-click again in a moment")]].concat(panel) };
    const pk = BR.picked().filter((x) => x.kind === "face" && x.sid === so.id), use = pk.some((x) => String(x.g) === String(h.g)) ? pk : [h];
    const span = S.spanOf ? S.spanOf(so) : 100, nice = S.nice || ((x) => x), L = S.state.last || {};
    const n = use.length, what = n > 1 ? "the " + n + " picked faces" : "the face";
    return { head: "▢ A face of " + so.name, keepSel: true, items: [
      ["⬍ Offset face" + (n > 1 ? "s (" + n + ")" : "") + "…", "Move " + what + " out (or in - a minus) along the normal - the faces round it stretch to follow; a round face (a hole, a post) changes its radius", () => S.startPick(so.id, "faceoffset", { dist: String(nice(span * 0.05)), refs: use.map((x) => x.ref) })],
      ["🗺 Depth map" + (n > 1 ? " (" + n + " faces)" : "") + "…", "Mold " + what + " to a depth map, like Blender's Displace - a picture, ✨ one made from a photo, or a 🖼 canvas; white up, black down", () => (root.PPDepth ? root.PPDepth.start(so, use.map((x) => x.ref), span) : null)],   // 3.242.0
      ["⇧ Push/Pull…", "Push the face out as a block (a boss) or in (a minus - a pocket)", () => S.startPick(so.id, "pushface", { dist: String(nice(span * 0.1)), ref: h.ref })],
      ["⧈ Inset outline…", "A new outline inside the face, pushed in or out", () => S.startPick(so.id, "offsetface", { inset: L.inset || String(nice(span * 0.05)), depth: "0", ref: h.ref })]].concat(panel) };
  }
  /** at = where the click was (what is under it), put = where the menu goes (3.516.0: under the ring - it looked for the edge / face THERE) */
  function openMenu(p, at, put) {
    closeMenu(); stopWait(true);
    const L = itemsFor(p, at); if (!L) return false;   // 3.214.0: + where (a 🧊 solid's edge is found under it - ppcurves)
    css();
    const v = $("ppView"); if (!v) return false;
    if (p.face && !L.keepSel) pick(p.face);                              // 3.214.0: a 🧊 solid's edge menu leaves the selection be
    const m = el("div"); m.id = "ppFaceMenu"; U.menu = m;
    ["pointerdown", "pointerup", "pointermove", "wheel", "contextmenu", "click", "dblclick", "keydown"].forEach((t) => m.addEventListener(t, (e) => e.stopPropagation()));
    m.appendChild(el("div", "h", L.head));
    L.items.forEach(([txt, title, fn]) => { const x = el("button", "ghost", txt); x.type = "button"; x.title = title; x.onclick = () => { closeMenu(); fn(); }; m.appendChild(x); });
    v.appendChild(m);
    const vr = v.getBoundingClientRect(), mw = m.offsetWidth || 200, mh = m.offsetHeight || 130;
    m.style.left = Math.max(4, Math.min(vr.width - mw - 4, (put || at)[0] - vr.left)) + "px"; m.style.top = Math.max(4, Math.min(vr.height - mh - 52, (put || at)[1] - vr.top)) + "px";
    setTimeout(() => { const off = (e) => { if (!m.contains(e.target)) { closeMenu(); doc.removeEventListener("pointerdown", off, true); } }; doc.addEventListener("pointerdown", off, true); }, 0);
    return true;
  }
  const pick = (fid) => { if (P() && P().setSel) P().setSel({ f: [fid] }); };

  /* ---------------- ✂ Remove outside / inside: ONE step at once */
  function remove(which, fid, host) {
    const st = ST(), S = SO(); if (!st || !st.M || !S || !B3()) return Promise.resolve(false);
    if (S.sess && S.sess()) S.cancel(true);
    const F = G().face(st.M, fid); if (!F) return Promise.resolve(false);
    const fr = S.frameOf(host.n, st.M.v[F.loops[0][0]]), prof = profilesOn(st.M, F, fr);
    const b = boxIn(st.M, host.so, fr), thru = thruOf(b), inS = kid(), outS = kid();
    const sk = { [inS]: { shapeProfiles: prof.map((p) => ({ outer: p.outer, holes: p.holes })) }, [outS]: { shapeProfiles: frameProfiles(prof, b) } };
    const fid2 = fidNew(), sid = host.so.id, label = which === "outside" ? "Remove outside" : "Remove inside";
    const pr = removeParts(which, 0, thru, { inS, outS });
    return S.now(sid, (so, M) => {
      const k = so.body.features.filter((f) => f.remove === which).length + 1;
      const inner = B3().normFeature(Object.assign({ id: fidNew(), type: "extrude", name: label, profiles: "all", z: "0", mode: "new" }, pr.ext));
      S.insertFeat(so, B3().normFeature({ type: "combine", id: fid2, name: label + " " + k, mode: pr.mode, remove: which, depth: "0", thru, sks: { inS, outS }, tool: { params: [], features: [inner], snap: JSON.parse(JSON.stringify(sk)) }, steps: S.stepsOf(fr, so.fr) }));
      if (G().face(M, fid)) G().remove(M, { f: [fid] });              // the shape used up
    }, "solid " + label.toLowerCase(), true, { own: [fid2] }).then((ok) => {
      if (!ok) return false;
      U.last = { sid, fid: fid2, which, undo: ST().undo.length };
      if ($("ppVcbL")) $("ppVcbL").textContent = "Depth";
      say("✂ " + label + " - straight through " + host.so.name + " · type a depth + Enter to stop it there · ↶ Ctrl+Z takes it back");
      try { if (root.H3TestEvent) root.H3TestEvent("pp_remove", which); } catch (e) { /* fine */ }
      return true;
    });
  }
  /** the Measurements box (+ Enter) right after a ✂ Remove: that step to a depth (0 = through all again) */
  function vcb(text) {
    const L = U.last, st = ST(), S = SO(); if (!L || !st || st.undo.length !== L.undo || (S.sess && S.sess())) return false;
    const v = G().parseVcb(String(text).replace(/\s+/g, "")); if (!v || !v.vals.length || !Number.isFinite(v.vals[0])) return false;
    const mm = Math.round(Math.abs(v.vals[0]) * 1e6) / 1e3;
    S.now(L.sid, (so) => {
      const f = so.body.features.find((x) => x.id === L.fid); if (!f || !f.tool || f.tool.features.length !== 1) return false;
      const pr = removeParts(f.remove, mm, f.thru, f.sks);
      f.mode = pr.mode; f.depth = String(mm); Object.assign(f.tool.features[0], pr.ext);
    }, "solid remove depth", true, { own: [L.fid] }).then((ok) => {
      if (!ok) return;
      U.last = Object.assign({}, L, { undo: ST().undo.length });
      say("✂ " + (L.which === "outside" ? "Remove outside" : "Remove inside") + (mm > 0 ? " - " + fmt(mm) + " deep" : " - through all again"));
    });
    return true;
  }

  /* ---------------- ⧖ Loft to… / ➰ Sweep to… : the second click */
  function wait(kind, fid, host) {
    if (root.PPBrep && root.PPBrep.state && root.PPBrep.state.on) root.PPBrep.stop();
    U.wait = { kind, fid, host };
    say(kind === "loft" ? "⧖ Loft to: click the face to loft to - another shape you drew, or a flat face of a solid · Esc cancels"
      : "➰ Sweep: click a line of the path to sweep along, or a parallel face to sweep up to · Esc cancels");
    try { if (root.H3TestEvent) root.H3TestEvent("pp_facewait", kind); } catch (e) { /* fine */ }
  }
  function stopWait(quiet) { if (!U.wait) return; U.wait = null; if (!quiet) say("cancelled"); }
  /** an outline in world points + where it lies: a drawn face (its outer loop), or a solid's flat real face */
  function outlineOf(M, fid) {
    const F = G().face(M, fid); if (!F) return null;
    if (!F.grp) return { pts: F.loops[0].map((i) => M.v[i]), drawn: true, n: G().faceNormal(M, F), host: hostOf(M, fid) };
    const inf = root.PPSolFace && root.PPSolFace.info(fid); if (!inf || !inf.so) return { why: "that is not a solid's face - click a shape you drew or a flat face of a solid" };
    if (!inf.n) return { why: "a curved face - click a flat face or a shape you drew" };
    const L = boundaryLoops(M, inf.ids)[0]; if (!L) return { why: "that face has no outline here" };
    return { pts: L.map((i) => M.v[i]), drawn: false, n: inf.n, so: inf.so };
  }
  const centre = (pts) => pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length, a[2] + p[2] / pts.length], [0, 0, 0]);
  function second(ev) {
    const W = U.wait, st = ST(), S = SO(); if (!W || !st || !st.V) return;
    const p = st.V.pick(ev, {}); if (!p) { say("nothing there - click a face (Esc cancels)"); return; }
    const M = st.M, F0 = G().face(M, W.fid); if (!F0) { stopWait(true); say("the shape is gone"); return; }
    if (W.kind === "sweep" && p.line) {                                 // ➰ along the joined lines
      const ids = chainAt(M, p.line); U.wait = null;
      P().setSel({ f: [W.fid], e: ids }); S.run("sx_sweep");
      if (S.sess && S.sess() && W.host) {                              // Join - or Cut when the path runs through the solid
        const vs = [...new Set(ids.flatMap((id) => { const E = M.e.find((x) => x.id === id); return E ? [E.a, E.b] : []; }))].map((i) => M.v[i]);
        if (vs.length) S.setField("into", (insideSolid(M, W.host.so.gid, centre(vs)) ? "cut:" : "join:") + W.host.so.id);
      }
      return;
    }
    if (!p.face || p.face === W.fid) { say(W.kind === "loft" ? "click ANOTHER face to loft to (Esc cancels)" : "click a line of the path or a parallel face (Esc cancels)"); return; }
    const t = outlineOf(M, p.face); if (!t || t.why) { say((W.kind === "loft" ? "⧖ " : "➰ ") + ((t && t.why) || "that cannot be used")); return; }
    const src = F0.loops[0].map((i) => M.v[i]), nS = W.host ? W.host.n : G().faceNormal(M, F0);
    if (W.kind === "sweep") {                                           // ➰ up to a parallel face = ⬆ Extrude to its plane
      if (Math.abs(dot(nS, t.n)) < 0.999) { say("➰ that face is not parallel to the shape - click a parallel face or a line of a path (Esc cancels)"); return; }
      U.wait = null;
      const nF = G().faceNormal(M, F0), gap = gapAlong(src[0], nF, t.pts[0]);
      if (Math.abs(gap) < 1e-6) { say("➰ that face is in the shape's plane"); return; }
      P().setSel({ f: [W.fid] }); S.run("sx_extrude");
      if (S.sess && S.sess()) {
        S.setField("dist", String(r6(gap * 1000)));
        const host = W.host || t.host || (t.so ? { so: t.so } : null);
        if (host) { const mid = centre(src).map((x, i) => x + nF[i] * gap / 2); S.setField("into", (insideSolid(M, host.so.gid, mid) ? "cut:" : "join:") + host.so.id); }
      }
      return;
    }
    const r = loftSecs(src, t.pts, nS); if (r.why) { say(r.why); return; }
    U.wait = null;
    const sk = {}, ids = r.secs.map((sec) => { const k = kid(); sk[k] = { shapeProfiles: [sec.prof] }; return k; }), zs = r.secs.map((sec) => String(sec.z));
    const host = W.host || t.host || (t.so ? { so: t.so } : null);
    const mid = centre(src).map((x, i) => (x + centre(t.pts)[i]) / 2);
    const into = host ? (insideSolid(M, host.so.gid, mid) ? "cut:" : "join:") + host.so.id : "new";
    const faces = [W.fid].concat(t.drawn ? [p.face] : []);
    S.startSess({ mode: "new", type: "loft", sk, fr: r.fr, faces, col: F0.mat && /^#/.test(F0.mat) ? F0.mat : null, d: { ruled: false, into },
      feat: (dd) => ({ type: "loft", sketches: ids, zs, ruled: !!dd.ruled, mode: "new" }) });
    say("⧖ Loft to " + (t.drawn ? "the shape" : "the face of " + t.so.name) + (host ? " - " + (into.startsWith("cut") ? "cut out of " : "joined to ") + host.so.name : "") + " · ✓ OK (Into / Ruled in the panel)");
  }

  /* ---------------- the pointer: right-click = the menu; while waiting, the left click = the second pick (before the tools) */
  const onCanvas = (ev) => { const st = ST(); return !!(st && st.V && ev.target === st.V.canvas); };
  root.addEventListener("pointerdown", (ev) => {
    if (!onCanvas(ev)) return;
    if (ev.button === 2) { U.down = { x: ev.clientX, y: ev.clientY, t: Date.now() }; return; }
    if (ev.button === 0 && !U.wait) U.last = null;                     // a click in the view after a ✂ Remove: a typed number is for whatever comes next
    if (ev.button === 0 && U.wait) { ev.preventDefault(); ev.stopImmediatePropagation(); U.swallow = Date.now() + 1500; try { second(ev); } catch (e) { U.wait = null; say("⚠ " + (e.message || e)); } }
  }, true);
  ["pointerup", "click", "dblclick"].forEach((t) => root.addEventListener(t, (ev) => {
    if (!onCanvas(ev)) return;
    if (t === "pointerup" && ev.button === 2) {
      const d = U.down; U.down = null;
      if (root.PPSpine && root.PPSpine.wantsRight && root.PPSpine.wantsRight(ev)) return;   // 3.226.0: a 🧵 shared node - its own menu (ppspine.js)
      const S = SO(), st = ST();
      if (!isRightClick(d, { x: ev.clientX, y: ev.clientY, t: Date.now(), button: 2 }) || (S && S.sess && S.sess()) || (S && S.busy && S.busy()) || !st.V) return;
      const p = st.V.pick(ev, { group: st.group });
      if (root.PPMarking && root.PPMarking.enabled()) { root.PPMarking.open([ev.clientX, ev.clientY], p); return; }   // 3.470.0: the ring, this menu under it (ppmarking.js)
      if (p) openMenu(p, [ev.clientX, ev.clientY]);
      return;
    }
    if (ev.button === 0 && U.swallow && Date.now() < U.swallow) { ev.stopImmediatePropagation(); if (t === "click") U.swallow = 0; }   // the rest of the second pick's click
  }, true));
  root.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && (U.wait || U.menu)) { const w = !!U.wait; closeMenu(); stopWait(true); if (w) { ev.preventDefault(); ev.stopImmediatePropagation(); say("⧖ ➰ cancelled"); } } }, true);

  root.PPFaceMenu = Object.assign({}, pure, { state: U, itemsFor, openMenu, closeMenu, remove, vcb, wait, stopWait, second, outlineOf });
})(typeof window !== "undefined" ? window : globalThis);
