#!/usr/bin/env node
/* bitGen Studio 3.121.0: the Blob Brush (pcblob.js) - strokes become one filled shape, merged with touching shapes of the
 * same colour; Alt-drag erases. Tim: "next please" (docs/ILLUSTRATOR-GAP.md Round F item 1, part 2). */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pcblob.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
check("sameColour: #ABC = #aabbcc; case and spaces do not matter; different colours differ", B.sameColour("#ABC", "#aabbcc") && B.sameColour(" #FF0000", "#ff0000") && !B.sameColour("#ff0000", "#fe0000"));
const a = new Uint8Array([0, 255, 255, 0]), b = new Uint8Array([0, 0, 255, 255]), c = new Uint8Array([255, 0, 0, 0]);
check("touches: masks sharing a pixel touch; apart they don't", B.touches(a, b) && !B.touches(b, c));
check("union / minus: the merged shape and the erased one", B.union([a, c], 4).join() === "255,255,255,0" && B.minus(a, b).join() === "0,255,0,0");
const bx = B.boxOfStroke([[10, 20], [110, 60]], 20, 2);
check("boxOfStroke: the stroke's box + half the brush + a margin", bx.x === -2 && bx.y === 8 && bx.w === 124 && bx.h === 64, bx);
const src = fs.readFileSync(path.join(__dirname, "../ext/imageeditdock/pcblob.js"), "utf8");
check("editor: Layer ▸ 🖌 Blob Brush (Shift+B); merge = one undo step into the top touching shape; Alt = erase; traced by PCPath.fromMask", /"layer\.blobbrush", "🖌 Blob Brush", "Shift\+B"/.test(src) && /E\.structOp\(hit\.length \? "blob brush \(merged\)" : "blob brush"/.test(src) && /erase = !!\(e && e\.altKey\)/.test(src) && /Q\.fromMask\(m, C\.w, C\.h/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
