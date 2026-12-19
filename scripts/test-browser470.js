#!/usr/bin/env node
/* 3.470.0 - Tim (20 Dec): "can we make the ux more like fusion 360 for sketcher" - the browser tree (◫ Layout: Browser, a switch back to
 * Classic), the right-click marking menu, the S key search box and the CAD keys. Pure parts: ext/pushpulldock/ppbrowser.js arrange(),
 * ext/pushpulldock/ppmarking.js ringAt / FKEYS / match; the wiring in ppoutline.js, ppview.js, ppdock.js, ppfacemenu.js, ext.json. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const B = require(path.join(ROOT, "ext", "pushpulldock", "ppbrowser.js")), K = require(path.join(ROOT, "ext", "pushpulldock", "ppmarking.js"));
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
const sh = (key, kind) => ({ key, label: key, shape: { kind, f: [], e: [] } });
const T = [{ key: "sec:groups", section: "groups", children: [] }, { key: "sec:rooms", section: "rooms", children: [{ key: "room:1", label: "Room 1" }] },
  { key: "sec:roofs", section: "sec:roofs", children: [] }, { key: "sec:shapes", section: "sec:shapes", children: [sh("s1", "shape"), sh("s2", "solid"), sh("s3", "lines"), sh("g1", "group")] },
  { key: "sec:comps", section: "sec:comps", children: [] }, { key: "sec:canvas", section: "sec:canvas", children: [{ key: "canvas:1" }] }, { key: "sec:cons", section: "cons", children: [] }, { key: "sec:daz", section: "sec:daz", children: [{ key: "daz:1" }] }];
const A = B.arrange(T, {});
check("arrange: Origin, Canvases, Sketches, Bodies, Components, Construction, Architecture, then the rest (DAZ)", A.map((n) => n.key).join() === "sec:origin,sec:canvas,sec:sketches,sec:bodies,sec:comps,sec:cons,sec:arch,sec:daz", A.map((n) => n.key));
check("…Origin: the origin, 3 axes, 3 planes", A[0].origin && A[0].children.map((x) => x.label).join() === "Origin,X axis,Y axis,Z axis,XY plane,XZ plane,YZ plane");
check("…Sketches = the flat shapes and lines, Bodies = solids and groups", A[2].children.map((x) => x.key).join() === "s1,s3" && A[3].children.map((x) => x.key).join() === "s2,g1");
check("…Architecture holds only what the model has (Rooms - no empty Room groups / Roofs)", A[6].children.map((x) => x.key).join() === "sec:rooms");
check("…nothing with no architecture: no Architecture heading", !B.arrange(T.filter((n) => n.key !== "sec:rooms"), {}).some((n) => n.key === "sec:arch"));
check("ringAt: 8 places round the pointer, north first, clockwise", (() => { const r = K.ringAt(100, 100, 80); return r.length === 8 && r[0].x === 100 && r[0].y === 20 && r[2].x === 180 && r[2].y === 100 && r[4].y === 180 && r[6].x === 20; })());
check("the ring: Repeat, Undo, Delete, Push/Pull, Search, Move, Line, Fit", K.RING.map((x) => x[2]).join() === "Repeat,Undo,Delete,Push/Pull,Search,Move,Line,Fit");
check("CAD keys (browser layout): S search, E and Q push / pull, O offset", K.FKEYS.s === "search" && K.FKEYS.e === "pushpull" && K.FKEYS.q === "pushpull" && K.FKEYS.o === "offset");
const L = [{ label: "⇧ Push/Pull", tip: "push a face" }, { label: "✥ Move", tip: "" }, { label: "Fillet picked", tip: "round the picked edges" }];
check("match: words in the name first, then in the tip", K.match(L, "push").map((x) => x.label).join() === "⇧ Push/Pull" && K.match(L, "round")[0].label === "Fillet picked" && K.match(L, "").length === 3);
const EJ = JSON.parse(rd("ext", "pushpulldock", "ext.json")).scripts;
check("ext.json: ppbrowser.js + ppmarking.js after ppoutline.js", EJ.indexOf("ppbrowser.js") === EJ.indexOf("ppoutline.js") + 1 && EJ.indexOf("ppmarking.js") === EJ.indexOf("ppbrowser.js") + 1);
check("ppoutline.js draws the browser order when the layout is on, ⊕ Origin's 👁, node(key) for the row menu",
  /root\.PPBrowser && root\.PPBrowser\.on\(\) \? root\.PPBrowser\.arrange\(T0, M0/.test(rd("ext", "pushpulldock", "ppoutline.js")) && /data-act="origin"/.test(rd("ext", "pushpulldock", "ppoutline.js")) && /node: \(k\) => nodesByKey\[k\]/.test(rd("ext", "pushpulldock", "ppoutline.js")));
check("ppview.js: the grid and axes reachable (V.grid / V.axesGroup) and kept hidden while Origin is hidden", /V\.grid = grid;/.test(rd("ext", "pushpulldock", "ppview.js")) && /V\.axesGroup = axes;/.test(rd("ext", "pushpulldock", "ppview.js")) && (rd("ext", "pushpulldock", "ppview.js").match(/V\.originHidden/g) || []).length >= 4);
check("ppdock.js: View ▾ ▸ ◫ Layout entries go to PPBrowser.set", /v\.startsWith\("layout:"\)[\s\S]{0,120}root\.PPBrowser\.set\(v\.slice\(7\)\)/.test(rd("ext", "pushpulldock", "ppdock.js")));
check("ppfacemenu.js: a right-click opens the ring, the face's own menu under it", /root\.PPMarking\.open\(\[ev\.clientX, ev\.clientY\], p\)/.test(rd("ext", "pushpulldock", "ppfacemenu.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
