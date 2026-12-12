#!/usr/bin/env node
/* bitGen Studio 3.346.0: 🌀 the Unique jigsaw cut, 🧸 round frame corners, 🔩 / 🪟 / 🧱 bullet holes each one different, 🎛 the Puzzle
 * tool's presets (ext/imageeditdock/pcpuzzle.js, NEW ext/imageeditdock/pcpzpresets.js). Tim, with pictures of jigsaw cuts (a 70-piece XL,
 * a 260-piece "Unique" landscape, a kids' tray puzzle), shattered glass and bullet holes in metal: "can we add these puzzle shapes,
 * bulletholes and presets to our puzzle tool - for bulletholes every hole clicked to be random". The real run: scripts/test-pz346-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), IE = path.join(ROOT, "ext", "imageeditdock");
const P = require(path.join(IE, "pcpuzzle.js")), PR = require(path.join(IE, "pcpzpresets.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const SRC = fs.readFileSync(path.join(IE, "pcpuzzle.js"), "utf8");
const BOX = [20, 30, 600, 400], AREA = 600 * 400, same = (a, b) => a.length === b.length && a.every((s, i) => s.every((v, k) => Math.abs(v - b[i][k]) < 1e-9));
const area = (g) => g.pieces.reduce((a, p) => a + p.area, 0);
const closed = (g) => g.pieces.every((pc) => pc.segs.every((s, i) => { const n = pc.segs[(i + 1) % pc.segs.length]; return Math.hypot(s[6] - n[0], s[7] - n[1]) < 1e-6; }));
const fits = (g) => g.edges.filter((e) => !e.border).every((e) => {
  const [a, b] = e.p.map((id) => g.pieces[id]), has = (pc, segs) => { const n = segs.length; for (let i = 0; i + n <= pc.segs.length; i++) if (same(pc.segs.slice(i, i + n), segs)) return true; return false; };
  const bw = P.revSegs(e.segs); return e.p.length === 2 && ((has(a, e.segs) && has(b, bw)) || (has(b, e.segs) && has(a, bw)));
});

// 🌀 Unique
const U = P.generate({ style: "unique", rows: 4, cols: 6, seed: 7, knob: 26, box: BOX }), U2 = P.generate({ style: "unique", rows: 13, cols: 20, seed: 3, knob: 26, box: BOX });
check("🌀 Unique is a style (after the four of 3.329.0); 4 x 6 = 24 pieces, 13 x 20 = 260 - and they cover the box exactly, every loop closed",
  P.STYLES.unique && Object.keys(P.STYLES).join() === "classic,square,wonky,broken,unique" && U.pieces.length === 24 && U2.pieces.length === 260 && Math.abs(area(U) - AREA) < 2 && Math.abs(area(U2) - AREA) < 2 && closed(U) && closed(U2), [U.pieces.length, U2.pieces.length, area(U), area(U2)]);
check("…neighbours FIT: every inside edge is made once, in one piece forwards and the other backwards; the border in one piece", fits(U) && fits(U2) && U2.edges.filter((e) => e.border).every((e) => e.p.length === 1));
const w = U2.pieces.map((p) => p.bb[2] - p.bb[0]), many = U2.pieces.filter((p) => p.edges.length > 4).length;
check("…not a grid: pieces of their own widths (the widest over 1.8 x the narrowest) and many meet more than one piece above or below (over 4 edges)",
  Math.max(...w) / Math.min(...w) > 1.8 && many > 60, { ratio: Math.max(...w) / Math.min(...w), many });
const knobbed = U2.edges.filter((e) => !e.border && e.segs.length === 6).length, inside = U2.edges.filter((e) => !e.border).length;
check("…knobs on most inside edges (a short bit between two joints a bowed cut instead)", knobbed / inside > 0.7, [knobbed, inside]);
/** no piece lies over another: points inside each piece's outline (a 9 x 9 scan of its box) are that piece for pieceAt */
const inPoly = (x, y, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const a = Q[i], b = Q[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const noOverlap = (g) => { let bad = 0, n = 0; for (const pc of g.pieces) { const [x0, y0, x1, y1] = pc.bb; for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const x = x0 + ((x1 - x0) * i) / 10, y = y0 + ((y1 - y0) * j) / 10; if (!inPoly(x, y, pc.poly)) continue; n++; if (P.pieceAt(g, x, y) !== pc.id) bad++; } } return n > 5000 && bad === 0; };
check("…the same seed = the same cut, another seed another; no piece lies over another (pieceAt finds each piece at the points inside it)",
  JSON.stringify(P.generate({ style: "unique", rows: 4, cols: 6, seed: 7, knob: 26, box: BOX }).pieces.map((p) => p.segs)) === JSON.stringify(U.pieces.map((p) => p.segs))
  && JSON.stringify(P.generate({ style: "unique", rows: 4, cols: 6, seed: 8, knob: 26, box: BOX }).pieces[9].segs) !== JSON.stringify(U.pieces[9].segs)
  && noOverlap(U2));
// 🧸 round corners
const C0 = P.generate({ style: "classic", rows: 3, cols: 4, seed: 2, box: BOX }), C1 = P.generate({ style: "classic", rows: 3, cols: 4, seed: 2, corner: 40, box: BOX });
const rad = 0.4 * 0.6 * Math.min(600 / 4, 400 / 3), lost = 4 * (1 - Math.PI / 4) * rad * rad;
check("🧸 Corners: the frame's four corners round (radius = Corners % x 0.6 of a piece's side) - the area loses just those four corners, the pieces still close",
  Math.abs(area(C0) - AREA) < 1 && Math.abs(AREA - area(C1) - lost) < lost * 0.06 && closed(C1) && fits(C1) && C1.key !== C0.key, [area(C0), AREA - area(C1), lost]);
const cornerPcs = [0, 3, 8, 11].map((id) => C1.pieces[id]), arcs = C1.edges.filter((e) => e.border && e.segs.length > 1).length;
check("…the four corner pieces carry the arcs (the top / bottom border edges: arc + line), the middle pieces are as before; the cut lines (.svg) round too",
  arcs === 4 && cornerPcs.every((pc) => pc.segs.length === C0.pieces[pc.id].segs.length + 1) && same(C1.pieces[5].segs, C0.pieces[5].segs) && /C/.test(P.svgOf(P.edgesOf(C1, true), 640, 460, 0.2)), arcs);
const UC = P.generate({ style: "unique", rows: 4, cols: 6, seed: 7, knob: 26, corner: 30, box: BOX });
check("…on 🌀 Unique too; Corners 0..50 (a bad value = 0)", area(UC) < AREA - 50 && closed(UC) && fits(UC) && P.norm({ corner: 90 }).corner === 50 && P.norm({ corner: "x" }).corner === 0 && P.DEF.corner === 0);
// 🔫 every hole its own
const n = P.norm({ look: "bullets", holes: [[10, 20, 7, 5], [30, 40, 8, 6, 1], [50, 60, 9, 7, 9], [1, 2, 3, 4, "x"]], bulletKind: "lead", bulletVary: 200 });
check("🔫 a hole remembers what the bullet went through - [x, y, r, seed, kind] (0 glass, 1 torn metal, 2 a wall); a 3.339.0 hole [x, y, r, seed] is kept as it was (glass)",
  n.holes[0].join() === "10,20,7,5" && n.holes[1][4] === 1 && n.holes[2][4] === 2 && n.holes[3][4] === 0 && Object.keys(P.BKINDS).join() === "metal,glass,wall" && P.BKI.join() === "glass,metal,wall", n.holes);
check("…the next hole's Kind (🔩 torn metal by default - Tim's picture) and Vary (0..80 %, 40)", n.bulletKind === "metal" && n.bulletVary === 80 && P.DEF.bulletKind === "metal" && P.DEF.bulletVary === 40 && P.norm({ bulletKind: "wall" }).bulletKind === "wall");
check("…a click: its size within Vary % of Size, a new seed (its turn, petals / cracks / chips), the bar's Kind - every hole different",
  /const vary = \(Math\.random\(\) \* 2 - 1\) \* \(opt\.bulletVary \/ 100\), r = Math\.max\(1\.5, Math\.round\(\(opt\.bullet \/ 2\) \* \(1 \+ vary\)/.test(SRC) && /1 \+ Math\.floor\(Math\.random\(\) \* 99998\), Math\.max\(0, BKI\.indexOf\(opt\.bulletKind\)\)\]/.test(SRC)
  && /const HOLEART = \{ glass: glassHole, metal: metalHole, wall: wallHole \};/.test(SRC) && /function metalHole\(g, h\)/.test(SRC) && /function wallHole\(g, h\)/.test(SRC));
// 🎛 presets
check("🎛 the presets: jigsaws, kids' trays, glass breaks, bullet holes, glass and stone - each with a group and a name, the ids unique",
  PR.BUILTIN.length >= 15 && PR.GROUPS.every((g) => PR.BUILTIN.some((p) => p.group === g)) && new Set(PR.BUILTIN.map((p) => p.id)).size === PR.BUILTIN.length && ["unique70", "unique260", "tray12", "smash", "spider", "metal", "wallshots"].every((id) => PR.find(id)));
check("…every preset is a valid setting (its look survives norm; a jigsaw one cuts the style it names)",
  PR.BUILTIN.every((p) => { const o = P.norm(PR.patchOf(p, BOX)); return o.look === p.set.look && (o.look !== "pieces" || o.style === p.set.style); }));
const f260 = PR.fitCount(260, 480, 340), f1000 = PR.fitCount(1000, 300, 400), f70 = PR.fitCount(70, 800, 500);
check("…a piece COUNT is fitted to the layer (rows x cols near the count, near-square pieces): 260 on 480 x 340 mm, 1000 on a portrait, 70 on 800 x 500",
  Math.abs(f260.rows * f260.cols - 260) / 260 < 0.06 && f260.cols > f260.rows && Math.abs(f1000.rows * f1000.cols - 1000) / 1000 < 0.05 && f1000.rows > f1000.cols && Math.abs(f70.rows * f70.cols - 70) / 70 < 0.1
  && Math.abs((480 / f260.cols) / (340 / f260.rows) - 1) < 0.15, { f260, f1000, f70 });
const pu = PR.patchOf(PR.find("unique260"), BOX), gu = P.generate(Object.assign({}, pu, { seed: 4, box: BOX }));
check("…🌀 Unique 260 on a layer = a unique cut of about 260 pieces; 🧸 tray = round corners; FX presets set no rows / cols from a count",
  gu.pieces.length === pu.rows * pu.cols && Math.abs(gu.pieces.length - 260) < 16 && PR.patchOf(PR.find("tray12"), BOX).corner > 0 && PR.patchOf(PR.find("smash"), BOX).rows === 7, [gu.pieces.length, pu]);
const mem = {}, store = { get: (k, d) => (k in mem ? JSON.parse(mem[k]) : d), set: (k, v) => { mem[k] = JSON.stringify(v); } };
PR.saveUser(store, "My window", { look: "glass", lead: 9, removed: [1, 2], box: [0, 0, 5, 5], holes: [[1, 1, 3, 1]], picLayer: 7, mosaicLayer: 3 });
PR.saveUser(store, "Shots", { look: "bullets", bulletKind: "wall" }); PR.saveUser(store, "My window", { look: "glass", lead: 12 });
const ul = PR.userList(store);
check("💾 your own presets: saved by name (the same name replaces it), listed as ★ Yours (ids u:<name>), nothing of one layer kept (pieces out, box, holes, its picture layers)",
  ul.length === 2 && ul.every((p) => p.group === "★ Yours" && /^u:/.test(p.id)) && PR.find("u:My window", ul).set.lead === 12 && !("removed" in ul[1].set) && !("holes" in ul[1].set)
  && JSON.stringify(PR.cleanForSave({ removed: [1], box: [1], holes: [], impact: [0, 0], picLayer: 3, lead: 4 })) === '{"lead":4}', ul);
check("🗑 …and taken away", PR.deleteUser(store, "u:Shots") && PR.userList(store).length === 1 && !PR.deleteUser(store, "nope"));
// the page
const EXT = JSON.parse(fs.readFileSync(path.join(IE, "ext.json"), "utf8")).scripts;
check("the bar: 🎛 Preset ▾ first (+ 💾, 🗑 for yours), 🧸 Corners for the knob styles, 🔫 Kind + Vary; pcpzpresets.js loads right after pcpuzzle.js; E.puzzle.preset / savePreset / deletePreset",
  /data-pzpre="1"/.test(SRC) && /btn\("presetsave", "💾"/.test(SRC) && /h = pre \+ h;/.test(SRC) && /rng\("corner", "Corners", opt\.corner, 0, 50/.test(SRC) && /data-pzk="1"/.test(SRC) && /rng\("bulletVary", "Vary"/.test(SRC)
  && EXT.indexOf("pcpzpresets.js") === EXT.indexOf("pcpuzzle.js") + 1 && /opt: \(\) => Object\.assign\(\{\}, opt\), preset, savePreset, deletePreset[,} ]/.test(SRC));
check("…a preset's count waits for the layer it goes on (its shape), a preset on a puzzle layer redoes it at once (busy pill), bullet holes made stay",
  /function counted\(box\)/.test(SRC) && /norm\(Object\.assign\(\{\}, opt, counted\(box\), patch \|\| \{\}, \{ on: true, removed: \[\], box \}\)\)/.test(SRC) && /busy\("Setting up " \+ pr\.name/.test(SRC) && /if \(!\(was\.look === "bullets" && opt\.look === "bullets"\)\) p2\.removed = \[\];/.test(SRC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
