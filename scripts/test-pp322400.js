#!/usr/bin/env node
/* bitGen Studio — 3.224.0: ⤓ .OBJ WITH QUADS (Tim: "quads on export - yes"; claude/PROPOSAL-WELD.md) - ext/pushpulldock/ppquads.js:
 * the corners welded, neighbouring triangles joined into convex quads (the same drawn face; a solid's bent < 12°; never across a
 * real edge, never wound the other way, never two colours). On OpenCascade's own meshes: a box = 6 quads / 8 vertices, a box with a
 * boss on top = 14 quads and no triangle (its holed top = 4 quads round the boss), a cylinder's side = a ring of quads. The .obj /
 * .mtl text; collect (hidden faces left out, solids / architecture grouped); the wiring (ext.json, ⤓ Export ▸ both places). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const Q = require(path.join(ROOT, "ext/pushpulldock/ppquads.js")), S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const T = (a, b, c, o) => Object.assign({ p: [a, b, c], f: 1, g: null, kind: null, col: "#ff0000" }, o || {});

(async () => {
  // a 1 × 1 square drawn as one face (two triangles on its diagonal)
  let r = Q.quadify([T([0, 0, 0], [1, 0, 0], [1, 1, 0]), T([0, 0, 0], [1, 1, 0], [0, 1, 0])]);
  check("a drawn rectangle (2 triangles of one face) = ONE quad, 4 welded corners, wound as the face (counter-clockwise)", r.quads === 1 && r.tris === 0 && r.V.length === 4 && (() => { const P = r.F[0].v.map((i) => r.V[i]); let a = 0; for (let k = 0; k < 4; k++) { const p = P[k], q = P[(k + 1) % 4]; a += p[0] * q[1] - q[0] * p[1]; } return a > 0; })(), r);
  r = Q.quadify([T([0, 0, 0], [1, 0, 0], [1, 1, 0], { f: 1 }), T([0, 0, 0], [1, 1, 0], [0, 1, 0], { f: 2 })]);
  check("two triangles of two DIFFERENT drawn faces (a drawn line between them) stay triangles", r.quads === 0 && r.tris === 2 && r.V.length === 4);
  r = Q.quadify([T([0, 0, 0], [1, 0, 0], [1, 1, 0]), T([0, 0, 0], [1, 1, 0], [0, 1, 0], { col: "#0000ff" })]);
  check("two colours are not joined", r.quads === 0);
  r = Q.quadify([T([0, 0, 0], [1, 0, 0], [1, 1, 0]), T([0, 0, 0], [0, 1, 0], [1, 1, 0])]);
  check("wound the other way round (a flipped triangle) - not joined", r.quads === 0 && r.tris === 2);
  const fold = (deg) => { const a = deg * Math.PI / 180; return Q.quadify([T([0, 0, 0], [1, 0, 0], [0, 1, 0], { f: null, g: "s1", kind: "solid" }), T([1, 0, 0], [1 + Math.cos(a), 1, Math.sin(a)], [0, 1, 0], { f: null, g: "s1", kind: "solid" })]); };
  check("a solid's two triangles bent 8° = one quad (a curved surface); bent 45° = two triangles (a real edge is never folded)", fold(8).quads === 1 && fold(45).quads === 0, [fold(8).quads, fold(45).quads]);
  r = Q.quadify([T([0, 0, 0], [2, 0, 0], [1, 0.05, 0]), T([0, 0, 0], [1, 0.05, 0], [-1, 0.06, 0])]);
  check("a quad that would not be convex (a corner past 170°) stays two triangles", r.quads === 0);
  // a square with a square hole, triangulated by hand (8 triangles round the hole) = 4 quads
  const o = [[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0]], h = [[1, 1, 0], [3, 1, 0], [3, 3, 0], [1, 3, 0]], ring = [];
  for (let k = 0; k < 4; k++) { const a = o[k], b = o[(k + 1) % 4], c = h[(k + 1) % 4], d = h[k]; ring.push(T(a, b, c), T(a, c, d)); }
  r = Q.quadify(ring);
  check("a face with a square hole (8 triangles round it) = 4 quads (the frame), 8 corners", r.quads === 4 && r.tris === 0 && r.V.length === 8, r);
  const out = Q.objQuads(r, "frame test");
  const fl = out.obj.split("\n").filter((l) => /^f /.test(l)), vl = out.obj.split("\n").filter((l) => /^v /.test(l));
  check(".obj: 8 v (Y up: v x z -y), 4 'f a b c d' lines (1-based), a material per colour, the .mtl's Kd", vl.length === 8 && fl.length === 4 && fl.every((l) => l.split(" ").length === 5) && /usemtl pp_ff0000/.test(out.obj) && /mtllib frame_test\.mtl/.test(out.obj) && /newmtl pp_ff0000\nKd 1\.0000 0\.0000 0\.0000/.test(out.mtl) && vl[1] === "v 4 0 0", { vl: vl.slice(0, 3), fl });
  // collect: hidden left out, a solid's faces grouped, architecture flat
  const M = { v: [], f: [{ id: 1, loops: [[]], mat: "#00ff00" }, { id: 2, loops: [[]], grp: 9 }, { id: 3, loops: [[]], grp: 7 }, { id: 4, loops: [[]], hid: true }], g: [{ id: 9 }, { id: 7, hidden: true }], solids: [{ id: 5, gid: 9 }] };
  const tri = () => [[[0, 0, 0], [1, 0, 0], [0, 1, 0]]];
  const C = Q.collect(M, tri, [{ color: "#123456", pos: [0, 0, 0, 1, 0, 0, 0, 1, 0], idx: [0, 1, 2] }]);
  check("collect: a hidden face / a hidden group's face left out; a solid's face = group + 'solid'; a drawn face its own; architecture = a flat group",
    C.length === 3 && C[0].f === 1 && C[0].g === null && C[0].col === "#00ff00" && C[1].g === "s9" && C[1].kind === "solid" && C[2].g === "a0" && C[2].kind === "flat" && C[2].col === "#123456", C);

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const trisOf = (m) => { const o2 = []; for (let i = 0; i < m.triangles.length; i += 3) o2.push({ p: [0, 1, 2].map((j) => { const k = m.triangles[i + j]; return [m.vertices[3 * k], m.vertices[3 * k + 1], m.vertices[3 * k + 2]]; }), f: null, g: "s", kind: "solid", col: "#aaaaaa" }); return o2; };
    const build = (spec, feats) => { const f0 = B3.normFeature(Object.assign({ id: "f0", name: "X" }, spec.feat)); const pl = B3.plan(B3.newBody({ features: [f0].concat(feats || []) }), (id) => spec.sk[id] || null); return O.meshOf(O.buildWith(R, pl.job).body, 0.05, 0.1); };
    const box = build(PR.specOf("box", { w: 100, d: 60, h: 20 }, [0, 0, 0]));
    r = Q.quadify(trisOf(box), 1e-6);
    check("a 🧊 box (OpenCascade's 12 triangles) = 6 quads, 8 vertices", r.quads === 6 && r.tris === 0 && r.V.length === 8, { quads: r.quads, tris: r.tris, v: r.V.length });
    const A = PR.specOf("box", { w: 100, d: 60, h: 20 }, [0, 0, 0]), fr = S.frameOf([0, 0, 1], [0.01, 0.005, 0.02]);
    const sk = { k1: { shapeProfiles: [{ outer: S.loopSegs([[0, 0], [20, 0], [20, 10], [0, 10]]), holes: [], area: 200 }] } };
    const inner = B3.normFeature({ id: "e1", type: "extrude", sketch: "k1", profiles: "all", dist: "5", dir: "one", dist2: "1", z: "0", mode: "new" });
    const cf = B3.normFeature({ id: "c1", type: "combine", mode: "join", tool: { params: [], features: [inner], snap: sk }, steps: S.stepsOf(fr, A.fr) });
    r = Q.quadify(trisOf(build(A, [cf])), 1e-6);
    check("a box with a boss on its top (3.222's welded boss) = 14 quads, no triangle, 16 vertices (the top with its hole = 4 quads)", r.quads === 14 && r.tris === 0 && r.V.length === 16, { quads: r.quads, tris: r.tris, v: r.V.length });
    const cyl = build(PR.specOf("cylinder", { d: 40, h: 30 }, [0, 0, 0])), ct = trisOf(cyl);
    r = Q.quadify(ct, 1e-6);
    const side = (() => { let n = 0; r.F.forEach((f) => { if (f.v.length === 4) { const z = f.v.map((i) => r.V[i][2]); if (Math.max(...z) - Math.min(...z) > 1) n++; } }); return n; })();
    const segs = (() => { const zs = r.V.filter((p) => Math.abs(p[2] - Math.max(...r.V.map((q) => q[2]))) < 1e-6).length; return zs; })();
    check("a cylinder: its whole side = a ring of quads (one per segment); the round caps stay triangle fans", segs > 10 && side === segs && r.tris > 0, { side, segs, quads: r.quads, tris: r.tris });
  } else console.log("SKIP: the vendored OpenCascade is not here - the solid meshes");

  const DK = src("ext/pushpulldock/ppdock.js"), EJ = JSON.parse(src("ext/pushpulldock/ext.json")).scripts;
  check("ext.json: ppquads.js right after ppweld.js; test-arch620 lists it", EJ.indexOf("ppquads.js") === EJ.indexOf("ppweld.js") + 1 && /\|quads\|/.test(src("scripts/test-arch620.js")));
  check("⤓ Export: '.obj with quads' into the project's 3D models (toProject objq: <model>_quads.obj + .mtl) and to this computer (two downloads, the counts said)",
    /\.obj with quads \(welded - for subdividing in Blender \/ Unreal\)", run: \(\) => guard\("Export", \(\) => toProject\("objq"\)/.test(DK) && /ext === "objq"/.test(DK) && /\.obj with quads \(\+ \.mtl - welded, for subdividing\)/.test(DK) && /Q\.quadify\(Q\.collect\(S\.M, \(F\) => S\.V\.tri\(F\), \(S\.A \? S\.A\.exportMeshes\(\) : \[\]\)\.concat\(aeroOut\(\)\)\)\)/.test(DK) /* 3.544.0: + the aircraft */);
  check("the B-rep / ⧉ Plain untouched (ppquads only reads the model)", !/M\.f\s*=|\.push\(\{ id: M\.n/.test(src("ext/pushpulldock/ppquads.js")));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
