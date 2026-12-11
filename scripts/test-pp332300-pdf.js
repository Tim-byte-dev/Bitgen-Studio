#!/usr/bin/env node
/* bitGen Studio 3.323.0: the sheet's BACKGROUND in the .pdf, as a reader draws it - poppler (pdftoppm) renders each page, qpdf checks the
 * file: a colour, a gradient (an axial shading), a picture tiled 30 mm. Needs qpdf, pdftoppm and python3 + PIL (so not in ci-units);
 * the pure checks: scripts/test-pp332300.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), PP = path.join(ROOT, "ext", "pushpulldock");
const PT = require(path.join(PP, "pptitles.js")), D = require(path.join(PP, "ppdrawing.js")), X = require(path.join(PP, "ppdrawout.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
for (const tool of ["qpdf", "pdftoppm", "python3"]) { try { execFileSync("which", [tool], { stdio: "pipe" }); } catch (e) { check(tool + " is installed (this test needs it)", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); } }
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAIBAQEBAQIBAQECAgICAgQDAgICAgUEBAMEBgUGBgYFBgYGBwkIBgcJBwYGCAsICQoKCgoKBggLDAsKDAkKCgr/2wBDAQICAgICAgUDAwUKBwYHCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgr/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD5frweiveK/av+UT/+pl/aX/cv7P6v/wCD+fn9v/d5eX7XNp/Q3/KTP/UB9Q/7j+09v/4J5OT2P97m5ultf//Z";   // 16 × 16: red / blue quarters
const V = [[0, 0, 0], [120, 0, 0], [120, 60, 0], [0, 60, 0], [0, 0, 40], [120, 0, 40], [120, 60, 40], [0, 60, 40]], T = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
const box = { vertices: [].concat(...V), triangles: [].concat(...T) };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pp3323-"));
const pdfPx = (u8, name) => { const f = path.join(tmp, name + ".pdf"); fs.writeFileSync(f, Buffer.from(u8)); execFileSync("qpdf", ["--check", f], { stdio: "pipe" }); execFileSync("pdftoppm", ["-r", "20", "-png", "-singlefile", f, path.join(tmp, name)]); return path.join(tmp, name + ".png"); };
const pixel = (png, fx, fy) => JSON.parse(execFileSync("python3", ["-c", "import sys,json;from PIL import Image;im=Image.open(sys.argv[1]).convert('RGB');w,h=im.size;print(json.dumps(im.getpixel((int(float(sys.argv[2])*(w-1)),int(float(sys.argv[3])*(h-1))))))", png, String(fx), String(fy)], { encoding: "utf8" }));
const bgC = D.sheet(box, { name: "B", titles: { tpl: "column", bg: { kind: "color", color: "#e8f0d8" } } }), bgG = D.sheet(box, { name: "B", titles: { tpl: "strip", bg: { kind: "gradient", c1: "#ffffff", c2: "#204080", angle: 0 } } });
const bgT = D.sheet(box, { name: "B", titles: { tpl: "frame", bg: { kind: "texture", src: JPEG, pw: 16, ph: 16, tile: true, size: 30 } } });
const pc = pixel(pdfPx(X.pdf(bgC.svg, { title: "c", bg: bgC.bg }), "c"), 0.01, 0.5);
check(".pdf, a colour: the sheet's edge that colour (poppler), qpdf finds the file sound", Math.abs(pc[0] - 0xe8) < 4 && Math.abs(pc[1] - 0xf0) < 4 && Math.abs(pc[2] - 0xd8) < 4, pc);
const gp = pdfPx(X.pdf(bgG.svg, { title: "g", bg: Object.assign({}, bgG.bg, { line: PT.gradLine(0, 420, 297) }) }), "g"), gl = pixel(gp, 0.005, 0.02), gr = pixel(gp, 0.995, 0.02);
check(".pdf, a gradient (an axial shading): white at the left edge, the dark blue at the right", gl.every((v) => v > 240) && Math.abs(gr[0] - 0x20) < 12 && Math.abs(gr[2] - 0x80) < 12, [gl, gr]);
const tb = Object.assign({}, bgT.bg, { jpeg: PT.jpegOf(bgT.bg), tiles: PT.tiles(bgT.bg, 420, 297) }), tpdf = X.pdf(bgT.svg, { title: "t", bg: tb }), tstr = Buffer.from(tpdf).toString("latin1");
const tp = pdfPx(tpdf, "t"), q1 = pixel(tp, 3.75 / 420, 3.75 / 297), q2 = pixel(tp, 22.5 / 420, 3.75 / 297), q3 = pixel(tp, 33.75 / 420, 3.75 / 297);
check(".pdf, a picture tiled 30 mm: one JPEG image drawn 14 × 10 times - red / blue quarters repeating every 30 mm",
  (tstr.match(/\/Im0 Do/g) || []).length === 140 && /\/Filter \/DCTDecode/.test(tstr) && q1[0] > 150 && q1[2] < 110 && q2[2] > 150 && q2[0] < 110 && q3[0] > 150, [q1, q2, q3]);
fs.rmSync(tmp, { recursive: true, force: true });
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
