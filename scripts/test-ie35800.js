#!/usr/bin/env node
/* bitGen Studio — 3.58.0: 16 BITS PER CHANNEL (pc16.js, IMAGE-EDITOR-GAP Round 3 item 12 stage a): the float paths in the
 * adjustments (filters.js lut / applyLut / mapRGB / curves, filters5.js develop -> Light) - the 8-bit results unchanged,
 * the 16-bit ones unrounded; the 16-bit copy (to16 / to8 / reconcile / sig / region / blendF), the 16-bit composite, the
 * 16-bit PNG writer + reader (round trip, every row filter); the wiring. Tim (verbatim): "we will do the work first, then i
 * will test, please continue" */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const FX = require(path.join(X, "filters.js"));
require(path.join(X, "filters6.js")).register(FX, null);
const B = require(path.join(X, "pc16.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const deflate = async (b) => new Uint8Array(zlib.deflateSync(Buffer.from(b))), inflate = async (b) => new Uint8Array(zlib.inflateSync(Buffer.from(b)));

(async () => {
  /* ---- the float paths: same answers as 8 bits at whole values, unrounded in between */
  const W = 64, H = 4, n = W * H, d8 = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) { d8[i * 4] = (i * 7) % 256; d8[i * 4 + 1] = (i * 13 + 5) % 256; d8[i * 4 + 2] = (i * 29 + 11) % 256; d8[i * 4 + 3] = 200 + (i % 56); }
  const f32 = Float32Array.from(d8);
  const P = { levels: { inBlack: 20, inWhite: 230, gamma: 1.4, outBlack: 5, outWhite: 250 }, exposure: { exposure: 0.7, offset: 0.02, gamma: 1.1 },
    curves: { curve: { rgb: [[0, 0], [64, 40], [192, 220], [255, 255]], r: [[0, 0], [128, 140], [255, 255]], g: [[0, 0], [255, 255]], b: [[0, 10], [255, 240]] } },
    light: { exposure: 0.5, contrast: 30, highlights: -40, shadows: 35, whites: 10, blacks: -15 }, brightness: { brightness: 20, contrast: 25 },
    huesat: { hue: 25, saturation: 30, lightness: -10 }, colorbalance: { cr: 30, mg: -20, yb: 10 }, vibrance: { vibrance: 40, saturation: 10 }, bw: {}, sepia: {},
    photofilter: {}, invert: {}, posterize: { levels: 6 }, threshold: { level: 120 } };
  const bad = [];
  for (const id of B.ALLOW) {
    const a = FX.run(id, d8, W, H, P[id] || {}), b = FX.run(id, f32, W, H, P[id] || {});
    if (!(a instanceof Uint8ClampedArray) || !(b instanceof Float32Array)) { bad.push(id + ": types " + a.constructor.name + " / " + b.constructor.name); continue; }
    let worst = 0; for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
    // a curves composition rounds in the middle in 8 bits (two tables) - up to 1.5; posterize / threshold switch at the same places
    // two rounded steps in a row in 8 bits (curves' two tables, unsharp's rounded blur x its amount) can be up to ~2.4 off
    if (worst > (id === "curves" || id === "unsharp" ? 2.5 : 1)) bad.push(id + ": off by " + worst.toFixed(2));
  }
  check("every ALLOWed adjustment and filter (Gaussian, Motion, Unsharp, Noise, Pixelate, Emboss, Find Edges, Vignette too): a Float32Array in = a Float32Array out, the same picture as the 8-bit one (within a rounding)", !bad.length, bad);
  const cut = new Float32Array([100.25, 100.5, 100.75, 255]);
  const lv = FX.run("levels", cut, 1, 1, { inBlack: 100, inWhite: 101 }), lv8 = FX.run("levels", new Uint8ClampedArray([100, 100, 101, 255]), 1, 1, { inBlack: 100, inWhite: 101 });
  check("Levels 100 → 101 stretched to 0 → 255: 16 bits keeps the three in-between values apart (63.75, 127.5, 191.25); 8 bits cannot", Math.abs(lv[0] - 63.75) < 0.01 && Math.abs(lv[1] - 127.5) < 0.01 && Math.abs(lv[2] - 191.25) < 0.01 && lv8[0] === 0 && lv8[2] === 255, [Array.from(lv), Array.from(lv8)]);
  check("a curve at a fractional input: the curve itself (curveLut's .fn), not its rounded table", Math.abs(FX.curveLut([[0, 0], [255, 255]]).fn(10.4) - 10.4) < 1e-9 && FX.curveLut([[0, 50], [0, 60]]).fn(3) === 50);
  const ramp = new Float32Array(1024 * 4); for (let i = 0; i < 1024; i++) { ramp[i * 4] = ramp[i * 4 + 1] = ramp[i * 4 + 2] = 100 + i / 1024 * 20; ramp[i * 4 + 3] = 255; }
  const ramp8 = new Uint8ClampedArray(ramp.length); for (let i = 0; i < ramp.length; i++) ramp8[i] = Math.round(ramp[i]);
  const steps = (a) => new Set(Array.from(a).filter((v, i) => i % 4 === 0).map((v) => Math.round(v))).size;
  const g16 = FX.run("light", FX.run("levels", ramp, 1024, 1, { inBlack: 100, inWhite: 120 }), 1024, 1, { contrast: 20 }), g8 = FX.run("light", FX.run("levels", ramp8, 1024, 1, { inBlack: 100, inWhite: 120 }), 1024, 1, { contrast: 20 });
  check("a smooth 100 → 120 ramp graded hard (Levels then Light): 16 bits still has ~200+ distinct 8-bit steps, 8 bits only ~21 (banding)", steps(g16) > 200 && steps(g8) <= 22, [steps(g16), steps(g8)]);
  check("a filter not made float-safe (Median - a histogram of whole values) gives back 8 bits - pc16 then leaves it to the 8-bit path", !(FX.run("median", f32, W, H, { radius: 1 }) instanceof Float32Array) && B.ALLOW.indexOf("median") < 0);
  const gr = new Float32Array(32 * 4); for (let i = 0; i < 32; i++) { gr[i * 4] = gr[i * 4 + 1] = gr[i * 4 + 2] = i < 16 ? 100.3 : 100.6; gr[i * 4 + 3] = 255; }
  const gb = FX.run("gaussian", gr, 32, 1, { radius: 4 });
  check("Gaussian Blur in 16 bits: an edge between 100.3 and 100.6 blurs into values between them (8 bits sees one flat 100 / 101 step)", gb[15 * 4] > 100.3 && gb[15 * 4] < 100.6 && Math.abs(gb[15 * 4] - Math.round(gb[15 * 4])) > 0.01 && B.ADJ_ALLOW.indexOf("gaussian") < 0, [gb[15 * 4], gb[16 * 4]]);

  /* ---- the 16-bit copy */
  const h16 = B.to16(new Uint8ClampedArray([0, 1, 128, 255]));
  check("to16 / to8: x 257 and back (255 → 65535)", Array.from(h16).join() === "0,257,32896,65535" && Array.from(B.to8(new Uint16Array([0, 128, 129, 65535]))).join() === "0,0,1,255");
  const hi = new Uint16Array([100 * 257 + 100, 50 * 257 - 90, 200 * 257 + 120, 65535]), canvas = new Uint8ClampedArray([100, 50, 7, 255]);
  const took = B.reconcile(hi, canvas);
  check("reconcile: where the canvas still agrees the 16-bit value stays; where it was changed (8-bit work) the canvas wins", took === 1 && hi[0] === 100 * 257 + 100 && hi[1] === 50 * 257 - 90 && hi[2] === 7 * 257, Array.from(hi));
  check("sig: the same pixels = the same fingerprint, one byte changed = another", B.sig(new Uint8ClampedArray([1, 2, 3, 4])) === B.sig(new Uint8ClampedArray([1, 2, 3, 4])) && B.sig(new Uint8ClampedArray([1, 2, 3, 4])) !== B.sig(new Uint8ClampedArray([1, 2, 3, 5])));
  const big = new Uint16Array(4 * 3 * 4); for (let i = 0; i < big.length; i++) big[i] = i * 1000;
  const R = { x: 1, y: 1, w: 2, h: 2 }, rg = B.region(big, 4, R);
  check("region: a rectangle as floats 0..255 (x / 257)", rg.length === 16 && Math.abs(rg[0] - big[(1 * 4 + 1) * 4] / 257) < 1e-4 && Math.abs(rg[15] - big[(2 * 4 + 2) * 4 + 3] / 257) < 1e-4);
  rg.fill(128.5); rg[0] = -3; rg[1] = 300; B.putRegion(big, 4, R, rg);
  check("putRegion: back in place, clamped, to 1/65535 - the rest untouched", big[(1 * 4 + 1) * 4] === 0 && big[(1 * 4 + 1) * 4 + 1] === 65535 && big[(1 * 4 + 1) * 4 + 2] === Math.round(128.5 * 257) && big[0] === 0 && big[4] === 4000);
  const o1 = new Float32Array([0, 0, 0, 255, 0, 0, 0, 255]); B.blendF(o1, new Float32Array([200, 100, 50, 255, 200, 100, 50, 255]), new Uint8Array([255, 51]));
  check("blendF: by the selection's soft edge, unrounded (20 % = 40, 20, 10)", o1[0] === 200 && Math.abs(o1[4] - 40) < 1e-4 && Math.abs(o1[6] - 10) < 1e-4);
  /* ---- the 16-bit composite */
  const bot = { kind: "pixel", data: new Float32Array([100.5, 100.5, 100.5, 255, 10, 20, 30, 255]), opacity: 1, mask: null };
  const top = { kind: "pixel", data: new Float32Array([200, 0, 0, 255, 200, 0, 0, 0]), opacity: 0.5, mask: new Uint8Array([255, 255]) };
  const cmp = B.composite16([bot, top], 2, 1);
  check("composite16: over, straight alpha, opacity - 100.5 under 200 at 50 % = 150.25 (fractions kept); a transparent pixel leaves what is under it", Math.abs(cmp[0] - 150.25) < 1e-4 && Math.abs(cmp[1] - 50.25) < 1e-4 && cmp[3] === 255 && cmp[4] === 10 && cmp[6] === 30, Array.from(cmp));
  const adj = { kind: "adjust", fn: (acc) => FX.run("invert", acc, 2, 1, {}), opacity: 1, mask: new Uint8Array([255, 0]) };
  const ca = B.composite16([bot, adj], 2, 1);
  check("…an adjustment layer: its result mixed in through its mask (inverted where 255, untouched where 0), alpha kept", Math.abs(ca[0] - 154.5) < 1e-4 && ca[4] === 10 && ca[3] === 255);
  /* ---- PNG 16 */
  const w = 5, h = 3, px = new Uint16Array(w * h * 4); for (let i = 0; i < px.length; i++) px[i] = (i * 4099 + 17) & 65535;
  const png = await B.encodePng16(px, w, h, deflate);
  check("encodePng16: a real PNG - signature, IHDR 16-bit RGBA, CRCs right", B.isPng16(png) && png[25] === 6 && B.crc32(Buffer.from("IEND")) === 0xae426082);
  const back = await B.decodePng(png, inflate);
  check("decodePng(encodePng16(x)) = x, every value (16 bits)", back.w === w && back.h === h && back.bits === 16 && back.rgba16.every((v, i) => v === px[i]));
  // every row filter: a hand-made 16-bit RGB PNG with rows filtered None / Sub / Up / Average / Paeth
  const rgb = [[1000, 2000, 3000, 4000, 5000, 6000], [7000, 100, 65535, 0, 12345, 54321], [300, 300, 300, 60000, 1, 2], [9, 8, 7, 6, 5, 4], [40000, 30000, 20000, 10000, 0, 65535]];
  const bpp = 6, rows = rgb.map((r) => { const b = []; for (const v of r) b.push(v >> 8, v & 255); return b; });
  const filt = (f, cur, prev) => cur.map((v, x) => { const a = x >= bpp ? cur[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let p;
    if (f === 0) p = 0; else if (f === 1) p = a; else if (f === 2) p = up; else if (f === 3) p = (a + up) >> 1; else { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
    return (v - p) & 255; });
  const raw = []; let prev = new Array(12).fill(0); rows.forEach((r, y) => { raw.push(y, ...filt(y, r, prev)); prev = r; });
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2, 0); ihdr.writeUInt32BE(5, 4); ihdr[8] = 16; ihdr[9] = 2;
  const ck = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, "ascii"); Buffer.from(d).copy(b, 8); b.writeUInt32BE(B.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const hand = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ck("IHDR", ihdr), ck("IDAT", zlib.deflateSync(Buffer.from(raw))), ck("IEND", Buffer.alloc(0))]);
  const dh = await B.decodePng(new Uint8Array(hand), inflate);
  check("decodePng: rows filtered None, Sub, Up, Average and Paeth all read back; RGB gets alpha 65535", rgb.every((r, y) => r.every((v, k) => dh.rgba16[(y * 2 + Math.floor(k / 3)) * 4 + (k % 3)] === v)) && dh.rgba16[3] === 65535, Array.from(dh.rgba16.slice(0, 12)));
  const p8 = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ck("IHDR", Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0])), ck("IDAT", zlib.deflateSync(Buffer.from([0, 128]))), ck("IEND", Buffer.alloc(0))]);
  const d8b = await B.decodePng(new Uint8Array(p8), inflate);
  check("decodePng: an 8-bit grey PNG too (x 257); isPng16 says no to it", !B.isPng16(new Uint8Array(p8)) && d8b.rgba16[0] === 128 * 257 && d8b.rgba16[3] === 65535);

  /* ---- the wiring */
  const ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts, src = read("ext/imageeditdock/pc16.js"), mode = read("ext/imageeditdock/pcmode.js"), docs = require(path.join(X, "pcdocs.js")), raw2 = read("ext/imageeditdock/pcraw.js");
  check("imageedit.js: E.after16 after fxCompute in all three places (dialog OK, no dialog / Ctrl+F, applyFilter) - before endPx, so undo holds the 16-bit result", (ie.match(/if \(E\.after16\) E\.after16\(L, which, f, [a-z]+, R, copy\);[^\n]*\n\s*const px = endPx/g) || []).length === 3);
  check("ext.json: pc16.js after pcraw.js; installed after PCRaw", ext.indexOf("pc16.js") === ext.indexOf("pcraw.js") + 1 && ie.indexOf("PC16.install(E)") > ie.indexOf("PCRaw.install(E)"));
  check("Image ▸ Mode: 8 Bits/Channel (checked unless 16) + 16 Bits/Channel; File ▸ Export 16-bit PNG…", /checked: \(\) => S\.bits !== 16/.test(mode) && /addCmd\("mode\.16bit", "16 Bits\/Channel"/.test(src) && /addCmd\("file\.exportpng16", "Export 16-bit PNG…"/.test(src));
  check("each document keeps its depth (pcdocs DOC_KEYS + blank 8) and undo takes it back (docExtras)", docs.DOC_KEYS.includes("bits") && docs.blank().bits === 8 && /docExtras = E\.docExtras \|\| \[\]\)\.push\(\{ snap: \(\) => \(\{ bits/.test(src));
  check("a 16-bit PNG opened through #ieFile is read here BEFORE pcicc (a capture listener on its parent), others go on as before", /host\.addEventListener\("change"/.test(src) && /isPng16\(bytes\)/.test(src) && /E\.icc\.openFile\(f, asLayer\)/.test(src));
  check("📷 Camera Raw: ☑ 16 bits/channel (default) develops 16 bits and opens a 16-bit document through E.b16", /id="raw16"/.test(raw2) && /opts\.bits = 16/.test(raw2) && /E\.b16\.openHi\(got\.rgba16/.test(raw2) && require(path.join(X, "pcraw.js")).DEFAULTS.bits16 === true);
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); process.exit(1); });
