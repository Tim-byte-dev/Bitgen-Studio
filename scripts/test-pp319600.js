#!/usr/bin/env node
/* bitGen Studio 3.196.0 - Tim: "sketcher is showing triangle faces instead of solid faces, selection is awkward" (B2 of
 * claude/PROPOSAL-LIVE-MOVE-AND-SPINE.md). ppsolface.js pure: a soft group's real faces = its triangles joined across the edges
 * the view does not draw (a box's 12 triangles = 6 faces; a cylinder's side = one face); planarN (flat or not); localRef (a world
 * point + normal -> the solid's own mm space); along (the drag's distance on the face's normal). The wiring, by source.
 * (The page: scripts/test-pp319600-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const SF = require(path.join(ROOT, "ext/pushpulldock/ppsolface.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// a 1 m box as a solid draws it: 8 corners, 12 triangles in a soft group; the view draws its 12 real edges
const M = { v: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], f: [], e: [], g: [{ id: 1, name: "Box", soft: true, crease: 25, solid: 9 }], n: 100 };
const quad = (a, b, c, d) => { M.f.push({ id: M.n++, loops: [[a, b, c]], grp: 1 }); M.f.push({ id: M.n++, loops: [[a, c, d]], grp: 1 }); };
quad(0, 3, 2, 1); quad(4, 5, 6, 7); quad(0, 1, 5, 4); quad(1, 2, 6, 5); quad(2, 3, 7, 6); quad(3, 0, 4, 7);
const realEdges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => G.edgeKey(a, b));
const R = SF.regions(M, new Set(realEdges), G);
const sets = new Set([...R.values()]);
check("a box's 12 triangles = 6 faces of 2 (joined across the undrawn diagonals)", sets.size === 6 && [...sets].every((x) => x.length === 2) && R.size === 12, [...sets].map((x) => x.length));
const R2 = SF.regions(M, new Set(), G);
check("nothing drawn = the whole box is one face; a drawn edge splits", new Set([...R2.values()]).size === 1);
const Mx = JSON.parse(JSON.stringify(M)); Mx.g[0].soft = false;
check("a group that is not soft (drawn faces, a SketchUp-style group) has no regions - each face is its own", SF.regions(Mx, new Set(realEdges), G).size === 0);
const top = [...sets].find((ids) => ids.every((id) => G.face(M, id).loops[0].every((i) => M.v[i][2] === 1)));
check("planarN: the top's 2 triangles lie in one plane, normal up", top && SF.planarN(M, top, G) && SF.planarN(M, top, G)[2] > 0.999, top);
const bent = { v: [[0, 0, 0], [1, 0, 0], [1, 1, 0.2], [0, 1, 0]], f: [{ id: 1, loops: [[0, 1, 2]] }, { id: 2, loops: [[0, 2, 3]] }] };
check("planarN: two triangles folded 11° = not flat (null)", SF.planarN(bent, [1, 2], G) === null);
check("regionVerts: the top's 4 corners once each", top && SF.regionVerts(M, top).sort().join() === "4,5,6,7");
// a solid's frame: origin (2, 0, 0), turned 90° round Z, mm
const fr = { o: [2, 0, 0], R: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], s: 0.001 }, ref = SF.localRef(fr, [2, 0.5, 1], [0, 0, 1]);
check("localRef: a world point + normal -> the solid's own space in mm ([500, 0, 1000], up)", ref.p.join() === "500,0,1000" && ref.n.join() === "0,0,1", ref);
const ref2 = SF.localRef(fr, [2.1, 0, 0.5], [1, 0, 0]);
check("localRef: a world X normal turned into the solid's -Y", ref2.n.join() === "0,-1,0" && ref2.p.join() === "0,-100,500", ref2);
const t = SF.along([0, 0, 1], [0, 0, 1], [5, 0, 1.4], [-1, 0, 0]);
check("along: a ray passing 0.4 above the face's point = a drag of 0.4 along its normal", Math.abs(t - 0.4) < 1e-9, t);
check("along: a ray parallel to the normal = 0 (no jump)", SF.along([0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 0, 1]) === 0);

// the wiring
const EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts, VW = read("ext/pushpulldock/ppview.js"), ED = read("ext/pushpulldock/ppedit.js"), TL = read("ext/pushpulldock/pptools.js"), SO = read("ext/pushpulldock/ppsolid.js"), DK = read("ext/pushpulldock/ppdock.js");
check("ppsolface.js right after ppprim.js", EJ.indexOf("ppsolface.js") === EJ.indexOf("ppprim.js") + 1);
check("ppview: V.region (made per rebuild from the drawn edges) + the hover lights the whole face", /function region\(fid\)/.test(VW) && /regs = PS\.regions\(M, new Set\(edges\.map/.test(VW) && /add\(new Set\(region\(hov\.face\)\)/.test(VW) && /preview, tri, region, setClip/.test(VW));
check("ppedit: a press on a solid's face = the \"solidface\" drag (live show, ONE commit) - not a triangle's extrude", /begin\(ev, "solidface", \{ h, grp: p\.grp \}\)/.test(ED) && /SF\.show\(D\.h, d\)/.test(ED) && /root\.PPSolFace\.commit\(d\.h/.test(ED));
check("pptools: ⇧ Push/Pull on a solid's face (st.SF), ⧈ Offset = the solid's, paint keeps the solid's colour, a typed distance after", /st = \{ F, SF: h, before: ctx\.snapshot\(\)/.test(TL) && /root\.PPSolFace\.offset\(p\)/.test(TL) && /if \(so\) so\.col = col;/.test(TL) && /root\.PPSolFace\.vcb\(text\)/.test(TL) && /if \(st\.SF && st\.before\) ctx\.restore\(st\.before\)/.test(TL));
check("ppsolid: pushFace (a Push/Pull feature at the marker, one step) + featSet; exported", /function pushFace\(sid, ref, dist\)/.test(SO) && /type: "pushface", name: featName\(so, "pushface"\)/.test(SO) && /function featSet\(sid, fid, patch, label\)/.test(SO) && /create, pushFace, featSet,/.test(SO));
check("ppdock: the status line counts real faces (PPSolFace.count)", (DK.match(/root\.PPSolFace\.count\(/g) || []).length === 2);
check("nothing in misc/server.js", !/solface|PPSolFace/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
