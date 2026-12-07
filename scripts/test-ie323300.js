#!/usr/bin/env node
/* bitGen Studio 3.233.0 - the blend's path: always from the start shape to the end shape (pcblend orient) and edited on the
 * canvas (pcblendpath.js: nodes, curves). Tim (7 Dec): "in image-editor can we make the contour path always start from the first
 * shape selected to the last shape, can we add nodes to the path and convert to curves?" */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.PCPath = require(path.join(root, "ext/imageeditdock/pcpath.js"));
const Q = global.PCPath, B = require(path.join(root, "ext/imageeditdock/pcblend.js")), BP = require(path.join(root, "ext/imageeditdock/pcblendpath.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
const sq = (x, y, fill) => B.polyOf({ kind: "rect", x, y, w: 40, h: 40, fill, fillOn: true }, 160);

// 1. the direction
const P = { pts: [[400, 20], [200, 200], [20, 20]], closed: false }, a = [20, 20], b = [400, 20];
const o = B.orient(P, a, b);
check("orient: a path drawn from the END shape's side is read backwards (starts at the start shape)", o.pts[0][0] === 20 && o.pts[2][0] === 400 && P.pts[0][0] === 400);
check("orient: a path already the right way / a closed one is left as it is", B.orient({ pts: [[20, 20], [400, 20]], closed: false }, a, b).pts[0][0] === 20 && B.orient(Object.assign({}, P, { closed: true }), a, b).pts[0][0] === 400);
const A0 = sq(0, 0, "#ff0000"), B0 = sq(380, 0, "#0000ff");
const back = { A: A0, B: B0, steps: 3, accel: 0, path: 9, P: { pts: B.resample([[400, 20], [210, 300], [20, 20]], 400, false), closed: false } };
const st = B.laid(back);
check("a blend along a path drawn end -> start: the first step (reddest) sits nearest the START shape, the last nearest the end",
  st[0].pts[0][0] < 200 && st[2].pts[0][0] > 200 && parseInt(st[0].fill.slice(1, 3), 16) > parseInt(st[2].fill.slice(1, 3), 16), st.map((s) => [Math.round(s.pts[0][0]), s.fill]));
const cl = B.ctrlLine(back);
check("the control line (and its ▲ / ▼ markers) read the path the same way: it starts at the start shape", cl[0][0] < 30 && cl[cl.length - 1][0] > 390, [cl[0], cl[cl.length - 1]]);

// 2. the path edits
const line = BP.lineThrough([[20, 20], [400, 20]]);
check("lineThrough: a straight path of two corner nodes", line.subs[0].pts.length === 2 && !line.subs[0].closed && line.subs[0].pts[0].ox === 20);
const ins = Q.insertAt(line, 0, 0, 0.5);
check("a node added on the line (pcpath insertAt) - three nodes, the new one in the middle", ins.subs[0].pts.length === 3 && near(ins.subs[0].pts[1].x, 210));
const cv = BP.toCurve(ins, 0, 0);
check("⌒ To curve: the segment gets handles at a third / two thirds (it keeps its shape until they are dragged); segIsCurve",
  near(cv.subs[0].pts[0].ox, 20 + 190 / 3) && near(cv.subs[0].pts[1].ix, 20 + 380 / 3) && BP.segIsCurve(cv, 0, 0) && !BP.segIsCurve(cv, 0, 1) && !BP.segIsCurve(ins, 0, 0));
const ln = BP.toLine(cv, 0, 0);
check("╱ To line: straight again (both handles back on their nodes)", !BP.segIsCurve(ln, 0, 0) && ln.subs[0].pts[0].ox === 20 && ln.subs[0].pts[1].ix === 210);
const all = BP.allCurves(ins);
check("⌒ All to curves: every segment a curve", BP.segIsCurve(all, 0, 0) && BP.segIsCurve(all, 0, 1));
const dragged = Q.dragHandle(cv, 0, 0, "out", 80, -60);
const flat = Q.flatten(dragged.subs[0], 0.5), minY = Math.min(...flat.map((p) => p[1]));
check("a curve's handle dragged up bends the path (it rises above the line)", minY < 10, minY);
const cs = BP.cusp(Q.setSmooth(ins, 0, 1), 0, 1);
check("◣ Cusp keeps the handles but lets them turn alone; ◠ Smooth (pcpath setSmooth) gives the node handles", cs.subs[0].pts[1].smooth === false && Math.hypot(cs.subs[0].pts[1].ox - 210, cs.subs[0].pts[1].oy - 20) > 1);
const g = BP.glueTo(cv, [30, 50], [390, 60]);
check("glueTo: the ends move onto the shapes' middles with their handles; the middle node stays", g.subs[0].pts[0].x === 30 && g.subs[0].pts[0].y === 50 && near(g.subs[0].pts[0].ox, 20 + 190 / 3 + 10) && g.subs[0].pts[2].x === 390 && g.subs[0].pts[1].x === 210 && BP.glueTo(g, [30, 50], [390, 60]) === null);
const gr = BP.glueTo(cv, [400, 20], [20, 20]);
check("glueTo pairs the nearer ends (a path the other way round is not turned inside out)", gr === null);

// 3. the wiring
const bl = fs.readFileSync(path.join(root, "ext/imageeditdock/pcblend.js"), "utf8"), bp = fs.readFileSync(path.join(root, "ext/imageeditdock/pcblendpath.js"), "utf8"), ext = JSON.parse(fs.readFileSync(path.join(root, "ext/imageeditdock/ext.json"), "utf8"));
check("pcblend: laid / ctrlLine / ⤒ Ends read the path oriented; refresh glues an own path; the tool hands nodes / double-clicks / drawing to E.blendPath; installed from pcblend",
  /const pathOf = \(v\) => \(v\.path && v\.P \? orient\(v\.P/.test(bl) && /const Po = orient\(v\.P/.test(bl) && /if \(v\.glue && Pa && v\.A && v\.B && E\.blendPath && E\.blendPath\.glue\)/.test(bl)
  && /E\.blendPath\.down\(e, fx, fy, L\)/.test(bl) && /E\.blendPath\.dblclick\(e, fx, fy, L\)/.test(bl) && /E\.blendPath\.draw\(g, px, L\)/.test(bl) && /root\.PCBlendPath\.install\(E\)/.test(bl));
check("pcblendpath: own() = the control line as a glued hidden path (first time) + the edit in ONE step; right-click commands; ext.json right after pcblend.js",
  /P\.visible = false; P\.blendPath = true/.test(bp) && /ownPath: true, glue: true/.test(bp) && /E\.structOp\(label/.test(bp) && ["blendpath.add", "blendpath.curve", "blendpath.line", "blendpath.allcurve", "blendpath.smooth", "blendpath.cusp", "blendpath.del"].every((k) => bp.includes('"' + k + '"'))
  && /addEventListener\("contextmenu"/.test(bp) && ext.scripts.indexOf("pcblendpath.js") === ext.scripts.indexOf("pcblend.js") + 1);

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
