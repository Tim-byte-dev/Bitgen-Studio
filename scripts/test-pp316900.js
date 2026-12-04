#!/usr/bin/env node
/* bitGen Studio 3.169.0 - ⌿ MAKE THE CUT REAL + ⇔ MAKE FLEXIBLE (static/body3d.js + body3docc.js; ext/pushpulldock/ppflex.js,
 * ppsection.js, ppsolid.js): a split by a plane of ANY slant in the solid's own space (n · q + c ≥ 0 = pos), refused when it
 * keeps nothing / takes nothing; the section's world plane turned into the solid's space (moved / turned / scaled solids);
 * an extrusion made a sweep along a straight 3D path - the same volume; the wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), B3 = require(path.join(ROOT, "static", "body3d.js"));
const FX = require(path.join(ROOT, "ext", "pushpulldock", "ppflex.js")), SO = require(path.join(ROOT, "ext", "pushpulldock", "ppsolid.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const near = (a, b, t) => Math.abs(a - b) <= t;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  let R = null;
  try { R = require(path.join(VEND, "replicad.umd.js")); const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default; R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R; globalThis.Body3D = B3; }
  catch (e) { R = null; console.log("SKIP: OpenCascade did not load here (" + e.message + ")"); }

  /* ---- normFeature / plan: a split of any slant */
  const nf = B3.normFeature({ type: "split", plane: "any", n: [0, 0, 2], c: -30, keep: "neg" });
  check("normFeature: a ⌿ split of any slant keeps plane \"any\", its normal made unit length, c as a string, the side", nf.plane === "any" && nf.n.join() === "0,0,1" && nf.c === "-30" && nf.keep === "neg", nf);
  const bad = B3.normFeature({ type: "split", plane: "any", n: [0, 0, 0] });
  check("… a normal of no length falls back to the old XY split (no n / c left)", bad.plane === "XY" && bad.n === undefined && bad.c === undefined, bad);
  const sq = (w, h, x, y) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map((a, i, A) => ({ k: "L", a, b: A[(i + 1) % 4] }));
  const body = (feats, sk) => ({ plan: () => B3.plan({ features: feats }, (id) => sk[id]) });
  const sk1 = { p: { shapeProfiles: [{ outer: sq(100, 100, 0, 0), holes: [] }] } };
  const ex = { id: "e", type: "extrude", sketch: "p", dist: "100", mode: "new" };
  const pl = body([ex, { id: "c", type: "split", plane: "any", n: [0, 0, 1], c: "-30", keep: "pos" }], sk1).plan();
  check("plan: the split goes in as {op split, plane any, n, c (a number), keep}", pl.job.ops[1] && pl.job.ops[1].plane === "any" && pl.job.ops[1].c === -30 && pl.job.ops[1].n.join() === "0,0,1", pl.job.ops[1]);
  check("a Blender engine hands a split of any slant to OpenCascade", /some\(\(o\) => \(?o\.op === "split" && o\.plane === "any"\)?(?: \|\| o\.op === "\w+")*\)\) e = "occ"/.test(read("static/body3d.js")));

  if (R) {
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const run = (feats, sk) => O.buildWith(R, B3.plan({ features: feats }, (id) => sk[id]).job);
    const vol = (r) => (r.body ? R.measureVolume(r.body) : null);
    const cut = (n, c, keep) => run([ex, { id: "c", type: "split", plane: "any", n, c: String(c), keep }], sk1);
    check("OpenCascade: a 100 mm cube cut at z 30 keeping above = 700 000; keeping below = 300 000",
      near(vol(cut([0, 0, 1], -30, "pos")), 700000, 1) && near(vol(cut([0, 0, 1], -30, "neg")), 300000, 1));
    check("… a slanted cut x + y ≥ 100 keeps exactly half (500 000); a tilted one (n 1, 0, 1) at its middle keeps half too",
      near(vol(cut([1, 1, 0], -100 / Math.SQRT2, "pos")), 500000, 1) && near(vol(cut([1, 0, 1], -100 / Math.SQRT2, "pos")), 500000, 1));
    const past = cut([0, 0, 1], -150, "pos"), none = cut([0, 0, 1], 50, "pos");
    check("… a cut past the solid (nothing kept) and one that does not cross it (nothing taken) each say so as the step's warning",
      past.warnings.some((w) => w.id === "c" && /nothing of the solid is on the side kept/.test(w.msg)) && none.warnings.some((w) => w.id === "c" && /does not cross the solid/.test(w.msg)), past.warnings.concat(none.warnings));

    /* ---- ⇔ make flexible: the same volume as a sweep */
    const sk2 = { p: { shapeProfiles: [{ outer: sq(20, 10, 30, 40), holes: [], area: 200 }] } };
    const flex = (f) => {
      const so = { body: { features: [Object.assign({ id: "e", type: "extrude", sketch: "p", mode: "new", name: "Extrude 1" }, f)] }, sk: JSON.parse(JSON.stringify(sk2)) };
      const r = FX.flexOf(so); if (r.why) return { why: r.why };
      so.sk.k = { shapeProfiles: [r.prof] }; so.sk.kp = { shapePath3: r.path3, px: [1, 0, 0] };
      const before = vol(run(JSON.parse(JSON.stringify(so.body.features)), sk2));
      so.body.features[r.i] = B3.normFeature(Object.assign(r.f, { sketch: "k", path: "kp" }));
      const res = run(so.body.features, so.sk), bb = res.body ? res.body.boundingBox.bounds : null;
      return { before, after: vol(res), bb, r };
    };
    const a = flex({ dist: "50" }), b = flex({ dist: "-50" }), c = flex({ dist: "60", dir: "sym" }), d = flex({ dist: "30", dir: "two", dist2: "20", z: "5" });
    check("⇔ a 20 × 10 extrusion 50 mm long becomes a sweep with the same volume (10 000) in the same place (box 30…50, 40…50, 0…50)",
      a.after && near(a.after, a.before, 1e-3) && near(a.after, 10000, 0.5) && a.bb && near(a.bb[0][0], 30, 1e-4) && near(a.bb[1][0], 50, 1e-4) && near(a.bb[0][1], 40, 1e-4) && near(a.bb[1][1], 50, 1e-4) && near(a.bb[0][2], 0, 1e-4) && near(a.bb[1][2], 50, 1e-4), a);
    check("… the other way (−50: z −50…0), symmetric (60: −30…30) and two sides (30 / 20 from z 5: −15…35) - each the same volume and place",
      [b, c, d].every((x) => x.after && near(x.after, x.before, 1e-3)) && near(b.bb[0][2], -50, 1e-4) && near(b.bb[1][2], 0, 1e-4) && near(c.bb[0][2], -30, 1e-4) && near(d.bb[0][2], -15, 1e-4) && near(d.bb[1][2], 35, 1e-4), [b.bb, c.bb, d.bb]);
    check("… the sweep keeps the extrusion's id (later steps still follow it), named \"… (flexible)\", its path straight up the normal (2 nodes, low end first)",
      a.r.f.id === "e" && a.r.f.name === "Extrude 1 (flexible)" && a.r.path3.nodes.length === 2 && a.r.path3.nodes[0].p.join() === "40,45,0" && a.r.path3.nodes[1].p.join() === "40,45,50", a.r);
    // an L outline: a profile turned or mirrored on the way would leave a difference
    const Lp = [[0, 0], [20, 0], [20, 5], [5, 5], [5, 15], [0, 15]].map((q) => [q[0] + 7, q[1] - 3]), Ls = Lp.map((a2, i, A) => ({ k: "L", a: a2, b: A[(i + 1) % A.length] }));
    const skL = { p: { shapeProfiles: [{ outer: Ls, holes: [] }] } };
    const diff = (dist) => {
      const so = { body: { features: [{ id: "e", type: "extrude", sketch: "p", mode: "new", dist }] }, sk: JSON.parse(JSON.stringify(skL)) };
      const e1 = run(JSON.parse(JSON.stringify(so.body.features)), skL).body, r = FX.flexOf(so);
      so.sk.k = { shapeProfiles: [r.prof] }; so.sk.kp = { shapePath3: r.path3, px: [1, 0, 0] }; so.body.features[r.i] = B3.normFeature(Object.assign(r.f, { sketch: "k", path: "kp" }));
      const s1 = run(so.body.features, so.sk).body; return [R.measureVolume(e1.clone().cut(s1.clone())), R.measureVolume(s1.cut(e1))];
    };
    const dl = diff("40").concat(diff("-40"));
    check("… an L outline (either way along the normal) comes out the same way round - the extrusion and the sweep leave no difference", dl.every((v) => v < 1e-3), dl);
  }
  const two = FX.flexOf({ body: { features: [{ id: "e", type: "extrude", sketch: "p", dist: "5" }] }, sk: { p: { shapeProfiles: [{ outer: sq(1, 1, 0, 0) }, { outer: sq(1, 1, 3, 0) }] } } });
  const tap = FX.flexOf({ body: { features: [{ id: "e", type: "extrude", sketch: "p", dist: "5", taper: "5" }] }, sk: { p: { shapeProfiles: [{ outer: sq(1, 1, 0, 0) }] } } });
  const par = FX.flexOf({ body: { features: [{ id: "e", type: "extrude", sketch: "p", dist: "=h" }] }, sk: { p: { shapeProfiles: [{ outer: sq(1, 1, 0, 0) }] } } });
  const rev = FX.flexOf({ body: { features: [{ id: "r", type: "revolve", sketch: "p" }] }, sk: {} });
  check("⇔ refused in words: two outlines, a taper, a distance from a parameter, no extrusion", /ONE outline/.test(two.why) && /Taper to 0/.test(tap.why) && /must be a number/.test(par.why) && /made by ⬆ Extrude/.test(rev.why), [two, tap, par, rev]);

  /* ---- the section's world plane in a solid's own space */
  const fr = SO.frameOf([0.3, -0.5, 0.8], [1.2, -0.4, 0.7]); fr.s = 0.002;   // turned, moved, scaled (mm -> m × 2)
  const wpl = { n: [0.6, 0, 0.8], c: -0.35 }, lp = FX.planeLocal(fr, wpl);
  const pts = [[10, 20, 30], [-200, 50, 100], [300, -100, -40], [0, 0, 0], [123, 456, -78]];
  const ok = pts.every((q) => { const w = SO.toWorld(fr, q), dw = wpl.n[0] * w[0] + wpl.n[1] * w[1] + wpl.n[2] * w[2] + wpl.c, dl = lp.n[0] * q[0] + lp.n[1] * q[1] + lp.n[2] * q[2] + lp.c; return near(dw, dl * fr.s, 1e-9); });
  check("planeLocal: the section's world plane in a turned / moved / scaled solid's own space - every point on the same side, at the same distance (mm)", ok && near(Math.hypot(...lp.n), 1, 1e-9), lp);
  const sd = FX.sidesOf([[0, 0, -1], [0, 0, 1], [0, 0, 2], [0, 0, 0]], { n: [0, 0, 1], c: 0 });
  check("sidesOf: points each side of a plane counted (on it: neither)", sd.pos === 2 && sd.neg === 1, sd);

  /* ---- wiring */
  const EJ = JSON.parse(read("ext/pushpulldock/ext.json")), SE = read("ext/pushpulldock/ppsection.js"), SS = read("ext/pushpulldock/ppsolid.js"), PF = read("ext/pushpulldock/ppflex.js");
  check("ext.json: ppflex.js right after pppath.js; the section panel paints ⌿ Keep / ⌿ Split (PPFlex.sectionButtons); the solid's panel ⇔ (PPFlex.panel)",
    EJ.scripts.indexOf("ppflex.js") === EJ.scripts.indexOf("pppath.js") + 1 && /root\.PPFlex\.sectionButtons\(b, planesFor\(C\)\)/.test(SE) && /root\.PPFlex\.panel\(b, so\)/.test(SS) && /dataset\.cut = "keep"/.test(PF) && /dataset\.cut = "both"/.test(PF));
  check("PPSolid.now builds the solids a change made too (⌿ Split's other part) in the SAME undo step, and refuses a change whose own step failed (opts.own)",
    /function now\(sid, fn, label, rebuild, opts\)/.test(SS) && /const more = Array\.isArray\(got\)/.test(SS) && /\[so\]\.concat\(more\)\.map/.test(SS) && /own\.includes\(w\.id\)/.test(SS) && /\{ own: ids \}/.test(PF));
  check("a ⌿ Cut step can be edited (Plane - a minus too - and Keep: the side the section showed / the other)", /T === "split" && d\.c != null/.test(SS) && /"c", "keep"[,\]]/.test(SS) && /dz\|c(?:\|\w+)*\)\$\/\.test\(k\)/.test(SS));
  check("nothing in server.js", !/ppflex|PPFlex/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
