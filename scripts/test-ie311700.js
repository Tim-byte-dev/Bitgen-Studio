#!/usr/bin/env node
/* bitGen Studio 3.117.0: the Appearance / Live Paint left-overs - stacks written as real SVG (masks, blur filters, blend
 * modes, gradients), a grown gradient fill drawn through a mask, appearance stacks on TYPE, and Live Paint's edges of a
 * vector line kept as vector lines (arrowheads, width profile). Tim: "do this first … then move on to next". */
"use strict";
const fs = require("fs"), path = require("path");
const IE = (f) => require("../ext/imageeditdock/" + f);
globalThis.PCPath = IE("pcpath.js"); globalThis.PCBez = IE("pcbezier.js"); globalThis.PCBlend = IE("pcblend.js");
const A = IE("pcappear.js"); globalThis.PCAppear = A;
const LP = IE("pclivepaint.js"), Y = IE("pcsymbols.js"), { DOMParser } = require("@xmldom/xmldom");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const wellFormed = (x) => { let bad = null; new DOMParser({ onError: (l, m) => { if (l !== "warning") bad = m; }, errorHandler: { error: (m) => { bad = m; }, fatalError: (m) => { bad = m; } } }).parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${x}</svg>`, "image/svg+xml"); return !bad; };
const rect = { kind: "rect", x: 100, y: 50, w: 200, h: 100, fill: "#3060ff", fillOn: true, stroke: "#000000", strokeW: 4, strokeOn: true };
// 1. SVG
const st = Object.assign({}, rect, { appear: [
  { k: "fill", on: true, c: "#000000", a: 0.5, b: "multiply", dx: 10, dy: 12, blur: 5 },
  { k: "fill", on: true, c: "#ff0000", g: { type: "linear", angle: 0, c1: "#ff0000", c2: "#0000ff" }, off: 8 },
  { k: "base-fill", on: true }, { k: "stroke", on: true, c: "#00c000", w: 4, off: 14 }, { k: "fill", on: true, c: "#ffff00", off: -6 },
  { k: "base-stroke", on: true }, { k: "stroke", on: false, c: "#123456", w: 9 }] });
const svg = A.svgShape(st);
check("svgShape: well-formed SVG markup", wellFormed(svg), svg.slice(0, 300));
check("…a blurred, shifted, multiplied, 50 % shadow = <g opacity mix-blend-mode translate filter> + feGaussianBlur", /<g opacity="0.5" style="mix-blend-mode:multiply" transform="translate\(10 12\)" filter="url\(#apf\d+\)">/.test(svg) && /<feGaussianBlur stdDeviation="5"\/>/.test(svg));
check("…a grown gradient fill: the gradient (userSpaceOnUse, over the box 100..300) as fill AND as the grow outline (no flat ring)", /<linearGradient id="(apg\d+)" gradientUnits="userSpaceOnUse" x1="100" y1="100" x2="300" y2="100">/.test(svg) && /fill="url\(#apg\d+\)" stroke="url\(#apg\d+\)" stroke-width="16"/.test(svg));
check("…an outline moved 14 out: a mask (white stroke 32, black stroke 24, the inside black) over a green rect", /<mask id="apm\d+" maskUnits="userSpaceOnUse"><path d="[^"]+" fill="none" stroke="#fff" stroke-width="32"[^>]*\/><path d="[^"]+" fill="none" stroke="#000" stroke-width="24"[^>]*\/><path d="[^"]+" fill="#000"\/><\/mask>/.test(svg) && /<rect [^>]*fill="#00c000" mask="url\(#apm\d+\)"\/>/.test(svg));
check("…a fill shrunk 6: masked by a black outline 12 wide; the shape's own fill and outline in their places; a hidden item left out", /stroke="#000" stroke-width="12"/.test(svg) && /fill="#3060ff"/.test(svg) && /stroke="#000000" stroke-width="4"/.test(svg) && !/#123456/.test(svg));
const order = ["#000000\" mask", "apg", "#3060ff", "#00c000", "#ffff00"].map((k) => svg.indexOf(k));
check("…in stack order (bottom first)", svg.indexOf("translate(10 12)") < svg.indexOf("fill=\"#3060ff\"") && svg.indexOf("fill=\"#3060ff\"") < svg.indexOf("fill=\"#00c000\"") && svg.lastIndexOf("fill=\"url(#apg") < svg.indexOf("fill=\"#3060ff\""), order);
check("svgFor: a layer's opacity wraps it; a shape without a stack = null (it exports as before)", /^<g opacity="0.6"><g>/.test(A.svgFor({ type: "shape", shape: st, opacity: 0.6 })) && A.svgFor({ type: "shape", shape: rect }) === null);
const vline = { kind: "path", path: { subs: [{ closed: false, op: "add", pts: [PCPath.anchor(10, 10), PCPath.anchor(200, 10)] }] }, fillOn: false, strokeOn: true, stroke: "#000000", strokeW: 4, line: Object.assign({}, { end: "triangle" }), appear: [{ k: "stroke", on: true, c: "#ff8800", w: 12 }, { k: "base-stroke", on: true }] };
const vs = PCBez.svgDoc([vline], 300, 100), back = PCBez.fromSvg(vs);
check("a vector line with a stack: svgDoc writes the stack (the orange line under, the black one with its triangle head) and keeps the settings + stack for coming back in", wellFormed(vs.replace(/^<svg[^>]*>|<\/svg>$/g, "")) && /stroke="#ff8800"/.test(vs) && (vs.match(/fill="#000000"/g) || []).length >= 1 && back.length === 1 && back[0].appear && back[0].appear.length === 2 && back[0].line.end === "triangle", { n: back.length });
// 2. the grown gradient
check("gradOf / boxOf: a gradient fill item (or the shape's own gradient) paints the grown part too; the box is the shape's", A.gradOf(rect, { k: "fill", g: { c1: "#f00" }, c: "#f00" }).fillGrad.c1 === "#f00" && A.gradOf(Object.assign({}, rect, { fillGrad: { c1: "#0f0" } }), { k: "base-fill" }).fillGrad.c1 === "#0f0" && A.gradOf(rect, { k: "fill", c: "#f00" }) === null && JSON.stringify(A.boxOf(rect)) === JSON.stringify({ x: 100, y: 50, w: 200, h: 100 }));
// 3. type
const W = 30, H = 30, ins = new Uint8Array(W * H); for (let y = 10; y < 20; y++) for (let x = 10; x < 20; x++) ins[y * W + x] = 1;
const sd = A.sdOf(ins, W, H, PCBlend.edt);
check("sdOf: signed distance to the letters' edge - inside < 0, outside > 0, the edge pixels about ±0.5", sd[15 * W + 15] < -4 && sd[15 * W + 25] > 4 && Math.abs(sd[15 * W + 10] + 0.5) < 1e-6 && Math.abs(sd[15 * W + 9] - 0.5) < 1e-6, [sd[15 * W + 15], sd[15 * W + 10], sd[15 * W + 9]]);
check("coverFill: a fill grown 3 covers 2 px outside, not 4; coverStroke: an outline 2 wide on the edge, one moved 5 out sits 5 px off", A.coverFill(2, 3) === 1 && A.coverFill(4, 3) === 0 && A.coverStroke(0, 2, 0) === 1 && A.coverStroke(3, 2, 0) === 0 && A.coverStroke(5, 2, 5) === 1 && A.coverStroke(0, 2, 5) === 0);
check("textItems / textExtra: type starts as itself; an added outline = a stack; only the plain type = none", A.textItems({}).map((i) => i.k).join() === "base-fill" && A.textExtra({ appear: [{ k: "base-fill" }, { k: "stroke", c: "#f00", w: 3 }] }) && !A.textExtra({ appear: [{ k: "base-fill", on: true }] }) && !A.textExtra({}));
const tl = { type: "text", text: { font: "Arial", size: 40, color: "#112233", appear: [{ k: "stroke", c: "#ff0000", w: 6 }, { k: "base-fill" }] }, opacity: 1 }, tp = Y.propsOf(tl);
const t2 = { type: "text", text: { str: "Hi", font: "Times", size: 10, color: "#000" }, opacity: 1 };
check("graphic style on type: propsOf keeps the type's stack; applyProps puts it on other type (the words kept); a plain type style takes it away", tp.kind === "text" && tp.appear.length === 2 && Y.applyProps(t2, tp) && t2.text.appear.length === 2 && t2.text.str === "Hi" && Y.applyProps(t2, Y.propsOf({ type: "text", text: { font: "Arial", size: 9, color: "#000" } })) && t2.text.appear === null);
// 4. Live Paint edges of a vector line
const wa = IE("pcvarline.js").widthAt, vw = [{ t: 0, w: 1 }, { t: 1, w: 3 }];
const pf = LP.profileOf(vw, 0.5, 1, wa), pw = LP.profileOf(vw, 0.8, 0.2, wa);
check("profileOf: a width profile cut to the edge 0.5..1 and spread over it (2 -> 3); over a closed outline's start: its middle width, flat", pf.length === 2 && Math.abs(pf[0].w - 2) < 1e-6 && pf[1].w === 3 && pw[0].w === pw[1].w, { pf, pw });
const ln = { kind: "path", path: { subs: [] }, stroke: "#000", strokeW: 4, strokeOn: true, fillOn: false, line: { start: "circle", end: "triangle", vw } };
const first = LP.pieceShape(ln, { a: 0, b: 0.4, pts: [[0, 0], [40, 0]], closed: false }, "#f00", 4, PCPath.anchor, wa), last = LP.pieceShape(ln, { a: 0.4, b: 1, pts: [[40, 0], [100, 0]], closed: false }, "#0f0", 6, PCPath.anchor, wa);
check("pieceShape: the first edge keeps the start's circle (no end head), the last keeps the end's triangle (no start head); colour, width, its own profile part", first.line.start === "circle" && first.line.end === "none" && last.line.start === "none" && last.line.end === "triangle" && first.stroke === "#f00" && last.strokeW === 6 && Math.abs(last.line.vw[0].w - 1.8) < 1e-6 && first.path.subs[0].pts.length === 2 && first.appear === null);
const lp = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pclivepaint.js"), "utf8");
check("Live Paint: a member that is a vector line is drawn edge by edge through drawShape (its own pen), and Expand keeps that", /if \(s\.line && Q\.anchor\) \{/.test(lp) && /D\.drawShape\(g, pieceShape\(s, e, col, w, Q\.anchor, wa\)\)/.test(lp) && /X\.shape = L\.shape\.line && Q\.anchor \? pieceShape\(/.test(lp));
// the hooks
const ie = (f) => fs.readFileSync(path.join(__dirname, "../ext/imageeditdock", f), "utf8");
check("hooks: pcdoc rasterize runs a type's stack; pcdtpout: type with a stack = its outlines (3.119.0; a picture when they cannot be read), a shape's stack SVG on its picture, buildSvg writes it; pcbezier.svgLine writes a line's stack",
  /if \(L\.type === "text" && L\.text && L\.text\.appear && root\.PCAppear && root\.PCAppear\.textStack\) root\.PCAppear\.textStack\(L, c\);/.test(ie("pcdoc.js")) && /root\.PCAppear\.textExtra\(L\.text\)\) kind = isText\(L\) && root\.PCType && root\.PCType\.outlinesOf \? "appear" : "raster";/.test(ie("pcdtpout.js")) && /const sv = root\.PCAppear\.svgFor\(AL\); if \(sv\) img\.svg = sv;/.test(ie("pcdtpout.js")) && /if \(it\.svg\) \{ out\.push\(it\.svg\); (done\(\); )?continue; \}/.test(ie("pcdtpout.js")) && /return root\.PCAppear\.svgShape\(s\);/.test(ie("pcbezier.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
