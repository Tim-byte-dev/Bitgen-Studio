#!/usr/bin/env node
/* bitGen Studio 3.93.0: the Drop Shadow tool's perspective / inner / block shadows and the feather direction
 * (pcshadowtool.js perspMatrix, perspHandle, perspFrom, edgeAt, sweepSteps; pcdoc.styled draws them). Tim: "lets go next"
 * (CORELDRAW-GAP Round A item 3). */
"use strict";
const fs = require("fs"), path = require("path");
const T = require("../ext/imageeditdock/pcshadowtool.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const box = { x0: 200, y0: 150, x1: 300, y1: 250 };
// each edge stays where it is
const ends = { bottom: [[200, 250], [300, 250]], top: [[200, 150], [300, 150]], left: [[200, 150], [200, 250]], right: [[300, 150], [300, 250]] };
for (const e of T.EDGES) {
  const m = T.perspMatrix(box, { edge: e, kx: 0.6, ky: 0.4 }), ok = ends[e].every(([x, y]) => { const q = ap(m, x, y); return near(q[0], x) && near(q[1], y); });
  check(`perspMatrix (${e}): its edge stays put`, ok, ends[e].map(([x, y]) => ap(m, x, y)));
}
const pb = T.perspHandle(box, { edge: "bottom", kx: 0.7, ky: 0.5 });
check("perspHandle (bottom): the anchor = the bottom's middle, the top's middle lands kx · h right, ky · h up", near(pb.ax, 250) && near(pb.ay, 250) && near(pb.x, 320) && near(pb.y, 200), pb);
for (const e of T.EDGES) {
  const f = T.perspFrom(box, e, 333, 177, 100), h = T.perspHandle(box, Object.assign({ edge: e }, f));
  check(`perspFrom (${e}): the inverse of perspHandle - the handle lands on the pointer`, near(h.x, 333, 1e-9) && near(h.y, 177, 1e-9), { f, h });
}
const st = T.perspHandle(box, { edge: "bottom", kx: 0.7, ky: 0.5, stretch: 200 }), sf = T.perspFrom(box, "bottom", 390, 150, 200);
check("stretch: 200 % = twice as long; perspFrom takes it back out", near(st.x, 390) && near(st.y, 150) && near(sf.kx, 0.7) && near(sf.ky, 0.5), { st, sf });
check("edgeAt: in the bottom / left band, the middle = none, far away = none", T.edgeAt(box, 250, 246, 6) === "bottom" && T.edgeAt(box, 203, 200, 6) === "left" && T.edgeAt(box, 250, 200, 6) === null && T.edgeAt(box, 250, 400, 6) === null && T.edgeAt(box, 250, 254, 6) === "bottom");
check("edgeAt: the band is a fifth of the side, at most 40 px", T.edgeAt({ x0: 0, y0: 0, x1: 1000, y1: 1000 }, 500, 955, 6) === null && T.edgeAt({ x0: 0, y0: 0, x1: 1000, y1: 1000 }, 500, 965, 6) === "bottom");
const cover = (n) => { let have = 1; for (const s of T.sweepSteps(n)) { if (s > have) return false; have += s; } return have === n + 1; };
check("sweepSteps: doubling steps cover 0 … depth exactly (log-many draws)", [0, 1, 2, 3, 7, 8, 57, 300].every(cover) && T.sweepSteps(300).length <= 10, T.sweepSteps(57));
check("geom / offset as before (2.829.0)", T.geom(140, 140, 152, 149).distance === 15 && T.geom(140, 140, 152, 149).angle === 143);
const doc = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcdoc.js"), "utf8"), tool = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcshadowtool.js"), "utf8");
check("pcdoc.styled: a perspective / feathered shadow through PCShadowTool.castShadow, the block shadow through blockShadow",
  /ST\.castShadow\(env, silhouette\(env, content, s1\.color \|\| "#000", W, H\), s1, W, H\)/.test(doc) && /ST\.blockShadow\(env, silhouette\(env, content, bk\.color/.test(doc));
check("the tool: ◪ ◩ ▰ kinds, Feather, Fade, Stretch on the bar; an edge press = perspective", /data-dsk=/.test(tool) && /id="pdsFd"/.test(tool) && /"pdsFade"/.test(tool) && /"pdsStr"/.test(tool) && /edgeAt\(box, fx, fy, 6 \/ \(S\.zoom \|\| 1\)\)/.test(tool));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
