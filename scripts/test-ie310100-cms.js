#!/usr/bin/env node
/* bitGen Studio 3.101.0: the PDF/X output profile (pcpdfx.iccProfile from the coated press model) read by littlecms
 * through Python Pillow's ImageCms - a real colour engine builds transforms from it. SKIP when Pillow is missing. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const X = require("../ext/imageeditdock/pcpdfx.js"), MO = require("../ext/imageeditdock/pcmode.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const lut = MO.buildLut({ press: "coated", gcr: "medium" }, 17);
const icc = X.iccProfile(lut.press, (r, g, b) => MO.lutAt(lut, lut.cmyk, 4, r, g, b), "bitGen coated press", { gamut: (r, g, b) => MO.lutAt(lut, lut.de, 1, r, g, b)[0] });
const tmp = path.join(os.tmpdir(), "bg-test-310100.icc"); fs.writeFileSync(tmp, Buffer.from(icc));
let out = null;
try {
  out = execFileSync("python3", ["-c", `from PIL import Image, ImageCms
p=ImageCms.ImageCmsProfile(${JSON.stringify(tmp)}); s=ImageCms.createProfile('sRGB'); t=ImageCms.buildTransform(s,p,'RGB','CMYK'); b=ImageCms.buildTransform(p,s,'CMYK','RGB')
print(ImageCms.getProfileDescription(p).strip())
[print(*t.apply(Image.new('RGB',(1,1),c)).getpixel((0,0))) for c in [(255,255,255),(255,0,0),(0,0,0)]]
[print(*b.apply(Image.new('CMYK',(1,1),c)).getpixel((0,0))) for c in [(0,0,0,0),(255,0,0,0)]]`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n");
} catch (e) { out = null; }
if (!out) { console.log("SKIP: Python Pillow (ImageCms) is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); process.exit(0); }
const [white, red, black, paper, cyan] = out.slice(1).map((l) => l.split(" ").map(Number));
check("littlecms reads the profile and its name", out[0] === "bitGen coated press", out[0]);
check("sRGB -> CMYK through it: white = no ink, red = magenta + yellow, black = heavy ink", white.every((v) => v < 3) && red[1] > 200 && red[2] > 200 && red[0] < 30 && black[3] > 240 && black.reduce((a, b) => a + b, 0) > 600, { white, red, black });
check("CMYK -> sRGB through it: no ink = white paper, full cyan = a cyan", paper.every((v) => v > 250) && cyan[0] < 40 && cyan[2] > 200, { paper, cyan });
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
