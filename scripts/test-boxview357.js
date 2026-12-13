#!/usr/bin/env node
/* bitGen Studio 3.357.0: 📦 a box designed in the image editor - Tim: "allow user the send flat box to image editor with the exact dimensions
 * so the user can design the box in image editor, allow user to split the view in image-editor so they can see a preview of the box open or
 * closed and orbit it. when user clicks a face on the box , select that face in the image editor flat image - both sides of the box can be
 * edited." Pure parts: ext/imageeditdock/pcboxview.js (the page, the mm -> px map of each face, which face is outside, a hit's face),
 * ext/pushpulldock/ppnet.js (the link it sends, outsideOf). The real run: scripts/test-boxview357-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const BV = require(path.join(ROOT, "ext", "imageeditdock", "pcboxview.js")), N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js")), PG = require(path.join(ROOT, "ext", "imageeditdock", "pcpages.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, e) => a.every((v, i) => Math.abs(v - b[i]) < (e || 1e-6));
// the 3.356 box net: base 60 x 40, walls 30 high, a lid on the back wall
const net = [[0, -30], [60, -30], [60, 0], [90, 0], [90, 40], [60, 40], [60, 70], [60, 110], [0, 110], [0, 70], [0, 40], [-30, 40], [-30, 0], [0, 0]];
const polys = [{ outer: net, holes: [] }];
const bends = [{ a: [0, 0], b: [60, 0], up: true, angle: 90 }, { a: [60, 40], b: [0, 40], up: true, angle: 90 }, { a: [0, 40], b: [0, 0], up: true, angle: 90 }, { a: [60, 0], b: [60, 40], up: true, angle: 90 }, { a: [60, 70], b: [0, 70], up: true, angle: 90 }];
const pg = BV.pageOf(polys, 3);
check("the page: the net's box (120 × 140 mm) + 3 mm bleed a side, origin at the bleed corner", near([pg.w, pg.h, pg.ox, pg.oy], [126, 146, 33, 33]), pg);
check("dpi: 300 when the sheet fits 8000 px a side (146 mm = 1724 px), lower for a big sheet (1 m -> 200 / 150 …)", BV.dpiFor(126, 146) === 300 && BV.dpiFor(1000, 600) === 200 && BV.dpiFor(2000, 1000) === 96 && BV.dpiFor(5000, 5000) === 72, [BV.dpiFor(1000, 600), BV.dpiFor(2000, 1000)]);
const px = PG.pagePx(PG.cleanPage({ preset: "Custom", wmm: pg.w, hmm: pg.h, dpi: 300 }));
check("…the page is that size in the editor's pages (Custom, its mm at 300 dpi: 1488 × 1724 px)", px.w === Math.round(126 / 25.4 * 300) && px.h === Math.round(146 / 25.4 * 300), px);
const kx = px.w / pg.w, ky = px.h / pg.h;
check("toPx: the top face - the net's corner (-30, -30) at the bleed in (3 mm), y down", near(BV.toPx([-30, -30], "top", pg, kx, ky), [3 * kx, (146 - 3) * ky], 1e-6), BV.toPx([-30, -30], "top", pg, kx, ky));
check("…the underside is mirrored side to side (it is seen turned over): x -> page width - x", near(BV.toPx([-30, -30], "under", pg, kx, ky), [(126 - 3) * kx, (146 - 3) * ky], 1e-6));
check("outsideFace: folded up (valleys) -> the underside is outside; folded down -> the top face; ppnet's outsideOf agrees", BV.outsideFace(bends) === "under" && BV.outsideFace(bends.map((b) => Object.assign({}, b, { up: false }))) === "top" && N.outsideOf(bends) === "under" && N.outsideOf([{ up: false }]) === "top");
const sp = N.splitNet(polys, bends);
const M = N.foldMats(sp, bends, 1), ctr = (r) => { const tri = BV.regionTris(sp, r).flat(); const c = tri.reduce((a, p) => [a[0] + p[0], a[1] + p[1]], [0, 0]).map((v) => v / tri.length); return N.apply(M[r], [c[0], c[1], 0]); };
const zs = Array.from({ length: sp.nReg }, (_, r) => ctr(r)[2]);
check("…and it is right: folded up, every wall's middle and the lid rise above the base (z > 0) - the top face looks into the box", zs.filter((z) => z > 10).length === 5 && zs.filter((z) => Math.abs(z) < 1e-6).length === 1, zs.map((z) => Math.round(z)));
check("regionTris: a panel's triangles cover its area (the base: 60 × 40)", Math.abs(BV.regionTris(sp, sp.root).reduce((A, t) => A + Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) / 2, 0) - 2400) < 1e-6);
const c = BV.ccw([0, 0], [0, 1], [1, 0]);
check("ccw: a clockwise triangle turned counter-clockwise (its front = the top face)", (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1]) > 0, c);
check("faceOfHit: the ray meets the normal head on = the top face, from behind = the underside", BV.faceOfHit([0, 0, 1], [0, 0, -1]) === "top" && BV.faceOfHit([0, 0, 1], [0, 0, 1]) === "under");
const so = { id: "s1", name: "Box" }, link = N.linkOf(so, { polys, bends, seams: [{ kind: "glue", pts: [[0, 0], [1, 1]] }] }, sp, { bleed: 3, stock: "#ffffff", faces: { top: "/passets/images/a.png", under: "" } }, { 2: 45 });
check("linkOf: plain data (JSON round trip), the fold set on the net (bend 2 at 45°) carried, the bleed, stock and faces", JSON.stringify(JSON.parse(JSON.stringify(link))) === JSON.stringify(link) && link.bends[2].angle === 45 && link.bends[0].angle === 90 && link.bleed === 3 && link.faces.top === "/passets/images/a.png" && link.net.nReg === sp.nReg && link.seams.length === 1, link.bends);
const I = rd("ext/imageeditdock/imageedit.js"), X = JSON.parse(rd("ext/imageeditdock/ext.json"));
check("the editor installs it (ext.json lists pcboxview.js; imageedit.js PCBoxView.install), 💾 / Ctrl+S on a box design goes back to the solid", X.scripts.includes("pcboxview.js") && /win\.PCBoxView\.install\(E\)/.test(I) && /S\.boxNet && E\.boxSave/.test(I));
const D = rd("ext/imageeditdock/pcdocs.js"), P = rd("ext/imageeditdock/pcpages.js"), G = rd("ext/imageeditdock/pcbgi.js");
check("the link is the document's (pcdocs DOC_KEYS + blank boxNet: null; pcpages DOC_ONLY - not a page's), kept in a .bgi", /"depthBack", "boxNet"\]/.test(D) && /boxNet: null/.test(D) && PG.DOC_ONLY.has("boxNet") && /m\.boxNet = clone\(S\.boxNet\)/.test(G) && /S\.boxNet = m\.boxNet && m\.boxNet\.net/.test(G));
const BX = rd("ext/imageeditdock/pcboxview.js");
check("the dieline is a CONTROL layer (seen, never printed / saved / sent) and locked", /L\.control = true; L\.locks = \{ all: true \}/.test(BX));
check("View ▸ 📦 Box preview (split view) - the pane beside the stage (3.358.0: a splitter between)", /addCmd\("view\.boxpreview", "📦 Box preview \(split view\)"/.test(BX) && /E\.stage\.after\(sp\); sp\.after\(p\)/.test(BX));   // 3.358.0: the splitter between them
const NT = rd("ext/pushpulldock/ppnet.js");
check("the 📦 window: 🎨 Design in the image editor; PPNet.applyFaces puts both faces on the solid without a rebuild; the print has a page per face", /id="pnDesign"/.test(NT) && /"📦 box artwork from the image editor", false\)/.test(NT) && /for \(const face of faces\)/.test(NT));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
