#!/usr/bin/env node
/* bitGen Studio 3.323.0: 📐 TITLE SHEETS + THE SHEET'S BACKGROUND (ext/pushpulldock/pptitles.js; ppdrawing.js sheet opt.titles; ppdrawout.js
 * inline styles, the bg group left out, white panels, pdf opt.bg). Tim: "can you add titlesheets in this format as templates to drawings
 * please. and allow user to change bckground to either color,gradient or texture map with tiling option". Pure (ci-units); the .pdf
 * drawn by poppler + checked by qpdf: scripts/test-pp332300-pdf.js; the real run: scripts/test-pp332300-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), PP = path.join(ROOT, "ext", "pushpulldock");
const PT = require(path.join(PP, "pptitles.js")), D = require(path.join(PP, "ppdrawing.js")), X = require(path.join(PP, "ppdrawout.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAIBAQEBAQIBAQECAgICAgQDAgICAgUEBAMEBgUGBgYFBgYGBwkIBgcJBwYGCAsICQoKCgoKBggLDAsKDAkKCgr/2wBDAQICAgICAgUDAwUKBwYHCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgr/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD5frweiveK/av+UT/+pl/aX/cv7P6v/wCD+fn9v/d5eX7XNp/Q3/KTP/UB9Q/7j+09v/4J5OT2P97m5ultf//Z";   // 16 × 16: red / blue quarters
// a 120 × 60 × 40 box
const V = [[0, 0, 0], [120, 0, 0], [120, 60, 0], [0, 60, 0], [0, 0, 40], [120, 0, 40], [120, 60, 40], [0, 60, 40]], T = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
const box = { vertices: [].concat(...V), triangles: [].concat(...T) };
const ptsOf = (svg, id) => { const g = svg.slice(svg.indexOf('<g id="' + id + '"')); const body = g.slice(0, g.indexOf("</g>")); return [].concat(...(body.match(/points="[^"]+"/g) || []).map((p) => p.slice(8, -1).split(" ").map((q) => q.split(",").map(Number)))); };

check("three templates: the strip (as before), an architect's column, an engineering frame", PT.TEMPLATES.map((t) => t.k).join() === "strip,column,frame");
const L = (k) => PT.layout(k, 420, 297).area;
check("layout (A3): the strip's area as before 3.323.0 (10 … 410 × 10 … 271); the column leaves the right ~67 mm; the frame stops above its block",
  JSON.stringify(L("strip")) === JSON.stringify({ x0: 10, y0: 10, x1: 410, y1: 271 }) && Math.abs(L("column").x1 - (410 - 67.2 - 2)) < 1e-9 && L("frame").y1 < PT.frameBlock(420, 297).y && L("frame").y1 > 230, [L("column"), L("frame")]);
const plain = D.sheet(box, { name: "Bracket" }), strip = D.sheet(box, { name: "Bracket", titles: { tpl: "strip" } });
check("the strip template = the sheet as it was (no titles given or tpl strip: the same views, scale and strip)", plain.svg === strip.svg && /SCALE 1:/.test(plain.svg) && plain.tpl === "strip", plain.svg.length);
const F = { project: "Riverside House", client: "J. Smith", location: "Pattaya", drawingNo: "SK-101", drawnBy: "TP", checkedBy: "LL", company: "Tiger Art", notes: "ALL DIMENSIONS IN MM. DO NOT SCALE.", consultants: "Structural: ACME Eng.", revisions: "A | 2026-12-01 | First issue\nB | 2026-12-11 | Holes moved" };
const col = D.sheet(box, { name: "Bracket", date: "2026-12-11", titles: { tpl: "column", fields: F } });
const colTxt = (col.svg.match(/>[^<>]+<\/text>/g) || []).map((t) => t.slice(1, -7)).join("|");
check("the architect's column: NOTES, CONSULTANTS, KEY PLAN (+ a north arrow), REVISIONS (NO / DATE / DESCRIPTION + its rows), PROJECT, CLIENT / OWNER, LOCATION, DRAWING NAME, DRAWING NO., DRAWN BY / CHECKED BY / DATE / SCALE / UNITS / SHEET",
  ["NOTES", "CONSULTANTS", "KEY PLAN", "REVISIONS", "NO", "DESCRIPTION", "PROJECT", "CLIENT / OWNER", "LOCATION", "DRAWING NAME", "DRAWING NO.", "DRAWN BY", "CHECKED BY", "DATE", "SCALE", "UNITS", "SHEET", "N"].every((w) => colTxt.split("|").includes(w)) &&
  /<circle class="tbt"/.test(col.svg) && ["Riverside House", "J. Smith", "Pattaya", "SK-101", "TP", "LL", "Bracket", "B", "Holes moved", "First issue", "Structural: ACME Eng."].every((w) => colTxt.includes(w)) && /2026-12-11/.test(colTxt), colTxt.slice(0, 600));
const inArea = (r) => ["v-front", "v-top", "v-right", "v-iso"].every((id) => ptsOf(r.svg, id).every((q) => q[0] >= r.area.x0 - 1e-6 && q[0] <= r.area.x1 + 1e-6 && q[1] >= r.area.y0 - 1e-6 && q[1] <= r.area.y1 + 1e-6));
const frm = D.sheet(box, { name: "Bracket", date: "2026-12-11", paper: [841, 594], titles: { tpl: "frame", fields: F } }), frmTxt = (frm.svg.match(/>[^<>]+<\/text>/g) || []).join("|");
check("the views stay in the template's area - left of the column (A3), above the frame's block (A1)", inArea(col) && inArea(frm) && ptsOf(col.svg, "v-iso").length > 0, [col.area, frm.area]);
check("the engineering frame: a double border (two thick rects), the block's TITLE / DRAWING NAME / DRAWING NO. / SCALE / DRAWN BY / DATE / CHECKED BY / SHEET, the company above",
  (frm.svg.match(/<rect class="tbk"/g) || []).length === 3 && ["TITLE", "DRAWING NAME", "DRAWING NO.", "SCALE", "DRAWN BY", "DATE", "CHECKED BY", "SHEET", "Tiger Art", "Riverside House", "SK-101", ">1 OF 1<"].every((w) => frmTxt.includes(w)), frmTxt.slice(0, 400));
check("long text fits its cell (shrunk, then cut with …); wrap; revisions from lines or rows",
  /…/.test(D.sheet(box, { name: "A very very very long drawing name that cannot possibly fit in the cell of the column at all", titles: { tpl: "column" } }).svg) && PT.wrap("aa bb cc dd", 6, 2).length === 2 && PT.wrap("aa bb cc dd", 4, 2).length === 4 &&
  PT.revsOf("A | d1 | x\n\nplain").length === 2 && PT.revsOf([{ no: "C", date: "", desc: "z" }])[0].no === "C");
// the background
check("cleanBg: colour / gradient / texture kept; a texture with no picture or a bad picture = none; tile size 5 - 400 mm",
  PT.cleanBg({ kind: "color", color: "#ABCDEF" }).color === "#abcdef" && PT.cleanBg({ kind: "texture" }).kind === "none" && PT.cleanBg({ kind: "texture", src: "javascript:alert(1)", pw: 2, ph: 2 }).kind === "none" &&
  PT.cleanBg({ kind: "texture", src: JPEG, pw: 16, ph: 16, size: 1 }).size === 5 && PT.cleanBg({ kind: "nope" }).kind === "none");
check("gradLine spans the sheet (0° left → right, 90° top → bottom); tiles cover it (60 mm → 7 × 5 on A3), not tiled = one covering",
  PT.gradLine(0, 420, 297).map((v) => +v.toFixed(6)).join() === "0,148.5,420,148.5" && PT.gradLine(90, 420, 297).map((v) => +v.toFixed(6)).join() === "210,0,210,297" &&
  PT.tiles({ tile: true, size: 60, pw: 16, ph: 16 }, 420, 297).length === 35 && PT.tiles({ tile: false, pw: 16, ph: 8 }, 420, 297).length === 1);
const bgC = D.sheet(box, { name: "B", titles: { tpl: "column", bg: { kind: "color", color: "#e8f0d8" } } }), bgG = D.sheet(box, { name: "B", titles: { tpl: "strip", bg: { kind: "gradient", c1: "#ffffff", c2: "#204080", angle: 0 } } });
const bgT = D.sheet(box, { name: "B", titles: { tpl: "frame", bg: { kind: "texture", src: JPEG, pw: 16, ph: 16, tile: true, size: 30 } } });
check("the svg: the background under everything (after the paper), white panels under the block only with one; gradient / pattern in <defs>",
  /fill="#fff"\/><g class="bg"><rect x="0" y="0" width="420" height="297" fill="#e8f0d8"\/><\/g>/.test(bgC.svg) && /class="tbp"/.test(bgC.svg) && !/class="tbp"/.test(col.svg) &&
  /<defs><linearGradient id="bgGrad"/.test(bgG.svg) && /<pattern id="bgTex" patternUnits="userSpaceOnUse" x="0" y="0" width="30" height="30"><image href="data:image\/jpeg/.test(bgT.svg));
const P0 = X.prims(bgC.svg), P1 = X.prims(col.svg), ttl = P1.items.find((i) => i.t === "text" && i.s === "NOTES");
check("the .pdf / .dxf parser: the bg group left out, the panels white fills (only with a background), inline sizes / bold / thick-thin lines read",
  P0.items.filter((i) => i.st.panel).length >= 1 && !P1.items.some((i) => i.st.panel) && ttl && Math.abs(ttl.st.size - 1.8) < 1e-9 && ttl.st.bold && P1.items.some((i) => i.st.lw === 0.25) && P1.items.some((i) => i.st.lw === 0.7) &&
  !P0.items.some((i) => i.t === "poly" && i.pts.length === 4 && i.pts[2][0] === 420 && i.pts[2][1] === 297));
const dx = X.dxf(bgC.svg);
check(".dxf: the title column's lines and texts, no white SOLIDs, no background", /\nDRAWING NAME\n/.test(dx) && !/\nSOLID\n/.test(dx.split("ENTITIES")[1].replace(/0\nSOLID\n8\nDIM/g, "")), null);
const strOf = (u8) => Buffer.from(u8).toString("latin1"), pc = strOf(X.pdf(bgC.svg, { title: "c", bg: bgC.bg }));
check(".pdf, a colour: the sheet filled with it first (0.91 0.941 0.847 rg … re f), before the column's lines", /0\.91 0\.941 0\.847 rg 0 0 420 297 re f/.test(pc) && pc.indexOf(" re f") < pc.indexOf(" S\n"));
const gs = strOf(X.pdf(bgG.svg, { title: "g", bg: Object.assign({}, bgG.bg, { line: PT.gradLine(0, 420, 297) }) }));
check(".pdf, a gradient: an axial shading along the line (/ShadingType 2, white → #204080), drawn clipped to the sheet, named in the page's resources",
  /\/ShadingType 2 \/ColorSpace \/DeviceRGB \/Coords \[0 148\.5 420 148\.5\]/.test(gs) && /\/C0 \[1 1 1\] \/C1 \[0\.125 0\.251 0\.502\]/.test(gs) && /re W n \/Sh0 sh Q/.test(gs) && /\/Shading << \/Sh0 7 0 R >>/.test(gs));
const tb = Object.assign({}, bgT.bg, { jpeg: PT.jpegOf(bgT.bg), tiles: PT.tiles(bgT.bg, 420, 297) }), ts = strOf(X.pdf(bgT.svg, { title: "t", bg: tb }));
check(".pdf, a picture tiled 30 mm: one JPEG (DCTDecode, 16 × 16) drawn at 14 × 10 tiles, each flipped into place (30 0 0 -30 x y+30)",
  (ts.match(/\/Im0 Do/g) || []).length === 140 && /\/Subtype \/Image \/Width 16 \/Height 16 .*\/Filter \/DCTDecode/.test(ts) && /q 30 0 0 -30 30 30 cm \/Im0 Do Q/.test(ts) && /\/XObject << \/Im0 7 0 R >>/.test(ts));
// the pixels (poppler) and qpdf's check: scripts/test-pp332300-pdf.js
const cj = D.sheet(box, { name: "台灯", titles: { tpl: "column", fields: { project: "河畔住宅" } } });
check("Chinese / Japanese in the fields: the .pdf's CJK font step sees them (as the name's)", X.cjkNeeded(cj.svg) && /河畔住宅/.test(cj.svg));
const PL = X.toPlans(bgC.svg);
check("📄 Plans pages (toPlans): the template's lines and texts, no white panels", PL.prims.some((p) => p.t === "text" && p.str === "DRAWING NAME") && !PL.prims.some((p) => p.t === "poly" && p.fill === "#ffffff"));
const DR = fs.readFileSync(path.join(PP, "ppdrawing.js"), "utf8"), EX = JSON.parse(fs.readFileSync(path.join(PP, "ext.json"), "utf8"));
check("the page: 📐 Drawing's menu has ⚙ Title sheet & background; out() and Plans' solid pages pass the template (Plans without the background); pptitles.js loads, ppviewlook 3rd from last",
  /⚙ Title sheet & background…/.test(DR) && /titles: \{ tpl: T\.tpl, fields: T\.fields, bg: T\.bg \}/.test(DR) && /tt = T \? \{ tpl: T\.tpl, fields: T\.fields \} : null/.test(DR) && EX.scripts.includes("pptitles.js") && EX.scripts[EX.scripts.length - 3] === "ppviewlook.js");
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
