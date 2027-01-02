// bitGen Studio — lib/buildNode.js (3.573.0): the 📏 Sketcher's building steps built WITHOUT the Sketcher (Node + the same OpenCascade), measured by the same checks - for making training
// examples by the thousand and for examining a model (lib/sketcherSet.js). The app's own way is ext/pushpulldock/ppaibuild.js; test-sketcherset573.js builds the ready-made things both ways and
// compares. A part is a solid in world millimetres here; no timeline, no colours.
//   ready() -> once          run(script, {here, known, expectsOff}) -> {done, errors, names, report {facts, faults, notes}}          free() - the memory of the parts given back
"use strict";
const path = require("path"), ROOT = path.join(__dirname, ".."), L = require("../ext/pushpulldock/ppbuildlang.js"), PR = require("../ext/pushpulldock/ppprim.js"), B3 = require("../static/body3d.js");
let R = null, O = null;
async function ready() {
  if (R) return R; const V = path.join(ROOT, "static", "vendor", "replicad"), rep = require(path.join(V, "replicad.umd.js")), init = (await import("file://" + path.join(V, "replicad_single.js"))).default;
  rep.setOC(await init({ locateFile: () => path.join(V, "replicad_single.wasm") })); globalThis.replicad = rep; O = require("../static/body3docc.js"); R = rep; return R;
}
const near = (a, b) => Math.abs(a - b) < 1e-9, OLD = { box: { w: "w", d: "d", h: "h" }, cylinder: { r: "r", h: "h" }, tube: { r: "r", t: "wall", h: "h" }, sphere: { r: "r" }, cone: { r: "r", h: "h", r2: "r2" }, torus: { R: "R", r: "r" } };
/** a shape's step -> a solid in world mm */
function shapeOf(st) {
  const at = (st.args.at || [0, 0, 0]).map((x) => x / 1000); let sp; if (OLD[st.shape] && !(st.shape === "box" && st.args.r > 0)) { const z = {}; Object.entries(OLD[st.shape]).forEach(([k, a]) => { if (Number.isFinite(st.args[a])) z[k] = st.args[a]; }); sp = PR.specOf(st.shape, z, at); } else sp = L.specOf(st, at);
  if (sp.smooth) { const q = sp.sk.path.shapePath3; q.nodes = B3.smoothPath(q.nodes, false); sp.feat.round = "0"; } const body = B3.newBody({ features: [B3.normFeature(Object.assign({ id: "f1" }, sp.feat))] }), pl = B3.plan(body, (k) => sp.sk[k]); if (pl.errors && pl.errors.length) throw new Error(pl.errors[0].msg || "the shape was not made");
  const r = O.buildWith(R, pl.job); if (!r.body) throw new Error((r.warnings[0] && r.warnings[0].msg) || "the shape was not made"); let b = r.body; const F = sp.fr.R; if (near(F[1][2], 1) && near(F[0][0], 1)) b = b.rotate(90, [0, 0, 0], [1, 0, 0]); else if (near(F[0][1], 1)) b = b.rotate(120, [0, 0, 0], [1, 1, 1]); const o = sp.fr.o.map((x) => x * 1000); return b.translate(o[0], o[1], o[2]);
}
const trisOf = (s, t, g) => { const m = s.mesh({ tolerance: t || 0.05, angularTolerance: g || 0.15 }), V = m.vertices, T = m.triangles, out = []; const p = (i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]].map((x) => Math.round(x * 1e5) / 1e5); for (let i = 0; i + 2 < T.length; i += 3) out.push([p(T[i]), p(T[i + 1]), p(T[i + 2])]); return out; };
const pick = (set, b) => { const z = b.boundingBox.bounds; return (e) => (set === "top" ? e.inPlane("XY", z[1][2]) : set === "bottom" ? e.inPlane("XY", z[0][2]) : set === "vertical" ? e.inDirection("Z") : set === "horizontal" ? e.not((f) => f.inDirection("Z")) : e); };
const SIDE = { top: [0, 1, 2, 1], bottom: [0, 1, 2, -1], front: [0, 2, 1, -1], back: [0, 2, 1, 1], left: [1, 2, 0, -1], right: [1, 2, 0, 1] };
function surface(T, side, u, w) { const [a, b, c, sg] = SIDE[side]; let best = null; for (const [p, q, r] of T) { const d = (q[b] - r[b]) * (p[a] - r[a]) + (r[a] - q[a]) * (p[b] - r[b]); if (Math.abs(d) < 1e-9) continue; const l1 = ((q[b] - r[b]) * (u - r[a]) + (r[a] - q[a]) * (w - r[b])) / d, l2 = ((r[b] - p[b]) * (u - r[a]) + (p[a] - r[a]) * (w - r[b])) / d, l3 = 1 - l1 - l2; if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue; const v = l1 * p[c] + l2 * q[c] + l3 * r[c]; if (best == null || (v - best) * sg > 0) best = v; } if (best == null) return null; const P = [0, 0, 0], n = [0, 0, 0]; P[a] = u; P[b] = w; P[c] = best; n[c] = -sg; return { p: P, n }; }
const vol = (s) => { try { return R.measureVolume(s); } catch (e) { return 0; } }, mid = (S) => { const m = [Infinity, Infinity, Infinity], x = [-Infinity, -Infinity, -Infinity]; S.forEach((s) => { const b = s.boundingBox.bounds; for (let k = 0; k < 3; k++) { m[k] = Math.min(m[k], b[0][k]); x[k] = Math.max(x[k], b[1][k]); } }); return { c: m.map((v, k) => (v + x[k]) / 2), mn: m, mx: x }; };
const WHY = { fillet: "the radius is too big for these edges", chamfer: "the distance is too big for these edges", shell: "the wall is too thick for this solid" };

let bin = [];
function free() { bin.forEach((s) => { try { s.delete(); } catch (e) { /* gone already */ } }); bin = []; }
/** o = {here: {name: script}? no - here = a script built first whose parts were there before} */
function run(script, o) {
  const x = o || {}, S = new Map(), errors = [], done = []; let known = [];
  const go = (text, main) => {
    const pr = L.parse(text, { names: [...S.keys()] }); if (main) errors.push(...pr.errors);
    for (const s of pr.steps) {
      const err = (why) => errors.push({ line: s.line, why: why + (s.recipe ? " (in the ready-made " + s.recipe + ")" : "") }), get = (n) => S.get(n), put = (n, v) => { bin.push(v); S.set(n, v); };
      try {
        if (s.op === "shape") { put(s.name, shapeOf(s)); done.push(s.line); continue; } if (s.op === "group" || s.op === "color") { if (s.op === "color") { const no = s.list.filter((n) => !S.has(n)); if (no.length) err('no solid called "' + no.join('", "') + '"'); } continue; }
        if (s.list) { const no = s.list.filter((n) => !S.has(n)); if (no.length) { err('no solid called "' + no.join('", "') + '"'); if (no.length === s.list.length) continue; } const N = s.list.filter((n) => S.has(n)), A = N.map(get); if (s.op === "delete") N.forEach((n) => S.delete(n)); else { const m = mid(A); if (s.op === "move") { const t = s.by || [s.to[0] - m.c[0], s.to[1] - m.c[1], s.to[2] - m.mn[2]]; N.forEach((n) => put(n, get(n).clone().translate(t[0], t[1], t[2]))); } else { const c = s.about || m.c; ["x", "y", "z"].forEach((k, i) => { if (s.an[k]) N.forEach((n) => put(n, get(n).clone().rotate(s.an[k], c, [0, 1, 2].map((q) => (q === i ? 1 : 0))))); }); } } done.push(s.line); continue; }
        const A = get(s.a); if (!A) { err('no solid called "' + s.a + '"'); continue; } let out = null;
        if (s.op === "copy") { const m = mid([A]), t = s.to ? [s.to[0] - m.c[0], s.to[1] - m.c[1], s.to[2] - m.mn[2]] : s.by; put(s.name, A.clone().translate(t[0], t[1], t[2])); done.push(s.line); continue; }
        if (s.op === "combine") { const B = get(s.b); if (!B) { err('no solid called "' + s.b + '"'); continue; } if (B === A) { err(s.a + " and " + s.b + " are the same solid"); continue; } const v0 = vol(A); out = s.mode === "cut" ? A.cut(B) : s.mode === "intersect" ? A.intersect(B) : A.fuse(B); const v1 = vol(out); S.delete(s.b); if (s.mode === "cut" && Math.abs(v1 - v0) < 1e-6 * v0) errors.push({ line: s.line, why: `${s.b} took nothing away from ${s.a} - they do not meet: check at= of ${s.b}` }); if (!(v1 > 0)) errors.push({ line: s.line, why: "nothing is left of " + s.a }); }
        else if (s.op === "fillet" || s.op === "chamfer") { const v0 = vol(A), sel = pick(s.args.edges, A); let k = 1; try { ({ out, k } = O.rounded(R, A, (q) => A[s.op](s.args.size * q, sel))); } catch (e) { out = null; } if (out && k < 1) { err(O.tooBig(s.op, s.args.size, O.figure(s.args.size * k))); continue; } if (!out || Math.abs(vol(out) - v0) <= v0 * 1e-9) { err(WHY[s.op] + " - try a smaller size than " + s.args.size + ", or other edges"); continue; } }
        else if (s.op === "shell") { if (s.args.open === "none") { err("not here"); continue; } const v0 = vol(A), z = A.boundingBox.bounds; try { out = A.shell(s.args.wall, (f) => f.inPlane("XY", s.args.open === "bottom" ? z[0][2] : z[1][2])); } catch (e) { out = null; } if (!out || Math.abs(vol(out) - v0) <= v0 * 1e-7 || (O.sound(R, A) && !O.sound(R, out))) { err(WHY.shell); continue; } }
        else if (s.op === "hole") {
          const T = trisOf(A), pts = [s.args.at].concat(s.args.more || []), hit = pts.map((q) => surface(T, s.args.side || "top", q[0], q[1])), miss = pts.filter((_, i) => !hit[i]); if (miss.length) err("the hole at " + miss.map((q) => "(" + q.join(",") + ")").join(" ") + " is not over " + s.a + ((s.args.side || "top") === "top" ? "" : " from the " + s.args.side)); const H = hit.filter(Boolean); if (!H.length) continue; const b = mid([A]), far = Math.hypot(...[0, 1, 2].map((k) => b.mx[k] - b.mn[k])) * 2 + 10; out = A;
          for (const h of H) { const back = h.p.map((v, k) => v - h.n[k] * 1), cy = (r, d, up) => R.makeCylinder(r, d + (up ? 1 : 0), up ? back : h.p, h.n); let t = cy(s.args.d / 2, s.args.thru ? far : s.args.depth, true); if (s.args.cbore) t = t.fuse(cy(s.args.cbore[0] / 2, s.args.cbore[1], true)); else if (s.args.csk) { const r = s.args.csk / 2; for (let i = 0; i < 6; i++) { const f = i / 6; t = t.fuse(R.makeCylinder(Math.max(s.args.d / 2, r * (1 - f)), r / 6 + (i ? 0 : 1), h.p.map((v, k) => v + h.n[k] * (r * f - (i ? 0 : 1))), h.n)); } } out = out.cut(t); }
        }
        else if (s.op === "mirror") { const k = "xyz".indexOf(s.axis), p0 = [0, 0, 0]; p0[k] = s.at; out = A.fuse(A.clone().mirror(["YZ", "XZ", "XY"][k], p0)); }
        else if (s.op === "row") { if (s.by.filter((v) => Math.abs(v) > 1e-9).length !== 1) { err("row goes along x, y or z only - use copy for a slanting one"); continue; } out = A; for (let i = 1; i < s.n; i++) out = out.fuse(A.clone().translate(s.by[0] * i, s.by[1] * i, s.by[2] * i)); }
        else if (s.op === "ring") { out = A; const full = Math.abs(s.angle) >= 359.99, st = s.angle / (full ? s.n : s.n - 1); for (let i = 1; i < s.n; i++) out = out.fuse(A.clone().rotate(st * i, [s.about[0], s.about[1], 0], [0, 0, 1])); }
        if (out) { put(s.a, out); done.push(s.line); }
      } catch (e) { err(typeof e === "number" || !(e && e.message) ? "OpenCascade could not do it" : String(e.message)); }
    } return pr;
  };
  if (x.here) { go(x.here, false); errors.length = 0; done.length = 0; known = [...S.keys()]; } const pr = go(script, true); if (x.mesh) return { done, errors, names: [...S.keys()], meshes: [...S].map(([name, q]) => { try { return { name, tris: trisOf(q, x.mesh.tolerance, x.mesh.angle) }; } catch (e) { errors.push({ line: 0, why: name + " could not be drawn" }); return { name, tris: [] }; } }).filter((i) => i.tris.length) };   // 3.606.0: only the triangles, as fine as asked (for add-ons)
  const items = [...S].map(([name, s]) => { try { return { name, tris: trisOf(s) }; } catch (e) { errors.push({ line: 0, why: name + " could not be drawn" }); return { name, tris: [] }; } }).filter((i) => i.tris.length);
  let report; try { report = L.check(items, { expects: pr.expects, asked: x.asked || [], groups: pr.groups, known: new Set(known) }); } catch (e) { report = { facts: [], faults: [{ kind: "open", say: "the checks could not be made: " + (e && e.message) }], notes: [] }; }
  const v = {}; S.forEach((s, n) => { v[n] = vol(s); }); return { done, errors, names: [...S.keys()], known, volumes: v, report };
}
module.exports = { ready, run, free };
