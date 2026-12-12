#!/usr/bin/env node
/* bitGen Studio 3.329.0: 🧩 THE JIGSAW ENGINE (ext/imageeditdock/pcpuzzle.js) - Tim: "in any layer add an effect(filter) to create puzzle
 * pieces, allow user to select some pieces and remove them ... a choice of a few styles ... broken tile mosaic, removed pieces should
 * leave a clean hole ... a slider ... for depth and fillet" + "draw a puzzle layer over a layer so it can be cut out (laser/cnc/vinyl)".
 * The four styles cover the box exactly (the pieces' areas add up to it), every inside edge is shared by exactly two pieces (one uses it
 * forwards, the other backwards - so they fit), knobs per style, the same seed = the same cut, pieceAt, the cut lines each once as .svg
 * (mm) and .dxf, the distance field + the light and shade of DEPTH / FILLET, and the wiring (pcdoc.styled cuts the holes BEFORE the
 * shadows). The real run: scripts/test-ie332900-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const IE = path.join(__dirname, "..", "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const BOX = [20, 30, 600, 400], same = (a, b) => a.length === b.length && a.every((s, i) => s.every((v, k) => Math.abs(v - b[i][k]) < 1e-9));

const G = {}; for (const st of Object.keys(P.STYLES)) G[st] = P.generate({ style: st, rows: 4, cols: 6, seed: 7, knob: 22, box: BOX });
check("the styles: classic, square knobs, wonky, broken tiles (+ 🌀 unique, 3.346.0)", JSON.stringify(Object.keys(P.STYLES)) === '["classic","square","wonky","broken","unique"]');
check("a 4 x 6 puzzle = 24 pieces in every style", Object.values(G).every((g) => g.pieces.length === 24), Object.values(G).map((g) => g.pieces.length));
check("the pieces cover the box exactly - their areas add up to 600 x 400 (each style), none empty",
  Object.values(G).every((g) => Math.abs(g.pieces.reduce((a, p) => a + p.area, 0) - 240000) < 240 && g.pieces.every((p) => p.area > 1000)), Object.values(G).map((g) => Math.round(g.pieces.reduce((a, p) => a + p.area, 0))));
const cl = G.classic, inner = cl.edges.filter((e) => !e.border);
check("classic: 58 edges, made once each - 38 inside (each between two pieces), 20 on the border (one piece)", cl.edges.length === 58 && inner.length === 38 && inner.every((e) => e.p.length === 2) && cl.edges.filter((e) => e.border).every((e) => e.p.length === 1), [cl.edges.length, inner.length]);
const fits = (g) => g.edges.filter((e) => !e.border).every((e) => {
  const [a, b] = e.p.map((id) => g.pieces[id]), has = (pc, segs) => { const n = segs.length; for (let i = 0; i + n <= pc.segs.length; i++) if (same(pc.segs.slice(i, i + n), segs)) return true; return false; };
  const fw = P.revSegs(e.segs); return (has(a, e.segs) && has(b, fw)) || (has(b, e.segs) && has(a, fw));
});
check("neighbours FIT: each inside edge is in one piece forwards and the other backwards (classic, square, wonky, broken)", ["classic", "square", "wonky", "broken"].every((s) => fits(G[s])));
const segsOf = (g) => g.edges.filter((e) => !e.border).map((e) => e.segs.length);
check("knobs: classic / wonky 6 Béziers an inside edge (shoulder, neck, head, head, neck, shoulder), square 9 straight sides, border edges straight",
  segsOf(G.classic).every((n) => n === 6) && segsOf(G.wonky).every((n) => n === 6) && segsOf(G.square).every((n) => n === 9) && G.classic.edges.filter((e) => e.border).every((e) => e.segs.length === 1));
const bump = (g) => g.edges.filter((e) => !e.border).map((e) => { const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), nx = -(e.b[1] - e.a[1]) / L, ny = (e.b[0] - e.a[0]) / L; return Math.max(...P.flattenSegs(e.segs, 1).map(([x, y]) => Math.abs((x - e.a[0]) * nx + (y - e.a[1]) * ny))) / L; });
check("the knobs stand out about the Knob % (22 % of a side), both ways (some in, some out)", bump(G.classic).every((v) => v > 0.17 && v < 0.27) && new Set(G.classic.edges.filter((e) => !e.border).map((e) => Math.sign(((e.segs[2][6] - e.a[0]) * -(e.b[1] - e.a[1]) + (e.segs[2][7] - e.a[1]) * (e.b[0] - e.a[0]))))).size === 2, bump(G.classic).slice(0, 5));
const br = G.broken;
check("broken tiles: no knobs - jagged cracks, every crack shared by two tiles, the border by one", br.edges.filter((e) => !e.border).every((e) => e.p.length === 2 && e.segs.length >= 2) && br.edges.filter((e) => e.border).every((e) => e.p.length === 1), br.edges.length);
check("the same seed = the same cut; another seed = another", JSON.stringify(P.generate({ style: "wonky", rows: 3, cols: 3, seed: 11, box: [0, 0, 300, 300] }).pieces.map((p) => p.segs)) === JSON.stringify(P.generate({ style: "wonky", rows: 3, cols: 3, seed: 11, box: [0, 0, 300, 300] }).pieces.map((p) => p.segs))
  && JSON.stringify(P.generate({ style: "wonky", rows: 3, cols: 3, seed: 11, box: [0, 0, 300, 300] }).pieces[4].segs) !== JSON.stringify(P.generate({ style: "wonky", rows: 3, cols: 3, seed: 12, box: [0, 0, 300, 300] }).pieces[4].segs));
const cw = 100, ch = 100, mids = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) mids.push(P.pieceAt(cl, BOX[0] + (c + 0.5) * cw, BOX[1] + (r + 0.5) * ch));
check("pieceAt: the middle of each cell is its own piece (reading order); outside the box = -1; broken tiles: each tile's middle is itself",
  mids.every((v, i) => v === i) && P.pieceAt(cl, 5, 5) === -1 && br.pieces.every((p) => P.pieceAt(br, p.cx, p.cy) === p.id), mids);
const n = P.norm({ rows: 0, cols: 99, knob: 90, depth: -5, fillet: "x", style: "zig", removed: [3, 3, -1, 2.2, "5"], seamColor: "red", box: [1, 2, 0, 5] });
check("norm: rows / cols 1..60, knob 5..40, depth 0..100, a bad fillet = 5, an unknown style = classic, removed unique ids, a bad colour / box dropped",
  n.rows === 1 && n.cols === 60 && n.knob === 40 && n.depth === 0 && n.fillet === 5 && n.style === "classic" && JSON.stringify(n.removed) === "[2,3,5]" && n.seamColor === "#000000" && n.box === null, n);
const sub = P.subOf(cl.pieces[7].segs, true);
check("a piece as a path sub-path: closed, one anchor per Bézier, handles absolute (out = the segment's first control)", sub.closed && sub.pts.length === cl.pieces[7].segs.length && sub.pts[1].ox === cl.pieces[7].segs[1][2] && sub.pts[1].ix === cl.pieces[7].segs[0][4]);
const ed = P.edgesOf(cl, true), edIn = P.edgesOf(cl, false), svg = P.svgOf(ed, 640, 460, 25.4 / 150, "t"), dxf = P.dxfOf(edIn, 460, 25.4 / 150);
check("cut lines: every edge once (58 with the border, 38 without); the .svg in mm (640 px at 150 dpi = 108.373 mm), one M per edge, red hairline",
  ed.length === 58 && edIn.length === 38 && /width="108\.373mm"/.test(svg) && (svg.match(/M/g) || []).length === 58 && /stroke="#ff0000"/.test(svg), svg.slice(0, 200));
const firstV = dxf.split("\n"), vi = firstV.indexOf("VERTEX");
check("the .dxf: a POLYLINE per edge on layer CUT, $INSUNITS 4 (mm), y up from the page's bottom",
  (dxf.match(/\nPOLYLINE\n/g) || []).length === 38 && /\$INSUNITS\n70\n4/.test(dxf) && Math.abs(+firstV[vi + 6] - (460 - edIn[0].segs[0][1]) * 25.4 / 150) < 0.01 && /EOF\n$/.test(dxf), firstV.slice(vi, vi + 8));
const W = 21, H = 5, on = new Uint8Array(W * H); for (let y = 0; y < H; y++) on[y * W + 10] = 1;
const d = P.distField(on, W, H, 50), rl = P.reliefRGBA(d, W, H, { depth: 80, fillet: 4, light: 180 }), at = (x) => [rl[(2 * W + x) * 4], rl[(2 * W + x) * 4 + 3]];
check("the distance field: px from the nearest cut (0 on it, 3 three px away)", d[2 * W + 10] === 0 && Math.abs(d[2 * W + 13] - 3) < 1e-6 && Math.abs(d[2 * W + 6] - 4) < 1e-6, [d[2 * W + 13], d[2 * W + 6]]);
check("DEPTH + FILLET: light from the left - the rounded edge facing it is lit (white), the one facing away shaded (black), flat beyond the fillet",
  at(12)[0] === 255 && at(12)[1] > 60 && at(8)[0] === 0 && at(8)[1] > 60 && at(18)[1] === 0 && at(2)[1] === 0, [at(12), at(8), at(18)]);
const r0 = P.reliefRGBA(d, W, H, { depth: 0, fillet: 4 });
check("DEPTH 0 = no shading; a bigger FILLET = a wider rounding", r0.every((v) => v === 0) && P.reliefRGBA(d, W, H, { depth: 80, fillet: 8, light: 180 })[(2 * W + 16) * 4 + 3] > 0 && at(16)[1] === 0);

const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8"), DOC = fs.readFileSync(path.join(IE, "pcdoc.js"), "utf8"), IEJ = fs.readFileSync(path.join(IE, "imageedit.js"), "utf8"), UI = fs.readFileSync(path.join(IE, "pcui.js"), "utf8"), EX = JSON.parse(fs.readFileSync(path.join(IE, "ext.json"), "utf8"));
check("pcdoc.styled: the removed pieces cut out BEFORE the shadows (a clean hole the drop shadow falls into), the shading after the gloss",
  DOC.indexOf("PZ.cutContent(env, L, content, pz, W, H)") > 0 && DOC.indexOf("PZ.cutContent(env, L, content, pz, W, H)") < DOC.indexOf("for (const s1 of shs)") && DOC.indexOf("PZ.drawRelief(env, L, content, pz, W, H, g") > DOC.indexOf("RF.glossCanvas(env, content, rf, W, H)"));
check("the page: the 🧩 Puzzle tool in the G group after Reflection (its icon), Filter ▸ 🧩 Puzzle Pieces…, depth + fillet on the bar, installed, loads after pcexplode.js",
  /\["reflect", "[^"]+"\], \["puzzle", "Puzzle Tool/.test(UI) && /\n {4}puzzle: '<path/.test(UI) && /addCmd\("flt\.puzzle", "🧩 Puzzle Pieces…"/.test(SRC) && /rng\("depth", "Depth"/.test(SRC) && /rng\("fillet", "Fillet"/.test(SRC)
  && /win\.PCPuzzle\.install\(E\)/.test(IEJ) && EX.scripts.indexOf("pcpuzzle.js") === EX.scripts.indexOf("pcexplode.js") + 1);
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
