/* bitGen Studio — ext/pushpulldock/ppspine.js (3.226.0): 🧵 L3 THE SPINE - a solid as a path through its middle (window.PPSpine /
 * require()). claude/PROPOSAL-SPINE-L3.md - Tim (5 Dec): "when user extrudes consider it as a path in the center of the solid, each
 * face extrude will add a node to the path . so all our solids will fit on a path"; his answers 7 Dec: a node where two branches meet
 * - BOTH follow by default, an OFF option in the node's right-click menu ("2 - yes"); a middle node dragged BENDS there by default
 * (the pieces either side re-shape to meet it, the ends stay put - a pipe bent at an elbow), Shift = CARRY (everything past the
 * node moves with it, rigid); the first release = "Show + drag nodes" (straight - polygonal - profiles).
 *
 * THE SPINE is read from the solid's timeline (the solid's own mm space) - nothing new is stored for it:
 *  - the first ⬆ extrude: its profile's middle (area-weighted) from the bottom to the top (Symmetric / Two sides: both ways) =
 *    the first two nodes; the section at each node = the profile's corners;
 *  - ⇧ push / pull of an END face (the face is a node's section): a new node past it (a minus = that end goes back);
 *  - ⇧ push / pull of a SIDE face, or a 🔗 welded boss joined on a face (3.222.0): a BRANCH - its root on the parent's axis (a
 *    SHARED node, ringed), then the face, then its top;
 *  - a 🧵 spine step (a node dragged) moves the nodes as the engine moved the solid;
 *  - anything else (fillets, holes, shells …) leaves it alone.
 *  3.227.0: round / irregular sections bend (re-lofted), a double-click on the line adds a node, branches on a bent piece bend along.
 *  3.228.0 (Tim: "yes everything should get a spine"): a solid that starts with a ⧖ loft (its sections' middles), a ➰ sweep (its 3D
 *    path's nodes) or a ↻ revolve / a round ⬚ shape (its profile's middle turned round the axis) has one too - dragging one of its
 *    nodes EDITS that step (the loft's section moved - offs; the path's node moved; the turn's far end = its angle).
 * 👁 SPINE in the 🧊 solid panel shows it on top (the main path orange, branches lighter, dots at the nodes, shared ones ringed).
 * DRAG A NODE (➤ a press on a dot): live - the section's corners move in the model; letting go = ONE 🧵 spine step:
 *   {node (its key = the feature id + which: stable across rebuilds), d (mm, the solid's space), carry (Shift), follow, planes, acts}
 *   - the engine (body3docc spinemove) cuts the solid at the section planes round the node and moves corners / pieces:
 *     BEND (default): the pieces on both sides re-shaped (their corners on the node's plane moved), the neighbours stay;
 *     CARRY (Shift): the piece before re-shaped, everything after moved with it;
 *     an END node: its face's corners moved (a slanted end); a SHARED node (both follow): the junction (the branch's footprint along
 *     the parent ± 0.5 mm) moves rigidly WITH its branch; right-click a shared node ▸ "Only this branch moves" (OFF): the branch alone -
 *     a 🔗 welded boss slides on its face (its 🔗 X / Y), a push / pull branch's base slides (the branch leans), the parent untouched.
 *   A failure in words (a round section: "not supported yet"; a branch joined on the piece that would bend).
 * Pure (Node: scripts/test-pp322600.js): centroidOf, cornersOf, spineOf, planFor, pathOf, sectionNodes.
 */
(function (root) {
  "use strict";
  const req = (n) => (typeof module !== "undefined" && module.exports ? (() => { try { return require(n); } catch (e) { return null; } })() : null);
  const B3 = () => root.Body3D || req("../../static/body3d.js");
  const WD = () => root.PPWeld || req("./ppweld.js");
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const JUNC = 0.5;                                                     // mm past the branch's footprint along the parent (the junction)
  const TOL = 0.01;

  /* ================================ profiles ================================ */
  const polyOf = (segs) => { try { return B3().loopPoly(segs).map((p) => [+p[0], +p[1]]); } catch (e) { return B3().segPoly(segs).map((p) => [+p[0], +p[1]]); } };
  const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  /** the profiles' middle, area-weighted (their outer loops) -> [x, y] */
  function centroidOf(prs) {
    let A = 0, cx = 0, cy = 0;
    for (const pr of prs || []) {
      const P = polyOf(pr.outer); if (P.length < 3) continue;
      let a = 0, x = 0, y = 0;
      for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
      a /= 2; if (Math.abs(a) < 1e-12) continue;
      cx += x / 6; cy += y / 6; A += a;
    }
    return Math.abs(A) < 1e-12 ? null : [cx / A, cy / A];
  }
  /** a section's corners: the biggest profile's outer loop when it is all straight lines -> [[x, y] …] | null (a round one) */
  function cornersOf(prs) {
    let best = null, ba = -1;
    for (const pr of prs || []) { const a = Math.abs(area2(polyOf(pr.outer))); if (a > ba) { ba = a; best = pr; } }
    if (!best || !best.outer.every((s) => s.k === "L")) return null;
    return best.outer.map((s) => [+s.a[0], +s.a[1]]);
  }

  /* ================================ the spine from the timeline ================================ */
  const valsOf = (params) => { try { return B3().resolveParams(params || []).values || {}; } catch (e) { return {}; } };
  const num = (src, vals) => { try { return B3().expr(src, vals); } catch (e) { return NaN; } };
  const profilesFor = (sk, f) => {
    const s = sk && sk[f.sketch]; if (!s || !Array.isArray(s.shapeProfiles)) return [];
    const all = s.shapeProfiles; return f.profiles === "all" || !Array.isArray(f.profiles) ? all : f.profiles.map((i) => all[i]).filter(Boolean);
  };
  /** an extrude's two ends along its own Z: [z from, z to] (from = where it starts, to = the way it grows) */
  function zRun(f, vals) {
    const z = num(f.z == null ? "0" : f.z, vals) || 0, d = num(f.dist, vals), d2 = f.dir === "two" ? num(f.dist2, vals) : 0;
    if (!Number.isFinite(d)) return null;
    if (f.dir === "sym") return [z - Math.abs(d) / 2, z + Math.abs(d) / 2];
    if (f.dir === "two") return [z - (Number.isFinite(d2) ? d2 : 0), z + d];
    return [z, z + d];
  }
  /** the spine of a solid (body, its sketches sk) from its features before `upTo` (default: up to the timeline's marker) ->
   *  {ok, why, nodes {key: {key, p, n, sec, shared, fid, path, ext, kind}}, paths [[keys]] (0 = the main one), branches [{path,
   *  root, fid, kind: "push" | "weld", n}]} */
  function spineOf(body, sk, upTo) {
    const feats = (body && body.features) || [], roll = B3().rollOf ? B3().rollOf(body) : feats.length, end = Math.min(roll, upTo == null ? feats.length : upTo);
    const vals = valsOf(body && body.params), out = { ok: false, why: "", nodes: {}, paths: [], branches: [] };
    const N = out.nodes, paths = out.paths;
    let first = true;
    for (let fi = 0; fi < end; fi++) {
      const f = B3().normFeature(feats[fi]); if (!f || f.off) continue;
      if (first) {
        if (f.type === "loft" || f.type === "sweep" || f.type === "revolve") { if (!other(out, f, sk, vals)) return out; first = false; continue; }   // 3.228.0: everything has a spine; 3.229.0: the steps after it go on (an end push adds a node)
        if (f.type === "stepbase") { out.why = "a ⤒ STEP solid has no spine (no history to follow) - push / offset its faces instead"; return out; }   // 3.307.0
        if (f.type !== "extrude") { out.why = "no spine for a solid that starts with a " + f.type; return out; }
        const prs = profilesFor(sk, f), c = centroidOf(prs), zr = zRun(f, vals);
        if (!c || !zr || Math.abs(zr[1] - zr[0]) < 1e-9) { out.why = "its first extrude has no profile to follow"; return out; }
        const n = [0, 0, Math.sign(zr[1] - zr[0])], cs = cornersOf(prs);
        const mk = (k, z) => ({ key: f.id + ":" + k, p: [c[0], c[1], z], n: n.slice(), sec: cs ? cs.map((q) => [q[0], q[1], z]) : null, shared: false, fid: f.id, path: 0, kind: "end" });
        N[f.id + ":0"] = mk(0, zr[0]); N[f.id + ":1"] = mk(1, zr[1]); paths.push([f.id + ":0", f.id + ":1"]);
        first = false; continue;
      }
      if (f.type === "pushface") onPush(out, f, num(f.dist, vals));
      else if (f.type === "combine" && WD() && WD().welded && WD().welded(f) && f.mode === "join") onWeld(out, f);
      else if (f.type === "spine") apply(out, f);
    }
    if (first) { out.why = "no extrude yet"; return out; }
    out.ok = true; return out;
  }
  /** 3.228.0 (Tim: "yes everything should get a spine"): the first step a ⧖ loft (its sections' middles), a ➰ sweep (its path's
      nodes) or a ↻ revolve (its profile's middle turned round the axis - the arc; its far end = the angle). Its nodes are EDITED, not
      cut: node.edit = {fid, how: "loft" (offs[i]) | "path" (the path's node i) | "angle" | "fixed", i}. The steps after it leave it. */
  function other(sp, f, sk, vals) {
    const N = sp.nodes, keys = [];
    const mk = (i, p, how, extra) => { const key = f.id + ":" + i; N[key] = Object.assign({ key, p: p.map(r6), n: [0, 0, 1], sec: null, shared: false, fid: f.id, path: 0, kind: "end", edit: { fid: f.id, how, i } }, extra || {}); keys.push(key); };
    if (f.type === "loft") {
      const S0 = sk[f.sketches[0]];
      f.sketches.forEach((id, i) => {
        const s = sk[id]; const prs = s && s.shapeProfiles ? s.shapeProfiles : []; const c = centroidOf(prs.slice(0, 1).length ? [prs.reduce((b, p) => (!b || Math.abs(p.area || 0) > Math.abs(b.area || 0) ? p : b), null)] : []); if (!c) return;
        const dx = s.box && S0 && S0.box ? s.box.x - S0.box.x : 0, dy = s.box && S0 && S0.box ? (S0.box.y + S0.box.h) - (s.box.y + s.box.h) : 0, of = (f.offs && f.offs[i]) || [0, 0, 0];
        mk(i, [c[0] + dx + of[0], c[1] + dy + of[1], num(f.zs[i] == null ? String(i * 50) : f.zs[i], vals) + of[2]], "loft");
      });
    } else if (f.type === "sweep") {
      const P = sk[f.path], nodes = P && P.shapePath3 && P.shapePath3.nodes; if (!nodes || nodes.length < 2) { sp.why = "its path is not a 3D path"; return false; }
      nodes.forEach((nd, i) => mk(i, nd.p.map(Number), "path"));
      if (P.shapePath3.closed) keys.push(keys[0]);
    } else {
      const s = sk[f.sketch], prs = s && s.shapeProfiles ? s.shapeProfiles : [], c = centroidOf(prs), ax = s && s.shapeAxes && s.shapeAxes[f.axis];
      if (!c || !ax) { sp.why = "its profile or axis is not there"; return false; }
      const z = num(f.z == null ? "0" : f.z, vals) || 0, A = num(f.angle, vals), o = [ax.o[0], ax.o[1], z], dl = unit([ax.d[0], ax.d[1], 0]);
      const turn = (deg) => { const a = (deg * Math.PI) / 180, v = sub([c[0], c[1], z], o), cs = Math.cos(a), sn = Math.sin(a), k = dl, dd = dot(v, k), x = cross(k, v); return [0, 1, 2].map((m) => o[m] + v[m] * cs + x[m] * sn + k[m] * dd * (1 - cs)); };
      const full = Math.abs(A) >= 360 - 1e-6, n = full ? 8 : Math.max(2, Math.ceil(Math.abs(A) / 45) + 1);
      for (let i = 0; i < n; i++) mk(i, turn((A * i) / (full ? n : n - 1)), !full && i === n - 1 ? "angle" : "fixed", { axis: { o, d: dl }, c0: [c[0], c[1], z], A });
      if (full) { sp.paths.push(keys.concat([keys[0]])); keys.slice().forEach((k) => { N[k].edit.how = "ring"; }); sp.kind = f.type; return true; }
      if (full) keys.push(keys[0]);
    }
    if (keys.length < 2) { sp.why = sp.why || "nothing to follow"; return false; }
    if (keys[0] !== keys[keys.length - 1]) {                              // 3.229.0: the ends' normals = the way the spine runs there
      const tan = (a, b) => unit(sub(N[b].p, N[a].p)); N[keys[0]].n = tan(keys[0], keys[1]); N[keys[keys.length - 1]].n = tan(keys[keys.length - 2], keys[keys.length - 1]);
      if (f.type === "sweep") { const P = sk[f.path].shapePath3.nodes, L = P.length - 1; if (P[0].o) N[keys[0]].n = unit(sub(P[0].o, P[0].p)); if (P[L].i) N[keys[keys.length - 1]].n = unit(sub(P[L].p, P[L].i)); }
    }   // 3.229.0: a closed ring (a full turn) - a drag moves the whole solid
    sp.paths.push(keys); sp.kind = f.type; return true;
  }
  /** 3.228.0: what a drag of an EDITED node changes -> {fid, patch | sk: {kp, nodes}, words} | {why} */
  function editFor(so, sp, key, d) {
    const nd = sp.nodes[key], e = nd && nd.edit; if (!e) return { why: "that node is gone" };
    const f = so.body.features.find((x) => x.id === e.fid); if (!f) return { why: "its step is gone" };
    if (e.how === "loft") { const offs = (f.sketches || []).map((_, i) => ((f.offs && f.offs[i]) || [0, 0, 0]).slice()); offs[e.i] = offs[e.i].map((x, k) => r6(x + d[k])); return { fid: f.id, patch: { offs }, words: "section " + (e.i + 1) + " of " + f.name + " moved" }; }
    if (e.how === "path") {
      const P = so.sk[f.path]; if (!P || !P.shapePath3) return { why: "its path is gone" };
      const nodes = JSON.parse(JSON.stringify(P.shapePath3.nodes)), m = nodes[e.i]; ["p", "i", "o"].forEach((k) => { if (m[k]) m[k] = add(m[k], d).map(r6); });
      return { fid: f.id, sk: { kp: f.path, nodes }, words: "node " + (e.i + 1) + " of " + f.name + "'s path moved" };
    }
    if (e.how === "angle") {
      const ax = nd.axis, q = add(nd.p, d), v0 = sub(nd.c0, ax.o), v1 = sub(q, ax.o), k = ax.d;
      const p0 = sub(v0, mul(k, dot(v0, k))), p1 = sub(v1, mul(k, dot(v1, k)));
      let a = (Math.atan2(dot(cross(p0, p1), k), dot(p0, p1)) * 180) / Math.PI; if (nd.A < 0) a = a > 0 ? a - 360 : a; else if (a < 0) a += 360;
      if (Math.abs(a) < 0.5) return { why: "that would turn it to nothing" };
      return { fid: f.id, patch: { angle: String(r6(a)) }, words: f.name + " turned to " + Math.round(a) + "°" };
    }
    if (e.how === "ring") return { fid: f.id, move: d.map(r6), words: "the whole solid moved" };   // 3.229.0 (Tim: "move the whole solid")
    return { why: "drag the far end of the turn (the other nodes follow it)" };
  }
  /** the path a node is on (a shared node: its parent's) -> {k (path index), i (index in it)} | null */
  function pathOf(sp, key) {
    for (let k = 0; k < sp.paths.length; k++) { const i = sp.paths[k].indexOf(key); if (i >= 0 && !(i === 0 && k > 0)) return { k, i }; }
    return null;
  }
  /** the direction of a path at node i (its own section's normal) */
  const dirAt = (sp, key) => sp.nodes[key].n;
  /** the nearest segment of any path to point q -> {k, i (the segment from node i to i + 1), t, at (the projection)} */
  function nearestSeg(sp, q) {
    let best = null;
    sp.paths.forEach((P, k) => {
      for (let i = 0; i + 1 < P.length; i++) {
        if (k > 0 && i === 0) continue;                                   // a branch's root -> its face: inside the parent
        const a = sp.nodes[P[i]].p, b = sp.nodes[P[i + 1]].p, ab = sub(b, a), L2 = dot(ab, ab) || 1e-12, t = Math.max(0, Math.min(1, dot(sub(q, a), ab) / L2)), at = add(a, mul(ab, t)), d = len(sub(q, at));
        if (!best || d < best.d - 1e-9) best = { k, i, t, at, d };
      }
    });
    return best;
  }
  /** ⇧ push / pull: an end face -> a node past it (or the end back); a side face -> a branch */
  function onPush(sp, f, dist) {
    if (!Number.isFinite(dist) || Math.abs(dist) < 1e-9) return;
    const rp = f.ref.p.map(Number), rn = unit((f.ref.n || [0, 0, 1]).map(Number));
    for (let k = 0; k < sp.paths.length; k++) {
      const P = sp.paths[k], ends = k === 0 ? [0, P.length - 1] : [P.length - 1];
      for (const i of ends) {
        const nd = sp.nodes[P[i]], last = i === P.length - 1 && P.length > 1;
        if (Math.abs(dot(rn, nd.n)) < 0.999 || Math.abs(dot(nd.n, sub(rp, nd.p))) > TOL) continue;
        const outward = last ? dot(rn, nd.n) > 0 : dot(rn, nd.n) < 0; if (!outward) continue;
        if (dist < 0) { const d = mul(rn, dist); nd.p = add(nd.p, d); if (nd.sec) nd.sec = nd.sec.map((q) => add(q, d)); return; }   // that end cut back
        const d = mul(rn, dist), nn = { key: f.id + ":1", p: add(nd.p, d), n: nd.n.slice(), sec: nd.sec ? nd.sec.map((q) => add(q, d)) : null, shared: false, fid: f.id, path: k, kind: "end" };
        sp.nodes[nn.key] = nn; if (last) P.push(nn.key); else P.unshift(nn.key);
        return;
      }
    }
    if (dist < 0) return;                                                 // a pocket in a side - no material, no branch
    const s = nearestSeg(sp, rp); if (!s) return;
    const P = sp.paths[s.k], A = sp.nodes[P[s.i]], B = sp.nodes[P[s.i + 1]], dir = unit(sub(B.p, A.p));
    // the side face: the parent's sections' side whose plane holds the picked point (as far as it runs on, collinear)
    let quad = null, lo = dot(dir, A.p), hi = dot(dir, B.p);
    if (A.sec && B.sec && A.sec.length === B.sec.length) {
      const m = A.sec.length;
      for (let j = 0; j < m && !quad; j++) {
        const q = [A.sec[j], A.sec[(j + 1) % m], B.sec[(j + 1) % m], B.sec[j]], nq = unit(cross(sub(q[1], q[0]), sub(q[3], q[0])));
        if (Math.abs(Math.abs(dot(nq, rn)) - 1) < 1e-3 && Math.abs(dot(rn, sub(rp, q[0]))) < TOL) quad = { q, j };
      }
      if (quad) {                                                         // the same side runs on along the path (one merged face)
        const sideOn = (i0, i1) => { const X = sp.nodes[P[i0]], Y = sp.nodes[P[i1]]; if (!X.sec || !Y.sec || X.sec.length !== m || Y.sec.length !== m || X.shared || Y.shared) return false; const a = X.sec[quad.j], b = Y.sec[quad.j]; return Math.abs(dot(rn, sub(a, rp))) < TOL && Math.abs(dot(rn, sub(b, rp))) < TOL; };
        for (let i = s.i; i > 0 && sideOn(i - 1, i); i--) lo = Math.min(lo, dot(dir, sp.nodes[P[i - 1]].p));
        for (let i = s.i + 1; i + 1 < P.length && sideOn(i, i + 1); i++) hi = Math.max(hi, dot(dir, sp.nodes[P[i + 1]].p));
      }
    }
    const rootAt = add(A.p, mul(dir, dot(sub(rp, A.p), dir)));
    branch(sp, f, s, rootAt, rp, add(rp, mul(rn, dist)), rn, quad ? quad.q : null, [Math.min(lo, hi), Math.max(lo, hi)], "push");
  }
  /** a branch: a shared node on the parent's segment s, then the face point, then the top */
  function branch(sp, f, s, rootAt, base, tip, n, sec, ext, kind) {
    const P = sp.paths[s.k], A = sp.nodes[P[s.i]], dir = unit(sub(sp.nodes[P[s.i + 1]].p, A.p)), k = sp.paths.length;
    const rk = f.id + ":r", bk = f.id + ":0", tk = f.id + ":1", d = sub(tip, base);
    sp.nodes[rk] = { key: rk, p: rootAt, n: dir, sec: null, shared: true, fid: f.id, path: s.k, kind: "root", ext: [ext[0] - JUNC, ext[1] + JUNC], branch: k };
    sp.nodes[bk] = { key: bk, p: base, n: n.slice(), sec: sec ? sec.map((q) => q.slice()) : null, shared: false, fid: f.id, path: k, kind: "base" };
    sp.nodes[tk] = { key: tk, p: tip, n: n.slice(), sec: sec ? sec.map((q) => add(q, d)) : null, shared: false, fid: f.id, path: k, kind: "end" };
    P.splice(s.i + 1, 0, rk); sp.paths.push([rk, bk, tk]); sp.branches.push({ path: k, root: rk, fid: f.id, kind, n: n.slice() });
  }
  /** 🔗 a welded boss (3.222.0) = a branch: its footprint's middle from the face to its top (the slide and the steps done) */
  function onWeld(sp, f) {
    const W = WD(), one = W.oneOf(f), sk = (f.tool && f.tool.snap) || {}, vals = valsOf(f.tool.params), prs = profilesFor(sk, one), c = centroidOf(prs), zr = zRun(one, vals);
    if (!c || !zr) return;
    const st = B3().slideSteps(f.slide).concat(f.steps || []), at = (x, y, z) => W.stepPt(st, [x, y, z]);
    const base = at(c[0], c[1], zr[0]), tip = at(c[0], c[1], zr[1]), n = unit(sub(tip, base)), s = nearestSeg(sp, base); if (!s) return;
    const P = sp.paths[s.k], A = sp.nodes[P[s.i]], dir = unit(sub(sp.nodes[P[s.i + 1]].p, A.p));
    const cs = cornersOf(prs), foot = (cs || polyOf(biggest(prs).outer)).map((q) => at(q[0], q[1], zr[0])), along = foot.map((q) => dot(dir, q));
    branch(sp, f, s, add(A.p, mul(dir, dot(sub(base, A.p), dir))), base, tip, n, cs ? foot : null, [Math.min(...along), Math.max(...along)], "weld");
  }
  const biggest = (prs) => prs.reduce((b, p) => (!b || Math.abs(p.area || 0) > Math.abs(b.area || 0) ? p : b), null);
  /** the nodes a 🧵 step moves, as the engine moved the solid */
  /** how far a point moves under a plan (the engine's rule for a piece: keep / move / hi / lo - a bent piece moves its points by
      the share of the way from its fixed end) -> [x, y, z] */
  function dispAt(pl, q) {
    const P = pl.planes, A = pl.acts, d = pl.d, Z = [0, 0, 0];
    let i = 0;
    for (let j = 0; j < P.length; j++) {
      const sj = dot(P[j].n, sub(q, P[j].p));
      if (Math.abs(sj) < 1e-4) return A[j] === "hi" || A[j] === "move" || A[j + 1] === "lo" || A[j + 1] === "move" ? d.slice() : Z;
      if (sj > 0) i = j + 1;
    }
    const act = A[i] || "keep"; if (act === "move") return d.slice(); if (act === "keep" || !P[i - 1] || !P[i]) return Z;
    const n = P[i - 1].n, u = (dot(n, q) - dot(n, P[i - 1].p)) / ((dot(n, P[i].p) - dot(n, P[i - 1].p)) || 1);
    return mul(d, act === "hi" ? u : 1 - u);
  }
  /** a 🧵 step: the nodes moved as the engine moved the solid (a branch as a whole, as its root - unless the branch alone moves) */
  function apply(sp, f) {
    if (f.add) { addNode(sp, f); return; }
    if (sp.nodes[f.node] && sp.nodes[f.node].edit) { const nd = sp.nodes[f.node]; nd.p = add(nd.p, (f.d || [0, 0, 0]).map(Number)); return; }   // 3.228.0: the drag's preview
    const pl = planFor(sp, f.node, { carry: f.carry, follow: f.follow, d: f.d }); if (!pl || !pl.planes) return;
    const rootOf = {}; sp.branches.forEach((b) => sp.paths[b.path].slice(1).forEach((k) => { rootOf[k] = b.root; }));
    const D = {}; for (const k of Object.keys(sp.nodes)) D[k] = dispAt(pl, sp.nodes[k].p);
    if (!pl.branch) for (const k of Object.keys(rootOf)) { let r = rootOf[k]; while (rootOf[r]) r = rootOf[r]; D[k] = D[r]; }
    for (const k of Object.keys(sp.nodes)) { const nd = sp.nodes[k], dd = D[k]; if (!dd[0] && !dd[1] && !dd[2]) continue; nd.p = add(nd.p, dd); if (nd.sec) nd.sec = nd.sec.map((q) => add(q, dd)); }
  }
  /** 3.227.0 (Tim: "double click to add a node"): a node added where it was double-clicked (f.at, projected on the nearest segment) */
  function addNode(sp, f) {
    const s = nearestSeg(sp, (f.at || [0, 0, 0]).map(Number)); if (!s) return;
    const P = sp.paths[s.k], A = sp.nodes[P[s.i]], B = sp.nodes[P[s.i + 1]], base = !A.shared ? A : B;
    const n = base.n.slice(), key = f.id + ":n";
    const sec = base.sec ? base.sec.map((q) => add(q, mul(n, dot(n, sub(s.at, base.p))))) : null;
    sp.nodes[key] = { key, p: s.at.map(r6), n, sec, shared: false, fid: f.id, path: s.k, kind: "mid" };
    P.splice(s.i + 1, 0, key);
  }

  /* ================================ the engine's cuts for a node ================================ */
  /** the nodes of a path that are real sections (not a branch's root on it) */
  const sectionNodes = (sp, P) => P.filter((k) => !sp.nodes[k].shared);
  const plane = (nd, p) => ({ p: (p || nd.p).map(r6), n: nd.n.map(r6) });
  /** where the cuts go and what each piece does when `key` is moved: -> {planes [{p, n}], acts ["keep" | "hi" | "lo" | "move"], d}
   *  | {why}. o = {carry, follow, d}; the pieces are: before planes[0], between each two, after the last */
  function planFor(sp, key, o) {
    const nd = sp.nodes[key]; if (!nd) return { why: "that node is gone" };
    if (nd.edit) return { edit: true };                                   // 3.228.0: a loft / sweep / revolve's node changes its step (editFor)
    const W = pathOf(sp, key); if (!W) return { why: "that node is not on the spine" };
    const P = sp.paths[W.k], d = (o.d || [0, 0, 0]).map(Number), carry = !!o.carry;
    const sec = (k) => sp.nodes[k] && !sp.nodes[k].shared;
    // a branch alone (its base, or a shared node with follow off): the cut at its face, the piece past it leans
    const b = nd.kind === "base" ? sp.branches.find((x) => x.path === W.k) : nd.shared && o.follow === false ? sp.branches.find((x) => x.root === key) : null;
    if (b) {
      const BP = sp.paths[b.path], bn = sp.nodes[BP[1]], nx = BP[2] ? sp.nodes[BP[2]] : null;
      if (b.kind === "weld") return { weld: b.fid, d: sub(d, mul(b.n, dot(d, b.n))) };
      return { planes: [plane(bn)].concat(nx ? [plane(nx)] : []), acts: ["keep", "lo"].concat(nx ? ["keep"] : []), d: sub(d, mul(b.n, dot(d, b.n))).map(r6), branch: true };
    }
    const S = P.map((k, i) => ({ k, i })).filter((x) => sec(x.k)), j = S.findIndex((x) => x.k === key);
    const prev = nd.shared ? [...S].reverse().find((x) => x.i < W.i) : S[j - 1], next = nd.shared ? S.find((x) => x.i > W.i) : S[j + 1];
    const between = (i0, i1) => P.slice(i0 + 1, i1).filter((k) => sp.nodes[k].shared && k !== key);
    // a section may not pass its neighbours along the path (the pieces would turn inside out)
    const ax = nd.n, ad = dot(ax, d), at0 = (k) => dot(ax, sp.nodes[k].p), lo0 = nd.shared ? nd.ext[0] : dot(ax, nd.p), hi0 = nd.shared ? nd.ext[1] : dot(ax, nd.p);
    const PASS = "it would pass the next node along the spine - drag it less far (or drag that node too)";
    const done = (r) => {                                                  // 3.227.0: the branches on this path bend along (the engine takes them off the bent pieces and puts them back moved)
      if (!r.planes) return r;
      const roots = P.filter((k) => sp.nodes[k].shared && k !== key), cut = r.planes.map((q) => dot(ax, q.p));
      for (const k of roots) { const e = sp.nodes[k].ext; if (e && cut.some((c) => c > e[0] + 1e-6 && c < e[1] - 1e-6)) return { why: "a branch sits across the node next to this one - drag that branch's ringed node instead" }; }
      r.branches = roots.map((k) => { const b = sp.branches.find((x) => x.root === k); return b ? { p: sp.nodes[sp.paths[b.path][1]].p.map(r6), n: b.n.map(r6) } : null; }).filter(Boolean);
      return r;
    };
    if (nd.shared) {
      const dir = nd.n, at = (s) => add(nd.p, mul(dir, s - dot(dir, nd.p))), a = plane(nd, at(nd.ext[0])), bq = plane(nd, at(nd.ext[1]));
      const along = (k) => dot(dir, sp.nodes[k].p);
      if ((prev && nd.ext[0] <= along(prev.k) + 1e-6) || (next && nd.ext[1] >= along(next.k) - 1e-6)) return { why: "the branch sits across a node of its parent - drag that node, or the branch's own nodes" };
      if (prev && lo0 + ad <= at0(prev.k) + 0.1) return { why: PASS };
      if (!carry && next && hi0 + ad >= at0(next.k) - 0.1) return { why: PASS };
      if (carry || !next) return done({ planes: [prev ? plane(sp.nodes[prev.k]) : null, a].filter(Boolean), acts: (prev ? ["keep", "hi"] : ["keep"]).concat(["move"]), d: d.map(r6) });
      return done({ planes: [prev ? plane(sp.nodes[prev.k]) : null, a, bq, plane(sp.nodes[next.k])].filter(Boolean), acts: (prev ? ["keep", "hi"] : ["keep"]).concat(["move", "lo", "keep"]), d: d.map(r6) });
    }
    if (!prev && !next) return { why: "a single node cannot move" };
    if (prev && lo0 + ad <= at0(prev.k) + 0.1) return { why: PASS };
    if (next && !carry && hi0 + ad >= at0(next.k) - 0.1) return { why: PASS };
    if (!next) return done({ planes: [plane(sp.nodes[prev.k]), plane(nd)], acts: ["keep", "hi", "keep"], d: d.map(r6) });   // the far end
    if (!prev) return done({ planes: [plane(nd), plane(sp.nodes[next.k])], acts: ["keep", "lo", "keep"], d: d.map(r6) });   // the start
    if (carry) return done({ planes: [plane(sp.nodes[prev.k]), plane(nd)], acts: ["keep", "hi", "move"], d: d.map(r6) });
    return done({ planes: [plane(sp.nodes[prev.k]), plane(nd), plane(sp.nodes[next.k])], acts: ["keep", "hi", "lo", "keep"], d: d.map(r6) });
  }
  /** body3d's plan for a 🧵 step: the spine of the features before it (index fi) -> the cuts | null (then the stored ones) */
  function planStep(body, sketchOf, fi, f) {
    const sk = new Proxy({}, { get: (t, id) => sketchOf(id) || undefined });
    const sp = spineOf(body, sk, fi); if (!sp.ok) return null;
    if (f.add) return { add: true };
    const r = planFor(sp, f.node, { carry: f.carry, follow: f.follow, d: f.d }); return r && r.planes ? r : null;
  }
  /** the words for the timeline / panel */
  const spineText = (f) => (f.add ? "added" : (f.carry ? "carried" : "bent") + " " + r6(Math.hypot(...(f.d || [0, 0, 0]))) + " mm");
  const pure = { JUNC, centroidOf, cornersOf, spineOf, other, editFor, pathOf, nearestSeg, dispAt, addNode, planFor, planStep, sectionNodes, spineText, dirAt };
  if (!root.document || !root.document.getElementById) { if (typeof module !== "undefined" && module.exports) module.exports = pure; return; }

  /* ================================ the browser ================================ */
  const doc = root.document;
  const P = () => root.H3PushPull, ST = () => (P() ? P().state : null), SO = () => root.PPSolid;
  const say = (t) => { if (P() && P().msg) P().msg(t); };
  const U = { on: new Set(), grp: null, drag: null, menu: null, ht: 0, swallow: 0 };
  const el = (t, c, x) => { const e = doc.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const spineFor = (so) => spineOf(so.body, so.sk || {});
  const offKeys = (so) => (Array.isArray(so.spineOff) ? so.spineOff : []);
  const shownSolids = () => { const st = ST(), S = SO(); return st && st.M && S ? S.solids(st.M).filter((so) => U.on.has(so.id)) : []; };
  /** a world vector (metres) -> the solid's own mm */
  const locVec = (so, t) => { const s = so.fr.s || 0.001; return [0, 1, 2].map((k) => (t[0] * so.fr.R[k][0] + t[1] * so.fr.R[k][1] + t[2] * so.fr.R[k][2]) / s); };

  /* ---- 👁 the overlay: the paths (main orange, branches lighter), the nodes (dots; shared ones ringed) - on top of everything */
  function overlay() {
    const st = ST(), V = st && st.V; if (!V || !V.T || !V.scene) return;
    const T = V.T;
    if (U.grp) { U.grp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); V.scene.remove(U.grp); U.grp = null; }
    const list = shownSolids(); if (!list.length) { V.draw(); return; }
    const g = new T.Group(); g.name = "pp-spine"; g.renderOrder = 999; U.grp = g; V.hideOnShot = (V.hideOnShot || []).filter((x) => x.name !== "pp-spine").concat([g]);
    const S = SO(), top = (m) => { m.depthTest = false; m.transparent = true; return m; };
    for (const so of list) {
      const dr = U.drag && U.drag.so.id === so.id ? U.drag : null, sp = dr ? dr.view : spineFor(so); if (!sp.ok) continue;
      sp.paths.forEach((Pk, k) => {
        const pos = []; for (let i = 0; i + 1 < Pk.length; i++) pos.push(...S.toWorld(so.fr, sp.nodes[Pk[i]].p), ...S.toWorld(so.fr, sp.nodes[Pk[i + 1]].p));
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        const ln = new T.LineSegments(geo, top(new T.LineBasicMaterial({ color: k ? 0xffc27a : 0xff8a1f }))); ln.renderOrder = 999; ln.raycast = () => {}; g.add(ln);
      });
      const dots = (keys, col, size) => {
        if (!keys.length || !T.Points) return;
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute([].concat(...keys.map((k) => S.toWorld(so.fr, sp.nodes[k].p))), 3));
        const pt = new T.Points(geo, top(new T.PointsMaterial({ color: col, size, sizeAttenuation: false }))); pt.renderOrder = 1000; pt.raycast = () => {}; g.add(pt);
      };
      const keys = Object.keys(sp.nodes), shared = keys.filter((k) => sp.nodes[k].shared);
      dots(shared, offKeys(so).length ? 0xffffff : 0xffffff, 15);            // the ring under a shared node
      dots(shared, 0x2680eb, 10);
      dots(keys.filter((k) => !sp.nodes[k].shared), dr ? 0xff8a1f : 0xff8a1f, 10);
      if (dr) dots([dr.key], 0xffffff, 12);
    }
    V.scene.add(g); V.draw();
  }

  /* ---- the 🧊 panel's row */
  function panel(b, so) {
    const sp = spineFor(so), on = U.on.has(so.id), box = el("div", "sb"); box.dataset.k = "spine";
    const bt = el("button", "ghost" + (on ? " on" : ""), "👁 Spine"); bt.type = "button"; bt.dataset.act = "spine";
    bt.title = "🧵 The solid's spine - the path through its middle (each extrude / push of an end face = a node, a side one or a 🔗 boss = a branch). Drag a node: bend there (Shift = carry everything after it)";
    bt.onclick = () => toggle(so.id);
    box.appendChild(bt);
    if (on) box.appendChild(el("div", "sw", sp.ok ? "🧵 " + Object.keys(sp.nodes).filter((k) => !sp.nodes[k].shared).length + " nodes" + (sp.branches.length ? ", " + sp.branches.length + " branch" + (sp.branches.length > 1 ? "es" : "") : "")
      + " - drag a dot: the solid BENDS there (Shift = CARRY everything after it); double-click the line: a new node; right-click a ringed node: who follows" : "🧵 " + sp.why));
    b.appendChild(box);
  }
  function toggle(sid, want) {
    const on = want == null ? !U.on.has(sid) : !!want;
    if (on) U.on.add(sid); else U.on.delete(sid);
    overlay(); if (SO() && SO().paint) SO().paint();
    if (on) { const so = SO().solidOf(ST().M, sid), sp = so && spineFor(so); say(sp && sp.ok ? "🧵 the spine of " + so.name + " - drag a node (Shift = carry), right-click a ringed one for who follows" : "🧵 " + (sp ? sp.why : "no solid")); }
    return on;
  }

  /* ---- drag a node */
  function nodeAt(ev) {
    const st = ST(), V = st && st.V, S = SO(); if (!V || !V.screen || !V.canvas) return null;
    const r = V.canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let best = null;
    for (const so of shownSolids()) {
      const sp = spineFor(so); if (!sp.ok) continue;
      for (const k of Object.keys(sp.nodes)) {
        const w = S.toWorld(so.fr, sp.nodes[k].p), q = V.screen(w); if (!q || q[2] > 1) continue;
        const d = Math.hypot(q[0] - mx, q[1] - my); if (d <= 10 && (!best || d < best.d)) best = { so, sp, key: k, w, d };
      }
    }
    return best;
  }
  const rayPlane = (r, p, n) => { const den = dot(n, r.d); if (Math.abs(den) < 1e-9) return null; const t = dot(sub(p, r.o), n) / den; return t > 0 ? add(r.o, mul(r.d, t)) : null; };
  /** the model's corners a planned move shifts (the solid's mm): on a moved plane's side, or in a moved piece */
  function liveIds(dr, pl) {
    const st = ST(), S = SO(), so = dr.so, M = st.M, ids = new Set(), out = [];
    M.f.forEach((F) => { if (F.grp === so.gid) F.loops.forEach((l) => l.forEach((i) => ids.add(i))); });
    if (!pl || !pl.planes) return out;
    const P0 = pl.planes, A = pl.acts;
    for (const i of ids) {
      const q = S.toLocal(so.fr, dr.orig.get(i) || M.v[i]); let piece = 0, mv = false;
      for (let j = 0; j < P0.length; j++) {
        const s = dot(P0[j].n, sub(q, P0[j].p));
        if (Math.abs(s) < 0.05) { if (A[j] === "hi" || A[j] === "move" || A[j + 1] === "lo" || A[j + 1] === "move") mv = true; piece = -1; break; }
        if (s > 0) piece = j + 1;
      }
      if (piece >= 0 && A[piece] === "move") mv = true;
      if (mv) out.push(i);
    }
    return out;
  }
  function place(dr, d) {
    const st = ST(), S = SO(), M = st.M;
    dr.orig.forEach((w, i) => { M.v[i] = w.slice(); });                  // all back first
    if (d) { const pl = planFor(dr.sp, dr.key, { carry: dr.carry, follow: dr.follow, d }); if (pl.planes) for (const i of liveIds(dr, pl)) { if (!dr.orig.has(i)) continue; M.v[i] = S.toWorld(dr.so.fr, add(S.toLocal(dr.so.fr, dr.orig.get(i)), pl.d || d)); } }
    if (st.V) st.V.rebuild();
  }
  function begin(ev, hit) {
    const st = ST(), V = st.V, S = SO(), r = V.ray(ev), n = r.d.map((x) => -x);
    const q0 = rayPlane(r, hit.w, n) || hit.w, orig = new Map();
    st.M.f.forEach((F) => { if (F.grp === hit.so.gid) F.loops.forEach((l) => l.forEach((i) => { if (!orig.has(i)) orig.set(i, st.M.v[i].slice()); })); });
    U.drag = { so: hit.so, sp: hit.sp, key: hit.key, w: hit.w, n, q0, d: [0, 0, 0], carry: !!ev.shiftKey, follow: !offKeys(hit.so).includes(hit.key), orig, M: st.M, view: hit.sp };
    const nd = hit.sp.nodes[hit.key];
    if (nd.edit) { say("🧵 " + ({ ring: "the whole solid moves (a full turn)", loft: "this section of the loft moves", path: "this node of the sweep's path moves", angle: "the turn's far end - its angle follows", fixed: "drag the far end of the turn instead" }[nd.edit.how] || "drag") + " (Esc = cancel)"); return; }
    say("🧵 " + (nd.shared ? "a shared node - " + (U.drag.follow ? "the junction moves with its branch" : "only the branch moves") : nd.kind === "base" ? "the branch's base - it slides on its face" : "drag: the solid bends here") + " (Shift = carry everything after it, Esc = cancel)");
  }
  function moveTo(ev) {
    const dr = U.drag, st = ST(); if (!dr || st.M !== dr.M) { U.drag = null; return; }
    const r = st.V.ray(ev), q = rayPlane(r, dr.w, dr.n); if (!q) return;
    dr.carry = !!ev.shiftKey;
    dr.d = locVec(dr.so, sub(q, dr.q0)).map(r6);
    const v = JSON.parse(JSON.stringify(dr.sp)); apply(v, { node: dr.key, d: dr.d, carry: dr.carry, follow: dr.follow }); dr.view = v;
    place(dr, dr.d); overlay();
  }
  function cancel(quiet) { const dr = U.drag; if (!dr) return; U.drag = null; if (ST().M === dr.M) place(dr, null); overlay(); if (!quiet) say("🧵 cancelled"); }
  function finish() {
    const dr = U.drag; if (!dr) return Promise.resolve(false);
    U.drag = null; if (ST().M === dr.M) place(dr, null);
    if (Math.hypot(...dr.d) < 0.01) { overlay(); say("🧵 drag a node to move it (Shift = carry everything after it)"); return Promise.resolve(false); }
    return commit(dr.so.id, dr.key, dr.d, dr.carry, dr.follow);
  }
  /** ONE 🧵 step (or a 🔗 boss's slide) for node key moved by d (mm) -> Promise<boolean> */
  function commit(sid, key, d, carry, follow) {
    return commit0(sid, key, d, carry, follow).then((ok) => { const st = ST(); U.last = ok ? { sid, key, d: d.slice(), carry, follow, n: st.undo.length, t: Date.now() } : null; return ok; });
  }
  /** 3.229.0 (Tim: "yes add in the typing x y z"): the Measurements box right after a node drag - "x, y, z" = that move exactly (the
      model's axes; a plain number = that far the way it was dragged); the drag's step is taken back first (ONE step stays) */
  function retype(text) {
    const L = U.last, st = ST(), G = root.PPGeo; if (!L || !st || st.undo.length !== L.n || !G) return null;
    const v = G.parseVcb(text); if (!v || !v.vals.length) return null;
    const so = SO().solidOf(st.M, L.sid); if (!so) return null;
    let d;
    if (v.vals.length >= 3) d = locVec(so, v.vals.slice(0, 3));
    else { const l = Math.hypot(...L.d) || 1, w = locVec(so, [v.vals[0], 0, 0]), k = Math.hypot(...w); d = L.d.map((x) => (x / l) * k); }
    P().undo();
    return commit(L.sid, L.key, d.map(r6), L.carry, L.follow);
  }
  function commit0(sid, key, d, carry, follow) {
    const S = SO(), st = ST(), so = S.solidOf(st.M, sid); if (!so) return Promise.resolve(false);
    const sp = spineFor(so), pl = planFor(sp, key, { carry, follow, d });
    if (pl.why) { say("🧵 not moved - " + pl.why); overlay(); return Promise.resolve(false); }
    if (pl.edit) {                                                        // 3.228.0: a loft section / a sweep's path node / a turn's angle
      const e = editFor(so, sp, key, d); if (e.why) { say("🧵 not moved - " + e.why); overlay(); return Promise.resolve(false); }
      const run = e.move ? S.now(sid, (x, M) => { const t = sub(S.toWorld(x.fr, e.move), S.toWorld(x.fr, [0, 0, 0])), ids = new Set(); M.f.forEach((F) => { if (F.grp === x.gid) F.loops.forEach((l) => l.forEach((i) => ids.add(i))); }); ids.forEach((i) => { M.v[i] = add(M.v[i], t); }); x.fr = Object.assign({}, x.fr, { o: add(x.fr.o, t) }); }, "spine move solid", false)
        : e.patch ? S.featSet(sid, e.fid, e.patch, "spine edit") : S.now(sid, (x) => { const ps = x.sk[e.sk.kp]; if (!ps || !ps.shapePath3) return false; ps.shapePath3 = Object.assign({}, ps.shapePath3, { nodes: e.sk.nodes }); }, "spine edit", true, { own: [e.fid] });
      return run.then((ok) => { say(ok ? "🧵 " + e.words + " (Ctrl+Z: back)" : "🧵 not moved - " + ((S.state && S.state.err) || "it did not build")); overlay(); return ok; });
    }
    if (pl.weld) {                                                        // 🔗 a welded boss alone: its slide in its face
      const W = root.PPWeld, f = so.body.features.find((x) => x.id === pl.weld), ctx = W && f && W.ctxOf(f, S.meshCached(so)); if (!ctx) return Promise.resolve(false);
      return W.setSlide(sid, pl.weld, W.moved(ctx, pl.d));
    }
    return S.addFeat(so.id, { type: "spine", node: key, d: d.map(r6), carry: !!carry, follow: follow !== false, planes: pl.planes, acts: pl.acts, branches: pl.branches || [] }).then((ok) => {
      say(ok ? "🧵 " + so.name + ": the node " + (carry ? "carried" : "bent") + " " + r6(Math.hypot(...d)) + " mm - a 🧵 Spine step in its timeline (Ctrl+Z: back)" : "🧵 not moved - " + ((S.state && S.state.err) || "it did not build"));
      overlay(); return ok;
    });
  }

  /* ---- 3.227.0: a double-click on the spine's line (not on a dot) = a node added there - ONE step */
  function segAt(ev) {
    const st = ST(), V = st && st.V, S = SO(); if (!V || !V.screen || !V.canvas) return null;
    const r = V.canvas.getBoundingClientRect(), m = [ev.clientX - r.left, ev.clientY - r.top]; let best = null;
    for (const so of shownSolids()) {
      const sp = spineFor(so); if (!sp.ok || sp.kind) continue;           // 3.228.0: a loft / sweep / revolve's spine is edited, not cut - no added nodes
      sp.paths.forEach((Pk, k) => { for (let i = 0; i + 1 < Pk.length; i++) {
        if (k > 0 && i === 0) continue;
        const a = sp.nodes[Pk[i]].p, b = sp.nodes[Pk[i + 1]].p, sa = V.screen(S.toWorld(so.fr, a)), sb = V.screen(S.toWorld(so.fr, b));
        const ab = [sb[0] - sa[0], sb[1] - sa[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1] || 1, t = Math.max(0, Math.min(1, ((m[0] - sa[0]) * ab[0] + (m[1] - sa[1]) * ab[1]) / L2));
        const dd = Math.hypot(sa[0] + ab[0] * t - m[0], sa[1] + ab[1] * t - m[1]);
        if (dd <= 7 && t > 0.02 && t < 0.98 && (!best || dd < best.d)) best = { so, d: dd, at: add(a, mul(sub(b, a), t)).map(r6) };
      } });
    }
    return best;
  }
  function addAt(sid, at) {
    return SO().addFeat(sid, { type: "spine", add: true, at, node: "" }).then((ok) => { say(ok ? "🧵 a node added on the spine - drag it to bend the solid there (Ctrl+Z: back)" : "🧵 no node added - " + ((SO().state && SO().state.err) || "")); overlay(); return ok; });
  }

  /* ---- right-click a shared node: who follows */
  function closeMenu() { if (U.menu) { U.menu.remove(); U.menu = null; } }
  function menu(hit, x, y) {
    closeMenu();
    const m = el("div", "ppSpineMenu"); m.style.cssText = "position:fixed;z-index:60;left:" + x + "px;top:" + y + "px;background:var(--panel,#1f1c17);border:1px solid var(--line,#444);border-radius:6px;padding:4px;font-size:12px;box-shadow:0 6px 20px #0008";
    const off = offKeys(hit.so).includes(hit.key);
    const item = (txt, on, fn) => { const b = el("div", "ppSpineIt", (on ? "✓ " : "   ") + txt); b.style.cssText = "padding:4px 10px;cursor:pointer;white-space:nowrap"; b.onmouseenter = () => { b.style.background = "#ffffff18"; }; b.onmouseleave = () => { b.style.background = ""; }; b.onclick = () => { closeMenu(); fn(); }; m.appendChild(b); };
    item("Both follow (the junction moves with its branch)", !off, () => setFollow(hit.so.id, hit.key, true));
    item("Only this branch moves", off, () => setFollow(hit.so.id, hit.key, false));
    doc.body.appendChild(m); U.menu = m;
    setTimeout(() => { const o = (e) => { if (U.menu && !U.menu.contains(e.target)) { closeMenu(); doc.removeEventListener("pointerdown", o, true); } }; doc.addEventListener("pointerdown", o, true); }, 0);
  }
  function setFollow(sid, key, on) {
    return SO().now(sid, (so) => { const L = offKeys(so).filter((k) => k !== key); if (!on) L.push(key); so.spineOff = L; }, "spine follow", false).then((ok) => {
      if (ok) say(on ? "🧵 both follow: dragging that node moves the junction with its branch" : "🧵 only the branch moves: dragging that node slides the branch on its face (the parent stays)");
      overlay(); return ok;
    });
  }
  /** ppfacemenu asks before its own right-click menu: a shared node under the pointer is ours */
  function wantsRight(ev) { if (!U.on.size) return false; const h = nodeAt(ev); return !!(h && h.sp.nodes[h.key].shared); }

  /* ---- wiring */
  const onCanvas = (ev) => { const st = ST(); return !!(st && st.V && ev.target === st.V.canvas); };
  function down(ev) {
    if (!onCanvas(ev) || !U.on.size) return;
    if (ev.button === 2) { const h = nodeAt(ev); U.rdown = h && h.sp.nodes[h.key].shared ? { h, x: ev.clientX, y: ev.clientY } : null; if (U.rdown) { ev.preventDefault(); ev.stopImmediatePropagation(); } return; }
    if (ev.button !== 0 || (SO() && SO().sess && SO().sess())) return;
    const h = nodeAt(ev);
    if (!h) {                                                             // 3.227.0: the second press of a double-click on the line
      const g = segAt(ev), L = U.lastSeg; U.lastSeg = g ? { t: Date.now(), x: ev.clientX, y: ev.clientY, g } : null;
      if (!g) return;
      ev.preventDefault(); ev.stopImmediatePropagation(); U.swallow = Date.now() + 600;   // a press on the line is the spine's (not a face pick)
      if (L && Date.now() - L.t < 450 && Math.hypot(ev.clientX - L.x, ev.clientY - L.y) < 7 && L.g.so.id === g.so.id) { U.lastSeg = null; addAt(g.so.id, g.at); }
      else say("🧵 double-click the spine's line to add a node there");
      return;
    }
    ev.preventDefault(); ev.stopImmediatePropagation();
    try { ST().V.canvas.setPointerCapture(ev.pointerId); } catch (e) { /* fine */ }
    begin(ev, h);
  }
  function install() {
    const st = ST(); if (!st || !st.V || !st.V.canvas || !st.V.hooks) { root.setTimeout(install, 500); return; }
    if (st.V.ppSpine) return; st.V.ppSpine = true;
    st.V.hooks.push(() => { if (U.drag) return; clearTimeout(U.ht); U.ht = setTimeout(overlay, 0); });   // after every rebuild (an undo, another model)
    root.addEventListener("pointerdown", down, true);
    root.addEventListener("pointermove", (ev) => { if (U.drag) { ev.preventDefault(); ev.stopImmediatePropagation(); moveTo(ev); } }, true);
    root.addEventListener("pointerup", (ev) => {
      if (ev.button === 2 && U.rdown) { const r = U.rdown; U.rdown = null; ev.preventDefault(); ev.stopImmediatePropagation(); menu(r.h, ev.clientX, ev.clientY); return; }
      if (!U.drag) { if (U.swallow && Date.now() < U.swallow && onCanvas(ev)) { ev.preventDefault(); ev.stopImmediatePropagation(); } return; }
      ev.preventDefault(); ev.stopImmediatePropagation(); U.swallow = Date.now() + 400; finish();
    }, true);
    ["click", "dblclick"].forEach((t) => root.addEventListener(t, (ev) => { if (U.swallow && Date.now() < U.swallow && onCanvas(ev)) { ev.stopImmediatePropagation(); ev.preventDefault(); } }, true));
    root.addEventListener("contextmenu", (ev) => { if (U.menu && onCanvas(ev)) ev.preventDefault(); }, true);
    root.addEventListener("keydown", (ev) => {                          // 3.229.0: typed x, y, z after a node drag
      if (ev.key !== "Enter" || !ev.target || ev.target.id !== "ppVcb" || !U.last) return;
      const r = retype(ev.target.value); if (!r) return;
      ev.preventDefault(); ev.stopImmediatePropagation(); ev.target.value = "";
    }, true);
    root.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && (U.drag || U.menu)) { ev.preventDefault(); ev.stopImmediatePropagation(); closeMenu(); cancel(); } }, true);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", install); else root.setTimeout(install, 0);
  root.PPSpine = Object.assign({}, pure, { state: U, overlay, panel, toggle, nodeAt, segAt, addAt, commit, retype, setFollow, wantsRight, cancel });
})(typeof window !== "undefined" ? window : globalThis);
