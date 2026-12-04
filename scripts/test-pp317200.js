#!/usr/bin/env node
/* bitGen Studio 3.172.0 - ◎ SHAPES ALONG A PATH (static/body3d.js morphStations / radialPoly / morphAngles, body3docc.js sweep3Of; ext/
 * pushpulldock/pppath.js the station's Shape line): a station may carry its own shape (◯ ⌀ / ▭ w × h) - the profile blends into it
 * by the station (every outline on the same rays from its middle, the points moving straight) and keeps it from there on; a
 * hollow one is sewn from its two skins + ring caps (no slow cut); OpenCascade volumes against Simpson (the area is quadratic
 * along a blend - exact); refusals in words; the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => a != null && Math.abs(a - b) <= t;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const area = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
const mix = (A, B, u) => A.map((p, i) => [p[0] + (B[i][0] - p[0]) * u, p[1] + (B[i][1] - p[1]) * u]);
const simpson = (A, B, L) => (L * (area(A) + 4 * area(mix(A, B, 0.5)) + area(B))) / 6;
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }

  /* ---- normFeature / the rays */
  const nf = B3.normFeature({ type: "sweep", stations: [{ t: 0.5, shape: "rect", sw: 60, sh: 40 }, { t: 0.3, shape: "hex" }] });
  check("normFeature: a station keeps its own shape (round / rect) with sd / sw / sh as strings; any other shape = none", nf.stations[1].shape === "rect" && nf.stations[1].sw === "60" && nf.stations[1].sh === "40" && nf.stations[0].shape === undefined, nf.stations);
  const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((p, i, A) => ({ k: "L", a: p, b: A[(i + 1) % 4] }));
  const angs = B3.morphAngles([rect(60, 40), [{ k: "C", c: [0, 0], r: 25 }]]);
  const corner = Math.atan2(20, 30);
  check("morphAngles: 96 even rays + a rectangle's 4 corners (atan 20/30 …), sorted, no doubles", angs.length === 100 && angs.some((a) => Math.abs(a - corner) < 1e-9) && angs.every((a, i) => i === 0 || a > angs[i - 1]), angs.length);
  const rc = B3.radialPoly([{ k: "C", c: [0, 0], r: 25 }], angs), rr = B3.radialPoly(rect(60, 40), angs);
  check("radialPoly: a circle's points all at r 25 (within 0.01 mm); a rectangle's corner ray lands on its corner (30, 20)",
    rc.every((p) => near(Math.hypot(p[0], p[1]), 25, 0.01)) && rr.some((p) => near(p[0], 30, 1e-6) && near(p[1], 20, 1e-6)), rr.slice(0, 3));
  const U = [[-30, -30], [30, -30], [30, 30], [10, 30], [10, -10], [-10, -10], [-10, 30], [-30, 30]].map((p, i, A) => ({ k: "L", a: p, b: A[(i + 1) % A.length] }));
  let why = ""; try { B3.radialPoly(U, angs); } catch (e) { why = e.message; }
  check("… a U whose middle is in its gap is refused in words (a ray from the middle misses it)", /must surround its middle/.test(why), why);

  /* ---- plan */
  const plan = (f, nodes, closed) => { const sk = { q: { shapePath3: { nodes, closed: !!closed }, px: [1, 0, 0] } }; return B3.plan({ features: [Object.assign({ id: "s", type: "sweep", path: "q", mode: "new" }, f)] }, (id) => sk[id]); };
  const st = [{ p: [0, 0, 0] }, { p: [0, 0, 1000] }];
  const p1 = plan({ pshape: "round", dia: "50", wall: "5", stations: [{ t: 0.3, shape: "rect", sw: "50", sh: "30" }, { t: 0.7, shape: "round", sd: "50" }] }, st), o1 = p1.job.ops[0];
  const at = (t) => o1.stations.find((q) => Math.abs(q.t - t) < 1e-9);
  check("plan: morph on; every station a section of the same rays (outer + hole); the one AT 0.3 the rectangle, at 0.5 halfway back to round, from 0.7 on round",
    o1.morph && o1.stations.every((q) => q.poly.length === o1.stations[0].poly.length && q.hpoly.length === 1) && at(0.3) && near(Math.max(...at(0.3).poly.map((p) => p[0])), 25, 1e-6) && near(Math.max(...at(0.3).poly.map((p) => p[1])), 15, 1e-6)
    && near(Math.hypot(...o1.stations[o1.stations.length - 1].poly[5]), 25, 0.01), o1.stations.map((q) => q.t));
  const er = (f, n, c) => ((plan(f, n || st, c).errors[0] || {}).msg || "");
  check("plan refuses in words: a closed path changing shape; a station's wall too thick for its shape (it takes the pipe's wall)",
    /closed path cannot change shape/.test(er({ pshape: "round", dia: "40", round: "60", stations: [{ t: 0.5, shape: "rect", sw: "40", sh: "40" }] }, [[0, 0, 0], [400, 0, 0], [400, 400, 0], [0, 400, 0]].map((p) => ({ p })), true))
    && /station 1: the wall is as thick/.test(er({ pshape: "round", dia: "50", wall: "8", stations: [{ t: 0.5, shape: "rect", sw: "50", sh: "12" }] })));

  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const vol = (f, nodes) => { const pl = plan(f, nodes || st); if (pl.errors.length) return pl.errors[0].msg; const t0 = Date.now(); const r = O.buildWith(R, pl.job); return { v: r.body ? R.measureVolume(r.body) : null, w: r.warnings.map((x) => x.msg), ms: Date.now() - t0, op: pl.job.ops[0] }; };
    const a = vol({ pshape: "round", dia: "50", stations: [{ t: 0.5, shape: "rect", sw: "50", sh: "50" }] });
    const A0 = a.op.stations[0].poly, A1 = a.op.stations.find((q) => Math.abs(q.t - 0.5) < 1e-9).poly, wa = simpson(A0, A1, 500) + area(A1) * 500;
    check("OpenCascade: ⌀ 50 becoming a 50 mm square by halfway along 1 m (then square) = Simpson over the blend + 2 500 × 500, within 0.01 %", a.v && near(a.v, wa, wa * 1e-4) && !a.w.length, { v: a.v, wa, w: a.w });
    const b = vol({ pshape: "round", dia: "50", wall: "5", stations: [{ t: 0.3, shape: "rect", sw: "50", sh: "30" }, { t: 0.7, shape: "round", sd: "50" }] });
    const S0 = b.op.stations[0], S3 = b.op.stations.find((q) => Math.abs(q.t - 0.3) < 1e-9), S7 = b.op.stations.find((q) => Math.abs(q.t - 0.7) < 1e-9);
    const ring = (q) => [q.poly, q.hpoly[0]], wb = simpson(S0.poly, S3.poly, 300) - simpson(S0.hpoly[0], S3.hpoly[0], 300) + simpson(S3.poly, S7.poly, 400) - simpson(S3.hpoly[0], S7.hpoly[0], 400) + (area(S7.poly) - area(S7.hpoly[0])) * 300;
    void ring;
    check("… a HOLLOW one (wall 5): round → a 50 × 30 rectangle at 0.3 → round at 0.7, sewn from its skins - the volume within 0.2 % (the pipe smooths the turn at each shaped station) and in under 20 s (cutting took minutes)", b.v && near(b.v, wb, wb * 2e-3) && b.ms < 20000, { v: b.v, wb, ms: b.ms, w: b.w });
    const c = vol({ pshape: "round", dia: "50", round: "60", stations: [{ t: 0.5, shape: "rect", sw: "60", sh: "40" }] }, [{ p: [0, 0, 0] }, { p: [0, 0, 500] }, { p: [500, 0, 500] }]);
    check("… along an L path (its corner rounded) a 60 × 40 rectangle station builds - more than the round pipe alone", c.v && c.v > Math.PI * 625 * 900, c);
    const d = vol({ pshape: "round", dia: "50", stations: [{ t: 0.5, sx: "50", sy: "50" }] });
    check("… a station with NO shape is the old exact pipe (no morph - its true circle kept)", d.op && !d.op.morph && d.op.stations.every((q) => !q.poly), d.op && d.op.morph);
  }

  /* ---- wiring */
  const PT = read("ext/pushpulldock/pppath.js"), OC = read("static/body3docc.js");
  check("the solid's panel: under each station row a Shape line (same / ◯ Round / ▭ Rect + ⌀ or W × H); setStation('shape') starts it from the sweep's own size (profSize)",
    /r2\.dataset\.stationShape = i/.test(PT) && /\["round", "◯ Round"\], \["rect", "▭ Rect"\]/.test(PT) && /else if \(k === "shape"\)/.test(PT) && /function profSize\(so, f\)/.test(PT) && /mm\("sd", "⌀"/.test(PT) && /mm\("sw", "W"/.test(PT));
  check("body3docc: a hollow shape-changing sweep is sewn (BRepBuilderAPI_Sewing + ring caps with the inner loop reversed + ShapeFix_Solid), no cut",
    /op\.morph && \(op\.profile\.holes \|\| \[\]\)\.length === 1/.test(OC) && /BRepBuilderAPI_Sewing\(1e-4/.test(OC) && /R\.makeFace\(A\.first, \[rv\(Bk\.first\)\]\)/.test(OC) && /SolidFromShell/.test(OC));
  check("nothing in server.js", !/morphStations|radialPoly/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
