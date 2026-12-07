#!/usr/bin/env node
/* bitGen Studio 3.236.0 - Forma idea 6, Unreal export extras: UCX_ convex collision hulls in the Sketcher's .glb (ppglb hull /
 * hullSets / glb o.hulls) and → Unreal with Unreal's own convex collision + LODs (lib/ueImport.js importArgs, the bridge 1.8.0
 * _mesh_extras); the Sketcher's .glb now reaches Unreal as a .glb (it was read as OBJ text and rewritten - a broken file). */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const root = path.join(__dirname, ".."), O = require(path.join(root, "ext/pushpulldock/ppglb.js")), U = require(path.join(root, "lib/ueImport.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const vol = (H) => { let v = 0; for (const f of H.f) { const [a, b, c] = f.map((i) => H.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; };
const cube = []; for (const x of [0, 2]) for (const y of [0, 2]) for (const z of [0, 2]) cube.push([x, y, z]); cube.push([1, 1, 1], [1, 1, 2], [0.3, 0.2, 0]);
const H = O.hull(cube);
check("hull: a 2 m cube's corners + points inside / on its faces = 8 corners, 12 triangles, 8 m³ (outward: + volume), Euler 2", H.v.length === 8 && H.f.length === 12 && Math.abs(vol(H) - 8) < 1e-9 && H.v.length - H.f.length * 1.5 + H.f.length === 2);
const S = []; for (let i = 0; i < 3000; i++) { const u = 1 - (2 * i + 1) / 3000, t = i * 2.39996; S.push([Math.sqrt(1 - u * u) * Math.cos(t), Math.sqrt(1 - u * u) * Math.sin(t), u]); }
const HS = O.hull(S);
check("hull: 3000 points on a unit sphere - every point on it, the volume within 1 % of 4/3 π", HS.v.length === 3000 && Math.abs(vol(HS) / (4 / 3 * Math.PI) - 1) < 0.01, { n: HS.v.length, v: vol(HS) });
check("hull: flat points (all on one plane) or fewer than 4 = null", O.hull([[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0.5, 0.2, 0]]) === null && O.hull([[0, 0, 0], [1, 0, 0], [0, 1, 0]]) === null);
const big = []; for (let i = 0; i < 20000; i++) { const u = 1 - (2 * i + 1) / 20000, t = i * 2.39996, r = 1 + 0.001 * Math.sin(i); big.push([r * Math.sqrt(1 - u * u) * Math.cos(t), r * Math.sqrt(1 - u * u) * Math.sin(t), r * u]); }
const t0 = Date.now(), HB = O.hull(big), ms = Date.now() - t0;
check("hull: a big mesh (20 000 points) is cut down to its extreme points first - quick, still the shape (volume within 3 %)", HB && HB.v.length <= 1500 && ms < 8000 && Math.abs(vol(HB) / (4 / 3 * Math.PI) - 1) < 0.03, { n: HB && HB.v.length, ms, v: HB && vol(HB) });
// hullSets on a model: two solids (groups) + loose faces
const M = { v: [], f: [], g: [{ id: 1 }, { id: 2, hidden: true }, { id: 3 }], solids: [{ id: 10, gid: 1, name: "Base" }, { id: 11, gid: 3, name: "Top" }] };
const box = (gid, o) => { const b = M.v.length; for (const p of cube.slice(0, 8)) M.v.push([p[0] + o, p[1], p[2]]); M.f.push({ id: M.f.length, grp: gid, loops: [[b, b + 1, b + 3, b + 2]] }, { id: M.f.length + 1, grp: gid, loops: [[b + 4, b + 5, b + 7, b + 6]] }); };
box(1, 0); box(2, 10); box(3, 20);
const sets = O.hullSets(M);
check("hullSets: one point set per solid (named), a hidden group left out", sets.length === 2 && sets[0].name === "Base" && sets[1].name === "Top" && sets[0].pts.length === 8);
// the glb with hulls: UCX_<model>_NN meshes + nodes in the scene
const parse = (u) => { const dv = new DataView(u.buffer, u.byteOffset), jl = dv.getUint32(12, true); return { json: JSON.parse(new TextDecoder().decode(u.slice(20, 20 + jl))), len: dv.getUint32(8, true), binLen: dv.getUint32(20 + jl, true) }; };
const list = [{ color: "#ff0000", pos: [0, 0, 0, 1, 0, 0, 0, 1, 0], nrm: [0, 0, 1, 0, 0, 1, 0, 0, 1], idx: [0, 1, 2] }];
const g0 = parse(O.glb(list, "Chair", null)), g1 = parse(O.glb(list, "Chair", null, { hulls: sets }));
const ucx = g1.json.nodes.filter((n) => /^UCX_Chair_\d\d$/.test(n.name));
check("glb without hulls as before; with hulls: UCX_Chair_00 / _01 meshes + nodes in the scene (the name Unreal reads as collision), no material, the buffer grown",
  g0.json.meshes.length === 1 && g1.json.meshes.length === 3 && ucx.length === 2 && ucx[0].name === "UCX_Chair_00" && g1.json.scenes[0].nodes.length === 3 && g1.json.meshes[1].primitives[0].material === undefined && g1.json.buffers[0].byteLength === g1.binLen && g1.binLen > g0.binLen && g1.len % 4 === 0, { nodes: g1.json.nodes.map((n) => n.name) });
const acc = g1.json.accessors[g1.json.meshes[1].primitives[0].attributes.POSITION];
check("a hull's points are Y up like the model (the 2 m box's Z = glTF Y up to 2)", acc.count === 8 && Math.abs(acc.max[1] - 2) < 1e-6 && Math.abs(acc.min[2] + 2) < 1e-6, acc);
// → Unreal: a .glb is copied as it is, the extras passed
check("importArgs: convex / box / none and 1 - 5 LODs kept, anything else dropped", JSON.stringify(U.importArgs({ collision: "convex", lods: 3 })) === '{"collision":"convex","lods":3}' && JSON.stringify(U.importArgs({ collision: "x", lods: 0 })) === "{}" && U.importArgs({ lods: 9 }).lods === 5);
(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ue3236-")), src = path.join(tmp, "pp_chair.glb"), bytes = O.glb(list, "Chair", null);
  fs.writeFileSync(src, bytes);
  let got = null;
  const r = await U.send("pp_chair.glb", { modelPath: () => src, dir: path.join(tmp, "out"), call: async (cmd, a) => { got = { cmd, a }; return { assets: ["/Game/bitGen/Sketcher/pp_chair"], collision: "convex", lods: 3 }; } }, { collision: "convex", lods: 3 });
  const out = fs.readFileSync(r.file);
  check("→ Unreal: the Sketcher's .glb reaches the bridge AS A .glb (byte for byte - it was rewritten as OBJ text), with collision convex + 3 LODs, into /Game/bitGen/Sketcher",
    /\.glb$/.test(r.file) && Buffer.compare(out, Buffer.from(bytes)) === 0 && got.cmd === "import_mesh" && got.a.collision === "convex" && got.a.lods === 3 && got.a.folder === "Sketcher" && r.collision === "convex" && r.lods === 3, { got, file: r.file });
  const PY = fs.readFileSync(path.join(root, "ue/bitGenBridge/Content/Python/bitgen_bridge.py"), "utf8"), UP = JSON.parse(fs.readFileSync(path.join(root, "ue/bitGenBridge/bitGenBridge.uplugin"), "utf8"));
  check("the bridge 1.8.0: import_mesh runs _mesh_extras on the imported Static Mesh - set_lods (each LOD half the triangles), set_convex_decomposition_collisions / a box, UE5's subsystem else UE4's library",
    /VERSION = "1\.8\.0"/.test(PY) && UP.VersionName === "1.8.0" && UP.Version === 9 && /def _mesh_extras\(mesh, a\)/.test(PY) && /lib\.set_lods\(mesh, opts\)/.test(PY) && /set_convex_decomposition_collisions\(mesh/.test(PY) && /StaticMeshEditorSubsystem/.test(PY) && /EditorStaticMeshLibrary/.test(PY) && /out\.update\(_mesh_extras\(asset, a\)\)/.test(PY));
  const dk = fs.readFileSync(path.join(root, "ext/pushpulldock/ppdock.js"), "utf8"), rt = fs.readFileSync(path.join(root, "routes/unreal.js"), "utf8");
  check("the Sketcher: ⤓ Export ▸ .glb for game engines (UCX_ hulls) and → Unreal with collision convex + 3 LODs; the route passes them on",
    /toProject\("glb", \{ ucx: true \}\)/.test(dk) && /collision: "convex", lods: 3/.test(dk) && /hulls: O\(\)\.hullSets\(M\)/.test(dk) && /send\(\(req\.body \|\| \{\}\)\.model, null, req\.body \|\| \{\}\)/.test(rt));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
