#!/usr/bin/env node
/* bitGen Studio — 3.221.0: ▣ COVER + SLOT (Tim, 7 Dec: "... a tool that cuts the existing solid to where the 2 solids intersect so i
 * can create a cap or cover and slot, like a battery cover in a keyboard so we can make practical models for 3d print";
 * claude/PROPOSAL-COVER.md). The engine: a combine's `grow` (mm) offsets the tool outward before the boolean (body3d plan passes it,
 * body3docc builds it) - built on the vendored OpenCascade against analytic volumes: a 100 × 60 × 20 mm box, a 40 × 30 mm cutter over
 * its top 5 mm: the cover (Intersect) = 6000 mm³, the slot (Cut) with gap 0 / 0.2 / 0.5 = the cutter's box grown by the gap (its
 * offset edges rounded: (1 − π/4)·g² a mm of edge). ppsolid: cover() + coverTargets + the ▣ form wired. The browser run:
 * scripts/test-pp322100-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const S = require(path.join(ROOT, "ext/pushpulldock/ppsolid.js")), PR = require(path.join(ROOT, "ext/pushpulldock/ppprim.js")), B3 = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const done = () => { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); };
const src = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-9 : t);

(async () => {
  const A = PR.specOf("box", { w: 100, d: 60, h: 20 }, [0, 0, 0]), C = PR.specOf("box", { w: 40, d: 30, h: 20 }, [-0.02, 0, 0.015]);
  const f0 = B3.normFeature(Object.assign({ id: "f0", name: "Box" }, A.feat));
  const tool = { params: [], features: [B3.normFeature(Object.assign({ id: "t0", name: "Cutter" }, C.feat))], snap: JSON.parse(JSON.stringify(C.sk)) };
  const steps = S.stepsOf(C.fr, A.fr);
  const comb = (mode, grow) => B3.normFeature({ id: "c1", type: "combine", name: "x", mode, tool, steps, grow: grow == null ? undefined : String(grow), cover: true });
  const plan = (feats) => B3.plan(B3.newBody({ features: feats }), (id) => A.sk[id] || null);
  const op = plan([f0, comb("cut", 0.2)]).job.ops.find((o) => o.op === "combine");
  check("body3d plan: a combine's grow (mm) reaches the engine's op; none = 0", op && op.grow === 0.2 && plan([f0, comb("cut")]).job.ops.find((o) => o.op === "combine").grow === 0, op && op.grow);
  check("the cutter sits 20 mm left of the box's middle, 15 mm up (its top 5 mm inside the box)", JSON.stringify(steps) === JSON.stringify([["t", [-20, 0, 15]]]), steps);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (fs.existsSync(path.join(VEND, "replicad_single.wasm"))) {
    const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const vol = (feats) => { const pl = plan(feats), r = O.buildWith(R, pl.job); return { v: r.body ? R.measureVolume(r.body) : null, warn: r.warnings.map((w) => w.msg), err: pl.errors.map((e) => e.msg) }; };
    const cov = vol([f0, comb("intersect")]);
    check("the cover = the box ∩ the cutter: 40 × 30 × 5 = 6000 mm³", cov.v != null && near(cov.v, 6000, 1e-6) && !cov.warn.length, cov);
    const s0 = vol([f0, comb("cut", 0)]);
    check("gap 0 = an exact split: the box 120 000 − 6000 mm³", s0.v != null && near(s0.v, 114000, 1e-6), s0);
    // the slot = the cutter grown by g, inside the box: (40+2g)(30+2g)(5+g) less its 4 rounded bottom edges ((1 − π/4)g² a mm) + 4 corners (an eighth ball less its box corner)
    const want = (g) => { const L = 2 * (40 + 30), edges = (1 - Math.PI / 4) * g * g * L, corners = 4 * (g ** 3 - (Math.PI / 6) * g ** 3); return (40 + 2 * g) * (30 + 2 * g) * (5 + g) - edges - corners; };
    for (const g of [0.2, 0.5]) {
      const s = vol([f0, comb("cut", g)]), removed = s.v == null ? null : 120000 - s.v;
      check("gap " + g + " mm: the slot = the cutter grown " + g + " all round, its offset edges rounded - " + (+want(g).toFixed(1)) + " mm³ removed (within 0.05 %)", removed != null && near(removed, want(g), want(g) * 5e-4) && !s.warn.length, { removed, want: want(g), warn: s.warn });
    }
  }
  const SO = src("ext/pushpulldock/ppsolid.js"), OC = src("static/body3docc.js");
  check("ppsolid cover(): ONE now() step - a copy of the body + combine Intersect (the cover), the body + combine Cut grown by the gap (the slot), the cutter removed, both checked (own)",
    /function cover\(bid, aid, gap\)/.test(SO) && /mode: "cut", tool: tool\(\), steps: stepsOf\(B\.fr, A\.fr\), grow: String\(r6\(g\)\), cover: true/.test(SO) && /mode: "intersect", tool: tool\(\), steps: stepsOf\(B\.fr, cp\.fr\), cover: true/.test(SO) && /M\.solids = M\.solids\.filter\(\(x\) => x !== B\)/.test(SO) && /"solid cover \+ slot", true, \{ own: ids \}/.test(SO));
  check("the panel: ▣ Cover + slot (data-act cover) when there are two solids or more; its form: Cut from (overlapping first), Gap (0.2 mm), ✓ (data-act covermake); the label '▣ <name>'",
    /dataset\.act = "cover"/.test(SO) && /dataset\.k = "coverof"/.test(SO) && /dataset\.k = "covergap"/.test(SO) && /dataset\.act = "covermake"/.test(SO) && /C\.gap = 0\.2/.test(SO) && /f\.type === "combine" && f\.cover\) return "▣ "/.test(SO) && /function coverTargets/.test(SO));
  check("body3docc: the tool grown by R.makeOffset per solid before the boolean, a failure in words", /if \(\+op\.grow > 0\)/.test(OC) && /R\.makeOffset\(x\.clone\(\), \+op\.grow, 1e-5\)/.test(OC) && /could not be grown by the gap/.test(OC));
  done();
})().catch((e) => { console.log("FAIL: crashed " + (e && e.stack || e)); fail++; done(); });
