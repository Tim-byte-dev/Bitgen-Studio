// bitGen Studio — lib/autoColour.js (3.23.0): ✨ AUTO COLOUR - a clip's white balance and levels set for you.
//
// Tim: "lets get started in your order" -> docs/EDITOR-GAP.md Round 1, item 3: auto colour (white balance + levels).
//
//   auto(src, o) -> {curves: {r, g, b}, before, after, cast, levels: {lo, hi}, neutral, frames}
//     src = {file, at: [seconds into the file ...] (a few frames across the part of the clip that plays), fx}
//     o.strength 0..100 (%), o.what "both" | "balance" | "levels"
//   The frames are read small (lib/colourMatch.js frame) as the clip's CURVES stage sees them (its LUT, exposure,
//   temperature, wheels, contrast - preCurves), so the answer sits on top of what is already graded and lands in the
//   R / G / B curves the 🎨 Colour panel shows and edits (the master curve is left alone).
//   LEVELS   each channel's darkest 0.4 % goes to black and brightest 0.4 % to white (per channel when balancing too -
//            that also takes a cast out of the shadows and highlights). Held back so a night scene stays a night scene:
//            the black point is never above 0.2, the white point never below 0.6.
//   BALANCE  the greys of the picture (pixels with little colour, neither black nor blown) are made grey, the darker and
//            the brighter half each: each channel's mean there is moved to their common mean by a point on the curve. Too few greys -> the whole picture's
//            mean (grey world), at half strength. A shift is held to ±0.12 per channel.
// routes/clipfx.js serves POST /api/clipfx/autocolour; the 🎨 Colour panel has ✨ Auto colour (this clip / every clip).
"use strict";
const FX = require("../static/clipfx.js");
const CM = require("./colourMatch");

function bad(msg, status) { const e = new Error(msg); e.status = status || 400; return e; }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r4 = (v) => Math.round(v * 10000) / 10000;
const CLIP = 0.004;
const LO_MAX = 0.2, HI_MIN = 0.6, SHIFT = 0.12;

function q(sorted, p) { return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))]; }
const mean = (px) => [0, 1, 2].map((c) => Math.round(px.reduce((s, p) => s + p[c], 0) / Math.max(1, px.length) * 255 * 10) / 10);

/** the answer from pixels ([r, g, b] 0..1) - no files, so the tests can feed it */
function solve(px, o) {
  const what = ["both", "balance", "levels"].includes(o && o.what) ? o.what : "both";
  const k = clamp(o && o.strength != null ? +o.strength : 100, 0, 100) / 100;
  if (!px.length) throw bad("no pixels to look at", 422);
  const lv = what !== "balance", bal = what !== "levels";
  const ch = [0, 1, 2].map((c) => Float64Array.from(px.map((p) => p[c])).sort());
  let lo = ch.map((s) => q(s, CLIP)), hi = ch.map((s) => q(s, 1 - CLIP));
  if (!lv) { lo = [0, 0, 0]; hi = [1, 1, 1]; }
  else if (!bal) { const l = Math.min(...lo), h = Math.max(...hi); lo = [l, l, l]; hi = [h, h, h]; }   // one stretch: no colour change
  lo = lo.map((v) => (v < 0.01 ? 0 : clamp(v, 0, LO_MAX)));          // a stretch under 1 % is not worth a curve
  hi = hi.map((v, c) => (v > 0.99 ? 1 : clamp(Math.max(v, HI_MIN, lo[c] + 0.3), 0, 1)));
  const lev = (v, c) => clamp((v - lo[c]) / (hi[c] - lo[c]), 0, 1);
  // the greys, after the levels - balanced in two halves (the darker and the brighter greys), so a cast that bends
  // with the tone (warm shadows, cool highlights) comes out too; no greys: one point from the whole picture's mean
  let parts = [], neutral = 0, grey = false;
  if (bal) {
    const g = [], all = [];
    for (const p of px) {
      const a = [lev(p[0], 0), lev(p[1], 1), lev(p[2], 2)], mx = Math.max(...a), mn = Math.min(...a), Y = (a[0] + a[1] + a[2]) / 3;
      all.push(a);
      if (Y > 0.1 && Y < 0.92 && mx > 0 && (mx - mn) / mx < 0.3) g.push(a);
    }
    grey = g.length >= px.length * 0.03;
    neutral = Math.round(g.length / px.length * 1000) / 10;
    const avg = (set) => [0, 1, 2].map((c) => set.reduce((s, a) => s + a[c], 0) / set.length);
    if (grey && g.length >= 40) {
      g.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
      const h = g.length >> 1;
      parts = [avg(g.slice(0, h)), avg(g.slice(h))];
    } else parts = [avg(grey ? g : all)];
  }
  const kb = grey ? 1 : 0.5;
  const curves = {};
  const cast = [0, 0, 0];
  ["r", "g", "b"].forEach((name, c) => {
    const pts = [];
    if (lo[c] > 0.005) pts.push([0, 0]);
    pts.push([lo[c], 0]);
    parts.forEach((M) => {
      const T = (M[0] + M[1] + M[2]) / 3;
      const m = clamp(M[c], 0.04, 0.96), y = clamp(m + clamp(T - m, -SHIFT, SHIFT) * kb, 0.04, 0.96);
      cast[c] += (M[c] - T) / parts.length;
      if (Math.abs(y - m) > 0.002) pts.push([lo[c] + m * (hi[c] - lo[c]), y]);
    });
    pts.push([hi[c], 1]);
    if (hi[c] < 0.995) pts.push([1, 1]);
    // monotone (two halves can cross when the shift is large) and the strength: every point toward the straight line
    pts.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < pts.length; i++) pts[i][1] = Math.max(pts[i][1], pts[i - 1][1]);
    const out = pts.map((p) => [r4(clamp(p[0], 0, 1)), r4(clamp(p[0] + (p[1] - p[0]) * k, 0, 1))]);
    const u = []; out.forEach((p) => { if (!u.length || p[0] - u[u.length - 1][0] > 0.02) u.push(p); });
    if (!u.every((p) => Math.abs(p[0] - p[1]) < 1e-3)) curves[name] = u;
  });
  return { curves, levels: { lo: lo.map(r4), hi: hi.map(r4) }, neutral, grey, cast: cast.map((v) => Math.round(v * 255)),
           strength: Math.round(k * 100), what };
}

function auto(src, o) {
  if (!src || !src.file) throw bad("which clip?");
  const ats = (Array.isArray(src.at) ? src.at : [src.at]).map((t) => Math.max(0, +t || 0)).filter(Number.isFinite).slice(0, 8);
  if (!ats.length) ats.push(0);
  const lut = o && o.lut;
  const f = FX.normalize(src.fx) || {};
  const user = f.lut && lut ? (() => { try { return FX.parseCube(lut(f.lut)); } catch { return null; } })() : null;
  const frames = [];
  ats.forEach((t) => { try { frames.push(CM.frame(src.file, t, 96)); } catch (e) { if (!frames.length && t === ats[ats.length - 1]) throw e; } });
  if (!frames.length) throw bad("could not read a frame of " + require("path").basename(src.file), 422);
  const pre = CM.preCurves(f, user);
  const px = [].concat(...frames.map((b) => CM.pixels(b, pre)));
  const r = solve(px, o);
  // the curves join the clip's own (R / G / B replaced, the master kept)
  const grade = Object.assign({}, f.grade || {});
  const cu = Object.assign({}, grade.curves || {});
  ["r", "g", "b"].forEach((c) => { if (r.curves[c]) cu[c] = r.curves[c]; else delete cu[c]; });
  grade.curves = cu;
  const look = CM.look;
  const before = [].concat(...frames.map((b) => CM.pixels(b, look(f, user))));
  const after = [].concat(...frames.map((b) => CM.pixels(b, look(Object.assign({}, f, { grade }), user))));
  return Object.assign(r, { before: mean(before), after: mean(after), frames: frames.length });
}

module.exports = { auto, solve, CLIP, LO_MAX, HI_MIN, SHIFT };
