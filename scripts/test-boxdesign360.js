#!/usr/bin/env node
/* bitGen Studio 3.360.0: 🎯 GOAL MODE DESIGNS THE BOX (the packaging road's step 4). "a box for 6 soaps, eco brand, green" -> a packaging
 * designer LLM (NEW lib/boxBrief.js) picks the box style + inside size and writes every panel's copy and layout -> the page (NEW
 * ext/imageeditdock/pcboxdesign.js) makes the blank in the Sketcher, sends it to the image editor and fills each panel IN ITS OWN UPRIGHT
 * FRAME (a lid turned 180°, a tray's end wall 90°), inside the 3 mm safe band; the goal's NEW editor_box tool does it in one step.
 * Pure parts here; the real run: scripts/test-boxdesign360-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const BB = require(path.join(ROOT, "lib", "boxBrief.js")), PB = require(path.join(ROOT, "ext", "imageeditdock", "pcboxdesign.js"));
const G = require(path.join(ROOT, "ext", "pushpulldock", "ppboxgen.js")), N = require(path.join(ROOT, "ext", "pushpulldock", "ppnet.js")), V = require(path.join(ROOT, "ext", "imageeditdock", "pcboxview.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, e) => Math.abs(a - b) <= (e == null ? 1e-6 : e);

(async () => {
  // ---- the brief
  check("isBox: a box / carton / packaging brief is a box; a text box or a checkbox is not",
    BB.isBox("a box for 6 handmade soaps") && BB.isBox("packaging for my candles") && BB.isBox("Design a carton for tea") && BB.isBox("a gift box for chocolates")
    && !BB.isBox("add a text box to the poster") && !BB.isBox("tick the checkbox") && !BB.isBox("a poster for the jazz night"));
  const M = BB.messages("a box for 6 soaps, eco brand Fern & Stone"), sys = M[0].content;
  check("the designer is told: the 4 styles, the INSIDE size with room, the panels' names and sizes, shares of the SAFE area, text size in mm, placeholders, ONE palette",
    /"rte" reverse tuck end/.test(sys) && /"tray"/.test(sys) && /"sleeve"/.test(sys) && /INSIDE size in mm/.test(sys) && /Front and Back \(L wide × H tall\)/.test(sys)
    && /SHARES of the panel's SAFE area/.test(sys) && /letter height in MILLIMETRES/.test(sys) && /\[Barcode\]/.test(sys) && /NEVER ask for text/.test(sys) && M[1].content.startsWith("BRIEF: a box for 6 soaps"));
  const ex = JSON.parse(sys.slice(sys.indexOf("{\n \"title\"")));
  const nx = PB.normBox(ex);
  check("…its example parses and makes a box (rte 186 × 64 × 52 card50, all six panels)", nx.box.style === "rte" && nx.box.L === 186 && nx.box.stock === "card50" && Object.keys(nx.panels).length === 6 && nx.panels.Front.layers.length === 5, nx.box);
  check("parseSpec: the JSON in a ```json fence; a reply without a box or panels is not a spec",
    !!BB.parseSpec("Here:\n```json\n" + JSON.stringify(ex) + "\n```") && BB.parseSpec('{"layers": []}') === null && BB.parseSpec("no") === null && BB.parseSpec('{"box": {"style": "rte"}}') === null);

  // ---- normBox
  const n1 = PB.normBox({ box: { style: "Reverse tuck end", length: 90, width: 40, height: "abc", stock: "E-flute corrugated" }, panels: { "front panel": { layers: [{ type: "text", text: "Hi" }] }, lid: { background: "#112233", layers: [] }, "back side": { layers: [] }, Nope: { layers: [] } } });
  check("normBox: the style and stock from words (Reverse tuck end -> rte, E-flute -> eflute), a size that is not a number -> the default, panels named as the box names them (front panel -> Front, lid -> Top)",
    n1.box.style === "rte" && n1.box.stock === "eflute" && n1.box.L === 90 && n1.box.W === 40 && n1.box.H === 120 && Object.keys(n1.panels).sort().join() === "Back,Front,Top" && n1.panels.Top.background.color === "#112233", n1);
  const n2 = PB.normBox({ box: { style: "gift tray", L: 2, W: 9000, H: 33.3, lid: true }, panels: { Top: { layers: [{ text: "x" }] }, Bottom: { layers: [{ text: "y" }] }, front: { layers: [] } } });
  check("…a tray: no Top (it has none - dropped), the Bottom kept; sizes kept to 10 - 600 mm in half millimetres; the lid only on a tray",
    n2.box.style === "tray" && n2.box.lid === true && n2.box.L === 10 && n2.box.W === 600 && n2.box.H === 33.5 && !n2.panels.Top && !!n2.panels.Bottom && PB.normBox({ box: { style: "rte", lid: true }, panels: {} }).box.lid === false, n2);
  check("canon / panelsFor: Front, Back, Left, Right, Top, Bottom; a tray shows 5, a sleeve 4",
    PB.canon("Left side") === "Left" && PB.canon("the base") === "Bottom" && PB.canon("Rear panel") === "Back" && PB.canon("??") === "" && PB.panelsFor("tray").length === 5 && PB.panelsFor("sleeve").join() === "Front,Right,Back,Left" && PB.panelsFor("ste").length === 6);
  const sz = PB.sizesOf({ style: "rte", L: 80, W: 50, H: 120, stock: "card50" }), szt = PB.sizesOf({ style: "tray", L: 80, W: 50, H: 30, stock: "card50" }), szs = PB.sizesOf({ style: "sleeve", L: 80, W: 50, H: 120, stock: "card50" });
  check("sizesOf: each panel upright, plus one stock thickness (rte Front 80.5 × 120.5, Top 80.5 × 50.5; tray no Top; a sleeve's height is its own)",
    sz.Front.join() === "80.5,120.5" && sz.Left.join() === "50.5,120.5" && sz.Top.join() === "80.5,50.5" && !szt.Top && szt.Bottom.join() === "80.5,50.5" && szs.Front.join() === "80.5,120", { sz, szt, szs });

  // ---- design(): one retry on a broken reply, the spec normalized
  let calls = 0;
  const good = Object.assign({}, ex, { box: { style: "tuck", L: 120, W: 40, H: 40, stock: "card" } });
  const d = await BB.design({}, { brief: "a box for 3 candles", complete: async () => (++calls === 1 ? { ok: true, text: "Sure! a lovely box" } : { ok: true, text: "```json\n" + JSON.stringify(good) + "\n```" }) });
  check("design(): a reply that is not the JSON is asked again; the second is normalized (tuck -> rte, card -> card50) and the panel sizes come with it",
    d.ok && calls === 2 && d.spec.box.style === "rte" && d.spec.box.stock === "card50" && d.sizes.Front.join() === "120.5,40.5" && (await BB.design({}, { brief: "" })).ok === false, d.ok ? d.spec.box : d);

  // ---- the frames: a panel's upright frame on the Outside page
  const frames = (style, L, W, H) => {
    const n = G.netOf({ style, L, W, H }), sp = N.splitNet(n.polys, n.bends), P = V.panelsOf(sp, n.labels), pg = V.pageOf(n.polys, 3), kx = 10, face = V.outsideFace(n.bends);
    const bx = { net: sp, pg, kx, ky: kx }, F = {};
    P.filter((p) => !p.hidden).forEach((p) => { F[p.name] = PB.frameOf(bx, p, face, 3); F[p.name].bbox = (() => { const pts = V.regionTris(sp, p.r).flat().map((q) => V.toPx(q, face, pg, kx, kx)); const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; })(); });
    return F;
  };
  const R = frames("rte", 80, 50, 120), T = frames("tray", 80, 50, 30);
  check("frameOf: the Front stands upright (0°), 80.5 × 120.5 mm at 10 px / mm, its safe area 3 mm in", R.Front.rot === 0 && near(R.Front.w, 805, 1e-6) && near(R.Front.h, 1205, 1e-6) && near(R.Front.safe[0], 30) && near(R.Front.safe[2], 745), R.Front);
  check("…the Top lid is turned 180° (it reads toward the back): its upright top-left is the page's bottom-right corner of the lid",
    R.Top.rot === 180 && near(R.Top.w, 805, 1e-6) && near(R.Top.h, 505, 1e-6) && near(R.Top.o[0], R.Top.bbox.x1, 1e-6) && near(R.Top.o[1], R.Top.bbox.y1, 1e-6), { o: R.Top.o, bbox: R.Top.bbox });
  check("…a tray's end walls are turned a quarter (90° / 270°), the long walls 0° / 180°, the Bottom upright",
    [90, 270].includes(T.Left.rot) && [90, 270].includes(T.Right.rot) && T.Left.rot !== T.Right.rot && [0, 180].includes(T.Front.rot) && near(T.Left.w, 505, 1e-6) && near(T.Left.h, 305, 1e-6), { L: T.Left.rot, R: T.Right.rot, F: T.Front.rot, B: T.Back.rot, Bo: T.Bottom.rot });
  const inBox = (b, bb, e) => b.x >= bb.x0 - (e || 0.5) && b.y >= bb.y0 - (e || 0.5) && b.x + b.w <= bb.x1 + (e || 0.5) && b.y + b.h <= bb.y1 + (e || 0.5);
  check("ptOf / boxOf: the whole frame maps onto the panel's own place on the page (every style)", ["Front", "Back", "Left", "Right", "Top", "Bottom"].every((k) => { const f = R[k], b = PB.boxOf(f, 0, 0, f.w, f.h); return near(b.x, f.bbox.x0, 1e-6) && near(b.y, f.bbox.y0, 1e-6) && near(b.x + b.w, f.bbox.x1, 1e-6) && near(b.y + b.h, f.bbox.y1, 1e-6); })
    && ["Bottom", "Front", "Back", "Left", "Right"].every((k) => { const f = T[k], b = PB.boxOf(f, 0, 0, f.w, f.h); return inBox(b, f.bbox, 1e-6) && near(b.w * b.h, (f.bbox.x1 - f.bbox.x0) * (f.bbox.y1 - f.bbox.y0), 1); }));

  // ---- placeSide: the layers laid out upright in the panel, turned with it on the page
  const meas = (t, s, z) => String(s).length * z * 0.55;
  const top = PB.placeSide({ background: { color: "#2f5d3a" }, layers: [{ type: "shape", name: "Corner", shape: "rect", x: 0, y: 0, w: 0.5, h: 0.2, fill: "#ff0000", gradient: { angle: 180, stops: ["#000000", "#ffffff"] }, shadow: { angle: 120, opacity: 0.5 } },
    { type: "text", name: "Brand", text: "FERN & STONE", x: 0, y: 0.3, w: 1, size: 6, align: "center" }, { type: "image", name: "Leaf", prompt: "a fern leaf", x: 0.6, y: 0.5, w: 0.4, h: 0.5 }] }, R.Top, meas, "Top");
  const L = (n) => top.layers.find((l) => l.name === "Top · " + n), f = R.Top;
  check("the panel's background covers the whole panel (named for it)", L("Background").box.x === f.bbox.x0 && near(L("Background").box.w, f.bbox.x1 - f.bbox.x0, 1e-6) && L("Background").fill === "#2f5d3a", L("Background"));
  const c = L("Corner");
  check("…on the 180° lid, the layout's top-left corner lands at the page's bottom-right of the lid, inside the 3 mm band (30 px)",
    near(c.box.x + c.box.w, f.bbox.x1 - 30, 1e-6) && near(c.box.y + c.box.h, f.bbox.y1 - 30, 1e-6) && near(c.box.w, 0.5 * 745, 1e-6) && near(c.box.h, 0.2 * 445, 1e-6), { box: c.box, bbox: f.bbox });
  check("…its gradient and its shadow's light turn with the panel (the gradient's angle - 180°, the shadow's 120° -> -60°)", c.gradient.angle === (90 - 180) - 180 && c.shadow.angle === 120 - 180, { g: c.gradient, s: c.shadow });
  const t = L("Brand");
  check("…the text: 6 mm letters (60 px), turned 180° round its own centre, that centre on the lid's middle line", t.rot === 180 && t.size === 60 && t.align === "center" && near(t.x, (f.bbox.x0 + f.bbox.x1) / 2, 1) && t.y > f.bbox.y0 && t.y < f.bbox.y1, t);
  const im = L("Leaf");
  check("…an AI picture: its box on the page, turned 180°, its upright size kept (lw × lh) - and it is queued", im.rot === 180 && near(im.lw, 0.4 * 745, 1e-6) && near(im.lh, 0.5 * 445, 1e-6) && inBox(im.box, f.bbox) && top.waits.length === 1 && top.waits[0].prompt === "a fern leaf" && top.waits[0].rot === 180, im);
  const tw = T.Left, side = PB.placeSide({ layers: [{ type: "shape", name: "Arrow", shape: "triangle", x: 0.1, y: 0.1, w: 0.3, h: 0.5, fill: "#00ff00" }, { type: "image", name: "Pic", prompt: "p", x: 0, y: 0, w: 1, h: 0.5 },
    { type: "shape", name: "Line", shape: "line", x: 0, y: 0.5, w: 1, h: 0, stroke: { color: "#000000", width: 0.5 } }, { type: "text", name: "Name", text: "Soap", x: 20, y: 5, w: 30, size: 4 }] }, tw, meas, "Left");
  const S = (n) => side.layers.find((l) => l.name === "Left · " + n);
  check("…on a tray's quarter-turned wall a triangle becomes a path of its 3 turned corners (it still points to the panel's up), all inside the wall",
    S("Arrow").path && S("Arrow").path.subs[0].pts.length === 3 && S("Arrow").path.subs[0].pts.every((q) => q.x >= tw.bbox.x0 && q.x <= tw.bbox.x1 && q.y >= tw.bbox.y0 && q.y <= tw.bbox.y1), S("Arrow"));
  check("…a picture across the wall: on the page its box is turned (w ↔ h), upright it is lw × lh", near(S("Pic").box.w, S("Pic").lh, 1e-6) && near(S("Pic").box.h, S("Pic").lw, 1e-6) && [90, 270].includes(S("Pic").rot), S("Pic"));
  check("…a line's ends both turned (it runs across the wall); a stroke width in mm (0.5 mm = 5 px); numbers over 1.5 are mm (x 20 mm, text 4 mm = 40 px)",
    near(Math.abs(S("Line").box.w), 0, 1e-6) && near(Math.abs(S("Line").box.h), tw.safe[2], 1e-6) && S("Line").line.width === 5 && S("Name").size === 40, { line: S("Line"), name: S("Name") });
  const pl = PB.prepLayers([{ type: "text", text: "a", size: 0.04 }, { type: "shape", shape: "rect", x: 0.2, y: 15, w: 1, stroke: { color: "#000", width: 0.05 } }], { kx: 2.83 });
  check("prepLayers: a text size under 0.5 stays a share; a hairline never falls to 1.5 px or less (pcdesign would read it as a share)", pl[0].size === 0.04 && pl[0].w === 1 && pl[1].x === 0.2 && near(pl[1].y, 15 * 2.83) && pl[1].stroke.width === 1.6, pl);

  // ---- the goal's tool, and the wiring
  const ET = require(path.join(ROOT, "lib", "editorAgentTools.js"));
  let sent = null; const ctx = { core: {}, llm_file: "x.gguf", app: async (q) => { sent = q.action; return { ok: true, result: JSON.stringify({ did: "designed the box Fern", box: { style: "rte", L: 186, W: 64, H: 52 }, panels: [{ panel: "Front", layers: ["Brand", "Hero"] }, { panel: "Top", layers: ["Brand"] }], skipped: [], generating: [{ layer: "Front · Hero" }] }) }; } };
  BB.setComplete(async () => ({ ok: true, text: JSON.stringify(ex) }));
  const tr = await ET.TOOLS.editor_box.run({ brief: "a box for 6 soaps" }, ctx); BB.setComplete(null);
  check("🎯 editor_box: the box designer writes the spec (the goal's own LLM), the page builds it (do editor_box, the spec normalized), what it made comes back",
    sent && sent.do === "editor_box" && sent.spec.box.style === "rte" && Object.keys(sent.spec.panels).length === 6 && tr.did === "designed the box Fern" && tr.panel_sizes_mm.Front.join() === "186.5,52.5" && ctx.appDone.some((x) => /rte 186×64×52 mm, 3 layers on 2 panels, 1 AI picture/.test(x)) && /ONCE for such a goal/.test(ET.TOOLS.editor_box.about) && /a box \/ packaging is editor_box/.test(ET.TOOLS.editor_design.about), { sent: sent && sent.do, tr, done: ctx.appDone });
  const GA = rd("lib/goalAgent.js"), PT = rd("ext/promptdock/ptapp.js"), AG = rd("ext/imageeditdock/pcagent.js"), X = JSON.parse(rd("ext/imageeditdock/ext.json")).scripts, IE = rd("ext/imageeditdock/imageedit.js"), PD = rd("ext/imageeditdock/pcdesign.js"), BD = rd("ext/imageeditdock/pcboxdesign.js");
  check("…the planner is told: a box / carton / package = ONE editor_box step; the page opens the editor for it; pcagent does editor_box and its state names the box's panels",
    /plan ONE step: editor_box with the user's whole request/.test(GA) && /if \(act\.do === "editor_box"\) await showEditor\(\);/.test(PT) && /x\.do === "editor_box"/.test(AG) && /PB\.run\(E, x\.spec \|\| \{\}/.test(AG) && /panels: \(bx\.panels \|\| \[\]\)\.filter\(\(q\) => !q\.hidden\)/.test(AG));
  check("…pcboxdesign.js right after pcdesign.js, installed by the editor (File ▸ 📦 Design a Box from a Brief… -> POST /api/design/box)",
    X.indexOf("pcboxdesign.js") === X.indexOf("pcdesign.js") + 1 && /win\.PCBoxDesign\.install\(E\)/.test(IE) && /addCmd\("file\.boxbrief", "📦 Design a Box from a Brief…"/.test(BD) && /app\.post\("\/api\/design\/box"/.test(rd("routes/design.js")) && /fetch\("\/api\/design\/box"/.test(BD));
  check("…the run: the Sketcher started if need be, the blank made, 📦 opened and sent to the editor, the panels filled under the guide + dieline in ONE undo step, the pictures expected by the designer",
    /await root\.PPBoxGen\.make\(s\.box\)/.test(BD) && /await root\.PPNet\.open\(so\)/.test(BD) && /await root\.PPNet\.designInEditor\(\)/.test(BD) && /S\.layers\.splice\(1, 0, \.\.\.made\)/.test(BD) && /PD\.expect\(r\.waits, s\.title\)/.test(BD) && /root\.toggleDockGone\("pushpulldock", "tX_pushpulldock"\)/.test(BD) && /busy\("🎯 Designing the box - "/.test(BD));
  check("pcdesign.js: a picture on a turned panel is drawn upright in it and turned with it (drawCover p.rot); expect() takes another builder's pictures",
    /if \(rot\) \{ g\.translate\(p\.box\.x \+ p\.box\.w \/ 2, p\.box\.y \+ p\.box\.h \/ 2\); g\.rotate\(rot \* Math\.PI \/ 180\);/.test(PD) && /function expect\(list, docName\)/.test(PD) && (PD.match(/drawCover\(g, img, p\);/g) || []).length === 2);
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: the run - " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
