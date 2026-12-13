#!/usr/bin/env node
/* bitGen Studio 3.175.0 - ⊙ HOLE, ⊞ PATTERN, ⇋ MIRROR in the 📏 Sketcher (ext/pushpulldock/ppfeat.js; ppsolid.js / ppbrep.js hooks): the
 * engine's own steps offered on the Sketcher's solids; the world's axes mapped to the solid's own (a solid drawn on a wall has its
 * axes turned); a mesh's box; the wiring. (The volumes: scripts/test-pp317500-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), FT = require(path.join(ROOT, "ext/pushpulldock/ppfeat.js")), SO = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const flat = FT.axisOpts(SO.frameOf([0, 0, 1], [0, 0, 0])), wall = FT.axisOpts(SO.frameOf([1, 0, 0], [0, 0, 0]));
check("axisOpts: a solid on the ground - the world's +X … −Z are its own x … -z", flat.map((o) => o[0]).join() === "x,-x,y,-y,z,-z" && flat[4][1] === "+Z (up)", flat);
const upW = wall.find((o) => o[1] === "+Z (up)"), fr = SO.frameOf([1, 0, 0], [0, 0, 0]), k = upW && upW[0], i = "xyz".indexOf(k.replace("-", "")), sg = k[0] === "-" ? -1 : 1;
check("… a solid drawn on a wall (its Z = the world's X): the world's up maps to the solid axis that points up", upW && Math.abs(fr.R[i][2] * sg - 1) < 1e-9, { wall, R: fr.R });
const bx = FT.boxOf({ vertices: new Float32Array([0, 0, 0, 10, 20, 30, -5, 2, 1]) });
check("boxOf: a mesh's box and middle", bx.min.join() === "-5,0,0" && bx.max.join() === "10,20,30" && bx.c.join() === "2.5,10,15", bx);
check("MATERIAL: the steps a pattern / mirror can repeat (no fillet / chamfer / shell / split)", FT.MATERIAL.includes("extrude") && FT.MATERIAL.includes("hole") && !FT.MATERIAL.includes("fillet") && !FT.MATERIAL.includes("split"));
const SS = read("ext/pushpulldock/ppsolid.js"), BR = read("ext/pushpulldock/ppbrep.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json")), PF = read("ext/pushpulldock/ppfeat.js");
check("wiring: ext.json ppfeat.js right after ppflex.js; ppsolid paints PPFeat.fields in a session and PPFeat.panel (⊞ Pattern / ⇋ Mirror) in the solid's panel; ◇ Pick faces ▸ ⊙ Hole / ⇋ Mirror",
  EJ.scripts.indexOf("ppfeat.js") === EJ.scripts.indexOf("ppflex.js") + 1 && /root\.PPFeat\.fields\(T, \{ d, so: solidOf\(st\.M, s\.sid\)/.test(SS) && /root\.PPFeat\.panel\(bb, so\)/.test(SS) && /go\("⊙ Hole"[^\n]*PPFeat\.start\(so, "hole", p\)/.test(BR) && /go\("⇋ Mirror"[^\n]*PPFeat\.start\(so, "mirror", p\.slice\(-1\)\)/.test(BR));
check("the sessions' values reach the steps (KEYS + pts … o; a minus spacing allowed); the panels: Hole (Kind / Diameter / Right through / Depth / Bottom / bores), Pattern (Of / Kind / Direction / Count / Spacing … / Axis / Angle / Centre), Mirror (Of / Across / At)",
  /"pts", "kind", "thru", "cbDia", "cbDepth", "csDia", "csAngle", "tip", "of", "count", "spacing", "dir2", "count2", "spacing2", "center", "n", "o"(?:, "how", "turn", "size", "ox", "oy"(?:, "use", "height", "flat"(?:, "place"(?:, "map", "strength", "mid", "invert", "smooth", "grid", "fade", "spread", "rim", "detail"(?:, "planeId", "ref2", "hinge"(?:, "value", "move", "a", "b")?)?)?)?)?)?\]/.test(SS) && /dz\|c\|spacing\|spacing2(?:\|ox\|oy(?:\|strength(?:\|off1\|off2)?)?)?\)\$/.test(SS)
  && /selIn\("Kind", "kind", \[\["simple"/.test(PF) && /row\("Right through", th/.test(PF) && /selIn\("Direction", "dir", ax\)/.test(PF) && /row\("Centre " \+ L/.test(PF) && /selIn\("Across", "axis", opts\)/.test(PF) && /row\("At \(mm\)", c/.test(PF));
check("nothing in server.js", !/PPFeat|ppfeat/.test(read("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
