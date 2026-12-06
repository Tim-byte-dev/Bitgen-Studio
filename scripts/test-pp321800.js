#!/usr/bin/env node
/* bitGen Studio — 3.218.0: 🖼 CANVASES in the 📏 Sketcher (C1 of claude/PROPOSAL-CANVASES.md; Tim: "can we add reference images to planes
 * and calibrate the images like fusion") - ext/pushpulldock/ppcanvas.js's maths (planes, the quad, flips, turn, Calibrate), kept in
 * the model (ppgeo toJson / fromJson, lib/pushPull.js), the wiring. The browser run: scripts/test-pp321800-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const C = require(path.join(ROOT, "ext/pushpulldock/ppcanvas.js")), G = require(path.join(ROOT, "ext/pushpulldock/ppgeo.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-9 : t);
const eqP = (p, q) => p.every((x, i) => near(x, q[i], 1e-9));
const top = C.planeOf("top"), front = C.planeOf("front"), right = C.planeOf("right");
check("planes: Top = the ground (X, Y), Front = X and up (normal −Y), Right = Y and up (normal +X)", eqP(top.n, [0, 0, 1]) && eqP(front.w, [0, 0, 1]) && eqP(front.n, [0, -1, 0]) && eqP(right.u, [0, 1, 0]) && eqP(right.n, [1, 0, 0]));
const sp = C.planeOf(null, [1, 1, 0], [2, 0, 0]);
check("any plane (the sketch plane): its X level, Y up, through its point", near(sp.u[2], 0) && near(sp.w[2], 1, 1e-9) && eqP(sp.o, [2, 0, 0]), sp);
const c = C.clean({ id: 7, name: "Car side", src: "/outputs/car.png", plane: front, w: 4, h: 2, cx: 0, cy: 1, rot: 0, op: 3, junk: 1 });
check("clean: kept fields only, opacity held to 0.05 … 1; a canvas without a picture or plane is dropped", c && c.op === 1 && c.junk === undefined && c.name === "Car side" && C.clean({ plane: front }) === null && C.clean({ src: "x" }) === null && C.clean({ src: "x", plane: front, w: -1 }) === null, c);
const q = C.quad(c);
check("quad: a 4 × 2 m picture on the Front plane, its middle 1 m up = from (−2, 0, 0) to (2, 0, 2); the picture the right way up", eqP(q.P[0], [-2, 0, 0]) && eqP(q.P[2], [2, 0, 2]) && q.uv.map((x) => x.join()).join("|") === "0,0|1,0|1,1|0,1", q);
const qf = C.quad(Object.assign({}, c, { flipH: true }));
check("⇋ Flip H swaps the picture left - right (not the quad)", eqP(qf.P[0], q.P[0]) && qf.uv[0].join() === "1,0", qf.uv);
const qr = C.quad(Object.assign({}, c, { rot: 90 }));
check("Turn 90°: the width now runs up the plane", eqP(qr.P[0], [1, 0, -1]) && eqP(qr.P[2], [-1, 0, 3]), qr.P);
const qo = C.quad(Object.assign({}, c, { off: 0.5 }));
check("Offset 0.5 m: along the plane's normal (Front: −Y)", eqP(qo.P[0], [-2, -0.5, 0]), qo.P[0]);
check("toPlane: a world point -> the plane's own X / Y", C.toPlane(c, [1.5, 0, 0.25]).join() === "1.5,0.25");
const cal = C.calibrate(c, [-1, 0], [1, 0], 4);
check("📏 calibrate: two points 2 m apart said to be 4 m = × 2 about the first point: 8 × 4 m, its middle from (0, 1) to (1, 2)", cal && cal.w === 8 && cal.h === 4 && cal.cx === 1 && cal.cy === 2 && cal.k === 2, cal);
check("… two points on one spot / a distance of 0: nothing", C.calibrate(c, [0, 0], [0, 0], 2) === null && C.calibrate(c, [0, 0], [1, 0], 0) === null);
// kept in the model
const M = G.newModel(); M.canvases = [c];
const back = G.fromJson(JSON.parse(JSON.stringify(G.toJson(M))));
check("saved: ppgeo toJson / fromJson keep the canvases (and an empty list leaves no key)", back.canvases && back.canvases.length === 1 && back.canvases[0].name === "Car side" && !("canvases" in G.toJson(G.newModel())), back.canvases);
const PP = src("lib/pushPull.js"), EJ = JSON.parse(src("ext/pushpulldock/ext.json")), CV = src("ext/pushpulldock/ppcanvas.js");
check("lib/pushPull.js write keeps canvases (it whitelists the model's keys)", /\.\.\.\(Array\.isArray\(m\.canvases\) && m\.canvases\.length \? \{ canvases: m\.canvases \} : \{\}\)/.test(PP));
check("ext.json: ppcanvas.js right after ppdims.js; the 🖼 Canvas button after 🧱 Picture → 3D scene; a quad never picked; the calibrate clicks before the tools",
  EJ.scripts.indexOf("ppcanvas.js") === EJ.scripts.indexOf("ppdims.js") + 1 && /sc\.insertAdjacentElement\("afterend", b\)/.test(CV) && /m\.raycast = \(\) => \{\};/.test(CV) && /root\.addEventListener\("pointerdown", \(ev\) => \{\s*const s = ST\(\); if \(!U\.cal/.test(CV));
check("nothing in misc/server.js", !/ppcanvas|canvases/.test(src("misc/server.js")));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
