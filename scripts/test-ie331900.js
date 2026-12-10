#!/usr/bin/env node
/* bitGen Studio 3.319.0 (Tim: "can we convert from an image to svg in bitgen - it would be a good feature to add"): the image editor's
 * Trace ▸ DETAILED - gradients, photos (an .svg file) - ext/imageeditdock/pctrace.js traceDetailed: colour families by hue, each its own
 * palette (k-means in Lab) light to dark, ONE stack of smooth shapes each covering its own colour's pixels and every later one's (no seams,
 * no halo on the paper), an edge-keeping smoothing for the bands' colours (smoothKeep), Catmull-Rom Béziers with corners kept (ringPath).
 * A picture made here (a shaded blue disc, an orange-to-yellow band, a 2 px grey line on white paper) is traced, rendered back with
 * rsvg-convert and compared with Python (PIL). The real run in the editor: scripts/test-ie331900-ui.js. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
globalThis.PCLaser = require(path.join(ROOT, "ext/imageeditdock/pclaser.js"));
const T = require(path.join(ROOT, "ext/imageeditdock/pctrace.js"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };

// the picture: 400 × 260, white paper; a disc shaded light (top) to dark (bottom) blue; a band orange (left) to yellow (right); a grey line
const W = 400, H = 260, px = new Uint8ClampedArray(W * H * 4).fill(255);
const put = (x, y, c) => { const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if ((x - 120) ** 2 + (y - 120) ** 2 <= 95 * 95) { const t = (y - 25) / 190; put(x, y, [Math.round(140 - 120 * t), Math.round(200 - 140 * t), Math.round(255 - 80 * t)]); }
  else if (x >= 250 && x < 380 && y >= 30 && y < 210) { const t = (x - 250) / 130; put(x, y, [250, Math.round(110 + 110 * t), Math.round(10 + 20 * t)]); }
  else if (y >= 236 && y < 238 && x >= 20 && x < 380) put(x, y, [90, 90, 90]);
}
const fam = (x, y) => F.fam[y * W + x];
const L1 = T.rgb2lab(255, 255, 255), L0 = T.rgb2lab(0, 0, 0);
check("rgb2lab: white = L 100 a 0 b 0, black = L 0", Math.abs(L1[0] - 100) < 0.5 && Math.abs(L1[1]) < 0.5 && Math.abs(L1[2]) < 0.5 && Math.abs(L0[0]) < 0.01, { L1, L0 });
const F = T.familiesOf(px, W, H);
check("familiesOf: the disc blue, the band warm, the grey line grey, the paper left out", fam(120, 120) === 2 && fam(300, 100) === 0 && fam(200, 236) === 4 && fam(5, 5) === -1 && F.count[2] > 25000 && F.count[0] > 20000, { disc: fam(120, 120), band: fam(300, 100), line: fam(200, 236), paper: fam(5, 5) });
// a pale soft edge next to the paper is paper (no halo); the same pale colour away from the paper stays
const p2 = new Uint8ClampedArray(40 * 10 * 4).fill(255);
for (let x = 10; x < 40; x++) for (let y = 0; y < 10; y++) { const i = (y * 40 + x) * 4; p2[i] = 250; p2[i + 1] = 200; p2[i + 2] = 190; }   // pale orange, sat ~60
const F2 = T.familiesOf(p2, 40, 10);
check("familiesOf: a washed-out colour touching the paper = paper (the halo), the same colour a pixel further in = warm", F2.fam[5 * 40 + 10] === -1 && F2.fam[5 * 40 + 12] === 0, [F2.fam[5 * 40 + 10], F2.fam[5 * 40 + 12]]);
// smoothKeep: noise out of a flat area, a hard edge kept
const n0 = new Uint8ClampedArray(20 * 20 * 4);
for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) { const i = (y * 20 + x) * 4, base = x < 10 ? 40 : 220, e = ((x * 7 + y * 13) % 5) * 4 - 8; n0[i] = n0[i + 1] = n0[i + 2] = base + e; n0[i + 3] = 255; }
const sk = T.smoothKeep(n0, 20, 20, 2, 40), sd = (a, x0, x1) => { const v = []; for (let y = 4; y < 16; y++) for (let x = x0; x < x1; x++) v.push(a[(y * 20 + x) * 4]); const m = v.reduce((p, q) => p + q, 0) / v.length; return Math.sqrt(v.reduce((p, q) => p + (q - m) ** 2, 0) / v.length); };
check("smoothKeep: the noise of a flat area smoothed out, the hard edge between dark and light kept", sd(sk, 2, 8) < sd(n0, 2, 8) / 2 && Math.abs(sk[(10 * 20 + 9) * 4] - 40) < 12 && Math.abs(sk[(10 * 20 + 10) * 4] - 220) < 12, { before: sd(n0, 2, 8), after: sd(sk, 2, 8) });
// ringPath: a square keeps its corners, a 16-gon is round
const sq = T.ringPath([[0, 0], [10, 0], [10, 10], [0, 10]], 1, 60), oct = T.ringPath(Array.from({ length: 16 }, (_, i) => [50 + 20 * Math.cos(i * Math.PI / 8), 50 + 20 * Math.sin(i * Math.PI / 8)]), 1, 60);
check("ringPath: a square's corners stay corners (its handles on the corners), a 16-gon's Béziers have handles (round)", /^M0 0C0 0 10 0 10 0C10 0 10 10 10 10/.test(sq) && !/C70 50 /.test(oct.slice(0, 30)) && /Z$/.test(oct), [sq.slice(0, 60), oct.slice(0, 60)]);

// the trace
// traced as the editor does: at a bigger working size (here 2×), the svg in the picture's own units (scale 0.5)
const px2 = new Uint8ClampedArray(W * H * 16); for (let y = 0; y < H * 2; y++) for (let x = 0; x < W * 2; x++) { const i = ((y >> 1) * W + (x >> 1)) * 4, j = (y * W * 2 + x) * 4; px2[j] = px[i]; px2[j + 1] = px[i + 1]; px2[j + 2] = px[i + 2]; px2[j + 3] = px[i + 3]; }
const t0 = Date.now(), r = T.traceDetailed(px2, W * 2, H * 2, { levels: 128, dropWhite: true, title: "Test <pic>", scale: 0.5, width: W, height: H }), secs = (Date.now() - t0) / 1000;
const paths = r.svg.match(/<path fill="#[0-9a-f]{6}" fill-rule="evenodd" d="M[^"]+Z"\/>/g) || [];
check("traceDetailed: an .svg 400 × 260 (its viewBox), the title, a group per colour family (warm, blue, grey), each band a filled path; no paper with \"leave out the white\"",
  /^<\?xml[^>]+>\n<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="400" height="260" viewBox="0 0 400 260">/.test(r.svg) && /<title>Test pic<\/title>/.test(r.svg) && ["warm", "blue", "grey"].every((g) => r.svg.includes('<g id="' + g + '">'))
  && paths.length === r.shapes && r.shapes >= r.layers * 0.6 && !/id="paper"/.test(r.svg) && /<\/svg>\n$/.test(r.svg), { layers: r.layers, shapes: r.shapes, families: r.families });
check("…the levels shared by each family's size (blue the most, the grey line few)", r.families.blue > r.families.warm && r.families.warm > r.families.grey && r.layers >= 120 && r.layers <= 140, r.families);
const rk = T.traceDetailed(px, W, H, { levels: 64, dropWhite: false, scale: 0.5, width: 200, height: 130 });
check("…kept white = a white paper rect first; scale 0.5 = the same picture in a 200 × 130 svg", /<rect id="paper" width="200" height="130" fill="#ffffff"\/>/.test(rk.svg) && /width="200" height="130" viewBox="0 0 200 130"/.test(rk.svg));
// rendered back and compared
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ie3319-"));
fs.writeFileSync(path.join(tmp, "src.rgba"), Buffer.from(px.buffer)); fs.writeFileSync(path.join(tmp, "out.svg"), r.svg);
let cmp = null;
try {
  execFileSync("rsvg-convert", ["-w", String(W), "-h", String(H), "-b", "white", path.join(tmp, "out.svg"), "-o", path.join(tmp, "out.png")]);
  const py = "import sys,math\nfrom PIL import Image, ImageChops, ImageStat\nd=sys.argv[1]\ns=Image.frombytes('RGBA',(" + W + "," + H + "),open(d+'/src.rgba','rb').read()).convert('RGB')\nr=Image.open(d+'/out.png').convert('RGB')\nst=ImageStat.Stat(ImageChops.difference(s,r))\nmse=sum(v*v for v in st.rms)/3\nimport json\n"
    + "def mad(b):\n  a=ImageStat.Stat(ImageChops.difference(s.crop(b),r.crop(b))).mean\n  return sum(a)/3\n"
    + "col=[r.getpixel((120,y))[2] for y in range(40,200)]\nstep=max(abs(col[i+1]-col[i]) for i in range(len(col)-1))\nprint(json.dumps({'psnr':10*math.log10(65025/max(mse,1e-9)),'step':step,'disc':r.getpixel((120,120)),'band':r.getpixel((370,100)),'line':r.getpixel((200,236)),'paper':r.getpixel((5,5)),'inDisc':mad((80,50,160,190)),'inBand':mad((256,36,374,204))}))";
  cmp = JSON.parse(execFileSync("python3", ["-c", py, tmp], { encoding: "utf8" }));
} catch (e) { cmp = { error: String(e.message || e).slice(0, 300) }; }
check("rendered back (rsvg-convert): within 28 dB of the picture (its edges are hard, the render's anti-aliased), INSIDE the gradients under 5 off on average; the disc blue, the band's right end yellow, the 2 px line there, the paper white",
  cmp && cmp.psnr >= 28 && cmp.inDisc < 5 && cmp.inBand < 5 && cmp.disc[2] > 150 && cmp.disc[0] < 120 && cmp.band[0] > 230 && cmp.band[1] > 190 && cmp.line[0] < 150 && cmp.paper.every((v) => v > 250), cmp);
check("…the gradient smooth: no step over 12 between two rows down the disc (the bands are fine)", cmp && cmp.step <= 12, cmp && cmp.step);
check("…in seconds (" + secs.toFixed(1) + " s here)", secs < 60, secs);

// the wiring
const TR = read("ext/imageeditdock/pctrace.js");
check("the dialog: Trace as ▸ Detailed - gradients, photos (an .svg file), its Levels (96 / 160 / 200 / 256), the button \"Trace + save .svg\"",
  /<option value="detailed">Detailed - gradients, photos \(an \.svg file\)<\/option>/.test(TR) && /<select id="trLevels"><option value="96">96 - small file<\/option><option value="160">160<\/option><option value="200">200 - recommended<\/option><option value="256">256 - smoothest<\/option><\/select>/.test(TR) && /"Trace \+ save \.svg"/.test(TR));
check("the run: ~1600 px working size, traceDetailed with the busy pill, the .svg downloaded as \"<name> traced.svg\", a layer \"SVG: <name>\" showing it, one undo step",
  /const up = Math\.min\(3, 1600 \/ Math\.max\(src\.width, src\.height\)\)/.test(TR) && /B\.heavy\("Tracing the picture as an SVG", run\)/.test(TR) && /E\.trace\.lastFile = name \+ " traced\.svg"/.test(TR)
  && /E\.makeLayer\("SVG: " \+ name, S\.w, S\.h, "pixel"\)/.test(TR) && /E\.structOp\("trace picture as svg"/.test(TR) && /if \(o\.mode === "detailed"\) return traceSvg\(o, src, fromLayer \? L0 : null\);/.test(TR));
check("File ▸ Save as SVG (traced)… (after Download PNG) opens the dialog on Detailed", /E\.ui\.addCmd\("file\.tracesvg", "Save as SVG \(traced\)…", "", \(\) => dialog\(\{ mode: "detailed" \}\)/.test(TR) && /MF\[1\]\.splice\(i >= 0 \? i \+ 1 : MF\[1\]\.length, 0, "file\.tracesvg"\)/.test(TR) && !/traceDetailed|tracesvg/.test(read("misc/server.js")));
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* fine */ }
console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
