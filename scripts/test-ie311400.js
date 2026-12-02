#!/usr/bin/env node
/* bitGen Studio 3.114.0: Live Paint (pclivepaint.js) - the regions the outlines of a group close off, filled with a bucket;
 * the fills follow the paths; gaps closed; Expand. Tim: "yes please" (docs/ILLUSTRATOR-GAP.md Round E item 2). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pclivepaint.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
/* a 40 x 30 work area: a box outline x 5..34, y 5..24 cut in two by a vertical line at x = 20 */
const W = 40, H = 30, box = (gapAt) => { const m = new Uint8Array(W * H), s = (x, y) => { m[y * W + x] = 255; };
  for (let x = 5; x <= 34; x++) { s(x, 5); s(x, 24); } for (let y = 5; y <= 24; y++) { s(5, y); s(34, y); if (gapAt == null || Math.abs(y - gapAt) > 1) s(20, y); } return m; };
const R = P.regionsFrom(box(), W, H, 0, 1), inside = R.list.filter((r) => !r.outside && !r.speck);
check("regionsFrom: a box cut by a line = two inside regions + the outside (touching the edge)", inside.length === 2 && R.list.filter((r) => r.outside).length === 1, R.list.map((r) => [r.area, r.outside]));
const L = inside.find((r) => r.x1 < 20), Rr = inside.find((r) => r.x0 > 20);
check("…their areas (14 x 18 and 13 x 18) and poles deep inside", L.area === 14 * 18 && Rr.area === 13 * 18 && L.px > 8 && L.px < 17 && L.py > 9 && L.py < 20, [L.area, Rr.area, L.px, L.py]);
const Rg = P.regionsFrom(box(15), W, H, 0, 1);
check("a 3 px opening in the line: one region (the two halves run together)", Rg.list.filter((r) => !r.outside && !r.speck).length === 1);
const Rc = P.regionsFrom(box(15), W, H, 2, 1);
check("…Gaps (the walls grown by 2): closed again - two regions", Rc.list.filter((r) => !r.outside && !r.speck).length === 2, Rc.list.map((r) => [r.area, r.outside]));
const G = P.nearestOf(P.growSeed(R), W, H), id = (x, y) => R.lab[y * W + x];
check("nearestOf: a wall pixel belongs to the nearest region (left of the line -> the left region)", G.l[10 * W + 20] >= 0 && G.d[10 * W + 20] <= 1.01 && (G.l[10 * W + 19] === id(19, 10)));
const toPx = (x, y) => [x, y];
check("regionAtPx: inside = its region; on a wall = the nearest region within reach; the outside = none", P.regionAtPx(R, G, 10, 10, 2) === L.id && P.regionAtPx(R, G, 20, 10, 2) >= 0 && P.regionAtPx(R, null, 20, 10, 0) === -1 && P.regionAtPx(R, G, 1, 1, 2) === -1);
const fills = [{ x: 10, y: 10, c: "#ff0000" }, { x: 28, y: 12, c: "#00ff00" }, { x: 12, y: 18, c: "#0000ff" }];
const O = P.owners(fills, R, G, toPx, 2);
check("owners: each region's fill - two fills in the left region: the later one wins", O.own.get(L.id) === 2 && O.own.get(Rr.id) === 1 && O.count.get(L.id) === 2);
const px = P.paintRGBA(R, G, O.own, fills, 1.6), at = (x, y) => [...px.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
check("paintRGBA: the left region blue, the right green, the outside empty", at(10, 10).join() === "0,0,255,255" && at(28, 12).join() === "0,255,0,255" && at(1, 1)[3] === 0, [at(10, 10), at(28, 12), at(1, 1)]);
check("…grown into the walls up to the centreline: the dividing line's pixels are painted (no seam), past the box edge stays empty", at(20, 12)[3] === 255 && at(4, 12)[3] === 0 && at(3, 12)[3] === 0, [at(20, 12), at(4, 12), at(3, 12)]);
const m = P.grownMask(R, G, Rr.id, 1.6);
check("grownMask (Expand): the right region + its share of the walls", m[12 * W + 28] === 255 && m[12 * W + 34] === 255 && m[12 * W + 10] === 0);
/* the fills follow: the dividing line moves right (x = 26); a seed at x = 28 would now be beside the wall - it takes the nearest region, and anchoring moves it to the region's pole */
const moved = (() => { const mm = new Uint8Array(W * H), s = (x, y) => { mm[y * W + x] = 255; }; for (let x = 5; x <= 34; x++) { s(x, 5); s(x, 24); } for (let y = 5; y <= 24; y++) { s(5, y); s(34, y); s(26, y); } return mm; })();
const R2 = P.regionsFrom(moved, W, H, 0, 1), G2 = P.nearestOf(P.growSeed(R2), W, H), f2 = [{ x: 30, y: 12, c: "#00ff00" }];
const before = P.owners(f2, R2, G2, toPx, 2), right2 = R2.list.find((r) => !r.outside && r.x0 > 26);
P.anchors(f2, R2, G2, toPx, (x, y) => [x, y], 2);
check("anchors: a fill alone in its region moves its seed to the region's pole (still in the same region)", before.own.get(right2.id) === 0 && f2[0].x > 27 && f2[0].x < 34 && P.regionAtPx(R2, G2, f2[0].x, f2[0].y, 2) === right2.id, f2);
const twin = [{ x: 8, y: 8, c: "#111111" }, { x: 9, y: 9, c: "#222222" }]; P.anchors(twin, R, G, toPx, (x, y) => [x, y], 2);
check("…two fills in one region (a wall was taken away) keep their seeds - they part again when it comes back", twin[0].x === 8 && twin[1].x === 9);
check("keyOf: changes with a member's shape, the gap or the fills - not otherwise", P.keyOf(10, 10, { gap: 0, fills: [] }, [{ id: 1, shape: { x: 1 } }]) === P.keyOf(10, 10, { gap: 0, fills: [] }, [{ id: 1, shape: { x: 1 } }]) && P.keyOf(10, 10, { gap: 0, fills: [] }, [{ id: 1, shape: { x: 2 } }]) !== P.keyOf(10, 10, { gap: 0, fills: [] }, [{ id: 1, shape: { x: 1 } }]) && P.keyOf(10, 10, { gap: 3, fills: [] }, []) !== P.keyOf(10, 10, { gap: 0, fills: [] }, []));
check("GAPS: none / small / medium / large", P.GAPS.map(([t, v]) => t + v).join() === "none0,small3,medium6,large12");
const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pclivepaint.js"), "utf8"), pcd = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcdoc.js"), "utf8");
check("editor: Layer ▸ 🪣 Live Paint (Alt+Ctrl+X) + ⤓ Expand; the bucket Alt-click empties; one undo step per fill", /"layer\.livepaint", "🪣 Live Paint", "Alt\+Ctrl\+X"/.test(src) && /"layer\.livepaintexpand", "⤓ Expand Live Paint"/.test(src) && /e && e\.altKey \? null : S\.fg/.test(src) && /E\.setLayer\(F, colour \? "live paint fill"/.test(src));
check("pcdoc: the fills drawn by rasterize and kept by undo (DEEP lpaint)", /if \(L\.lpaint && root\.PCLivePaint\) root\.PCLivePaint\.draw\(g, L\);/.test(pcd) && /DEEP\.push\("lpaint"\);/.test(pcd));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
