#!/usr/bin/env node
/* bitGen Studio 3.355.0: Tim's sheet metal answers - a GAUGE table (yes), a flange's Length = the wall only or the outside height, and
 * seam lines = ✂ slit / 🧴 glue / ┄ score "each type will be a different color" - each as a dropdown in its panel AND a right-click there
 * ("right click context menu for both or a dropdown in it's property panel offering the choice"). Pure parts here; the real build:
 * scripts/test-sheet355-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const B = require(path.join(ROOT, "static", "body3d.js")), SH = require(path.join(ROOT, "ext", "pushpulldock", "ppsheet.js")), F = require(path.join(ROOT, "ext", "pushpulldock", "ppflat.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
// gauges
check("GAUGES: sheet steel, galvanised, stainless, aluminium - the standard thicknesses (18 ga steel 1.214, alu 1.024, galv 1.311; 16 ga stainless 1.588)",
  Object.keys(SH.GAUGES).join() === "steel,galv,stainless,alu" && SH.gaugeMm("steel:18") === 1.214 && SH.gaugeMm("alu:18") === 1.024 && SH.gaugeMm("galv:18") === 1.311 && SH.gaugeMm("stainless:16") === 1.588 && SH.gaugeMm("steel:99") === null && SH.gaugeMm("x") === null);
const gl = SH.gaugeList("steel");
check("gaugeList: thickest first (3 ga), each \"18 ga - 1.214 mm\"; every table gets thinner as the number goes up",
  gl[0][0] === "steel:3" && gl.find((g) => g[0] === "steel:18")[1] === "18 ga - 1.214 mm" && Object.keys(SH.GAUGES).every((k) => SH.gaugeList(k).every((g, i, a) => i === 0 || g[2] < a[i - 1][2])), gl.slice(0, 2));
check("gaugeOf: the sheet's gauge only while its thickness still matches (a typed thickness leaves it)", SH.gaugeOf({ t: 1.214, gauge: "steel:18" }).n === 18 && SH.gaugeOf({ t: 1.5, gauge: "steel:18" }) === null && SH.gaugeOf({ t: 1.5 }) === null);
// the flange's length
check("setbackOf / wallOf: the outside height to the outer virtual sharp - the wall = Length - (r + t)·tan(angle/2): 90° = r + t, 45° = 0.414 (r + t), past 170° the wall itself; \"wall\" = Length",
  Math.abs(B.wallOf(30, 90, 1.5, 1.5, "outside") - 27) < 1e-9 && Math.abs(B.setbackOf(45, 1, 1) - 2 * Math.tan(Math.PI / 8)) < 1e-9 && B.setbackOf(175, 1, 1) === 0 && B.wallOf(30, 90, 1.5, 1.5, "wall") === 30 && B.wallOf(30, 90, 1.5, 1.5) === 30);
check("sheetOf: + len (the wall only unless \"outside\"); normFeature flange: lenRef \"\" (the sheet's) | wall | outside",
  B.sheetOf({ sheet: { t: 1, len: "outside" } }).len === "outside" && B.sheetOf({ sheet: { t: 1 } }).len === "wall" && B.normFeature({ type: "flange", refs: [] }).lenRef === "" && B.normFeature({ type: "flange", refs: [], lenRef: "outside" }).lenRef === "outside" && B.normFeature({ type: "flange", refs: [], lenRef: "x" }).lenRef === "");
const sq = { outer: [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [] };
const EXT = { type: "extrude", id: "b", sketch: "s", profiles: "all", dist: "2", dir: "one", mode: "new", name: "E" };
const body = (feats, sheet) => ({ params: [], features: [EXT].concat(feats).map(B.normFeature), sheet });
const flOf = (bd) => { const pl = B.plan(bd, () => ({ shapeProfiles: [sq] })); return { op: pl.job && pl.job.ops.find((o) => o.op === "flange"), err: pl.errors }; };
const fw = flOf(body([{ type: "flange", id: "f", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: "20" }], { t: 2, r: 2, k: 0.44 }));
const fo = flOf(body([{ type: "flange", id: "f", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: "20" }], { t: 2, r: 2, k: 0.44, len: "outside" }));
const fx = flOf(body([{ type: "flange", id: "f", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: "20", lenRef: "wall" }], { t: 2, r: 2, k: 0.44, len: "outside" }));
const fbad = flOf(body([{ type: "flange", id: "f", refs: [{ p: [100, 30, 1], n: [1, 0, 0] }], length: "3" }], { t: 2, r: 2, k: 0.44, len: "outside" }));
check("plan: the flange's wall = 20 (the wall only) | 16 (the sheet's rule = outside: 20 - (2 + 2)) | 20 (this flange's own: the wall); too short for the bend = said",
  fw.op.length === 20 && fo.op.length === 16 && fx.op.length === 20 && fbad.err.length && /outside height must be more than the bend \(4 mm at 90°\)/.test(fbad.err[0].msg), { fw: fw.op && fw.op.length, fo: fo.op && fo.op.length, fx: fx.op && fx.op.length, bad: fbad.err });
// seams
const sp = B.slitProfiles([[[0, 0], [10, 0], [10, 10]]], 0.4)[0], pts = sp.outer.map((s) => s.a.map((v) => Math.round(v * 100) / 100).join(","));
check("slitProfiles: a line widened to a closed strip the kerf wide, mitred at its corner, its area = length × kerf", pts.join(" ") === "0,0.2 9.8,0.2 9.8,10 10.2,10 10.2,-0.2 0,-0.2" && Math.abs(sp.area - 8) < 1e-9 && sp.outer.every((s, i, a) => s.b === a[(i + 1) % a.length].a), pts);
const nf = B.normFeature({ type: "surfsketch", id: "s", sketch: "k", use: "seam", seam: "glue" }), nd = B.normFeature({ type: "surfsketch", id: "s", sketch: "k", use: "seam" });
check("normFeature seam: use seam, its kind (slit / glue / score; unknown = score), a slit width 0.3 mm", nf.use === "seam" && nf.seam === "glue" && nf.kerf === "0.3" && nd.seam === "score" && B.SEAMS.join() === "slit,glue,score");
const sk = { s: { shapeProfiles: [sq] }, k: { shapeProfiles: [], shapePaths: [[[50, -40], [50, 100]]] } };
const seamOp = (kind, sheet) => { const pl = B.plan({ params: [], features: [EXT, { type: "surfsketch", id: "s", sketch: "k", use: "seam", seam: kind, at: { o: [0, 0, 2], x: [1, 0, 0], n: [0, 0, 1] } }].map(B.normFeature), sheet: sheet === undefined ? { t: 2, r: 2, k: 0.44 } : sheet }, (id) => sk[id] || null); return { op: pl.job && pl.job.ops.find((o) => o.op === "surfsketch"), err: pl.errors }; };
const sS = seamOp("slit"), sG = seamOp("glue"), sC = seamOp("score"), sN = seamOp("glue", null);
check("plan: ✂ slit = ⌧ cut through with the strip (its line kept); 🧴 glue / ┄ score = marked only (sketch); not sheet metal = said",
  sS.op.use === "cut" && sS.op.seam === "slit" && sS.op.profiles.length === 1 && sS.op.paths.length === 1 && sG.op.use === "sketch" && sG.op.seam === "glue" && sC.op.seam === "score" && sN.err.length && /a seam is for sheet metal/.test(sN.err[0].msg), { sS: sS.op && sS.op.use, sG: sG.op && sG.op.use, sN: sN.err });
const fj = F.flatJob({ ops: [{ op: "extrude", id: "b", z: 0, dist: 2, dir: "one", profiles: [] }, sS.op, sG.op] }, { t: 2, r: 2, k: 0.44 });
check("flatJob: both seams' lines kept (in 3D on the sheet), the slit's cut passed on to the flat sheet, the glue's not", fj.seams.length === 2 && fj.seams.map((s) => s.kind).join() === "slit,glue" && fj.job.ops.length === 2 && fj.job.ops[1].seam === "slit" && Math.abs(fj.seams[0].pts[0][2] - 2) < 1e-9, fj.seams);
const sv = F.svgOf("t", { polys: [{ outer: [[0, 0], [100, 0], [100, 60], [0, 60]], holes: [] }], bends: [], seams: [{ kind: "glue", pts: [[50, -40], [50, 100]] }, { kind: "score", pts: [[20, 10], [80, 10]] }] }, { t: 2, k: 0.44 });
check("svgOf: the seams as coloured lines clipped to the sheet (glue green, score orange dashed), the legend names them", sv.seams === 2 && /class="sglue" x1="65" y1="75" x2="65" y2="15"/.test(sv.svg) && /\.sglue\{stroke:#2e9e44/.test(sv.svg) && /\.sscore\{stroke:#e07a10[^}]*dasharray/.test(sv.svg) && /slit = purple · glue \/ join = green · score = orange dashed/.test(sv.svg), sv.svg.match(/class="s(glue|score)"[^>]*/g));
const DO = rd("ext/pushpulldock/ppdrawout.js");
check("the .dxf / .pdf: SLIT (magenta), GLUE (green), SCORE (orange, dashed) layers", /\["SLIT", 6, "CONTINUOUS"\], \["GLUE", 3, "CONTINUOUS"\], \["SCORE", 30, "DASHED"\]/.test(DO) && /cls\.includes\("sglue"\)\) return \{ layer: "GLUE", col: \[46, 158, 68\]/.test(DO));
check("seamLabel: the timeline's words", SH.seamLabel({ seam: "slit", name: "Seam 2", kerf: "0.5" }) === "✂ Slit (Seam 2) - 0.5 mm wide" && SH.seamLabel({ seam: "glue", name: "Seam 2" }) === "🧴 Glue / join line (Seam 2)" && SH.seamLabel({ seam: "score", name: "S" }) === "┄ Score line (S)");
// the page
const PS = rd("ext/pushpulldock/ppsheet.js"), SO = rd("ext/pushpulldock/ppsolid.js"), SU = rd("ext/pushpulldock/ppsurf.js"), OC = rd("static/body3docc.js");
check("the ▤ row: Thickness by mm / a gauge (system + number), Flange length = …, and a right-click there with both; a typed thickness / a material keeps Flange length",
  /id = "ppSheetGaugeSys"/.test(PS) && /id = "ppSheetGauge"/.test(PS) && /id = "ppSheetLen"/.test(PS) && /wrap\.addEventListener\("contextmenu"/.test(PS) && /head: "Thickness by"/.test(PS) && /head: "A flange's Length measures"/.test(PS) && /delete x\.body\.sheet\.gauge/.test(PS) && /const keep = x\.body\.sheet && x\.body\.sheet\.len/.test(PS));
check("⌐ a flange: Length is (the sheet's rule / the wall only / the outside height) + a right-click; ✂ / 🧴 / ┄ a seam: its kind + colour chip + a right-click (or ⌐ Fold instead), a slit's width",
  /c\.selIn\("Length is", "lenRef"/.test(PS) && /head: "This flange's Length measures"/.test(PS) && /c\.selIn\("Seam", "seam"/.test(PS) && /dataset\.seamcol/.test(PS) && /Fold along it instead/.test(PS) && /c\.lenIn\("Slit width", "kerf"/.test(PS));
check("the session keeps seam / kerf / lenRef (ppsolid KEYS); the timeline names a seam; Use offers ✂ / 🧴 / ┄ Seam on sheet metal; seams drawn in their colours on the model; a slit cut straight through (slitOn)",
  /KEYS\.push\("seam", "kerf", "lenRef"(, "taper")?\)/.test(SO) && /root\.PPSheet\.seamLabel\(f, fmt\)/.test(SO) && /\["seam", "✂ \/ 🧴 \/ ┄ Seam along its line"\]/.test(SU) && /const SEAMCOL = \{ slit: 0x9b30d9, glue: 0x2e9e44, score: 0xe07a10 \}/.test(SU) && /function slitOn\(R, body, op\)/.test(OC) && /op\.seam === "slit"\) body = slitOn\(R, body, op\)/.test(OC));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
