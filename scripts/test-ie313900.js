#!/usr/bin/env node
/* bitGen Studio 3.139.0 - PICK A FACE / EDGE / VERTEX of a body and extrude it (body3d pushface / edgeface / vertline,
 * body3docc's prism + the picked face found again, pcbodyshape's Pick ▾ / picking / ⬆ Extrude, the view cube top right).
 * Tim: "move view cube to top right to keep it consistent, allow user to select edge or face or vertex on a body and extrude
 * that face or edge (will create a new face) or vertex (will create a new edge)". OpenCascade runs in scripts/test-ie313900-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../static/body3d.js");
const src = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const sq = [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }];
const sk = () => ({ shapeProfiles: [{ outer: sq, holes: [] }] });
const plan = (more, params) => B.plan({ params: params || [], features: [{ type: "extrude", sketch: "s", dist: "40", mode: "new" }].concat(more) }, sk);

check("body3d knows pushface / edgeface / vertline", ["pushface", "edgeface", "vertline"].every((t) => B.FEATURES.includes(t)));
const nf = B.normFeature({ type: "edgeface", ref: { p: [1, 2, 3] } }), nv = B.normFeature({ type: "vertline", dir: "bogus" });
check("normFeature: distance 20, direction 'out' (vo kept), a ref point - a bad direction = out", nf.dist === "20" && nf.dir === "out" && JSON.stringify(nf.ref.p) === "[1,2,3]" && nv.dir === "out" && JSON.stringify(nv.ref.p) === "[0,0,0]", { nf, nv });
check("dirVec: out = vo made a unit vector, ±X / ±Y / ±Z the axes", JSON.stringify(B.dirVec({ dir: "out", vo: [0, 3, 4] })) === "[0,0.6,0.8]" && JSON.stringify(B.dirVec({ dir: "-y" })) === "[0,-1,0]" && JSON.stringify(B.dirVec({ dir: "z", vo: [1, 0, 0] })) === "[0,0,1]");
const p1 = plan([{ type: "pushface", ref: { p: [50, 30, 40], n: [0, 0, 1] }, dist: "h / 2" }, { type: "edgeface", ref: { p: [50, 0, 40] }, dir: "-y", dist: "15" }, { type: "vertline", ref: { p: [100, 60, 40] }, vo: [1, 1, 1], dist: "10" }], [{ name: "h", expr: "20" }]);
check("plan: the ops in order with their numbers worked out (a parameter too), the face's ref kept, the edge / vertex direction as a vector",
  p1.errors.length === 0 && p1.job.ops.map((o) => o.op).join() === "extrude,pushface,edgeface,vertline" && p1.job.ops[1].dist === 10 && p1.job.ops[1].ref.n[2] === 1 && p1.job.ops[1].v === null
  && JSON.stringify(p1.job.ops[2].v) === "[0,-1,0]" && Math.abs(p1.job.ops[3].v[0] - 1 / Math.sqrt(3)) < 1e-9, p1);
const p2 = plan([{ id: "z", type: "pushface", ref: { p: [0, 0, 0] }, dist: "0" }]), p3 = B.plan({ params: [], features: [{ id: "w", type: "vertline", ref: { p: [0, 0, 0] }, dist: "5" }] }, sk);
check("plan: a distance of 0 = an error on that feature; one with no body before it = 'make a body first'", p2.errors.length === 1 && /distance is 0/.test(p2.errors[0].msg) && p3.errors.length === 1 && /make a body first/.test(p3.errors[0].msg), { e2: p2.errors, e3: p3.errors });
const BD = src("static/body3d.js"), OCC = src("static/body3docc.js"), BS = src("ext/imageeditdock/pcbodyshape.js"), PB = src("ext/imageeditdock/pcbody.js");
check("a Blender engine hands them to OpenCascade", /\["combine", "loft", "sweep", (?:"sweep3", )?"pushface", "edgeface", "vertline"(, "vmove", "offsetface")?(, "pattern", "mirror")?(, "wrap")?(, "hole")?(, "dimface")?\]\.includes\(o\.op\)\)\) e = "occ"/.test(BD));
check("body3docc: one prism for all three (a face -> a solid, an edge -> a face, a vertex -> an edge - BRepPrimAPI_MakePrism)", /new oc\.BRepPrimAPI_MakePrism\(shape\.wrapped, V\.wrapped, false, true\)/.test(OCC) && /extras\.push\(prism\(R, src, op\.v\.map/.test(OCC));
check("body3docc: the picked face found again - the nearest of the faces facing the same way (so it follows an earlier feature); pushed out = fused, in = cut",
  /function pickedFace\(R, body, ref\)/.test(OCC) && /> 0\.995 && d < bd/.test(OCC) && /body = op\.dist > 0 \? body\.fuse\(s\) : body\.cut\(s\);/.test(OCC));
check("body3docc: the new faces / edges join the solid in a compound at the end (later features work on the solid); the volume is the solid's",
  /body = R\.makeCompound\(\[body\]\.concat\(extras\)\)/.test(OCC) && /solidVol = R\.measureVolume\(body\)/.test(OCC));
check("body3docc: the mesh keeps faceGroups / edgeGroups (picking on the canvas)", /faceGroups: \(m\.faceGroups \|\| \[\]\)\.map/.test(OCC) && /edgeGroups: \(e\.edgeGroups \|\| \[\]\)\.map/.test(OCC));
check("the 3D bar: Pick ▾ Body / Face / Edge / Vertex / any (kept), a capture press picks (front-most, vertex > edge > face), ⬆ Extrude face / edge / vertex adds the feature and picks it",
  /\["body", "Body"\], \["face", "Face"\], \["edge", "Edge"\], \["vertex", "Vertex"\], \["any", "Face \/ edge \/ vertex"\]/.test(BS) && /store\.set\("bar3d\.pick", v\)/.test(BS) && /const (hit = pickAt\(L, E\.pos\(e\)\)|q = E\.pos\(e\), hit = pickAt\(L, q\))/.test(BS)
  && /if \(vert && \(md === "vertex" \|\| md === "any"\)\)/.test(BS) && /btn\("⬆ Extrude " \+ what/.test(BS) && /U3\.feat\[L\.id \+ "\/" \+ b2\.id\] = f\.id;[\s\S]{0,400}U3\.pick = null;/.test(BS));
check("the arrow drags their distance too ('Distance' / 'Length'), and only by its outer part (the face under its foot stays clickable)", /word: (two \? "Other side" : )?(ofs \? "Depth" : )?(dim \? "Distance" : )?one\.type === "extrude" \? "Depth" : one\.type === "pushface" \? "Distance" : (one\.type === "plane" \? "Offset" : )?"Length"/.test(BS) && /return k > 0\.3 && Math\.hypot/.test(BS));
check("the 3D Bodies tab names them (⬆ the face pulled out / pushed in, ▱ a new face from an edge, ╱ a new edge from a vertex)", /the face \$\{String\(f\.dist\)\.trim\(\)\.startsWith\("-"\) \? "pushed in" : "pulled out"\}/.test(PB) && /a new face from an edge/.test(PB) && /a new edge from a vertex/.test(PB));
check("the view cube is top RIGHT again", /const cl = r\.right - kr\.left - CUBE - 14/.test(PB));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
