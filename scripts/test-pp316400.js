#!/usr/bin/env node
/* bitGen Studio 3.164.0 - ✂ THE SECTION SLIDER (ext/pushpulldock/ppsection.js), the pure part + the wiring: a model's extent
 * along a direction, its levels (flat faces square to it), snapping, ↑ / ↓ steps, the cutting planes of a one-way or a box
 * section (an end at the model's end cuts nothing), where a plane cuts triangles (the outline), the face sets that close up
 * (filled cut faces); ppview's clip planes / kept() / hooks / stencil, ppdock leaving [data-ownkeys] alone, the room made for
 * the panel. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const S = require("../ext/pushpulldock/ppsection.js");
const near = (a, b) => Math.abs(a - b) < 1e-9;

const pts = [[0, 0, 0], [1, 0, 0], [1, 0.5, 0], [0, 0.5, 0.3], [0.2, 0.1, 0.3]];
check("extentAlong: x 0 … 1, z 0 … 0.3, along (1,1,0)/√2; none for no points", JSON.stringify(S.extentAlong(pts, S.AXES.x)) === "[0,1]" && JSON.stringify(S.extentAlong(pts, S.AXES.z)) === "[0,0.3]" && near(S.extentAlong(pts, [Math.SQRT1_2, Math.SQRT1_2, 0])[1], 1.5 * Math.SQRT1_2) && S.extentAlong([], S.AXES.z) === null);
const faces = [{ n: [0, 0, 1], p: [0, 0, 0.3] }, { n: [0, 0, -1], p: [0, 0, 0] }, { n: [0, 0, 1], p: [5, 5, 0.02] }, { n: [0, 0, 1], p: [1, 1, 0.02000001] }, { n: [1, 0, 0], p: [1, 0, 0] }, { n: [0.6, 0, 0.8], p: [0, 0, 9] }];
check("levelsAlong Z: the flat faces square to Z (0, 0.02 - twice within 0.1 mm = once, 0.3) + the ends; a slanted face is not a level", JSON.stringify(S.levelsAlong(faces, S.AXES.z, [0, 0.3]).map((v) => +v.toFixed(5))) === "[0,0.02,0.3]");
check("levelsAlong X: the face at x 1 + the ends", JSON.stringify(S.levelsAlong(faces, S.AXES.x, [0, 1])) === "[0,1]");
check("snapTo: 0.021 within 0.005 of 0.02 = 0.02; 0.1 near nothing = 0.1; the nearest of two", S.snapTo(0.021, [0, 0.02, 0.3], 0.005) === 0.02 && S.snapTo(0.1, [0, 0.02, 0.3], 0.005) === 0.1 && S.snapTo(0.16, [0.15, 0.165], 0.02) === 0.165);
check("stepLevel: below 0.2 = 0.02, above 0.2 = 0.3, below 0 = 0 (the end), above 0.3 = 0.3", S.stepLevel(0.2, [0, 0.02, 0.3], -1) === 0.02 && S.stepLevel(0.2, [0, 0.02, 0.3], 1) === 0.3 && S.stepLevel(0, [0, 0.02, 0.3], -1) === 0 && S.stepLevel(0.3, [0, 0.02, 0.3], 1) === 0.3);

const one = S.planesFor([{ axis: "z", dir: [0, 0, 1], ext: [0, 0.3], lo: null, hi: 0.15 }]);
check("planesFor one way: hi 0.15 on Z = one plane n (0,0,-1), c 0.15 (keeps z ≤ 0.15)", one.length === 1 && one[0].n.join() === "0,0,-1" && one[0].c === 0.15 && one[0].side === "hi");
check("planesFor: ends at (or past) the model's ends cut nothing; lo 0.1 = n (0,0,1) c -0.1", S.planesFor([{ dir: [0, 0, 1], ext: [0, 0.3], lo: 0, hi: 0.3 }]).length === 0 && S.planesFor([{ dir: [0, 0, 1], ext: [0, 0.3], lo: -1, hi: 5 }]).length === 0
  && (() => { const q = S.planesFor([{ dir: [0, 0, 1], ext: [0, 0.3], lo: 0.1, hi: null }]); return q.length === 1 && q[0].n.join() === "0,0,1" && q[0].c === -0.1; })());
const box = S.planesFor(["x", "y", "z"].map((k, i) => ({ axis: k, dir: S.AXES[k], ext: [0, 1], lo: i === 0 ? 0.25 : null, hi: i === 0 ? 0.75 : i === 1 ? 0.3 : null })));
check("planesFor box: x 0.25 - 0.75 and y ≤ 0.3 = three planes, in order", box.map((q) => q.axis + q.side + q.c).join() === "xlo-0.25,xhi0.75,yhi0.3");
const kept = (q, p) => q.n[0] * p[0] + q.n[1] * p[1] + q.n[2] * p[2] + q.c >= 0;
check("a plane keeps its side: hi 0.15 keeps z 0.1, not z 0.2", kept(one[0], [0, 0, 0.1]) && !kept(one[0], [0, 0, 0.2]));

/* the outline: a unit cube's 12 triangles cut at z 0.5 = 8 segments (two per side) on z 0.5 */
const cube = []; const C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
[[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]].forEach((t) => t.forEach((i) => cube.push(...C[i])));
const segs = S.sliceTris(cube, [0, 0, -1], 0.5);
check("sliceTris: a unit cube cut at z 0.5 = 8 segments, all on z 0.5, round the square (length 4)", segs.length === 8 * 6 && segs.every((v, i) => i % 3 !== 2 || near(v, 0.5))
  && near((() => { let L = 0; for (let i = 0; i < segs.length; i += 6) L += Math.hypot(segs[i + 3] - segs[i], segs[i + 4] - segs[i + 1]); return L; })(), 4));
check("sliceTris: a plane missing the cube cuts nothing", S.sliceTris(cube, [0, 0, 1], -2).length === 0);
/* closed sets */
const ek = (a, b) => (a < b ? a + "_" + b : b + "_" + a);
const tet = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]].map((t, i) => ({ id: "t" + i, grp: 7, edges: [ek(t[0], t[1]), ek(t[1], t[2]), ek(t[2], t[0])] }));
const open = tet.slice(0, 3).map((f) => Object.assign({}, f, { id: "o" + f.id, grp: 8 }));
const loose = [{ id: "q", grp: null, edges: ["a_b", "b_c", "c_d", "a_d"] }];
check("closedSets: a closed tetrahedron (group 7) fills; the same with a face missing (group 8) and a lone face (no group) do not", JSON.stringify(S.closedSets(tet.concat(open, loose))) === JSON.stringify([["t0", "t1", "t2", "t3"]]));

/* wiring */
const VW = read("ext/pushpulldock/ppview.js"), DK = read("ext/pushpulldock/ppdock.js"), SE = read("ext/pushpulldock/ppsection.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json"));
check("ppview: a stencil buffer + local clipping; setClip / kept / hooks; the model and the selection clipped; a cut-away hit, edge or endpoint not picked",
  /stencil: true/.test(VW) && /R\.localClippingEnabled = true/.test(VW) && /function setClip\(planes\)/.test(VW) && /clipMats\(model\); V\.hooks\.forEach/.test(VW) && /clipMats\(over\);/.test(VW)
  && /if \(!kept\(\[h\.point\.x, h\.point\.y, h\.point\.z\]\)\) continue;/.test(VW) && /if \(s\[2\] > 1 \|\| !kept\(M\.v\[i\]\)\) return;/.test(VW) && /setClip, kept, model3: model/.test(VW));
check("ppdock: the Sketcher's keys leave a [data-ownkeys] control alone; the section panel is one", /a\.closest\("\[data-ownkeys\]"\)\) return;/.test(DK) && /b\.dataset\.ownkeys = "1"/.test(SE));
check("ppsection: the stencil caps (back +1 / front −1, cap where ≠ 0, cleared after) and the room for the panel (--ppSecW used by the solid panel and the timeline)",
  /IncrementWrapStencilOp/.test(SE) && /DecrementWrapStencilOp/.test(SE) && /stencilFunc: T\.NotEqualStencilFunc/.test(SE) && /cap\.onAfterRender = \(r\) => r\.clearStencil\(\)/.test(SE)
  && /right:calc\(8px \+ var\(--ppSecW,0px\)\)/.test(read("ext/pushpulldock/ppsolid.js")) && /right:calc\(8px \+ var\(--ppSecW,0px\)\)/.test(read("ext/pushpulldock/pptimeline.js")));
check("ext.json: ppsection.js right after pptimeline.js", EJ.scripts.indexOf("ppsection.js") === EJ.scripts.indexOf("pptimeline.js") + 1);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
