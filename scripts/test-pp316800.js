#!/usr/bin/env node
/* bitGen Studio 3.168.0 - ◎ STATIONS on a 3D sweep (static/body3d.js + body3docc.js; ext/pushpulldock/pppath.js + ppsection.js):
 * a station = the profile's size (% X / Y) and turn (°) at t along the path, blended straight from the start to each station
 * to the end; a sample EXACTLY at each station; the pipe given the profile at every sample when there are stations (between
 * only a few it blends point by point - a turn cut the corners, a size dipped); OpenCascade volumes against the integrals;
 * normFeature keeps / cleans them; the wiring (the section's ◎ Station, the panel's rows, the rings). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const nf = B3.normFeature({ type: "sweep", stations: [{ t: 0.7, sx: 50 }, { t: 0.2, a: 30 }, { t: 1.5 }, { t: 0 }, null, { t: "x" }] });
  check("normFeature: stations kept inside 0 … 1 (not 0, not 1.5, not junk), sorted by t, % / ° as strings (100 / 100 / 0 when missing)",
    nf.stations.length === 2 && nf.stations[0].t === 0.2 && nf.stations[0].a === "30" && nf.stations[0].sx === "100" && nf.stations[1].sx === "50" && nf.stations[1].sy === "100", nf.stations);
  const st = B3.sweepStations({ nodes: [{ p: [0, 0, 0] }, { p: [0, 0, 100] }] }, [1, 0, 0], { keys: [{ t: 0.3, sx: 0.5, sy: 0.5, a: 30 }] });
  const k = st.find((q) => q.key);
  check("sweepStations: a sample EXACTLY at the station (t 0.3, z 30), its size 0.5 / turn 30°; before it blended from 1 / 0°, after it back to 1 at the end",
    k && near(k.t, 0.3, 1e-9) && near(k.o[2], 30, 1e-6) && near(k.s[0], 0.5, 1e-9) && near(k.a, Math.PI / 6, 1e-9) && near(st[st.length - 1].s[0], 1, 1e-9) && st.some((q) => q.t < 0.3 && q.s[0] > 0.5 && q.s[0] < 1), st.map((q) => [q.t, q.s[0]]));
  check("sweepKeys: with a station every sample is a key (the pipe blends straight between them)", B3.sweepKeys(st, 0).length === st.length);
  const sq = [[-10, -10], [10, -10], [10, 10], [-10, 10]].map((a, i, A) => ({ k: "L", a, b: A[(i + 1) % 4] }));
  const plan = (feat, nodes) => { const sk = { p: { shapeProfiles: [{ outer: sq, holes: [] }] }, q: { shapePath3: { nodes: nodes || [{ p: [0, 0, 0] }, { p: [0, 0, 100] }] }, px: [1, 0, 0] } };
    return B3.plan({ features: [Object.assign({ id: "s", type: "sweep", sketch: "p", path: "q", mode: "new" }, feat)] }, (id) => sk[id]); };
  check("plan: a station of 0 % is refused in words", /station's size must be more than 0/.test((plan({ stations: [{ t: 0.5, sx: "0" }] }).errors[0] || {}).msg || ""));
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }
  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const vol = (pl) => { const r = O.buildWith(R, pl.job); return r.body ? R.measureVolume(r.body) : null; };
    const a = vol(plan({ stations: [{ t: 0.5, sx: "50", sy: "50" }] })), b = vol(plan({ stations: [{ t: 0.5, a: "45" }] })), c = vol(plan({ stations: [{ t: 0.3, sx: "200", sy: "100" }] }));
    check("OpenCascade: a 20 mm square up 100 mm with a station at the middle at 50 % = 400 × 100 × 7⁄12 (the area of a straight-blended size) within 0.2 %", near(a, 400 * 100 * 7 / 12, 400 * 100 * 7 / 12 * 0.002), a);
    check("… a station turned 45° at the middle = the same volume (a turn does not cut the corners), 40 000 within 0.1 %", near(b, 40000, 40), b);
    check("… a station 200 % wide (X only) at 30 % = 400 × 100 × 1.5 (the width blended straight 1 → 2 → 1), within 0.2 %", near(c, 60000, 120), c);
  }
  const PT = read("ext/pushpulldock/pppath.js"), SE = read("ext/pushpulldock/ppsection.js");
  check("the section panel offers ◎ Station where its cut crosses a swept solid's path (PPPath.crossings -> addStation, one undo step a station)",
    /root\.PPPath\.crossings\(planesFor\(C\)\)/.test(SE) && /root\.PPPath\.addStation\(x\.sid, x\.t\)/.test(SE) && /"sweep station in", true\)/.test(PT));
  check("the solid's panel lists the stations (t %, X %, Y %, ↻ °, ✕) and the path overlay draws each station's ring", /"◎ Stations \(" \+ L\.length \+ "\)"/.test(PT) && /box\("sx", "X"/.test(PT) && /ln\.userData\.station = true/.test(PT));
  // stability: a Sketcher model past 100 KB was refused by the global parser before routes/pushPull.js's own 33 MB one
  const BB = require(path.join(ROOT, "routes", "bigBodies.js"));
  check("routes/bigBodies.js parses 📏 Sketcher saves (/api/pushpull, 33 MB) BEFORE the global 100 KB parser (nothing in server.js)",
    BB.OWN.some(([p, l]) => p === "/api/pushpull" && l === "33mb") && !/pushpull/i.test(read("misc/server.js")));
  try {
    const express = require("express"), app = express(); BB.mount(app); app.use(express.json());
    app.post("/api/pushpull/:n", (q, r) => r.json({ n: (q.body.pad || "").length }));
    const srv = app.listen(0); const port = srv.address().port;
    const r = await fetch("http://127.0.0.1:" + port + "/api/pushpull/x", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pad: "x".repeat(400000) }) });
    const j = await r.json(); srv.close();
    check("… a 400 KB Sketcher save gets through (was 413 \"the request is too big\")", r.status === 200 && j.n === 400000, r.status);
  } catch (e) { check("… a 400 KB Sketcher save gets through", false, e.message); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
