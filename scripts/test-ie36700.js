#!/usr/bin/env node
/* bitGen Studio — 3.67.0: SUBTEXT on the other side of a text's path (pcsubtext.js). The pure parts: defaults (a circle:
 * round the other way at the bottom, centred; a curve: hanging from the start), clean (made safe), on, subText (the far
 * side: flip toggled + lifted / ascender + hung, the circle's start angle, the main text's reach, its own font / style /
 * size / colour, no pattern copies, a variable font's axes only with the same font), mainReach; pctext.js with it (the
 * letters lifted off the path, the box covering both, the subtext not drawn without words). Tim (verbatim): "can we add a
 * subtext dropdown to text properties. when text is on a path subtext will be on the other side of the path, allow user
 * to choose start position of subtext ,input for subtext, font and style of subtext." */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const P = require(path.join(X, "pcsubtext.js")), T = require(path.join(X, "pctext.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const circ = { str: "TOP", font: "Arial", size: 50, weight: 400, color: "#112233", x: 300, y: 300, path: { kind: "circle", r: 150, start: 10, side: "top" } };
const arch = { str: "ARCH", font: "Arial", size: 40, x: 50, y: 200, align: "left", axes: { wdth: 80 }, ot: { liga: true }, path: { kind: "curve", pts: [[0, 0], [200, -80], [400, 0]], offset: 10, flip: false, align: "baseline", pat: { count: 3, end: 60, scale0: 100, scale1: 100 } } };
const dc = P.defaults(circ), da = P.defaults(arch);
check("defaults: a circle - round the other way, 50 % (the bottom), an absolute position (3.75.0); the text's font / colour, 80 % of its size, a gap of 12 %", dc.mode === "flip" && dc.start === 50 && dc.align === "abs" && dc.font === "Arial" && dc.color === "#112233" && dc.size === 40 && dc.gap === 6, dc);
check("defaults: a curve - hanging, lined up with the middle of the main text (3.75.0)", da.mode === "hang" && da.start === 0 && da.align === "center", da);
const c = P.clean({ str: "a\r\nb", weight: 5000, size: -3, color: "red", start: 999, align: "x", mode: "x", gap: "7" }, circ);
check("clean: weight / size / start held in range, a bad colour / align / mode -> the defaults, numbers from strings", c.str === "a\nb" && c.weight === 1000 && c.size === 1 && c.color === "#112233" && c.start === 200 && c.align === "abs" && c.mode === "flip" && c.gap === 7, c);
check("on: a text on a path with words in its subtext; not without words, not off a path", P.on(Object.assign({}, circ, { sub: { str: "x" } })) && !P.on(Object.assign({}, circ, { sub: { str: "  " } })) && !P.on({ str: "a", sub: { str: "x" } }));

const qc = P.subText(Object.assign({}, circ, { sub: { str: "BOTTOM", font: "Verdana", weight: 700, italic: true, size: 30, color: "#ff0000" } }));
check("subText on a circle: the path flipped (the far side), the start angle = the text's + 50 % × 3.6°, lifted by its gap, centred", qc.path.flip === true && qc.path.start === 190 && qc.path.lift === 6 && qc.align === "center" && qc.path.kind === "circle", qc.path);
check("...its own words, font, style, size and colour; no subtext of its own", qc.str === "BOTTOM" && qc.font === "Verdana" && qc.weight === 700 && qc.italic === true && qc.size === 30 && qc.color === "#ff0000" && qc.sub === null, qc);
const qa = P.subText(Object.assign({}, arch, { sub: { str: "under", gap: 5 } }));
check("subText on a curve (hanging): the same direction, letters hung (ascender on the path) and pushed 5 px further, lined up with the main text (path.rel - 3.75.0), no pattern copies", qa.path.flip === false && qa.path.align === "ascender" && qa.path.lift === -5 && qa.path.rel && qa.path.rel.align === "center" && qa.path.rel.main && qa.path.pat === null && qa.align === "center", qa.path);
check("...the same font keeps the text's variable-font axes and OpenType features", JSON.stringify(qa.axes) === JSON.stringify({ wdth: 80 }) && qa.ot && qa.ot.liga === true);
const qf = P.subText(Object.assign({}, arch, { path: Object.assign({}, arch.path, { align: "center" }), sub: { str: "x", mode: "flip", font: "Verdana", gap: 2, start: 30, align: "abs" } }));
check("...round the other way with the main text centred on the path: lifted past the main text's half (gap + (0.72 - 0.22) / 2 em); Absolute = its own start %", qf.path.flip === true && Math.abs(qf.path.lift - (2 + 40 * 0.25)) < 1e-9 && qf.path.offset === 30, qf.path);
check("...another font: no axes / OpenType features carried over", !("axes" in qf) && !("ot" in qf));
check("mainReach: baseline 0, ascender 0.72 em, descender none (it sits on the near side)", P.mainReach({ size: 100, path: { align: "baseline" } }) === 0 && Math.abs(P.mainReach({ size: 100, path: { align: "ascender" } }) - 72) < 1e-9 && P.mainReach({ size: 100, path: { align: "descender" } }) === 0);

/* pctext.js with it */
const withSub = Object.assign({}, circ, { sub: { str: "BOTTOM LINE" } }), b0 = T.box(circ), b1 = T.box(withSub);
check("pctext box: the subtext's letters taken in (down to the circle's bottom)", b1.y + b1.h > 300 + 150 - 5 && b0.y + b0.h < 300, { b0, b1 });
check("pctext box: a subtext without words changes nothing", JSON.stringify(T.box(Object.assign({}, circ, { sub: { str: "" } }))) === JSON.stringify(b0));
const pl = T.pathPlaces(Object.assign({}, arch, { path: Object.assign({}, arch.path, { lift: 7, pat: null }) })), p0 = T.pathPlaces(Object.assign({}, arch, { path: Object.assign({}, arch.path, { pat: null }) }));
check("pctext pathPlaces: lift moves the letters' baseline off the path (dy - lift)", pl.dy === p0.dy - 7, { lifted: pl.dy, plain: p0.dy });

/* the wiring */
const tx = read("ext/imageeditdock/pctext.js"), ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")), sb = read("ext/imageeditdock/pcsubtext.js");
check("pctext: drawFace draws the subtext after the text; box / hit take it in", /drawPath\(g, t\); const sq = subOf\(t\); if \(sq\) drawPath\(g, sq\);/.test(tx) && /hit\(sq, x, y, g\)/.test(tx) && /const sq = subOf\(t\);\s+\/\/ 3\.67\.0/.test(tx));
check("ext.json: pcsubtext.js after pcvfont.js; imageedit.js installs it", ext.scripts.indexOf("pcsubtext.js") === ext.scripts.indexOf("pcvfont.js") + 1 && /win\.PCSubText\.install\(E\)/.test(ie));
check("Properties ▸ Subtext: Text, Font (the font lists' enhancement), Style, Size, Colour, Start, Align, Reads, Gap, Remove", ["ppSubT", "ppSubF\" data-h3fonts", "ppSubS", "ppSubZ", "ppSubC", "ppSubA", "ppSubL", "ppSubM", "ppSubG", "ppSubX"].every((k) => sb.includes(`id="${k}`) || sb.includes(`n("${k}"`) || sb.includes(`slider("${k}"`)));

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
