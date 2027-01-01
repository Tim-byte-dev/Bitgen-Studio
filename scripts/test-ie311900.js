#!/usr/bin/env node
/* bitGen Studio 3.119.0: appearance stacks with effects as VECTORS in a print PDF (pcappear.pdfPieces - shrunk fills and
 * moved outlines from offset outlines, shifts, opacity, blend modes as /BM; only a blur is a picture), type stacks over the
 * letters' outlines, and Recolor Artwork's colour libraries. Tim: "please fix these and go next". */
"use strict";
const fs = require("fs"), path = require("path");
const IE = (f) => require("../ext/imageeditdock/" + f);
globalThis.PCPath = IE("pcpath.js"); globalThis.PCBez = IE("pcbezier.js"); globalThis.PCBlend = IE("pcblend.js");
const A = IE("pcappear.js"); globalThis.PCAppear = A;
const OUT = IE("pcdtpout.js"), SO = IE("pcshapeops.js"), RC = IE("pcrecolor.js"), D = IE("pcdoc.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rec = (fn) => { const R = OUT.recorder(600, 400); try { fn(R.ctx); } catch (e) { R.bad = R.bad || String(e.message); } return R; };
const rect = { kind: "rect", x: 100, y: 100, w: 200, h: 100, fill: "#3060ff", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true };
const st = Object.assign({}, rect, { appear: [
  { k: "fill", c: "#000000", a: 0.5, dx: 10, dy: 10, blur: 6 },              // 0: a soft shadow - a picture
  { k: "fill", c: "#ff0000", b: "multiply", dx: 5, dy: 0 },                  // 1: multiply, shifted
  { k: "base-fill" },                                                        // 2
  { k: "fill", c: "#ffff00", off: -10 },                                     // 3: shrunk
  { k: "stroke", c: "#00c000", w: 4, off: 12 },                              // 4: moved out
  { k: "stroke", c: "#ff00ff", w: 2, off: -8, a: 0.4 },                      // 5: moved in, 40 %
  { k: "base-stroke" },
  { k: "fill", c: "#00ffff", g: { type: "linear", c1: "#0ff", c2: "#fff" } }] });   // 7: a gradient - a picture
const P = A.pdfPieces(st, rec, D.drawShape, SO.offsetPath);
const kinds = P.map((p) => (p.t === "pic" ? "pic" : "vec" + p.items.length));
check("pdfPieces: the stack in order - the blurred shadow a picture, then ONE run of vector items, the gradient fill a picture", kinds[0] === "pic" && P[0].it.blur === 6 && P[1].t === "vec" && kinds[kinds.length - 1] === "pic" && P.length === 3, kinds);
const V = P[1].items, fills = V.filter((v) => v.t === "fill").map((v) => v.color), strokes = V.filter((v) => v.t === "stroke").map((v) => v.color);
check("…vector: the red fill (multiply), the blue fill, the shrunk yellow, the green ring, the magenta ring, the black outline", fills.join() === "#ff0000,#3060ff,#ffff00,#00c000,#ff00ff" && strokes.join() === "#000000", { fills, strokes });
const red = V.find((v) => v.color === "#ff0000");
check("…the blend: v.bm = Multiply (written as an ExtGState /BM); the shift: its points 5 px right", red.bm === "Multiply" && red.segs.some((s) => s[0] === "M" && Math.abs(s[1] - 105) < 1e-6));
const xs = (v) => v.segs.filter((s) => s.length > 2).map((s) => s[s.length - 2]), ys = (v) => v.segs.filter((s) => s.length > 2).map((s) => s[s.length - 1]);
const yel = V.find((v) => v.color === "#ffff00");
check("…a fill shrunk 10: inside the shape by 10 (x 110..290, y 110..190)", Math.abs(Math.min(...xs(yel)) - 110) < 1.5 && Math.abs(Math.max(...xs(yel)) - 290) < 1.5 && Math.abs(Math.min(...ys(yel)) - 110) < 1.5, [Math.min(...xs(yel)), Math.max(...xs(yel))]);
const grn = V.find((v) => v.color === "#00c000");
check("…an outline 4 wide moved 12 out: a ring filled even-odd between 10 and 14 outside (x 86..314)", grn.rule === "evenodd" && Math.abs(Math.min(...xs(grn)) - 86) < 1.5 && Math.abs(Math.max(...xs(grn)) - 314) < 1.5 && xs(grn).some((x) => Math.abs(x - 90) < 1.5), [Math.min(...xs(grn)), Math.max(...xs(grn))]);
const mag = V.find((v) => v.color === "#ff00ff");
check("…an outline moved 8 in at 40 %: a ring between 7 and 9 inside, alpha 0.4", mag.rule === "evenodd" && Math.abs(mag.alpha - 0.4) < 1e-6 && Math.abs(Math.min(...xs(mag)) - 107) < 1.5 && xs(mag).some((x) => Math.abs(x - 109) < 1.5), [Math.min(...xs(mag)), Math.abs(mag.alpha)]);
check("pdfBM / ringPath: blend names -> PDF names (normal = none); two offsets as one path", A.pdfBM("color-dodge") === "ColorDodge" && A.pdfBM("normal") === null && A.ringPath({ subs: [1] }, { subs: [2] }).subs.join() === "1,2");
const tas = A.textAsShape({ color: "#112233", appear: [{ k: "stroke", c: "#f00", w: 3 }, { k: "base-fill" }] }, { subs: [{ closed: true, op: "add", pts: [] }] });
check("textAsShape: a type stack over its letters' outlines - the type's colour as the shape's fill, the same stack", tas.kind === "path" && tas.fill === "#112233" && tas.fillOn && tas.appear.length === 2 && tas.appear[0].c === "#f00");
// Recolor: colour libraries
const web = RC.LIBS.web.list, m = RC.mapToLibrary([{ hex: "#fe7f4f" }, { hex: "#010180" }, { hex: "#fefefe" }], web);
check("colour libraries: the web's named colours (139), pastels, earth tones, brights", web.length === 139 && web.some(([n, h]) => n === "rebeccapurple" && h === "#663399") && RC.LIBS.pastel.list.length >= 8 && RC.LIBS.earth.list.length >= 8 && RC.LIBS.bright.list.length >= 8);
check("mapToLibrary: each colour to the nearest library colour, and its name (coral, navy, white)", m.map.get("#fe7f4f") === "#ff7f50" && m.names.get("#ff7f50") === "coral" && m.names.get(m.map.get("#010180")) === "navy" && m.names.get(m.map.get("#fefefe")) === "white", [...m.names]);
check("mapToLibrary: your spot inks too ([name, colour])", RC.mapToLibrary([{ hex: "#e01010" }], [["Brand red", "#e30613"], ["Brand blue", "#0047ab"]]).map.get("#e01010") === "#e30613");
// the wiring
const out = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcdtpout.js"), "utf8"), rc = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcrecolor.js"), "utf8");
check("pcdtpout: kind \"appear\" for a stack with effects / type with a stack; appearOut writes the pieces (type = PCType.outlinesOf); /BM ExtGState; SVG keeps the whole stack once",
  /kind = "appear";   \/\/ 3\.119\.0/.test(out) && /kind = isText\(L\) && root\.PCType && root\.PCType\.outlinesOf \? "appear" : "raster";/.test(out) && /async function appearOut\(g, items\)/.test(out) && /await root\.PCType\.outlinesOf\(AL\.text/.test(out) && /BM: N\(b\)/.test(out) && /if \(v\.bm\) page\.pushOperators\(op\("gs", \[gsBM\(v\.bm\)\]\)\);/.test(out) && /if \(it\.svgSkip\) (continue;|\{ done\(\); continue; \})/.test(out));
check("Recolor: a library select (your swatches, your spot inks, the built-in libraries) + Map to library", /<option value="spot">Your spot inks<\/option>/.test(rc) && /id="rcSw" title="Each colour to the nearest colour of the library">Map to library/.test(rc));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
