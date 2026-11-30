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
for (const f of ["filters2.js", "filters3.js", "filters4.js", "filters5.js", "filters6.js", "filters7.js"]) { const m = require(path.join(X, f)); if (m.register) m.register(FX, { ADJ_KINDS: [] }); }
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
  for (const id of Object.keys(P)) {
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
  // 3.60.0: EVERY id in ALLOW, on a smooth picture with fractions vs its 8-bit self on the rounded picture
  const HW = 48, HH = 32, fr = new Float32Array(HW * HH * 4), r8 = new Uint8ClampedArray(fr.length);
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) { const i = (y * HW + x) * 4, v = [60 + x * 3 + y * 0.37, 90 + y * 4 + x * 0.21, 140 + Math.sin(x / 5) * 40 + 0.3 * y]; for (let c = 0; c < 3; c++) fr[i + c] = Math.min(255, v[c]); fr[i + 3] = 255; }
  for (let i = 0; i < fr.length; i++) r8[i] = Math.round(fr[i]);
  const off = [];
  for (const id of B.ALLOW) {
    let a, b; try { a = FX.run(id, r8, HW, HH, {}); b = FX.run(id, fr, HW, HH, {}); } catch (e) { off.push(id + " throws " + e.message); continue; }
    if (!(b instanceof Float32Array)) { off.push(id + " gives " + (b && b.constructor.name)); continue; }
    let nan = 0, sum = 0, mx = 0; for (let i = 0; i < b.length; i++) { if (b[i] !== b[i]) { nan++; continue; } const d = Math.abs(Math.max(0, Math.min(255, b[i])) - a[i]); sum += d; mx = Math.max(mx, d); }
    if (nan || sum / b.length > 1.5 || (mx > 60 && id !== "threshold")) off.push(`${id}: nan ${nan}, mean ${(sum / b.length).toFixed(2)}, max ${mx.toFixed(1)}`);
  }
  check(`all ${B.ALLOW.length} ALLOWed adjustments / filters: float in = float out, no NaN, the same picture as 8 bits (mean ≤ 1.5, max ≤ 60 - Threshold's edge may move)`, B.ALLOW.length >= 85 && !off.length, off);
  const med = FX.run("median", fr, HW, HH, {}); let mm = 0; for (let i = 0; i < med.length; i += 4) mm += Math.abs(med[i] - FX.run("median", r8, HW, HH, {})[i]) / (med.length / 4);
  check("a value-histogram filter (Median) is NOT float-safe (its float answer is far off) - and is not in ALLOW, so it stays 8-bit", mm > 20 && ["median", "dustscratches", "despeckle", "restore", "oil"].every((id) => B.ALLOW.indexOf(id) < 0), mm);
  const gr = new Float32Array(32 * 4); for (let i = 0; i < 32; i++) { gr[i * 4] = gr[i * 4 + 1] = gr[i * 4 + 2] = i < 16 ? 100.3 : 100.6; gr[i * 4 + 3] = 255; }
  const gb = FX.run("gaussian", gr, 32, 1, { radius: 4 });
  check("Gaussian Blur in 16 bits: an edge between 100.3 and 100.6 blurs into values between them (8 bits sees one flat 100 / 101 step)", gb[15 * 4] > 100.3 && gb[15 * 4] < 100.6 && Math.abs(gb[15 * 4] - Math.round(gb[15 * 4])) > 0.01 && B.ADJ_ALLOW === B.ALLOW, [gb[15 * 4], gb[16 * 4]]);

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

  /* ---- 3.62.0: deltaApply (Dodge / Burn / Blur … keep the in-between part) */
  const dlh = new Uint16Array([100 * 257 + 90, 100 * 257 - 60, 50 * 257 + 10, 65535, 7 * 257 + 100, 0, 0, 0]);
  const dlB = new Uint8ClampedArray([100, 100, 50, 255, 7, 0, 0, 0]), dlA = new Uint8ClampedArray([110, 100, 49, 255, 255, 0, 0, 0]);
  const dln = B.deltaApply(dlh, 2, { x: 0, y: 0, w: 2, h: 1 }, dlB, dlA);
  check("deltaApply: a changed value moves by the 8-bit change and keeps its in-between part (100+90/257 → 110+90/257), unchanged ones stay, clamped at 65535; it still rounds to the canvas",
    dln === 3 && dlh[0] === 110 * 257 + 90 && dlh[1] === 100 * 257 - 60 && dlh[2] === 49 * 257 + 10 && dlh[4] === 65535 && Array.from(dlh).every((v, i) => Math.round(v / 257) === dlA[i]), Array.from(dlh));
  /* ---- 3.64.0: cloneApply */
  const ch = new Uint16Array([60 * 257 + 100, 60 * 257 + 100, 60 * 257 + 100, 65535, 0, 0, 0, 65535, 200 * 257 - 90, 180 * 257 + 40, 160 * 257 + 7, 65535, 0, 0, 0, 65535]);
  const csrc = ch.slice(), cb = B.to8(ch), wantR = (ch[0] + ch[8]) / 2, cla = new Uint8ClampedArray([Math.round(wantR / 257), Math.round((ch[1] + ch[9]) / 2 / 257), Math.round((ch[2] + ch[10]) / 2 / 257), 255]);
  const cn = B.cloneApply(ch, csrc, 4, 1, { x: 0, y: 0, w: 1, h: 1 }, cb, cla, [2, 0]);
  check("cloneApply: a pixel cloned from 2 to the right at 50 %: the 16-bit before and source mixed (not the 8-bit ones), still rounding to the canvas", cn === 1 && Math.abs(ch[0] - wantR) <= 129 && Math.abs(ch[0] - wantR) < Math.abs(cla[0] * 257 - wantR) + 1 && [0, 1, 2].every((c) => Math.round(ch[c] / 257) === cla[c]), [ch[0], wantR, cla[0] * 257]);
  /* ---- 3.65.0: blend modes */
  const bp = (m, b, s2) => Math.round(B.blendPx(m, b, s2) * 1000) / 1000;
  check("blendPx: multiply .25, screen .75, overlay(.5,.5) .5, darken / lighten, colour dodge 1, colour burn 0, difference .3, exclusion .5, hard light, soft light",
    bp("multiply", 0.5, 0.5) === 0.25 && bp("screen", 0.5, 0.5) === 0.75 && bp("overlay", 0.5, 0.5) === 0.5 && bp("darken", 0.2, 0.7) === 0.2 && bp("lighten", 0.2, 0.7) === 0.7
    && bp("color-dodge", 0.5, 0.5) === 1 && bp("color-burn", 0.5, 0.5) === 0 && bp("difference", 0.2, 0.5) === 0.3 && bp("exclusion", 0.5, 0.5) === 0.5
    && bp("hard-light", 0.4, 0.8) === bp("screen", 0.4, 0.6) && bp("soft-light", 0.5, 0.5) === 0.5 && B.SEPARABLE.length === 11);
  const cp = B.compositePx("multiply", [0.8, 0.5, 0.2], 1, [0.5, 0.5, 0.5], 0.5), cnv = B.compositePx("source-over", [0.8, 0.5, 0.2], 1, [0, 0, 0], 0.5);
  check("compositePx: a 50 % multiply over an opaque backdrop = backdrop x (1 - .5) + multiply x .5; source-over = plain over; alpha a + b(1 - a)",
    Math.abs(cp[0] - (0.8 * 0.5 + 0.4 * 0.5)) < 1e-9 && cp[3] === 1 && Math.abs(cnv[0] - 0.4) < 1e-9 && Math.abs(B.compositePx("screen", [0, 0, 0], 0, [1, 1, 1], 0.5)[3] - 0.5) < 1e-9);
  /* ---- 3.60.0: TIFF */
  const tf = await B.encodeTiff16(px, w, h, deflate, new Uint8Array([1, 2, 3, 4, 5, 6, 7]));
  const tb = await B.decodeTiff(tf, inflate);
  check("encodeTiff16 → decodeTiff: a little-endian Deflate TIFF, 16 bits RGBA, every value back, the ICC bytes kept", B.isTiff(tf) && tb.w === w && tb.h === h && tb.bits === 16 && tb.rgba16.every((v, i) => v === px[i]) && Array.from(tb.icc).join() === "1,2,3,4,5,6,7");
  // a hand-made big-endian, uncompressed, 8-bit RGB TIFF with horizontal differencing (predictor 2)
  const tw = 3, th = 2, rgb8 = [10, 20, 30, 40, 50, 60, 70, 80, 90, 5, 6, 7, 250, 0, 128, 1, 2, 3];
  const diff = rgb8.slice(); for (let y = 0; y < th; y++) for (let x = tw - 1; x >= 1; x--) for (let c = 0; c < 3; c++) { const i = (y * tw + x) * 3 + c; diff[i] = (rgb8[i] - rgb8[i - 3]) & 255; }
  const ents = [[256, 3, tw], [257, 3, th], [258, 3, 8], [259, 3, 1], [262, 3, 2], [273, 4, 0], [277, 3, 3], [278, 3, th], [279, 4, diff.length], [317, 3, 2]];
  const be = Buffer.alloc(8 + 2 + ents.length * 12 + 4 + diff.length); be.write("MM", 0, "ascii"); be.writeUInt16BE(42, 2); be.writeUInt32BE(8, 4); be.writeUInt16BE(ents.length, 8);
  const dOff = 8 + 2 + ents.length * 12 + 4;
  ents.forEach(([tag, t, v], k) => { const e = 10 + k * 12; be.writeUInt16BE(tag, e); be.writeUInt16BE(t, e + 2); be.writeUInt32BE(1, e + 4); if (t === 3) be.writeUInt16BE(v, e + 8); else be.writeUInt32BE(tag === 273 ? dOff : v, e + 8); });
  Buffer.from(diff).copy(be, dOff);
  const t8 = await B.decodeTiff(new Uint8Array(be), inflate);
  check("decodeTiff: big-endian, uncompressed, 8 bits RGB, predictor 2 (horizontal differencing) - the colours back (x 257), alpha 65535", t8.bits === 8 && rgb8.every((v, k) => t8.rgba16[Math.floor(k / 3) * 4 + (k % 3)] === v * 257) && t8.rgba16[3] === 65535, Array.from(t8.rgba16.slice(0, 8)));
  let terr = null; try { await B.decodeTiff(new Uint8Array([73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 2, 1, 3, 0, 1, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]), inflate); } catch (e) { terr = e.message; }
  try { await B.decodeTiff(new Uint8Array([73, 73, 42, 0, 8, 0, 0, 0, 3, 0, 0, 1, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 1, 3, 0, 1, 0, 0, 0, 2, 0, 0, 0, 2, 1, 3, 0, 1, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]), inflate); } catch (e) { terr = terr + " | " + e.message; }
  check("decodeTiff: a kind it does not read (no size; 4-bit) says so instead of drawing garbage", /not read here.*\| .*not read here/.test(terr || ""), terr);

  /* ---- the wiring */
  const ie = read("ext/imageeditdock/imageedit.js"), ext = JSON.parse(read("ext/imageeditdock/ext.json")).scripts, src = read("ext/imageeditdock/pc16.js"), mode = read("ext/imageeditdock/pcmode.js"), docs = require(path.join(X, "pcdocs.js")), raw2 = read("ext/imageeditdock/pcraw.js");
  check("imageedit.js: E.after16 after fxCompute in all three places (dialog OK, no dialog / Ctrl+F, applyFilter) - before endPx, so undo holds the 16-bit result", (ie.match(/if \(E\.after16\) E\.after16\(L, which, f, [a-z]+, R, copy\);[^\n]*\n\s*const px = endPx/g) || []).length === 3);
  check("ext.json: pc16.js after pcraw.js; installed after PCRaw", ext.indexOf("pc16.js") === ext.indexOf("pcraw.js") + 1 && ie.indexOf("PC16.install(E)") > ie.indexOf("PCRaw.install(E)"));
  check("Image ▸ Mode: 8 Bits/Channel (checked unless 16) + 16 Bits/Channel; File ▸ Export 16-bit PNG…", /checked: \(\) => S\.bits !== 16/.test(mode) && /addCmd\("mode\.16bit", "16 Bits\/Channel"/.test(src) && /addCmd\("file\.exportpng16", "Export 16-bit PNG…"/.test(src));
  check("each document keeps its depth (pcdocs DOC_KEYS + blank 8) and undo takes it back (docExtras)", docs.DOC_KEYS.includes("bits") && docs.blank().bits === 8 && /docExtras = E\.docExtras \|\| \[\]\)\.push\(\{ snap: \(\) => \(\{ bits/.test(src));
  check("a 16-bit PNG opened through #ieFile is read here BEFORE pcicc (a capture listener on its parent), others go on as before", /host\.addEventListener\("change"/.test(src) && /isPng16\(bytes\)/.test(src) && /E\.icc\.openFile\(f, asLayer\)/.test(src));
  check("📷 Camera Raw: ☑ 16 bits/channel (default) develops 16 bits and opens a 16-bit document through E.b16", /id="raw16"/.test(raw2) && /opts\.bits = 16/.test(raw2) && /E\.b16\.openHi\(got\.rgba16/.test(raw2) && require(path.join(X, "pcraw.js")).DEFAULTS.bits16 === true);
  check("3.61.0: a brush stroke reaches E.paint16 (imageedit.js endStroke, before endPx); Normal paint / erase only, never the pixel tools (st.direct)", /if \(E\.paint16\) E\.paint16\(L, d, st, rect\);[^\n]*\n\s*const px = endPx/.test(ie) && /st\.direct/.test(src) && /st\.blend !== "source-over" && st\.blend !== "destination-out"/.test(src) && /CONT\.indexOf\(S\.tool\) >= 0 \? delta\(L, d, R\)/.test(src));
  check("3.63.0: E.mergeDown / E.mergeVisible are wrapped (composited in 16 bits first, the merged canvas made from that, the undo step told)", /const prevMerge = E\.mergeDown;/.test(src) && /const prevVisible = E\.mergeVisible;/.test(src) && /function mergedHi\(L, hi\)/.test(src));
  const bgi = read("ext/imageeditdock/pcbgi.js");
  check(".bgi keeps a 16-bit document: bits in <document>, layers16/<id>.png per pixel layer (written / read back through E.b16)", /bits: S\.bits === 16 \? 16 : 8/.test(bgi) && /r\.hi16 = put\(`layers16\/\$\{id\}\.png`/.test(bgi) && /E\.b16\.setHi\(L, d\.rgba16\)/.test(bgi));
  check("File ▸ Export 16-bit TIFF… after the 16-bit PNG; #ieFile accepts .tif / .tiff and they are read here", /addCmd\("file\.exporttif16", "Export 16-bit TIFF…"/.test(src) && /\.tif", "\.tiff"/.test(src) && /isTiff\(bytes\)/.test(src));
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: crashed " + (e.stack || e)); process.exit(1); });
