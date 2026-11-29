#!/usr/bin/env node
// bitGen Studio 3.24.0 - a Daz ANIMAL built like Daz Horse 3 (Tim: "daz horse 3 shows in the library, it adds in the explorer
// but doesn't show in the viewport of sketcher"). OUR OWN made-up four-legged figure in Animals/ (no Daz content): its skin in
// TriAx local_weights only (no node_weights - before, every vertex went onto one bone), a broken shape dial (a delta that is
// not a number - before, the whole body vanished in the view), the build's size / skin report (lib/dazLib.js sanity,
// lib/dazSkin.js) and the view's check (ext/pushpulldock/ppdazscene.js seenCheck).
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let P = 0, F = 0;
const check = (n, ok, got) => { if (ok) { P++; console.log("PASS:", n); } else { F++; console.log("FAIL:", n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const pt = (x, y, z) => [{ id: "x", value: x }, { id: "y", value: y }, { id: "z", value: z }];
const SK = require(path.join(ROOT, "lib", "dazSkin.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const D = require(path.join(ROOT, "lib", "dazLib.js"));

/* ---- an animal: a box body (front half on "chest", back half on "hip") 200 cm long, 150 cm tall */
function makeAnimal(dir) {
  const w = (rel, obj) => { const f = path.join(dir, ...rel.split("/")); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(obj)); return f; };
  const v = [], p = [];
  const nx = 10, ny = 6;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push([0, 90 + 60 * j / ny, -100 + 200 * i / nx]);           // a side wall along Z (Daz: Z forward)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; p.push([0, 0, a, a + 1, a + nx + 2, a + nx + 1]); }
  const uv = v.map((q) => [(q[2] + 100) / 200, (q[1] - 90) / 60]);
  const back = v.map((q, i) => [i, q[2] < 0 ? 1 : 0]).filter((x) => x[1]), front = v.map((q, i) => [i, q[2] >= 0 ? 1 : 0]).filter((x) => x[1]);
  w("data/Test Co/Pony 3/Pony 3.dsf", {
    asset_info: { id: "/data/Test%20Co/Pony%203/Pony%203.dsf", type: "figure" },
    geometry_library: [{ id: "Pony3-geo", vertices: { values: v }, polygon_material_groups: { values: ["Body"] }, polylist: { values: p }, default_uv_set: "#uv" }],
    uv_set_library: [{ id: "uv", uvs: { values: uv } }],
    node_library: [{ id: "Pony3", name: "Pony3", type: "figure", center_point: pt(0, 0, 0) }, { id: "hip", name: "hip", type: "bone", parent: "#Pony3", center_point: pt(0, 110, -40), rotation_order: "YZX" },
      { id: "chest", name: "chest", type: "bone", parent: "#hip", center_point: pt(0, 120, 40), rotation_order: "YZX" }],
    // TriAx: local x / y / z maps, no node_weights (Genesis 3 / 8 and the animals made the same way)
    modifier_library: [{ id: "SkinBinding", skin: { node: "#Pony3", geometry: "#Pony3-geo", vertex_count: v.length, joints: [
      { id: "hip", node: "#hip", local_weights: { x: { values: back }, y: { values: back.map(([i, q]) => [i, q * 0.8]) }, z: { values: back } }, scale_weights: { values: back } },
      { id: "chest", node: "#chest", local_weights: { x: { values: front }, y: { values: front }, z: { values: front } } }] } }],
  });
  w("data/Test Co/Pony 3/Morphs/Broken.dsf", { modifier_library: [{ id: "Broken", channel: { label: "Broken", min: 0, max: 1, value: 0 }, morph: { deltas: { values: [[3, "oops", 0, 0], [4, 1, 1, 1]] } } }] });
  w("Animals/Pony 3/Pony 3.duf", { asset_info: { type: "figure" }, scene: { nodes: [{ id: "Pony3", url: "/data/Test%20Co/Pony%203/Pony%203.dsf#Pony3", geometries: [{ url: "/data/Test%20Co/Pony%203/Pony%203.dsf#Pony3-geo" }] }],
    modifiers: [{ url: "/data/Test%20Co/Pony%203/Morphs/Broken.dsf#Broken", channel: { current_value: 1 } }] } });
  return dir;
}
/** the GLB's JSON + an accessor's numbers */
function glbRead(buf) {
  const jl = buf.readUInt32LE(12), J = JSON.parse(buf.slice(20, 20 + jl).toString("utf8")), bin = buf.slice(20 + jl + 8);
  const acc = (i) => {
    const a = J.accessors[i], bv = J.bufferViews[a.bufferView], n = a.count * ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 })[a.type];
    const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    return new T(bin.buffer.slice(bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0) + n * T.BYTES_PER_ELEMENT));
  };
  return { J, acc };
}

module.exports = { makeAnimal };
if (require.main === module) (async () => {
  /* ---- the weight maps */
  check("node_weights: read as they are", JSON.stringify(SK.weightsOf({ node_weights: { values: [[0, 1], [3, 0.5]] } })) === "[[0,1],[3,0.5]]");
  check("local_weights (TriAx) only: each vertex's strongest of x / y / z",
    JSON.stringify(SK.weightsOf({ local_weights: { x: { values: [[0, 0.2], [1, 0.9]] }, y: { values: [[0, 0.7]] }, z: { values: [[2, 0.4]] } } })) === "[[0,0.7],[1,0.9],[2,0.4]]");
  check("scale_weights when nothing else; junk entries left out", JSON.stringify(SK.weightsOf({ scale_weights: { values: [[5, 1], ["x", 2], [6]] } })) === "[[5,1]]");
  check("kindOf: node / local / scale / none", SK.kindOf({ joints: [{ node_weights: { values: [[0, 1]] } }] }) === "node" && SK.kindOf({ joints: [{ local_weights: { y: { values: [[0, 1]] } } }] }) === "local"
    && SK.kindOf({ joints: [{ scale_weights: { values: [[0, 1]] } }] }) === "scale" && SK.kindOf({}) === "none");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dazhorse_")), lib = makeAnimal(path.join(tmp, "Content"));
  const realCfg = core.getConfig, cfg = { daz_library: { roots: [lib] } };
  core.getConfig = () => cfg;
  try {
    const sc = D.scan({});
    check("the animal's load file is found under Animals/ as a figure (3.11.1)", sc.items.some((x) => x.name === "Pony 3" && x.kind === "figure"), sc.items);
    const r = await D.build({ root: lib, rel: "Animals/Pony 3/Pony 3.duf", muscles: false });
    check("build: the skin kind is reported (TriAx local weights)", r.info.skin === "local", r.info.skin);
    check("build: the body's size in metres (2 m long, 0.6 m tall) and its triangles", r.info.mesh && Math.abs(r.info.mesh.size[2] - 2) < 0.01 && Math.abs(r.info.mesh.size[1] - 0.6) < 0.01 && r.info.mesh.triangles === 120, r.info.mesh);
    check("build: a broken dial's not-a-number vertex is put back (and said)", r.info.warnings.some((x) => /not numbers/.test(x)), r.info.warnings);
    const { J, acc } = glbRead(r.glb);
    const prim = J.meshes[0].primitives[0].attributes, pos = acc(prim.POSITION), jn = acc(prim.JOINTS_0), wt = acc(prim.WEIGHTS_0);
    check("the .glb: every position is a number", Array.from(pos).every(Number.isFinite));
    const bones = J.skins[0].joints.map((k) => J.nodes[k].name), used = new Set();
    for (let i = 0; i < jn.length; i += 4) if (wt[i] > 0.5) used.add(bones[jn[i]]);
    check("the .glb: the TriAx weights are used - the back half on hip, the front half on chest (before: all on the figure root)", used.has("hip") && used.has("chest") && !used.has("Pony3"), [...used]);
    // the view's check (pure parts - the page runs it on the three.js meshes)
    const DS = require(path.join(ROOT, "ext", "pushpulldock", "ppdazscene.js"));
    check("ppdazscene loads in Node (pure parts) - the view check lives with put()", typeof DS.placeOf === "function" && /seenCheck\(r, !old\)/.test(fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", "ppdazscene.js"), "utf8")));
    // sanity() on its own: no polygons / tiny / huge
    const one = (shaped, tris) => D.sanity([{ name: "X" }], [{ base: Float32Array.from(shaped), shaped: Float32Array.from(shaped), byMat: new Map([[0, tris]]) }]);
    check("sanity: no polygons -> said", /no polygons/.test(one([0, 0, 0], []).warnings.join()));
    check("sanity: 5 mm across -> too small; 500 m -> units wrong", /too small/.test(one([0, 0, 0, 0.005, 0, 0, 0, 0.005, 0], [0, 1, 2]).warnings.join()) && /units look wrong/.test(one([0, 0, 0, 500, 0, 0, 0, 1, 0], [0, 1, 2]).warnings.join()));
  } catch (e) { F++; console.log("FAIL:", e.stack || e); }
  core.getConfig = realCfg;
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\n${P} passed, ${F} failed`);
  process.exit(F ? 1 : 0);
})();
