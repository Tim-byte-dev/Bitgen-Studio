#!/usr/bin/env node
/* bitGen Studio 3.412.0: 🖨 prepress for a box net's print (packaging step 5, part 1 - ext/pushpulldock/ppprepress.js): the dieline
 * and creases as SPOT colours in the .pdf, and a big net tiled over A4 / A3 / Letter. Tim: "continue next please" (the packaging road).
 * The real print: scripts/test-net356-ui.js / test-prepress412-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.join(__dirname, "..");
const R = require(path.join(ROOT, "ext", "pushpulldock", "ppprepress.js")), PL = require(path.join(ROOT, "static", "vendor", "pdf-lib.min.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const t1 = R.tiles({ w: 150, h: 200 }, "a4");
check("a net that fits one A4's printable area: one sheet, portrait", t1.tiles.length === 1 && t1.cols === 1 && t1.rows === 1 && !t1.landscape && t1.tiles[0].label === "A1");
const t2 = R.tiles({ w: 300, h: 400 }, "a4");
check("300 × 400 mm on A4: 2 × 2 sheets, the printable area 194 × 281 (8 mm margins), 10 mm overlap", t2.cols === 2 && t2.rows === 2 && t2.area.w === 194 && t2.area.h === 281 && t2.overlap === 10, t2);
const cover = (T, page) => { // every point of the net page on some tile's area
  for (let x = 0; x <= page.w; x += page.w / 40) for (let y = 0; y <= page.h; y += page.h / 40) if (!T.tiles.some((t) => x >= t.x0 - 1e-6 && x <= t.x0 + T.area.w + 1e-6 && y >= t.y0 - 1e-6 && y <= t.y0 + T.area.h + 1e-6)) return false;
  return true; };
check("…the tiles cover the whole net page, neighbours overlap by 10 mm, rows A (top) then B", cover(t2, { w: 300, h: 400 }) && t2.tiles[1].x0 - t2.tiles[0].x0 <= t2.area.w - 10 && t2.tiles[0].y0 > t2.tiles[2].y0
  && t2.tiles.map((t) => t.label).join() === "A1,A2,B1,B2", t2.tiles);
const t3 = R.tiles({ w: 500, h: 180 }, "a4");
check("a wide net turns the sheets landscape when that takes fewer (500 × 180: 2 × 1 landscape, not 3 × 1 portrait)", t3.landscape && t3.tiles.length === 2 && t3.sheet.w === 297, { land: t3.landscape, n: t3.tiles.length });
check("A3 takes fewer sheets than A4; Letter is 215.9 × 279.4", R.tiles({ w: 500, h: 600 }, "a3").tiles.length < R.tiles({ w: 500, h: 600 }, "a4").tiles.length && R.tiles({ w: 100, h: 100 }, "letter").sheet.w === 215.9);
check("every tile of a big net covered (700 × 900 on A3)", cover(R.tiles({ w: 700, h: 900 }, "a3"), { w: 700, h: 900 }));
(async () => {
  const pdf = await PL.PDFDocument.create(), page = pdf.addPage([300, 300]), stroke = R.spots(PL, pdf, page);
  stroke("Dieline", [[[10, 10], [200, 10]], [[200, 10], [200, 200]]], 0.7, null);
  stroke("Creases", [[[10, 100], [200, 100]]], 0.7, [8.5, 2.8]);
  const bytes = Buffer.from(await pdf.save({ useObjectStreams: false })), txt = bytes.toString("latin1");
  check("the .pdf has the spot colours: /Separation /Dieline and /Separation /Creases over DeviceCMYK (tint functions)", /\/Separation \/Dieline \/DeviceCMYK/.test(txt) && /\/Separation \/Creases \/DeviceCMYK/.test(txt) && /\/FunctionType 2/.test(txt));
  const streams = []; let m; const re = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  while ((m = re.exec(txt))) { const raw = Buffer.from(m[1], "latin1"); try { streams.push(zlib.inflateSync(raw).toString("latin1")); } catch (e) { streams.push(m[1]); } }
  const ops = streams.join("\n");
  check("…the lines are stroked IN them (/Dieline CS 1 SCN … S, the creases dashed)", /\/Dieline CS\s+1 SCN/.test(ops) && /\/Creases CS\s+1 SCN/.test(ops) && /\[8\.5 2\.8\] 0 d/.test(ops), ops.slice(0, 300));
  const back = await PL.PDFDocument.load(bytes);
  check("…and it reads back (one page)", back.getPageCount() === 1);
  const NET = rd("ext/pushpulldock/ppnet.js");
  check("the net's print uses it: Dieline / Creases strokes, 🖨 ▸ .pdf over A4 / A3 / Letter, print(fmt, sheet)", /stroke\("Dieline", cuts/.test(NET) && /stroke\("Creases"/.test(NET) && /print\("pdf", "a4"\)/.test(NET) && /async function print\(fmt, sheetIn(, copiesIn)?\)/.test(NET)
    && (() => { const s = JSON.parse(rd("ext/pushpulldock/ext.json")).scripts; return s.indexOf("ppprepress.js") === s.indexOf("ppnet.js") - 1; })());
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
