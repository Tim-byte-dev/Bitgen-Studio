#!/usr/bin/env node
/* bitGen Studio 3.144.0 - the image editor's 3D bar: REALTIME handle drags (pcbody livePreview / liveEnd), an extruded
 * edge / vertex moved ANY way (body3d dir "free" + vec; pcbodyshape's ring, Blender's G / E / X / Y / Z / Shift / Esc),
 * the bar's X / Y / Z. The engine part runs here; the rest is pinned. The real run: scripts/test-ie314400-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const B3 = require("../static/body3d.js");
const BS = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbodyshape.js"), "utf8");
const PB = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcbody.js"), "utf8");
const SM = fs.readFileSync(path.join(__dirname, "..", "ext/imageeditdock/pcsmart.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };

const f = B3.normFeature({ type: "edgeface", ref: { p: [50, 0, 0], a: [0, 0, 0], b: [100, 0, 0] }, dist: "50", dir: "free", vec: [30, "40", 0] });
check("an edge extrusion may go any way: dir 'free' kept, vec numbers; its direction = vec made unit (0.6, 0.8, 0)", f.dir === "free" && JSON.stringify(f.vec) === "[30,40,0]" && JSON.stringify(B3.dirVec(f).map((x) => +x.toFixed(6))) === "[0.6,0.8,0]", f);
const g = B3.normFeature({ type: "vertline", ref: { p: [0, 0, 0] }, dist: "10", dir: "free" });
check("…free with no vec (or a 0 one) falls back to its 'out' way (vo)", JSON.stringify(B3.dirVec(Object.assign({}, g, { vo: [0, 0, 1] }))) === "[0,0,1]" && JSON.stringify(B3.dirVec(Object.assign({}, g, { vec: [0, 0, 0], vo: [1, 0, 0] }))) === "[1,0,0]");
const body = B3.newBody({ features: [B3.normFeature({ type: "extrude", sketch: "s", dist: "40" }), Object.assign(f, { id: "e1" })] });
const pl = B3.plan(body, () => ({ from: "shape", shapeProfiles: [{ outer: [{ k: "L", a: [0, 0], b: [100, 0] }, { k: "L", a: [100, 0], b: [100, 60] }, { k: "L", a: [100, 60], b: [0, 60] }, { k: "L", a: [0, 60], b: [0, 0] }], holes: [], area: 6000 }], shapeAxes: {}, box: { x: 0, y: 0, w: 100, h: 60 } }));
const op = pl.job.ops.find((o) => o.op === "edgeface");
check("the plan hands OpenCascade the prism vector: v = the unit move, dist = its length (50 along (0.6, 0.8, 0) = (30, 40, 0))", op && op.dist === 50 && JSON.stringify(op.v.map((x) => +x.toFixed(6))) === "[0.6,0.8,0]", op);

check("REALTIME: pcbody livePreview(L, b2) builds b2 with no undo step (one build at a time, the newest next) through ONE reused source (PCSmart.setSource), keeps its mesh cached for the commit; liveEnd(L, quiet) puts the layer back; commit() ends a live preview first; busy() counts a live build",
  /function livePreview\(L, b2\)/.test(PB) && /st\.next = clone\(b2\); if \(st\.run\) return st\.run;/.test(PB) && /SM\.setSource\(st\.src, pic\.canvas\)/.test(PB) && /meshes\.set\(k, Object\.assign\(\{\}, built\.get\(b\), \{ key: keyOf\(b\) \}\)\)/.test(PB)
  && /function liveEnd\(L, quiet\)/.test(PB) && /function commit\(L, b2, label\) \{ liveEnd\(L, true\); return commitScene/.test(PB) && /\[\.\.\.live\.values\(\)\]\.some\(\(s\) => !!s\.run\)/.test(PB) && /function setSource\(id, canvas\)/.test(SM));
check("every handle drag (arrow, angle arc, fillet / chamfer size, the ring) builds the body live from its body at the press (b0); unchanged at let go = the live preview dropped; setVal ends it quietly before the commit",
  /function liveVal\(m\)/.test(BS) && /const b2 = clone\(m\.b0\)/.test(BS) && /man = Object\.assign\(m, \{ b0: clone\(E\.body\.active\(L\)\) \}\)/.test(BS) && /if \(man\.cur !== was\) liveVal\(man\);/.test(BS)
  && /else unLive\(m\.R\.L\);/.test(BS) && /if \(E\.body\.liveEnd\) E\.body\.liveEnd\(T, true\);/.test(BS));
check("the ring on an extruded edge / vertex's end: a drag moves it in the view's plane (J·D = the pointer's move, D square to the line of sight); X / Y / Z = along that axis only (again = free); 1 / Shift 0.1 steps; Esc / right-click = put back",
  /function grabOf\(\)/.test(BS) && /\["edgeface", "vertline"\]\.includes\(fn\.one\.type\)/.test(BS) && /const M3 = \[G2\.r1, G2\.r2, G2\.dv\]/.test(BS) && /const t = \(d\[0\] \* c\[0\] \+ d\[1\] \* c\[1\]\) \/ cc/.test(BS)
  && /man\.axis = man\.axis === k \? null : k;/.test(BS) && /st = fine \? 0\.1 : 1/.test(BS) && /else if \(e\.key === "Escape"\) endGrab\(false\);/.test(BS) && /endGrab\(e\.button === 0\)/.test(BS));
check("Blender's keys: G = grab the picked extrusion's end (no button - a click / Enter = done); E with an edge / vertex picked = extrude it and grab it FROM the edge / vertex (it follows the pointer); not while typing",
  /if \(k === "g"\) \{[\s\S]{0,400}const Gq = grabOf\(\); if \(!Gq\) return;/.test(BS) && /startGrab\(Gq, q \|\| Gq\.c, true\)/.test(BS) && /extrudePick\(L\)\)\.then\(\((ids)?\) => \{ const Gq = (grabOf\(\)|multiGq\(L, ids \|\| \[\]\)); if \(Gq\) startGrab\(Gq, at \|\| Gq\.c, true, true\); \}\)/.test(BS)
  && /if \(\/INPUT\|TEXTAREA\|SELECT\/\.test\(tag\)/.test(BS) && /const base = zero \? \[0, 0, 0\] : Gq\.V0\.slice\(\);/.test(BS));
check("drawn while moving: the new face from the edge to where it goes (orange), the axis line in its colour, 'Dx … Dy … Dz …' by the pointer; a white ring otherwise",
  /the new face: from the edge to where it is moved/.test(BS) && /AXC = \{ x: "#e0302c", y: "#2ca02c", z: "#2c6ce0" \}/.test(BS) && /"Dx " \+ r1/.test(BS) && /g\.arc\(Gq\.c\[0\], Gq\.c\[1\], 7 \* p/.test(BS));
check("the bar: Direction 'Free (moved …)' and the move's X / Y / Z (typed = setVal vec3: dir free, vec, dist = its length; a 0 move refused)",
  /\["free", "Free \(moved - drag its ring \/ G\)"\]/.test(BS) && /\["vec", "Move", "v3", \(f\) => f\.dir === "free"\]/.test(BS) && /setVal\(L, f\.id, (kind === "vm3" \? "vmove3" : )?"vec3", V2\)/.test(BS) && /if \(k === "vec3"\) \{ const l = Math\.hypot\(v\[0\], v\[1\], v\[2\]\); if \(!\(l > 1e-6\)\) return null;/.test(BS));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
