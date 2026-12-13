#!/usr/bin/env node
/* bitGen Studio 3.356.0: 📦 the box mockup - Tim: "real glue tab (a flap with its own fold), and add option for the fold on the flat 2d
 * sheet. definitely the card and paper should carry a printed picture and adjusted so when unfolded it can be printed on the stock before
 * cutting. this will give us the box mockup ready to print." Pure parts: ext/pushpulldock/ppnet.js (the net cut into panels on its bend
 * lines, folded as hinges, the artwork's placement, the print page), static/body3d.js (🧴 a glue tab = a flange with its ends cut in).
 * The real run (OpenCascade, the window, the print): scripts/test-net356-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js")), B = require(path.join(ROOT, "static", "body3d.js")), SH = require(path.join(ROOT, "ext", "pushpulldock", "ppsheet.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) < (e || 1e-6));
// a box net: base 60 x 40, walls 30 high on its four sides, a lid on the back wall (a cross, concave)
const net = [[0, -30], [60, -30], [60, 0], [90, 0], [90, 40], [60, 40], [60, 70], [60, 110], [0, 110], [0, 70], [0, 40], [-30, 40], [-30, 0], [0, 0]];
const polys = [{ outer: net, holes: [] }];
const bends = [{ a: [0, 0], b: [60, 0], up: true, angle: 90 }, { a: [60, 40], b: [0, 40], up: true, angle: 90 }, { a: [0, 40], b: [0, 0], up: true, angle: 90 }, { a: [60, 0], b: [60, 40], up: true, angle: 90 }, { a: [60, 70], b: [0, 70], up: true, angle: 90 }];
const tr = N.earClip(net); let A = 0; tr.forEach((t) => { const [a, b, c] = t.map((i) => net[i]); A += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; });
check("earClip: the concave cross net as triangles covering exactly its area (60·40 + 2·60·30 + 2·30·40 + 60·40 = 10800)", tr.length === net.length - 2 && Math.abs(A - 10800) < 1e-6, { n: tr.length, A });
const S = N.splitNet(polys, bends);
const panelArea = S.area.map((a) => Math.round(a)).sort((a, b) => a - b);
check("splitNet: cut on its 5 bend lines into 6 panels - base 2400 (the biggest, kept still), front / back 1800, the sides 1200, the lid 2400", S.nReg === 6 && JSON.stringify(panelArea) === "[1200,1200,1800,1800,2400,2400]" && S.links.length === 5, { panelArea, links: S.links.length });
check("…every triangle faces up (counter-clockwise) and none crosses a bend", S.T.every((t) => { const [a, b, c] = t.map((i) => S.V[i]); return (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0; }));
const regAt = (p) => S.reg[S.T.findIndex((t) => { const [a, b, c] = t.map((i) => S.V[i]); const s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (w[0] - u[0]) * (v[1] - u[1]); return s(a, b, p) >= 0 && s(b, c, p) >= 0 && s(c, a, p) >= 0; })];
const base = regAt([30, 20]), lid = regAt([30, 100]), front = regAt([30, -15]);
const M = N.foldMats(S, bends, 1), at = (p) => N.apply(M[regAt(p)], [p[0], p[1], 0]).map((v) => Math.round(v * 1e6) / 1e6);
check("foldMats 100 %: the base stays; the front wall stands up at y = 0, the back at y = 40, the sides at x = 0 / 60 (30 high)", near(at([30, 20]), [30, 20, 0]) && near(at([30, -30]), [30, 0, 30]) && near(at([30, 70]), [30, 40, 30]) && near(at([-30, 20]), [0, 20, 30]) && near(at([90, 20]), [60, 20, 30]), [at([30, -30]), at([30, 70]), at([-30, 20]), at([90, 20])]);
check("…the lid folds over on the back wall's bend: it closes the box - its far edge on the front wall's top, at z = 30", near(at([30, 110]), [30, 0, 30]) && near(at([0, 90]), [0, 20, 30]) && S.root === base && base !== lid, { far: at([30, 110]), mid: at([0, 90]) });
const Mh = N.foldMats(S, bends, 0.5), h = N.apply(Mh[front], [30, -30, 0]);
check("…50 % folded: the front wall half way (45°)", Math.abs(h[1] - (-30 * Math.cos(Math.PI / 4))) < 1e-6 && Math.abs(h[2] - 30 * Math.sin(Math.PI / 4)) < 1e-6, h);
const Md = N.foldMats(S, bends.map((b, i) => (i === 0 ? Object.assign({}, b, { up: false }) : b)), 1), d = N.apply(Md[front], [30, -30, 0]);
check("…a bend Down folds the other way (under the printed face); angleOf overrides one bend's angle (a fold dragged on the net)", near(d, [30, 0, -30]) && near(N.apply(N.foldMats(S, bends, 1, (k, b) => (k === 0 ? 0 : b.angle))[front], [30, -30, 0]), [30, -30, 0]), d);
// a bend line that ends inside the sheet does not split it
const half = N.splitNet([{ outer: [[0, 0], [100, 0], [100, 50], [0, 50]], holes: [] }], [{ a: [0, 25], b: [50, 25], up: true, angle: 90 }]);
check("splitNet: a bend line that stops half way across does not cut the sheet in two (one panel - it cannot fold)", half.nReg === 1 && half.links.length === 0, { n: half.nReg });
// the artwork and the page
const box = N.bboxOf(polys);
const fill = N.fitArt(box, 2, "fill", 0), fit = N.fitArt(box, 2, "fit", 0), r90 = N.fitArt(box, 2, "fill", 90);
check("fitArt: \"fill\" covers the 120 × 140 mm net (280 × 140 for a 2:1 picture), \"fit\" shows all of it (120 × 60), centred; turned 90° it swaps",
  box.w === 120 && box.h === 140 && near([fill.x, fill.y, fill.w, fill.h], [30, 40, 280, 140]) && near([fit.w, fit.h], [120, 60]) && near([r90.w, r90.h], [240, 120]) && r90.rot === 90, { fill, fit, r90 });
const pg = N.pageOf(box, 3, 10);
check("pageOf: the print page = the net + bleed + the crop marks' margin each side, the net's corner placed at (13, 13)", near([pg.w, pg.h, pg.ox + box.x0, pg.oy + box.y0], [146, 166, 13, 13]), pg);
// 🧴 the glue tab
const nf = B.normFeature({ type: "flange", refs: [], taper: "45" }), sq = { outer: [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [] };
const EXT = { type: "extrude", id: "b", sketch: "s", profiles: "all", dist: "1", dir: "one", mode: "new", name: "E" };
const opOf = (taper) => { const pl = B.plan({ params: [], features: [EXT, { type: "flange", id: "f", refs: [{ p: [100, 30, 0.5], n: [1, 0, 0] }], length: "12", taper }].map(B.normFeature), sheet: { t: 1, r: 1, k: 0.44 } }, () => ({ shapeProfiles: [sq] })); return { op: pl.job && pl.job.ops.find((o) => o.op === "flange"), err: pl.errors }; };
const t45 = opOf("45"), t0 = opOf(""), tbad = opOf("90");
check("🧴 a glue tab: normFeature keeps taper; the plan's flange carries it (45°; square = 0); 85° or more is refused",
  nf.taper === "45" && B.normFeature({ type: "flange", refs: [] }).taper === "" && t45.op.taper === 45 && t0.op.taper === 0 && tbad.err.length && /0° \(square\) to 84°/.test(tbad.err[0].msg), { t45: t45.op && t45.op.taper, bad: tbad.err });
check("…its timeline words: \"🧴 Flange 2 - a glue tab 12 mm, ends 45°, at 90° up\"", SH.label({ name: "Flange 2", length: "12", taper: "45", angle: "90", side: "up", refs: [{}] }) === "🧴 Flange 2 - a glue tab 12 mm, ends 45°, at 90° up");
const OC = rd("static/body3docc.js"), PS = rd("ext/pushpulldock/ppsheet.js"), BR = rd("ext/pushpulldock/ppbrep.js"), SO = rd("ext/pushpulldock/ppsolid.js"), FL = rd("ext/pushpulldock/ppflat.js"), NT = rd("ext/pushpulldock/ppnet.js"), EX = rd("ext/pushpulldock/ext.json");
check("the engine: taperCut cuts the wall's two ends in at taper° - on the folded flange AND the flat one (the flat pattern has the tab's shape); bends carry their feature id",
  /function taperCut\(R, solid, M1, w, v, L, W, taperDeg, t\)/.test(OC) && (OC.match(/taperCut\(R, (fl|ext), M1/g) || []).length === 2 && /kind: (op\.hem \? "hem" : )?"flange"\)?, id: op\.id, tab: op\.taper > 0/.test(OC) && /kind: "fold", id: op\.id/.test(FL));
check("the panel: Ends (square / 🧴 glue tab 15 - 60°) on a flange, a 🧴 Glue tab button beside ⌐ Flange (12 mm, 45°), the session keeps taper",
  /c\.selIn\("Ends", "taper"/.test(PS) && /go\("🧴 Glue tab"/.test(BR) && /start\(so, p, \{ tab: true \}\)/.test(BR) && /Object\.assign\(d, \{ length: "12", taper: "45" \}\)/.test(PS) && /"lenRef", "taper"\)/.test(SO));
check("📦 the window: opened from the ▤ row (📦 Net & mockup) and the ▭ flat pattern menu; loaded after ppflat.js; the artwork kept on the solid without a rebuild",
  /id = "ppSheetNet"/.test(PS) && /root\.PPNet\.open\(so\)/.test(FL) && EX.indexOf('"ppnet.js"') > EX.indexOf('"ppflat.js"') && /SO\(\)\.now\(so\.id, \(x\) => \{ x\.net = a; \}, label \|\| "artwork", false\)/.test(NT));
check("…🖼 from a file or 🎨 the image editor (saved in the project), fold on the flat net (a slider + Up / Down, or a drag on the line - one rebuilt undo step), 🖨 .pdf (pdf-lib: the picture + vector lines + crop marks) / 300 dpi .png",
  /fetch\("\/api\/passets\?scope=project"/.test(NT) && /E\.flatten\(\)/.test(NT) && /function commitFold\(i, v, side\)/.test(NT) && /kind: "fold", y0: e\.clientY/.test(NT) && /\/static\/vendor\/pdf-lib\.min\.js/.test(NT) && /pdf\.embedPng/.test(NT) && /300 \/ 25\.4/.test(NT));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
