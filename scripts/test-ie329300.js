#!/usr/bin/env node
/* bitGen Studio 3.293.0: 💡 L8 of claude/PROPOSAL-LIGHTS-TOOL.md - 🌳 DAPPLED LIGHT THROUGH TREES (pcdapple.js: spots in a region,
 * stretched along the sun's shadow direction, shafts toward the sun; pclights dappleIn + 🌳 ＋ selection on the light tools' bar).
 * Tim: "... and free radiosity like light coming through trees. allow the user to adjust the light strength and number of particles
 * and feather". */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const DP = require(path.join(ROOT, "ext", "imageeditdock", "pcdapple.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
// a region: the left half's top part (x < 0.5, y < 0.6) - the tree's canopy over the ground there
const M = { w: 100, h: 80, data: new Uint8Array(100 * 80) }; for (let y = 0; y < 48; y++) for (let x = 0; x < 50; x++) M.data[y * 100 + x] = 255;
const t = DP.tidy({ strength: 999, count: 12.6, size: -1, feather: "x" });
check("tidy: each setting kept in its range (strength ≤ 200, size ≥ 0.2), a bad one back to its default, the count whole", t.strength === 200 && t.count === 13 && t.size === 0.2 && t.feather === DP.DEFAULTS.feather && t.shade === 35, t);
const A = DP.spots(M, 300, "r1"), B2 = DP.spots(M, 300, "r1"), C2 = DP.spots(M, 300, "r2");
check("spots: the asked number, ALL inside the region (none in the right half or below it), each brightness 0.4..1 and size 0.6..1.4",
  A.length === 300 && A.every((s) => s.x < 0.5 && s.y < 0.6 && s.a >= 0.4 && s.a <= 1 && s.s >= 0.6 && s.s <= 1.4), A.slice(0, 2));
check("… the same spots every time for one region (seeded by its id); another region another pattern", JSON.stringify(A) === JSON.stringify(B2) && JSON.stringify(A) !== JSON.stringify(C2));
const mx = A.reduce((a, s) => a + s.x, 0) / A.length, my = A.reduce((a, s) => a + s.y, 0) / A.length;
check("… spread over the whole region (their middle near its middle 0.25, 0.3)", Math.abs(mx - 0.25) < 0.04 && Math.abs(my - 0.3) < 0.04, { mx, my });
const soft = { w: 10, h: 10, data: new Uint8Array(100).fill(64) }, few = DP.spots(soft, 200, "s");
check("a soft (a quarter) mask still gets them; an empty mask none; n 0 none", few.length === 200 && DP.spots({ w: 4, h: 4, data: new Uint8Array(16) }, 50, "e").length === 0 && DP.spots(M, 0, "z").length === 0, few.length);
const high = DP.shapeOf({ el: 90, az: 0 }), low = DP.shapeOf({ el: 20, az: 90 }), none = DP.shapeOf(null);
check("shapeOf: an overhead sun = round spots; a low sun (20°) = stretched 1 / sin(el) ≈ 2.9 long; no sun = round", Math.abs(high.long - 1) < 1e-9 && Math.abs(low.long - 1 / Math.sin(20 * Math.PI / 180)) < 1e-9 && none.long === 1, { high, low });
check("… stretched along the shadow: a sun from the side (az 90) lies across the picture, from behind (az 180) up / down it", Math.abs(low.ang) < 1e-9 && Math.abs(Math.abs(DP.shapeOf({ el: 20, az: 180 }).ang) - Math.PI / 2) < 1e-9, [low.ang, DP.shapeOf({ el: 20, az: 180 }).ang]);
const S0 = DP.shaftsOf(A, { el: 40, az: 60 }, 0, 1.2, 1.33), S1 = DP.shaftsOf(A, { el: 40, az: 60 }, 60, 1.2, 1.33), S2 = DP.shaftsOf(A, { el: 40, az: 60 }, 100, 1.2, 1.33);
check("shaftsOf: Shafts 0 = none; more Shafts = more of them (from the spots)", S0.length === 0 && S1.length > 0 && S2.length > S1.length && S1.every((q) => A.some((s) => s.x === q.x0 && s.y === q.y0)), [S1.length, S2.length]);
const SR = DP.shaftsOf(A, { el: 40, az: -60 }, 60, 1.2, 1.33);
check("… each streak runs UP the picture, leaning toward the sun's side (az 60 = the sun on the right, as pclightcam's sunDir: x rises; az -60: x falls)", S1.every((q) => q.y1 < q.y0 && q.x1 > q.x0) && SR.every((q) => q.y1 < q.y0 && q.x1 < q.x0), [S1[0], SR[0]]);
const SL = DP.shaftsOf(A, { el: 10, az: 0 }, 60, 1.2, 1), SH = DP.shaftsOf(A, { el: 80, az: 0 }, 60, 1.2, 1), len = (q) => Math.hypot(q.x1 - q.x0, q.y1 - q.y0);
check("… a low sun's shafts are longer than a high sun's", len(SL[0]) > len(SH[0]) * 1.3, [len(SL[0]), len(SH[0])]);
// ---- the wiring
const LS = read("ext/imageeditdock/pclights.js"), D2 = read("ext/imageeditdock/pcdapple.js"), EX = JSON.parse(read("ext/imageeditdock/ext.json"));
check("pclights: dappleIn after the window beams (each region's mask decoded once, the sun's colour / angle or 5200 K overhead) + the regions in the cache key",
  /C\.dapples = dappleIn\(px, P, opts, W, H(, HID, fronts)?\);/.test(LS) && LS.indexOf("C.dapples = dappleIn(") > LS.indexOf("C.beams = beamIn(") && /DP\.apply\(px, W, H, Object\.assign\(DP\.tidy\(q\), \{ M, id: q\.id(, G)? \}\), sun, doc(, hide)?\)/.test(LS) && /el: 70, az: 20, rgb: opts\.wb \? wbRGB\(5200, opts\.wb\) : kelvinRGB\(5200\)/.test(LS) && /JSON\.stringify\(\(P\.dapples \|\| \[\]\)\.map/.test(LS));
check("… the bar: 🌳 ＋ selection (the selection -> a region, one undo step); the picked one's Strength / Particles / Size % / Feather / Shade / Shafts / 🗑; 🌳 n to pick",
  /data-lt="dapAdd"/.test(LS) && /maskFromSel\(S\.sel, S\.w, S\.h, 256\)/.test(LS) && /f\("count", "Particles"/.test(LS) && /f\("shafts", "Shafts"/.test(LS) && /data-lt="dapDel"/.test(LS) && /data-lt="dapPick"/.test(LS) && /if \(\/\^dap_\/\.test\(k\)\)/.test(LS) && /E\.lights = \{[^}]*dapAdd, dapSet, dapDel,/.test(LS));
check("pcdapple.js in the image editor's scripts right after pcopenings.js; apply shades, draws the shafts (blurred, kept to the region) and the spots, screen-blended",
  EX.scripts.indexOf("pcdapple.js") === EX.scripts.indexOf("pcopenings.js") + 1 && /if \(shade > 0\)/.test(D2) && /gg\.filter = "blur\("/.test(D2) && /gg\.globalCompositeOperation = "destination-in"; gg\.imageSmoothingEnabled = true; gg\.drawImage\(mc, 0, 0, W, H\);/.test(D2) && /g\.scale\(sh\.long, sh\.short\)/.test(D2) && /px\[i \+ k\] = 255 - \(\(255 - px\[i \+ k\]\) \* \(255 - v\)\) \/ 255/.test(D2));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
