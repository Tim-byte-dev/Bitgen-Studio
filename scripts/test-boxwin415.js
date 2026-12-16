#!/usr/bin/env node
/* bitGen Studio 3.415.0: 📐 a window cut in a box and inner packing (an insert with cut-outs). Tim (verbatim): "can i cutout a window of
 * the boxes and add inner packing like some screwdriver boxes". Pure: ext/pushpulldock/ppboxgen.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppboxgen.js")), N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const bb = (P) => P.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])], [1e9, 1e9, -1e9, -1e9]);
const inside = (P, q) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const segX = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
const clearOf = (H, bends) => bends.every((b) => H.every((p, i) => !segX(p, H[(i + 1) % H.length], b.a, b.b)));

// a window in the front of a tuck end carton
const r = G.netOf({ style: "rte", L: 70, W: 40, H: 160, stock: "card35", win: "front", winW: 0.65, winH: 0.55 }), Hw = r.polys[0].holes[0], O = r.polys[0].outer;
const fb = bb(Hw), front = r.labels.find((l) => l.name === "Front");
check("🪟 front window: one hole, inside the outline, centred on the Front panel, 65 % × 55 % of it (≈ 45.7 × 88.3 mm)", r.polys[0].holes.length === 1 && Hw.every((q) => inside(O, q))
  && Math.abs((fb[0] + fb[2]) / 2 - front.at[0]) < 0.01 && Math.abs((fb[1] + fb[3]) / 2 - front.at[1]) < 0.01 && Math.abs(fb[2] - fb[0] - 0.65 * 70.35) < 0.3 && Math.abs(fb[3] - fb[1] - 0.55 * 160.35) < 0.3, { fb, front: front.at });
check("…no fold line crosses it, and the film's glue line runs 6 mm round it (seam kind glue)", clearOf(Hw, r.bends) && r.seams.length === 1 && r.seams[0].kind === "glue" && Math.abs(bb(r.seams[0].pts)[0] - (fb[0] - 6)) < 0.01 && r.window.panel === "front");
const big = G.netOf({ style: "rte", L: 70, W: 40, H: 160, stock: "card35", win: "front", winW: 0.95, winH: 0.95 }), bh = bb(big.polys[0].holes[0]);
check("…a window asked too big stays 11 mm inside the panel (5 mm from the folds + the film)", bh[2] - bh[0] <= 70.35 - 22 + 0.01);
check("oval windows; a window in the top of a hinged box; none = no hole", G.netOf({ style: "hinged", L: 120, W: 60, H: 30, win: "top", winShape: "oval" }).polys[0].holes[0].length === 48 && G.netOf({ style: "rte", L: 70, W: 40, H: 160 }).polys[0].holes.length === 0);
check("a tray's \"lid\" window goes on the LID (made with it), not in the tray's base", G.netOf({ style: "tray", L: 220, W: 130, H: 35, win: "lid", lid: true }).polys[0].holes.length === 0 && G.netOf({ style: "tray", L: 222.6, W: 132.6, H: 11.7, win: "top" }).polys[0].holes.length === 1);
// the insert
const ins = G.insertFor({ style: "tray", L: 220, W: 130, H: 35, stock: "card80", insert: true, slots: 5, slotLen: 190, slotWid: 16, insH: 22 }), n = G.netOf(ins), D = n.polys[0];
check("insertFor: the deck 1 mm smaller than the tray's inside, the legs insH high (at most the tray's height - 2)", ins.style === "insert" && ins.L === 219 && ins.W === 129 && ins.H === 22 && G.insertFor({ L: 100, W: 50, H: 20, insH: 40 }).H === 18);
check("the insert: 5 slot holes, each 190 × 16 mm, all on the deck, none touching another or a fold", D.holes.length === 5 && D.holes.every((h) => { const b = bb(h); return Math.abs(b[2] - b[0] - 190) < 0.1 && Math.abs(b[3] - b[1] - 16) < 0.1 && h.every((q) => inside(D.outer, q)); })
  && clearOf(D.holes.flat().length ? D.holes[0] : [], n.bends) && D.holes.every((h, i) => i === 0 || bb(D.holes[i - 1])[3] < bb(h)[1]));
const sp = N.splitNet(n.polys, n.bends), fm = N.foldMesh(sp, n.bends, 1, { allow: N.allowOf(n.sheet) }); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < fm.pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], fm.pos[i + k]); mx[k] = Math.max(mx[k], fm.pos[i + k]); }
const ext = mx.map((v, k) => v - mn[k]).sort((a, b) => a - b);
check("…FOLDED: its four legs down - 219 × 129 × 22 mm, it fits in the 220 × 130 tray", sp.nReg === 5 && Math.abs(ext[0] - 22) < 1.5 && Math.abs(ext[1] - 129) < 1.5 && Math.abs(ext[2] - 219) < 1.5 && n.bends.every((b) => b.up === false), ext);
const rd8 = G.netOf({ style: "insert", L: 119, W: 49, H: 18, slots: 8, slotWid: 8, slotShape: "round" });
check("round holes: 8 circles of 8 mm in a row; rectangles too", rd8.polys[0].holes.length === 8 && Math.abs(bb(rd8.polys[0].holes[0])[2] - bb(rd8.polys[0].holes[0])[0] - 8) < 0.1 && G.netOf({ style: "insert", L: 100, W: 60, H: 15, slots: 2, slotLen: 60, slotWid: 12, slotShape: "rect" }).polys[0].holes[0].length === 4);
check("too many / too big cut-outs: check says why (fewer, narrower, shorter)", /fewer or narrower/.test(G.check({ style: "insert", L: 100, W: 50, H: 20, slots: 9, slotWid: 16 })) && /at most/.test(G.check({ style: "insert", L: 100, W: 50, H: 20, slots: 1, slotLen: 200, slotWid: 10 })) && /fewer or smaller/.test(G.check({ style: "insert", L: 50, W: 50, H: 20, slots: 9, slotWid: 10, slotShape: "round" })));
const T = (id) => G.TEMPLATES.find((x) => x.id === id);
check("templates: 🪛 Screwdriver set (tray + lid with a window + a 5-slot insert), 🪟 Window carton, 🔩 Bit box (round holes) - all valid", T("screwdriver").spec.insert && T("screwdriver").spec.win === "lid" && T("windowcarton").spec.win === "front" && T("bits").spec.slotShape === "round" && ["screwdriver", "windowcarton", "bits"].every((k) => G.check(T(k).spec) === ""));
const SRC = rd("ext/pushpulldock/ppboxgen.js");
check("the solid's profile carries the holes (the window and cut-outs go through the 3D blank); make() adds the insert and the lid's window", /holes: \(n\.polys\[0\]\.holes \|\| \[\]\)\.map\(seg\)/.test(SRC) && /s\.style === "tray" && s\.insert/.test(SRC) && /win: s\.win === "lid" \? "top" : "none"/.test(SRC));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
