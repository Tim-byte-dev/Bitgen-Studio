#!/usr/bin/env node
/* bitGen Studio 3.291.0: 🗺 a depth map on a Sketcher solid's faces - D3, EVERY PIXEL + 🎨 PAINT IT IN THE IMAGE EDITOR
 * (claude/PROPOSAL-DEPTHMAP.md). The engine (body3docc pixelSurface / pixelFace: a height per pixel of the map as an interpolating
 * B-spline height field, cut to the face's outline and holes, sewn back - still a solid) against analytic volumes, + the paint
 * round trip's wiring (ppdepthmap paintMap / saveBack, the image editor's per-document depthBack and its 💾 hook, body3d's map.key).
 * Tim: "can we add a depth map to a face in sketcher and mold the face or faces to the depth map like blender does?" - the map
 * also "painted in the image editor"; detail "both - I pick per face". */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
const B = require(path.join(ROOT, "static", "body3d.js"));
let pass = 0, fail = 0;
const check = (n, ok, got) => { if (ok) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const done = () => { console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
/** a w x h grey map as {w, h, g: base64} from f(s, t) in 0..1 (t = 0 the bottom row) */
function mapOf(w, h, f) { const b = Buffer.alloc(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b[y * w + x] = Math.round(255 * Math.max(0, Math.min(1, f(x / (w - 1), 1 - y / (h - 1))))); return { w, h, g: b.toString("base64") }; }
const sq = (x0, y0, x1, y1) => [{ k: "L", a: [x0, y0], b: [x1, y0] }, { k: "L", a: [x1, y0], b: [x1, y1] }, { k: "L", a: [x1, y1], b: [x0, y1] }, { k: "L", a: [x0, y1], b: [x0, y0] }];
const box = (holes) => ({ op: "extrude", mode: "new", z: 0, dist: 20, profiles: [{ outer: sq(0, 0, 100, 100), holes: holes || [] }] });
const TOP = { p: [50, 50, 20], n: [0, 0, 1] }, FRONT = { p: [50, 0, 10], n: [0, -1, 0] };
const bump = (s, t) => { const r = Math.hypot(s - 0.5, t - 0.5); return Math.max(0, Math.cos(Math.min(1, r / 0.35) * Math.PI / 2)) ** 2; };
const P = (o) => Object.assign({ op: "displace", refs: [TOP], mid: 0, grid: 16, detail: "pixel", fade: 0 }, o);
const near = (v, want, k) => Math.abs(v - want) <= Math.abs(want) * k;

(async () => {
  const f0 = B.normFeature({ type: "displace", refs: [TOP], map: Object.assign(mapOf(4, 4, () => 1), { key: "dm1a2b<x>" }), strength: "3", detail: "pixel" });
  check("body3d: detail \"pixel\" kept; the map keeps its paint key (cleaned to word characters)", f0.detail === "pixel" && f0.map.key === "dm1a2bx", f0.map && f0.map.key);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  try {
    const R = require(path.join(VEND, "replicad.umd.js"));
    const init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
    const OC = await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") });
    R.setOC(OC); globalThis.replicad = R;
    const O = require(path.join(ROOT, "static", "body3docc.js"));
    const run = (ops) => { const t = Date.now(), { body, warnings } = O.buildWith(R, { ops }); return { v: body ? R.measureVolume(body) : 0, warnings: warnings.map((w) => w.msg || w.message || String(w)), body, ms: Date.now() - t }; };
    let bv = 0; const S = 400; for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) bv += 8 * bump((i + 0.5) / S, (j + 0.5) / S) * (100 / S) ** 2;
    const a = run([box(), P({ map: mapOf(128, 128, bump), strength: 8 })]);
    check("Every pixel: a 128 px cos² bump on a 100 x 100 x 20 block's top = the block + the bump (0.05 %), a valid solid, 6 faces", a.body && !a.warnings.length && near(a.v, 200000 + bv, 5e-4) && a.body.faces.length === 6, { v: a.v, want: 200000 + bv, w: a.warnings, ms: a.ms });
    const surf = a.body ? a.body.faces.map((f) => f.geomType).filter((t) => t !== "PLANE") : [];
    check("… its top is ONE B-spline surface (a height per pixel), the 5 others still planes", surf.length === 1 && surf[0] === "BSPLINE_SURFACE", surf);
    const top = a.body && a.body.boundingBox.bounds[1][2];
    check("… the bump's top 8 higher (28)", top != null && Math.abs(top - 28) < 0.3, top);
    const sm = run([box(), { op: "displace", refs: [TOP], map: mapOf(128, 128, (s, t) => 0.5 + 0.5 * Math.sin(s * Math.PI * 24) * Math.sin(t * Math.PI * 24)), strength: 4, mid: 0.5, grid: 12, fade: 0.05 }]);
    const px = run([box(), P({ map: mapOf(128, 128, (s, t) => 0.5 + 0.5 * Math.sin(s * Math.PI * 24) * Math.sin(t * Math.PI * 24)), strength: 4, mid: 0.5, fade: 0.05 })]);
    const relief = (r) => r.body ? r.body.boundingBox.bounds[1][2] - 20 : 0;
    check("fine detail (12 x 12 bumps): Every pixel keeps it (≈ 2 high), Smooth solid with 12 points cannot", px.body && sm.body && relief(px) > 1.5 && relief(px) > relief(sm) + 0.8, { pixel: relief(px), smooth: relief(sm), w: px.warnings });
    const cut = a.body ? a.body.cut(R.makeCylinder(10, 60, [30, 30, -10])) : null;
    check("the every-pixel solid still takes a boolean (a hole cut through it)", cut && R.measureVolume(cut) < a.v - 6000 && R.measureVolume(cut) > a.v - 7000, cut && R.measureVolume(cut));
    const holed = run([box([[{ k: "C", c: [50, 50], r: 10 }]]), P({ refs: [{ p: [20, 20, 20], n: [0, 0, 1] }], map: mapOf(64, 64, (s) => 0.5 + 0.5 * Math.sin(s * Math.PI * 6)), strength: 2, mid: 0.5, fade: 0.05 })]);
    const hw = holed.body ? holed.body.faces.filter((f) => f.geomType === "BSPLINE_SURFACE").map((f) => f.clone().innerWires().length) : [];
    check("a face WITH A HOLE (Smooth solid refuses it): every pixel molds it, the hole kept, the volume ≈ the holed block's (3 whole waves)", holed.body && !holed.warnings.length && hw[0] === 1 && near(holed.v, 200000 - Math.PI * 100 * 20, 2e-3), { v: holed.v, hw, w: holed.warnings });
    const smh = run([box([[{ k: "C", c: [50, 50], r: 10 }]]), Object.assign(P({ refs: [{ p: [20, 20, 20], n: [0, 0, 1] }], map: mapOf(8, 8, () => 1), strength: 2 }), { detail: "smooth" })]);
    check("… Smooth solid on it is still refused in words (and says Every pixel does holes)", smh.warnings.some((t) => /Every pixel/.test(t)), smh.warnings);
    const mv = run([box(), P({ map: mapOf(64, 64, (s) => s), strength: 10, rim: "move" })]);
    check("Every pixel + Edges: Move too: a ramp = the block + the wedge exactly, the walls follow", mv.body && !mv.warnings.length && near(mv.v, 250000, 1e-4), [mv.v, mv.warnings]);
    const fr = run([box(), P({ refs: [FRONT], map: mapOf(128, 32, bump), strength: 4 })]);
    check("a side face (the front, a 128 x 32 map): valid, it bulges out the front", fr.body && !fr.warnings.length && fr.body.boundingBox.bounds[0][1] < -3, fr.body && fr.body.boundingBox.bounds);
    const cv = run([{ op: "extrude", mode: "new", z: 0, dist: 60, profiles: [{ outer: [{ k: "C", c: [0, 0], r: 25 }], holes: [] }] }, P({ refs: [{ p: [0, 25, 30], n: [0, 1, 0] }], map: mapOf(8, 8, () => 1), strength: 2 })]);
    check("a curved face with Every pixel: refused in words (Smooth solid does it)", cv.warnings.some((t) => /Every pixel works on flat faces/.test(t)), cv.warnings);
    // the drawing: a 1 m block, a smooth 256 px map - ≤ 128 across, drawn at about half a pixel (as build() does): quick, < 60 000 triangles
    const big = { op: "extrude", mode: "new", z: 0, dist: 1000, profiles: [{ outer: sq(0, 0, 1000, 1000), holes: [] }] }, t0 = Date.now();
    const bg = run([big, P({ refs: [{ p: [500, 500, 1000], n: [0, 0, 1] }], map: mapOf(256, 256, (s, t) => 0.5 + 0.5 * Math.sin(s * 9) * Math.cos(t * 7)), strength: 100, mid: 0.5, smooth: 1 })]);
    const bb = bg.body && bg.body.boundingBox.bounds, sp = bb ? Math.hypot(bb[1][0] - bb[0][0], bb[1][1] - bb[0][1], bb[1][2] - bb[0][2]) : 1, mm = bg.body ? O.meshOf(bg.body, Math.max(1.73, sp / 256), 0.35, null) : null;
    check("a 1 m block with a smooth 256 px map, every pixel: built and drawn in seconds, under 60 000 triangles (≤ 128 across a face)", mm && mm.triangles.length / 3 < 60000 && Date.now() - t0 < 20000, { tris: mm && mm.triangles.length / 3, ms: Date.now() - t0 });
    const flat = run([box(), P({ map: mapOf(16, 16, () => 0.5), mid: 128 / 255, strength: 10 })]);
    check("a grey map at its midlevel changes nothing (the block's volume)", flat.body && Math.abs(flat.v - 200000) < 1, flat.v);
  } catch (e) { check("the engine run finished", false, String(e && e.stack || e).slice(0, 900)); }
  // ---- the wiring
  const BS = read("static/body3docc.js"), DM = read("ext/pushpulldock/ppdepthmap.js"), IE = read("ext/imageeditdock/imageedit.js"), DC = read("ext/imageeditdock/pcdocs.js");
  check("body3docc: pixelSurface (GeomAPI_PointsToBSplineSurface.Interpolate of a height grid, laid on the face) + pixelFace (cut by the outline and holes, ShapeFix_Face); displaceFaces uses them for detail \"pixel\"",
    /function pixelSurface\(R, x, M, heightAt, o\)/.test(BS) && /bs\.Interpolate\(Z, X0, d, Y0, d\)/.test(BS) && /function pixelFace\(R, x, rimMap\)/.test(BS) && /if \(pixel\) \{ made\.set\(x\.F, pixelFace\(R, x, rimMap\)\); continue; \}/.test(BS));
  check("build(): a job with an every-pixel step is drawn at the solid's span / 256 and 0.35 rad at least", /o\.op === "displace" && o\.detail === "pixel"\)\) \{ const b = body\.boundingBox\.bounds, sp = [^;]+; tol = Math\.max\(tol, sp \/ 256\); at = Math\.max\(at, 0\.35\); \}/.test(BS) && /\(X1 - X0\) \/ 127/.test(BS));
  check("the panel: Detail ▸ Smooth solid / Every pixel (no \"next release\"), Points greyed with it, 🎨 Paint… live (no longer disabled)",
    /\["pixel", "Every pixel"\]/.test(DM) && !/next release/.test(DM) && /if \(d\.detail === "pixel" && gridIn\) gridIn\.disabled = true;/.test(DM) && /paintB\.onclick = \(\) => \{ try \{ paintMap\(/.test(DM) && !/paintB\.disabled = true/.test(DM));
  check("🎨 Paint…: the map opened in the image editor as its own picture, the document told where it goes (S.depthBack {sid, key}), its 💾 hook set",
    /E\.openImage\(canvasOf\(m\), name\);/.test(DM) && /E\.S\.depthBack = \{ sid: s\.sid, key, name \};/.test(DM) && /if \(!E\.depthSave\) E\.depthSave = \(\) => saveBack\(E\);/.test(DM));
  check("… 💾 back: into the open 🗺 panel (setField map) when it is that step, else into the step whose map has the key (featSet - one undo step)",
    /P\.setField\("map", m\)/.test(DM) && /x\.map\.key === t\.key/.test(DM) && /P\.featSet\(so\.id, f\.id, \{ map: m \}, "🗺 depth map painted"\)/.test(DM));
  check("the image editor: depthBack is a per-document key (pcdocs) and saveToImages asks E.depthSave first (like the www picture)",
    /"wwwPath", "depthBack"[,\]]/.test(DC) && /depthBack: null[ ,]/.test(DC) && /if \(!blob && S\.depthBack && E\.depthSave\) \{ const back = await E\.depthSave\(\); if \(back\) return back; \}/.test(IE));
  check("the timeline's label says ▦ every pixel", /f\.detail === "pixel" \? " ▦ every pixel" : ""/.test(read("ext/pushpulldock/ppsolid.js")));
  // the pure helpers still there
  const PD = require(path.join(ROOT, "ext", "pushpulldock", "ppdepthmap.js"));
  check("ppdepthmap's pure helpers (greyOf, encode, lastOf, defaultsOf) unchanged", typeof PD.greyOf === "function" && PD.defaultsOf([], 100, {}).detail === "smooth");
  done();
})();
