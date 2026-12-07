#!/usr/bin/env node
/* bitGen Studio 3.235.0 - the canvas plan finished + pictures on a solid's face (ppcanvas.js / ppsurf.js / ppoutline.js). Tim (7 Dec):
 * "lets complete that plan, and could we add references to a face. for example if i need a cutout for a clock ...". Pure:
 * surfProfiles (a canvas outline into a surface sketch's plane, mm), facePlane, withMask (✨ the AI matte's mask as alpha),
 * revolveFeat's angle, clean() keeps face / ai, traceKey + ai, the Outline's Canvases rows; the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), C = require(path.join(root, "ext/pushpulldock/ppcanvas.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const loopSegs = (P) => P.map((a, i) => ({ k: "L", a, b: P[(i + 1) % P.length] }));
const W = { o: [1, 2, 3], X: [0, 1, 0], Y: [0, 0, 1], n: [1, 0, 0] }, pl = C.facePlane(W);
check("facePlane: the canvas plane = the surface sketch's frame (o, u = X, w = Y, n)", pl.o.join() === "1,2,3" && pl.u.join() === "0,1,0" && pl.w.join() === "0,0,1" && pl.n.join() === "1,0,0" && pl.o !== W.o);
const c = C.clean({ id: 3, src: "/x.png", plane: pl, w: 0.04, h: 0.04, face: { sid: 7, label: "the surface of Box" }, ai: 1 });
check("clean() keeps a face canvas's face {sid, label} and ✨ ai", c.face && c.face.sid === 7 && c.face.label === "the surface of Box" && c.ai === true && !C.clean({ id: 1, src: "/x", plane: pl, w: 1, h: 1 }).face);
check("traceKey changes with ✨ AI clean", C.traceKey(c) !== C.traceKey(Object.assign({}, c, { ai: false })));
const o = { outer: [[-0.01, -0.01], [0.01, -0.01], [0.01, 0.01], [-0.01, 0.01]], holes: [[[-0.002, -0.002], [0.002, -0.002], [0.002, 0.002], [-0.002, 0.002]]] };
const pr = C.surfProfiles(c, o, W, loopSegs)[0], xs = pr.outer.map((g) => g.a[0]), ys = pr.outer.map((g) => g.a[1]);
check("surfProfiles: a 20 mm square on the face canvas = a 20 × 20 mm profile round the touch point in the sketch's plane, its hole kept, area 400 − 16 mm²",
  near(Math.min(...xs), -10, 1e-6) && near(Math.max(...ys), 10, 1e-6) && pr.holes.length === 1 && near(pr.area, 384, 1e-6), pr);
const moved = C.surfProfiles(c, o, Object.assign({}, W, { o: [1, 2.005, 3] }), loopSegs)[0];
check("… a sketch whose touch point is 5 mm along X from the canvas's = the profile 5 mm the other way (straight down its normal)", near(Math.min(...moved.outer.map((g) => g.a[0])), -15, 1e-6));
const rgba = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 255]), mask = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), wm = C.withMask(rgba, mask);
check("withMask: ✨ the matte's white = kept (opaque), black = see-through; colours kept", wm[3] === 255 && wm[7] === 0 && wm[0] === 10 && wm[4] === 40);
check("revolveFeat: an angle (90 -> '90'), none = a whole turn, clamped to 1 … 360", C.revolveFeat("c0", 90).angle === "90" && C.revolveFeat("c0").angle === "360" && C.revolveFeat("c0", 900).angle === "360");
global.window = undefined;
const O = require(path.join(root, "ext/pushpulldock/ppoutline.js"));
const A = { rooms: [], ops: [], roofs: [], slabs: [], stairs: [], lights: [], items: [], cams: [], cons: { planes: [], lines: [] } };
const T = O.tree ? O.tree(A, { f: [], e: [], v: [], canvases: [c, Object.assign({}, c, { id: 4, face: null, name: "Front pic", hidden: true })] }, []) : [];
const sec = T.find((n) => n.key === "sec:canvas");
check("the 🗂 Outline: a Canvases heading with each canvas (on a face said; hidden shown as hidden; 👁 on each)", sec && sec.children.length === 2 && /on a face/.test(sec.children[0].label) && sec.children[1].hidden === true && O.canEye(sec.children[0]), sec);
const rd = (f) => fs.readFileSync(path.join(root, "ext/pushpulldock", f), "utf8"), cv = rd("ppcanvas.js"), sf = rd("ppsurf.js"), ol = rd("ppoutline.js");
check("wiring: ＋ New ▸ On a solid's face -> PPBrep draw -> ppsurf start -> onSurfStart places it; the surface bar's 🖼 Picture… / ✂ Trace; ✨ via /api/subject/matte; ⊕ cut by the other views (cutWith); the Outline's canvas rows act through PPCanvas",
  /o\.value = "face"/.test(cv) && /root\.PPBrep\.start\(so\.id, "face", "draw"\)/.test(cv) && /root\.PPCanvas\.onSurfStart\(SS\)/.test(sf) && /id = "ppSurfPic"/.test(sf) && /CV\.traceIntoSurf\(c\)/.test(sf)
  && /"\/api\/subject\/matte"/.test(cv) && /return cutWith\(sid, ok, span, 1\)/.test(cv) && /CV\.set\(n\.canvas, \{ hidden: !n\.hidden \}/.test(ol) && /CV\.remove\(n\.canvas\)/.test(ol));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
