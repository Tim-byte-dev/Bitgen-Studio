#!/usr/bin/env node
/* bitGen Studio 3.171.0 - ◯ PIPE along picked lines (static/body3d.js pipeProfile / smoothPath + the sweep's pshape; ext/pushpulldock/
 * ppsolid.js pipeFrom / pipeRound / the ⊚ Pipe tool): a profile made in code (round ⌀ / a rectangle, hollow with a wall or
 * solid) swept along a path of lines drawn any way in 3D - no profile face; straight-cornered (corners rounded) or smooth;
 * OpenCascade volumes against the formulas (area × the path's length); refusals in words; the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const SO = require(path.join(ROOT, "ext", "pushpulldock", "ppsolid.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => a != null && Math.abs(a - b) <= t;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }

  /* ---- normFeature / pipeProfile / smoothPath */
  const nf = B3.normFeature({ type: "sweep", path: "q", pshape: "round", dia: 50 }), nn = B3.normFeature({ type: "sweep", path: "q", pshape: "hex" });
  check("normFeature: a ◯ pipe keeps pshape (round / rect) with dia / pw / ph / wall as strings (wall 0); any other shape = a drawn profile (no pshape)",
    nf.pshape === "round" && nf.dia === "50" && nf.wall === "0" && nf.pw === "50" && nn.pshape === undefined, { nf, nn });
  const pr = B3.pipeProfile({ pshape: "round", dia: "50", wall: "5" }, {}), rr = B3.pipeProfile({ pshape: "rect", pw: "40", ph: "20", wall: "2" }, {});
  check("pipeProfile: round ⌀ 50 wall 5 = a circle r 25 with a hole r 20; a 40 × 20 rectangle wall 2 = centred, a 36 × 16 hole",
    pr.outer[0].k === "C" && pr.outer[0].r === 25 && pr.holes[0][0].r === 20 && rr.outer.length === 4 && rr.outer[0].a.join() === "-20,-10" && rr.holes[0][2].a.join() === "18,8", { pr, rr });
  const er = (f) => { try { B3.pipeProfile(f, {}); return ""; } catch (e) { return e.message; } };
  check("pipeProfile refuses in words: a wall as thick as the pipe, a minus wall, a size of 0",
    /as thick as the pipe/.test(er({ pshape: "round", dia: "50", wall: "25" })) && /as thick as the pipe/.test(er({ pshape: "rect", pw: "40", ph: "10", wall: "5" })) && /0 \(solid\) or more/.test(er({ pshape: "round", dia: "50", wall: "-1" })) && /more than 0/.test(er({ pshape: "round", dia: "0", wall: "0" })));
  const sm = B3.smoothPath([{ p: [0, 0, 0] }, { p: [0, 0, 300] }, { p: [300, 0, 300] }], false);
  check("smoothPath: the inner point gets handles in line with its neighbours (a third of the way to each), the ends none",
    !sm[0].i && !sm[0].o && !sm[2].i && sm[1].i && sm[1].o && near(sm[1].o[0] - 300 / 3 * Math.SQRT1_2, 0, 1e-4) && near(sm[1].i[2], 300 - 100 * Math.SQRT1_2, 1e-4), sm);

  /* ---- plan + OpenCascade */
  const plan = (f, nodes, closed) => { const sk = { q: { shapePath3: { nodes, closed: !!closed }, px: [1, 0, 0] } }; return B3.plan({ features: [Object.assign({ id: "s", type: "sweep", path: "q", mode: "new" }, f)] }, (id) => sk[id]); };
  const st = [{ p: [0, 0, 0] }, { p: [0, 0, 1000] }];
  const p0 = plan({ pshape: "round", dia: "50" }, st);
  check("plan: a pipe needs no profile sketch - a sweep3 op with the circle centred", !p0.errors.length && p0.job.ops[0].op === "sweep3" && p0.job.ops[0].profile.outer[0].k === "C", p0.errors);
  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const vol = (f, nodes, closed) => { const pl = plan(f, nodes, closed); if (pl.errors.length) return pl.errors[0].msg; const r = O.buildWith(R, pl.job); return r.body ? R.measureVolume(r.body) : r.warnings.map((w) => w.msg).join(); };
    const a = vol({ pshape: "round", dia: "50" }, st), b = vol({ pshape: "round", dia: "50", wall: "5" }, st), c = vol({ pshape: "rect", pw: "40", ph: "20", wall: "2" }, st);
    check("OpenCascade: a rod ⌀ 50 × 1 m = π 25² × 1000; a tube wall 5 = π (25² − 20²) × 1000; a 40 × 20 box section wall 2 = (800 − 576) × 1000",
      near(a, Math.PI * 625 * 1000, 1) && near(b, Math.PI * 225 * 1000, 1) && near(c, 224000, 1), [a, b, c]);
    const L = [{ p: [0, 0, 0] }, { p: [0, 0, 500] }, { p: [500, 0, 500] }];
    const d = vol({ pshape: "round", dia: "50", round: "100" }, L), want = Math.PI * 625 * (800 + Math.PI * 50);
    check("… an L path (up 500, across 500) with its corner rounded r 100 = π 25² × (800 + π·50) within 0.01 % (the arc a Bézier)", near(d, want, want * 1e-4), [d, want]);
    const sq = [[0, 0, 0], [400, 0, 0], [400, 400, 0], [0, 400, 0]].map((p) => ({ p }));
    const e = vol({ pshape: "round", dia: "40", wall: "4", round: "100" }, sq, true), we = Math.PI * (400 - 256) * (4 * 200 + 2 * Math.PI * 100);
    check("… a closed square loop (a ring), hollow ⌀ 40 wall 4, corners r 100 = π (20² − 16²) × (800 + 2π·100) within 0.01 %", near(e, we, we * 1e-4), [e, we]);
    const f = vol({ pshape: "round", dia: "50" }, B3.smoothPath([{ p: [0, 0, 0] }, { p: [0, 0, 500] }, { p: [500, 0, 600] }, { p: [800, 200, 600] }], false));
    check("… a smooth path through 4 points builds (a solid, more than the straight start alone)", typeof f === "number" && f > Math.PI * 625 * 500, f);
    check("… a too-thick wall is refused in words", /as thick as the pipe/.test(String(vol({ pshape: "round", dia: "50", wall: "30" }, st))));
  }

  /* ---- the tool's pure parts */
  const M = { v: [[0, 0, 0], [0, 0, 0.5], [0.5, 0, 0.5], [9, 9, 9]], e: [{ id: 1, a: 0, b: 1 }, { id: 2, a: 1, b: 2 }, { id: 3, a: 2, b: 3 }] };
  const pf = SO.pipeFrom(M, [2, 1]), bad = SO.pipeFrom(M, [1, 3]);
  check("pipeFrom: two joined lines -> a path from its start (the solid's Z = the way it sets off: up), 3 nodes in mm, 1000 mm long; lines that do not join are refused",
    pf.path3 && pf.path3.nodes.length === 3 && near(pf.len, 1000, 1e-6) && pf.path3.nodes[1].p.map((x) => Math.round(x)).join() === "0,0,500" && /join end to end/.test(bad.why), { pf, bad });
  check("pipeRound: 1.5 × the half width in 5 mm steps (⌀ 50 -> 40; a 80 × 30 bar -> 60)", SO.pipeRound({ pshape: "round", dia: "50" }) === "40" && SO.pipeRound({ pshape: "rect", pw: "80", ph: "30" }) === "60");

  /* ---- wiring */
  const SS = read("ext/pushpulldock/ppsolid.js");
  check("the Solid tools have ⊚ Pipe (sx_pipe, after ➰ Sweep); it starts a sweep session with pshape (no face), Smooth path makes its sketch (skOf)",
    /\["sx_sweep", "➰", "Sweep"\], \["sx_pipe", "⊚", "Pipe"\]/.test(SS) && /if \(t === "pipe"\)/.test(SS) && /skOf: \(dd\) => \(dd\.smooth \?/.test(SS) && /const skOf = \(s\) =>/.test(SS));
  check("the session: ⊚ Pipe header, Shape / Diameter or Width + Height / Wall (0 allowed) / Smooth path; KEYS carry pshape / dia / pw / ph / wall; the timeline label '⊚ Pipe 1 - ⌀ …'",
    /isPipe \? "Pipe"/.test(SS) && /selIn\("Shape", "pshape"/.test(SS) && /lenIn\("Wall", "wall"/.test(SS) && /chkIn\("Smooth path", "smooth"/.test(SS) && /"pshape", "dia", "pw", "ph", "wall"[,\]]/.test(SS) && /k === "wall" && \+v === 0/.test(SS) && /return "⊚ " \+ f\.name/.test(SS));
  check("nothing in server.js", !/pipeFrom|pshape/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
