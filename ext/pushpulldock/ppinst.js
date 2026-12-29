/* bitGen Studio — ext/pushpulldock/ppinst.js (3.560.0): ⧉ INSTANCES OF A 🧩 COMPONENT IN THE 📏 SKETCHER (window.PPInst / require()).
 *
 * Tim (27 Dec): "save the cockpit seats as a separate file and import into the main mode, use instances instead of copies for duplicates".
 *   A copy has triangles of its own: two hundred seats would be a million of them to keep, save and draw. An instance is the component shown once more
 *   somewhere else: only its place is kept, the graphics card draws the same shape again, and a change to the component changes every instance at once.
 *   M.inst = [{id, of (the component's id), ref (the solid whose frame the place is measured from), name, o [3], R [u, w, n] (that solid's frame, for this
 *   instance), in? (the component it stands in: it moves and hides with it), hidden?}]
 *   🗂 Outline ▸ 🧩 Components ▸ ⧉ on a component's row: how far away, and how many ("0.9, 0, 0 x 5"). An instance has a row of its own: 👁 ✥ ⟳ ◇ (makes it
 *   real: solids of its own) 🗑. In the view: click one to pick it, drag it along the floor (Shift = up and down), Delete takes it away.
 *   Exports, 🖨, the drawing sheets and ✨ Photo have them in.
 * Pure (Node: scripts/test-inst560.js): create, clean, placeOf, matrix, boxOf, moveBy, turnBy, carry, remove, real, faces, shown, rows. */
(function (root) {
  "use strict";
  const req = (p) => (typeof require === "function" ? require(p) : null);
  const G = () => root.PPGeo || req("./ppgeo.js"), C = () => root.PPComps || req("./ppcomps.js");
  const list = (M) => (M && Array.isArray(M.inst) ? M.inst : []), solid = (M, id) => (M.solids || []).find((s) => s.id === id) || null, byId = (M, id) => list(M).find((x) => x.id === +id) || null;
  const r9 = (x) => Math.round(x * 1e9) / 1e9, mv = (R, p) => [0, 1, 2].map((i) => R[i][0] * p[0] + R[i][1] * p[1] + R[i][2] * p[2]), tr = (R) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => R[j][i])), mm = (A, B) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]));
  const at = (D, p) => mv(D.R, p).map((x, i) => x + D.t[i]);
  /** where the instance stands against the component: world point of the component -> {R, t} -> world point of the instance */
  function placeOf(M, I) { const s = solid(M, I.ref); if (!s || !s.fr) return null; const R = mm(tr(I.R), s.fr.R), q = mv(R, s.fr.o); return { R, t: [0, 1, 2].map((i) => I.o[i] - q[i]) }; }
  const matrix = (D) => [D.R[0][0], D.R[0][1], D.R[0][2], D.t[0], D.R[1][0], D.R[1][1], D.R[1][2], D.t[1], D.R[2][0], D.R[2][1], D.R[2][2], D.t[2], 0, 0, 0, 1];
  function clean(M) {
    if (!list(M).length) { if (M) delete M.inst; return 0; }
    const cs = new Set((M.comps || []).map((c) => c.id)), n = M.inst.length;
    M.inst = M.inst.filter((I) => cs.has(I.of) && solid(M, I.ref)); M.inst.forEach((I) => { if (I.in && !cs.has(I.in)) delete I.in; }); const gone = n - M.inst.length; if (!M.inst.length) delete M.inst; return gone;
  }
  /** a new instance, d metres from the component -> it | null */
  function create(M, of, d, name) {
    const c = C().byId(M, of), S = c ? C().solidsOf(M, of, true) : []; if (!S.length) return null; const s = S[0], used = new Set(list(M).map((x) => x.name).concat((M.comps || []).map((x) => x.name))); let k = 2; while (used.has(c.name + " " + k)) k++;
    const I = Object.assign({ id: list(M).reduce((a, x) => Math.max(a, x.id), 0) + 1, of: c.id, ref: s.id, name: String(name || c.name + " " + k).slice(0, 60), o: s.fr.o.map((x, i) => r9(x + (+(d || [])[i] || 0))), R: s.fr.R.map((q) => q.slice()) }, c.parent ? { in: c.parent } : {});
    M.inst = list(M).concat([I]); return I;
  }
  const gids = (M, I) => new Set(C().solidsOf(M, I.of, true).map((s) => s.gid));
  /** the component's vertices, put where the instance is */
  function verts(M, I) { const g = gids(M, I), D = placeOf(M, I), vs = new Set(); if (!D) return []; M.f.forEach((F) => { if (g.has(F.grp)) F.loops.forEach((l) => l.forEach((i) => vs.add(i))); }); return [...vs].map((i) => at(D, M.v[i])); }
  function boxOf(M, I) { const V = verts(M, I); if (!V.length) return null; const b = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }; V.forEach((p) => p.forEach((x, k) => { if (x < b.min[k]) b.min[k] = x; if (x > b.max[k]) b.max[k] = x; })); b.center = b.min.map((x, k) => (x + b.max[k]) / 2); return b; }
  const moveBy = (M, id, d) => { const I = byId(M, id); if (!I) return false; I.o = I.o.map((x, i) => r9(x + (+d[i] || 0))); return true; };
  const through = (I, D) => { const Q = mm(I.R, tr(D.R)); I.o = at(D, I.o).map(r9); I.R = Q; };
  function rot(c, k, deg) { const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), i = (k + 1) % 3, j = (k + 2) % 3, R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; R[i][i] = cs; R[i][j] = -sn; R[j][i] = sn; R[j][j] = cs; const q = mv(R, c); return { R, t: c.map((x, n) => x - q[n]) }; }
  /** turned round its own middle (k: 0 red, 1 green, 2 blue) */
  function turnBy(M, id, deg, k) { const I = byId(M, id), b = I && boxOf(M, I); if (!b) return false; through(I, rot(b.center, k == null ? 2 : k, +deg || 0)); return true; }
  /** the instances that stand in these components moved with them (D = {R, t}) */
  function carry(M, ids, D) { const S = new Set(ids); let n = 0; list(M).forEach((I) => { if (I.in && S.has(I.in)) { through(I, D); n++; } }); return n; }
  function remove(M, id) { const n = list(M).length; M.inst = list(M).filter((x) => x.id !== +id); if (!M.inst.length) delete M.inst; return list(M).length < n; }
  /** is it to be seen: its own 👁, and the component it stands in (the component it shows may be hidden: the instance is still there) */
  function shown(M, I) { if (I.hidden) return false; const c = I.in ? C().chain(M, I.in) : []; return !c.some((x) => x.hidden || C().hidden(M, x.id)); }
  /** its faces as a small model of its own (exports, 🖨): {v, f, g} */
  function faces(M, I, skip) { const g = gids(M, I), D = placeOf(M, I), v = [], ix = new Map(), f = []; if (skip) skip.forEach((x) => g.delete(x)); if (!D || !g.size) return { v, f, g: [] }; const nv = (i) => { let j = ix.get(i); if (j == null) { j = v.length; v.push(at(D, M.v[i])); ix.set(i, j); } return j; }; M.f.forEach((F) => { if (g.has(F.grp) && !F.hid) f.push(Object.assign({}, F, { loops: F.loops.map((l) => l.map(nv)) })); }); return { v, f, g: M.g.filter((x) => g.has(x.id)).map((x) => { const q = Object.assign({}, x); delete q.hidden; return q; }) }; }
  /** made real: solids, faces and a component of its own; the instance goes -> the component */
  function real(M, id) {
    const I = byId(M, id), D = I && placeOf(M, I); if (!D) return null; const src = C().solidsOf(M, I.of, true); let n = Math.max(+M.n || 1, ...src.map((s) => Math.max(s.id, s.gid)), ...M.g.map((g) => g.id)) + 1; const made = [], nid = () => n++;
    src.forEach((s) => {
      const s2 = JSON.parse(JSON.stringify(s)), v0 = new Map(), F1 = M.f.filter((F) => F.grp === s.gid); s2.id = nid(); s2.gid = nid(); delete s2.link; delete s2.linkSig; s2.fr = Object.assign({}, s2.fr, { o: at(D, s.fr.o).map(r9), R: mm(s.fr.R, tr(D.R)) });
      const nv = (i) => { let j = v0.get(i); if (j == null) { M.v.push(at(D, M.v[i]).map(r9)); j = M.v.length - 1; v0.set(i, j); } return j; };
      F1.forEach((F) => { const q = Object.assign({}, F, { id: nid(), grp: s2.gid, loops: F.loops.map((l) => l.map(nv)) }); if (s2.an && s2.an.f === F.id) s2.an.f = q.id; M.f.push(q); });
      const g = M.g.find((x) => x.id === s.gid); M.g.push(Object.assign({}, g, { id: s2.gid, solid: s2.id })); delete M.g[M.g.length - 1].hidden; M.solids.push(s2); made.push(s2.id);
    });
    M.n = Math.max(n, +M.n || 1); remove(M, id); return C().make(M, made, I.name, I.in);
  }
  const rows = (M, of) => list(M).filter((I) => I.of === of).map((I) => ({ key: "inst:" + I.id, label: I.name, icon: "⧉", comp: "inst" + I.id, inst: I.id, hidden: !!I.hidden }));
  const pure = { list, byId, create, clean, placeOf, matrix, boxOf, moveBy, turnBy, carry, remove, real, faces, shown, rows, at };

  const doc = root.document;
  if (typeof module !== "undefined" && module.exports && !(doc && doc.getElementById)) { module.exports = pure; return; }
  const P = () => root.H3PushPull, say = (t) => { try { P().msg(t); } catch (e) { /* fine */ } }, ask = (t, v) => (root.H3PushPullFrame && root.H3PushPullFrame.ask ? root.H3PushPullFrame.ask(t, v) : Promise.resolve(null));
  const test = (k, v) => { try { if (root.H3TestEvent) root.H3TestEvent(k, v); } catch (e) { /* fine */ } };
  const U = { sel: null, drag: null };
  function step(label, fn) { const h = P(), before = h.snapshot(), r = fn(h.state.M); if (!r) return r; h.commit(label, before); if (root.PPOutline && root.PPOutline.paint) root.PPOutline.paint(); return r; }

  /* ---------------- drawn: ppview's rebuild calls draw(); one InstancedMesh a mesh of the component, so 200 seats are as many draw calls as one */
  function draw(V, M, of, add) {   // of(gid) -> what drawSolid keeps {meshes: [{geo}], lgeo}; add(object) puts it in the view
    V.instMeshes = []; const L = list(M).filter((I) => shown(M, I)), by = new Map(), T = V.T; L.forEach((I) => { if (!by.has(I.of)) by.set(I.of, []); by.get(I.of).push(I); });
    by.forEach((Is, cid) => {
      const mats = Is.map((I) => placeOf(M, I)).map((D) => (D ? new T.Matrix4().set(...matrix(D)) : null)), ids = Is.filter((_, i) => mats[i]).map((I) => I.id), Q = mats.filter(Boolean); if (!Q.length) return;
      C().solidsOf(M, cid, true).forEach((s) => { const r = of(s.gid); if (!r) return;
        r.meshes.forEach((b) => { const m = add(b, Q.length); if (!m) return; Q.forEach((q, i) => m.setMatrixAt(i, q)); m.instanceMatrix.needsUpdate = true; if (m.computeBoundingSphere) m.computeBoundingSphere(); m.userData.inst = ids; m.userData.gid0 = s.gid; V.instMeshes.push(m); });
        if (Q.length <= 24) Q.forEach((q) => add.line(r.lgeo, s.gid, q));
      });
    });
    mark(V, M);
  }
  /** a frame round the picked one */
  function mark(V, M) {
    if (U.box && U.box.parent) U.box.parent.remove(U.box); U.box = null; const I = U.sel != null ? byId(M, U.sel) : null; if (!I) { U.sel = null; return; } const b = boxOf(M, I); if (!b) return;
    const T = V.T, s = b.max.map((x, k) => x - b.min[k]), g = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(s[0], s[1], s[2])), new T.LineBasicMaterial({ color: 0xf59e2c })); g.position.set(...b.center); g.renderOrder = 5; V.model3.add(g); U.box = g;
  }
  const near = (V, ev) => { const T = V.T, L = V.instMeshes || []; if (!L.length || !V.ray) return null; const r = V.ray(ev), rc = new T.Raycaster(new T.Vector3(...r.o), new T.Vector3(...r.d)), h = rc.intersectObjects(L, false).find((x) => !V.kept || V.kept([x.point.x, x.point.y, x.point.z])); return h ? { id: h.object.userData.inst[h.instanceId], p: [h.point.x, h.point.y, h.point.z], dist: h.distance } : null; };
  const pick = (id) => { const h = P(); U.sel = id; if (h.state.V) { mark(h.state.V, h.state.M); h.state.V.draw3 && h.state.V.draw3(); } };
  const floor = (V, ev, z) => { const r = V.ray(ev); if (Math.abs(r.d[2]) < 1e-6) return null; const t = (z - r.o[2]) / r.d[2]; return t > 0 ? r.o.map((x, i) => x + r.d[i] * t) : null; };
  function install() {
    const h = P(), V = h && h.state && h.state.V; if (!V || !V.canvas || !V.model3) { root.setTimeout(install, 500); return; }
    (V.moreBoxes = V.moreBoxes || []).push(() => { const M = h.state.M, L = list(M).filter((I) => shown(M, I)); let b = null; L.forEach((I) => { const q = boxOf(M, I); if (!q) return; b = b ? { min: b.min.map((x, k) => Math.min(x, q.min[k])), max: b.max.map((x, k) => Math.max(x, q.max[k])) } : q; }); return b; });
    const own = () => { const t = h.state.T && h.state.T.name ? h.state.T.name() : ""; return t === "select" || t === "move"; };
    V.canvas.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || !list(h.state.M).length || !own() || (root.PPBrep && root.PPBrep.state.on)) return; const n = near(V, ev); let f = null; if (n) { const q = V.pick(ev, {}); if (q && q.point) { const r = V.ray(ev); f = Math.hypot(...q.point.map((x, i) => x - r.o[i])); } }
      if (!n || (f != null && f < n.dist - 1e-3)) { if (U.sel != null) pick(null); return; }
      ev.preventDefault(); ev.stopImmediatePropagation(); h.setSel({}); pick(n.id); const I = byId(h.state.M, n.id); say("⧉ " + I.name + " - an instance of " + (C().byId(h.state.M, I.of) || {}).name + ": drag it (Shift = up and down), Delete takes it away; ✥ ⟳ on its row in the 🗂 Outline");
      U.drag = { id: n.id, p: n.p, x: ev.clientX, y: ev.clientY, o: I.o.slice(), on: false }; try { V.canvas.setPointerCapture(ev.pointerId); } catch (e) { /* fine */ }
    }, true);
    V.canvas.addEventListener("pointermove", (ev) => {
      const d = U.drag; if (!d) return; ev.stopImmediatePropagation(); if (!d.on && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 4) return; const M = h.state.M, I = byId(M, d.id); if (!I) return; if (!d.on) { d.on = true; d.before = h.snapshot(); }
      let t = null; if (ev.shiftKey) { const a = V.screen(d.p), b = V.screen([d.p[0], d.p[1], d.p[2] + 1]), k = b[1] - a[1]; t = [0, 0, Math.abs(k) > 1 ? (ev.clientY - d.y) / k : 0]; } else { const q = floor(V, ev, d.p[2]); t = q ? [q[0] - d.p[0], q[1] - d.p[1], 0] : null; } if (!t) return;
      I.o = d.o.map((x, i) => r9(x + Math.round(t[i] * 1000) / 1000)); V.rebuild(); say("⧉ " + I.name + " " + t.map((x) => G().fmtLen(x)).join(", "));
    }, true);
    const up = (ev) => { const d = U.drag; if (!d) return; U.drag = null; ev.stopImmediatePropagation(); if (d.on) { h.commit("move instance", d.before); test("pp_instmove", "1"); } }; V.canvas.addEventListener("pointerup", up, true); V.canvas.addEventListener("pointercancel", up, true);
    root.addEventListener("keydown", (ev) => { if (U.sel == null || /^(input|textarea|select)$/i.test((doc.activeElement || {}).tagName || "")) return; if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); ev.stopImmediatePropagation(); del(U.sel); } else if (ev.key === "Escape") pick(null); }, true);
  }
  function del(id) { const I = byId(P().state.M, id); if (!I) return; if (U.sel === id) U.sel = null; step("delete instance", (M) => remove(M, id)); say("⧉ " + I.name + " is gone - ↶ brings it back"); }
  /** ⧉ on a component's row */
  async function add(cid) {
    const h = P(), M = h.state.M, c = C().byId(M, cid); if (!c) return; const vs = C().vertsOf(M, cid), b = vs.length ? G().bbox(M, vs) : null; if (!b) return; const w = Math.round((b.max[0] - b.min[0] + 0.1) * 100) / 100;
    const t = await ask("⧉ Instances of " + c.name + " - how far away: x, y, z in metres (and how many: x 5)", w + ", 0, 0"); if (!t) return; const m = /[x×*]\s*(\d+)\s*$/i.exec(t), n = m ? Math.max(1, Math.min(500, +m[1])) : 1, v = G().parseVcb(t.replace(/[x×*]\s*\d+\s*$/i, "").replace(/\s+/g, "")); if (!v || !v.vals.length) { say("⧉ type x, y, z - e.g. 0.9, 0, 0 x 5"); return; }
    const d = [0, 1, 2].map((i) => v.vals[i] || 0); let last = null; step("instances", (M2) => { for (let i = 1; i <= n; i++) last = create(M2, cid, d.map((x) => x * i)); return last; }); if (last) { say("⧉ " + (n > 1 ? n + " instances of " : "an instance of ") + c.name + ": change " + c.name + " and they all change"); test("pp_inst", String(n)); }
  }
  function row(n, act) {
    const M = P().state.M, I = byId(M, n.inst); if (!I) return false; if (!act) { pick(I.id); return true; }
    if (act === "eye") { step("instance shown / hidden", (M2) => { const q = byId(M2, I.id); if (q.hidden) delete q.hidden; else q.hidden = true; return true; }); return true; }
    if (act === "imove") { ask("✥ Move " + I.name + " by x, y, z", "0, 0, 0").then((t) => { const v = t && G().parseVcb(String(t).replace(/\s+/g, "")); if (v && v.vals.length) step("move instance", (M2) => moveBy(M2, I.id, v.vals)); }); return true; }
    if (act === "iturn") { ask("⟳ Turn " + I.name + " round its middle (degrees, round blue - up; 30x = round red, 30y = round green)", "90").then((t) => { const a = parseFloat(t), x = /([xyz])\s*$/i.exec(String(t || "")); if (a) step("turn instance", (M2) => turnBy(M2, I.id, a, x ? "xyz".indexOf(x[1].toLowerCase()) : 2)); }); return true; }
    if (act === "ireal") { const c = step("instance made real", (M2) => real(M2, I.id)); if (c) say("🧩 " + c.name + " has solids of its own now - it no longer follows the others"); return true; }
    if (act === "idel") { del(I.id); return true; }
    return false;
  }
  const tools = () => '<button data-act="imove" title="Move it (x, y, z)">✥</button><button data-act="iturn" title="Turn it round its middle">⟳</button><button data-act="ireal" title="Give it solids of its own (it no longer follows)">◇</button><button data-act="idel" title="Take it away">🗑</button>';
  /** for the exports: the instances as meshes, by colour, as PPOut.meshes gives them */
  function meshes(tri, skip) { const M = P().state.M; return list(M).filter((I) => shown(M, I)).flatMap((I) => { const m = faces(M, I, skip); return root.PPOut.meshes(m, (F) => (F.loops.length === 1 && F.loops[0].length === 3 ? [F.loops[0].map((i) => m.v[i])] : tri ? tri(F, m) : [])); }); }
  /** 3.570.0: skip = groups that are left out (open sheets, for a 3D printer) */
  function items(skip) { const M = P().state.M, nm = new Map((M.solids || []).map((s) => [s.gid, s])); return list(M).filter((I) => shown(M, I)).flatMap((I) => { const m = faces(M, I, skip), by = new Map(); m.f.forEach((F) => { if (F.loops.length !== 1 || F.loops[0].length !== 3) return; if (!by.has(F.grp)) by.set(F.grp, { name: (nm.get(F.grp) || {}).name || I.name, gid: "i" + I.id + "_" + F.grp, col: (nm.get(F.grp) || {}).col || F.mat || null, tris: [] }); by.get(F.grp).tris.push(F.loops[0].map((i) => m.v[i])); }); return [...by.values()]; }); }
  root.PPInst = Object.assign({}, pure, { draw, add, row, tools, meshes, items, pick, sel: () => U.sel });
  install();
})(typeof window !== "undefined" ? window : globalThis);
