#!/usr/bin/env node
/* bitGen Studio 3.90.0: the Photoshop leftovers that can be done - 16-bit strokes in Hue / Saturation / Color / Luminosity
 * (pc16.js blendNonSep, compositePx, the E.paint16 gate) and a 16-bit PSD of our own (pcpsd.js writePsd16, read back by
 * ag-psd). Tim: "finish the ps catchup that we can do". */
"use strict";
const fs = require("fs"), path = require("path");
const B = require("../ext/imageeditdock/pc16.js"), P = require("../ext/imageeditdock/pcpsd.js"), A = require("../static/vendor/ag-psd.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const near = (a, b, e = 1e-6) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= e);
const lum = B.lumOf, sat = B.satOf;

// ---- the non-separable modes (W3C Compositing and Blending) ----
check("NONSEP lists Hue, Saturation, Color, Luminosity", JSON.stringify(B.NONSEP) === JSON.stringify(["hue", "saturation", "color", "luminosity"]));
const grey = [0.5, 0.5, 0.5], red = [1, 0, 0], teal = [0.2, 0.6, 0.55];
const lumR = B.blendNonSep("luminosity", red, grey);
check("luminosity: the backdrop's colour with the source's brightness (red at grey's lum)", Math.abs(lum(lumR) - 0.5) < 1e-9 && lumR[0] > lumR[1] && Math.abs(lumR[1] - lumR[2]) < 1e-9, lumR);
const col = B.blendNonSep("color", grey, red);
check("color: the source's hue and saturation at the backdrop's lum", Math.abs(lum(col) - 0.5) < 1e-9 && col[0] > col[1] && Math.abs(col[1] - col[2]) < 1e-9, col);
const hue = B.blendNonSep("hue", teal, red);
check("hue: the source's hue, the backdrop's saturation and lum", Math.abs(lum(hue) - lum(teal)) < 1e-9 && Math.abs(sat(hue) - sat(teal)) < 1e-9 && hue[0] > hue[1] && hue[0] > hue[2], hue);
const st = B.blendNonSep("saturation", teal, grey);
check("saturation: a grey source takes the backdrop's colour out (lum kept)", Math.abs(lum(st) - lum(teal)) < 1e-9 && sat(st) < 1e-9, st);
const clip = B.blendNonSep("color", [0.95, 0.95, 0.95], [0, 0, 1]);
check("the colour is clipped into 0..1 (lum kept)", clip.every((v) => v >= -1e-9 && v <= 1 + 1e-9) && Math.abs(lum(clip) - 0.95) < 1e-6, clip);
const op = B.compositePx("luminosity", red, 1, grey, 1), half = B.compositePx("luminosity", red, 1, grey, 0.5);
check("compositePx: opaque over opaque = the blend; half alpha = half way", near(op, lumR.concat(1)) && near(half, [0, 1, 2].map((c) => (red[c] + lumR[c]) / 2).concat(1)), { op, half });
const empty = B.compositePx("hue", [0, 0, 0], 0, red, 1);
check("...over nothing the source shows as it is", near(empty, [1, 0, 0, 1]), empty);
check("the separable modes are as before (multiply)", near(B.compositePx("multiply", [0.5, 0.5, 0.5], 1, [0.5, 1, 0], 1), [0.25, 0.5, 0, 1]));
const s16 = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pc16.js"), "utf8");
check("E.paint16 lets the non-separable modes through (strokes in 16 bits)", /SEPARABLE\.indexOf\(st\.blend\) < 0 && NONSEP\.indexOf\(st\.blend\) < 0\) return false/.test(s16) && !/Not yet in 16 bits: strokes in Hue/.test(s16));

// ---- writePsd16 ----
const W = 5, H = 4, N = W * H;
const bg = new Uint16Array(N * 4), dot = new Uint16Array(N * 4);
for (let i = 0; i < N; i++) { bg[i * 4] = 1001 * i + 3; bg[i * 4 + 1] = 40001; bg[i * 4 + 2] = 65535 - i; bg[i * 4 + 3] = 65535; }
dot[(2 * W + 3) * 4] = 12345; dot[(2 * W + 3) * 4 + 1] = 1; dot[(2 * W + 3) * 4 + 3] = 32768;
const g = new Uint8Array(N).fill(200);
const file = P.writePsd16({ w: W, h: H, composite: bg, layers: [
  { name: "Background", rgba16: bg, opacity: 1, blend: "normal" },
  { group: "end" },
  { name: "Dot", rgba16: dot, opacity: 0.5, blend: "luminosity", hidden: true, mask: { grey: g, off: true } },
  { name: "Clipped", rgba16: dot, opacity: 1, blend: "hue", clipping: true },
  { name: "Group", group: "closed", blend: "pass-through", opacity: 0.8 }] });
check("the header: 8BPS, version 1, 16 bits, RGB", String.fromCharCode(...file.slice(0, 4)) === "8BPS" && file[5] === 1 && file[23] === 16 && file[25] === 3);
let psd = null; try { psd = A.readPsd(file, { useImageData: true, skipThumbnail: true }); } catch (e) { psd = { err: e.message }; }
check("ag-psd reads it: 5×4, 16 bits, two top-level layers", psd && psd.width === W && psd.height === H && psd.bitsPerChannel === 16 && psd.children && psd.children.length === 2, psd && psd.err);
const L0 = psd.children && psd.children[0], G = psd.children && psd.children[1];
check("the pixel layer keeps its 16-bit values", L0 && L0.name === "Background" && L0.imageData.data instanceof Uint16Array && L0.imageData.data[4 * 7] === 1001 * 7 + 3 && L0.imageData.data[4 * 7 + 2] === 65535 - 7);
check("the group: its name, closed, pass through, opacity", G && G.name === "Group" && G.opened === false && G.blendMode === "pass through" && Math.abs(G.opacity - 0.8) < 0.01, G && { n: G.name, o: G.opened, b: G.blendMode });
const k = (G && G.children) || [], d = k[0] || {}, c = k[1] || {};
check("inside: the layer trimmed to its pixels, hidden, half opacity, Luminosity", d.name === "Dot" && d.left === 3 && d.top === 2 && d.imageData.width === 1 && d.imageData.data[0] === 12345 && d.imageData.data[3] === 32768 && d.hidden === true && Math.abs(d.opacity - 0.5) < 0.01 && d.blendMode === "luminosity", { l: d.left, t: d.top, b: d.blendMode });
check("...its mask (off) and the clipped Hue layer", d.mask && d.mask.disabled === true && c.name === "Clipped" && c.clipping === true && c.blendMode === "hue");
check("the merged picture is the composite, 16 bits", psd.imageData && psd.imageData.data[4 * 7] === 1001 * 7 + 3);
const BM = P.OURS.filter((b) => b !== "normal");
const all = P.writePsd16({ w: 2, h: 1, composite: null, layers: BM.map((b) => ({ name: b, rgba16: new Uint16Array(8).fill(65535), blend: b })) });
const back = A.readPsd(all, { useImageData: true, skipThumbnail: true, skipCompositeImageData: true });
check("every blend mode we draw goes out under its own key", back.children.map((x) => x.blendMode.replace(/ /g, "-")).join() === BM.join(), back.children.map((x) => x.blendMode));
const see = new Uint16Array(N * 4); see.set(bg); see[3] = 0;
const tr = A.readPsd(P.writePsd16({ w: W, h: H, composite: see, layers: [{ name: "a", rgba16: see }] }), { useImageData: true, skipThumbnail: true });
check("a see-through composite: matted over white (3 channels), the layer keeps its transparency", tr.channels === 3 && tr.children.length === 1 && tr.imageData && tr.imageData.data[0] === 65535 && tr.imageData.data[4] === bg[4] && tr.children[0].imageData.data[3] === 0, { ch: tr.channels, c: tr.imageData && Array.from(tr.imageData.data.slice(0, 8)) });

const sp = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcpsd.js"), "utf8");
check("Save as PSD: a 16-bit document writes 16 bits (a choice in the dialog), with the waiting pill", /const use16 = bits !== 8 && !!\(E\.b16 && E\.b16\.on && E\.b16\.on\(\)\)/.test(sp) && /id="ps16" checked> 16 bits per channel/.test(sp) && /H3Busy\.heavy\(use16 \? "Saving a 16-bit PSD"/.test(sp));
check("...the pixel layers' own 16 bits (hiOf), others as pixels, the 16-bit composite", /E\.b16\.hiOf\(L\)/.test(sp) && /E\.b16\.composite\(\)/.test(sp) && /psdToBuffer16: toBuffer16/.test(sp));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
