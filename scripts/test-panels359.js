#!/usr/bin/env node
/* bitGen Studio 3.359.0: 🎨 PANEL-AWARE ARTWORK (the packaging road's step 3) - Tim: "go for next". A generated box names its panels as
 * the folded box is seen from outside (Front / Back / Left / Right / Top / Bottom; tucks, dust, glue and corner flaps hidden inside) with
 * each panel's upright direction; the image editor's box pages get a ▦ Panels guide layer (the names written the way they read when
 * folded, a 3 mm safe band) and a ▦ Panel… picker. Pure: ext/pushpulldock/ppboxgen.js labels, ext/imageeditdock/pcboxview.js panelsOf /
 * outlineOf / edgesOf / upAngle. The real run: scripts/test-panels359-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppboxgen.js")), N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js")), B = require(path.join(ROOT, "ext", "imageeditdock", "pcboxview.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const six = ["Front", "Back", "Left", "Right", "Top", "Bottom"];
const world = (st) => { const n = G.netOf({ style: st, L: 80, W: 50, H: 120 }), sp = N.splitNet(n.polys, n.bends), fm = N.foldMesh(sp, n.bends, 1, { allow: N.allowOf(n.sheet) }), P = B.panelsOf(sp, n.labels);
  const at = {}; P.forEach((p) => { if (!p.hidden) at[p.name] = N.apply(fm.M[p.r], [p.c[0], p.c[1], 0]); }); return { n, sp, P, at }; };
for (const st of ["rte", "ste", "tray", "sleeve"]) {
  const w = world(st), shown = w.P.filter((p) => !p.hidden).map((p) => p.name).sort();
  const want = st === "sleeve" ? ["Back", "Front", "Left", "Right"] : st === "tray" ? ["Back", "Bottom", "Front", "Left", "Right"] : six.slice().sort();
  check(`${st}: every panel named (${w.sp.nReg}), the visible ones ${want.join(" / ")}, the rest hidden inside`, w.P.length === w.sp.nReg && JSON.stringify(shown) === JSON.stringify(want) && w.P.every((p) => p.name), w.P.map((p) => p.name + (p.hidden ? "*" : "")));
}
const r = world("rte").at, t = world("tray").at;
// folded: the box stands with its front facing the viewer; seen from the front, Right is on the right
const opp = (a, b) => [0, 1, 2].map((k) => Math.abs(a[k] - b[k])).reduce((m, v, k, arr) => (v > arr[m] ? k : m), 0);
check("rte folded: Front and Back face each other, Left and Right too, Top above Bottom (the names match the folded box)", opp(r.Front, r.Back) !== opp(r.Left, r.Right) && r.Top[1] > r.Front[1] && r.Bottom[1] < r.Front[1], r);
const fwd = [r.Front[0] - r.Back[0], r.Front[1] - r.Back[1], r.Front[2] - r.Back[2]], up = [r.Top[0] - r.Bottom[0], r.Top[1] - r.Bottom[1], r.Top[2] - r.Bottom[2]];
const right = [-fwd[1] * up[2] + fwd[2] * up[1], -fwd[2] * up[0] + fwd[0] * up[2], -fwd[0] * up[1] + fwd[1] * up[0]];   // (viewer looks -fwd) × up = up × fwd … the viewer's right
const dRL = [r.Right[0] - r.Left[0], r.Right[1] - r.Left[1], r.Right[2] - r.Left[2]];
check("…and Right IS on the viewer's right when they face the Front", dRL[0] * right[0] + dRL[1] * right[1] + dRL[2] * right[2] > 0, { right, dRL });
const wm = [0, 1, 2].map((k) => (t.Front[k] + t.Back[k] + t.Left[k] + t.Right[k]) / 4), bo = [0, 1, 2].map((k) => Math.abs(t.Bottom[k] - wm[k]));
const ax = bo.indexOf(Math.max(...bo)), fb = opp(t.Front, t.Back), lr = opp(t.Left, t.Right);
check("tray folded: Front faces Back, Left faces Right, and the Bottom closes the third side (the walls stand round it)", new Set([ax, fb, lr]).size === 3, { ax, fb, lr, t });
const rn = G.netOf({ style: "rte", L: 80, W: 50, H: 120 }), sn = G.netOf({ style: "ste", L: 80, W: 50, H: 120 });
const up0 = (n, nm) => n.labels.find((l) => l.name === nm).up.join();
check("upright: walls read up the height (+y); the Top lid reads toward the back panel (rte and ste), the Bottom too", up0(rn, "Front") === "0,1" && up0(rn, "Top") === "0,-1" && up0(sn, "Top") === "0,-1" && up0(rn, "Bottom") === "0,-1" && up0(sn, "Bottom") === "0,1");
const pg = B.pageOf(rn.polys, 3), sp = N.splitNet(rn.polys, rn.bends), P = B.panelsOf(sp, rn.labels), F = P.find((p) => p.name === "Front"), T = P.find((p) => p.name === "Top");
check("upAngle: a wall's name upright on both pages (0°); the Top lid's turned 180° (it reads from the front, toward the back)", Math.abs(B.upAngle(F, "under", pg)) < 1e-9 && Math.abs(B.upAngle(F, "top", pg)) < 1e-9 && Math.abs(Math.abs(B.upAngle(T, "under", pg)) - Math.PI) < 1e-9);
const segs = B.edgesOf(rn.polys, rn.bends), per = (p) => B.outlineOf(sp, p.r, segs).reduce((a, [x, y]) => a + Math.hypot(y[0] - x[0], y[1] - x[1]), 0);
check("outlineOf: a panel's outline is its perimeter on cuts + folds only (Back 2 × (80.5 + 120.5) = 402; inner triangle edges dropped)", Math.abs(per(P.find((p) => p.name === "Back")) - 402) < 1e-6 && Math.abs(per(P.find((p) => p.name === "Top")) - 2 * (80.5 + 50.5)) < 1e-6, [per(P.find((p) => p.name === "Back")), per(T)]);
const gen = B.panelsOf(sp, null);
check("a net without names (a Sketcher sheet): the biggest panel is the Main panel, the rest Panel 1, 2 …", gen[0].name === "Main panel" && gen[1].name === "Panel 1" && gen.length === sp.nReg);
const PV = rd("ext/imageeditdock/pcboxview.js"), NT = rd("ext/pushpulldock/ppnet.js"), BG = rd("ext/pushpulldock/ppboxgen.js");
check("wired: the link carries labels (ppnet linkOf, ppboxgen flatNet); each page gets a ▦ Panels CONTROL layer under the dieline; the pane has a ▦ Panel… picker", /labels: raw\.labels \|\| null/.test(NT) && /labels: n\.labels/.test(BG) && /Gd\.control = true; Gd\.locks = \{ all: true \}/.test(PV) && /S\.layers\.push\(Gd, L\)/.test(PV) && /class="pcbxpanel"/.test(PV));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
