#!/usr/bin/env node
/* bitGen Studio 3.321.0: ◈ MATERIALS FOR SOLIDS (ext/pushpulldock/ppmaterials.js) - FUSION-GAP 11 M1. The library, the face value
 * "mat:pm-<id>[|#tint]", the whole solid (so.pm, so.col = the tint) or its picked faces (so.fmat [{p, n, m, c}], found again by place on
 * a real OpenCascade mesh - also after a rebuild that renumbers the faces), the solid's density, and the hooks in ppfurn / ppview /
 * ppsolid / ppinspect. The real run: scripts/test-pp332100-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), PM = require(path.join(ROOT, "ext", "pushpulldock", "ppmaterials.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
/* faceGroups as body3docc.js hands them on: index units (3 per triangle) */
const src = (f) => fs.readFileSync(path.join(ROOT, "ext", "pushpulldock", f), "utf8");
(async () => {
  const ids = PM.LIB.map((m) => m.id);
  check("the library: 30+ materials in 4 groups, unique ids, each with a colour, metal/rough 0..1, density > 0 and words",
    PM.LIB.length >= 30 && new Set(ids).size === ids.length && PM.GROUPS.every((g) => PM.LIB.some((m) => m.group === g)) &&
    PM.LIB.every((m) => /^#[0-9a-f]{6}$/i.test(m.color) && m.metal >= 0 && m.metal <= 1 && m.rough >= 0 && m.rough <= 1 && m.density > 0 && m.words && m.opacity > 0 && m.opacity <= 1), PM.LIB.length);
  check("the densities the Inspect list knew: steel 7.85, aluminium 2.70, PLA 1.24, oak 0.75",
    PM.get("steel").density === 7.85 && PM.get("alu").density === 2.7 && PM.get("pla").density === 1.24 && PM.get("oak").density === 0.75);
  check("valueOf / parse / hex: a material, a material + a tint (the tint wins the colour), a plain colour, nothing",
    PM.valueOf("brass") === "mat:pm-brass" && PM.valueOf("brass", "#FF0000") === "mat:pm-brass|#ff0000" && PM.parse("mat:pm-brass|#ff0000").tint === "#ff0000" &&
    PM.hex("mat:pm-brass") === PM.get("brass").color && PM.hex("mat:pm-brass|#ff0000") === "#ff0000" && PM.valueOf(null, "#123456") === "#123456" && PM.valueOf(null, null) === null);
  check("owns: only its own values - not the building materials (mat:oak), pictures (tex:) or colours",
    PM.owns("mat:pm-steel") && !PM.owns("mat:oak") && !PM.owns("tex:abc") && !PM.owns("#ffffff") && !PM.owns("mat:pm-nothing") && !PM.owns(null));
  const fakeBase = (T, v) => ({ color: "#ffffff", map: v === "mat:oak" ? "OAKMAP" : null, rough: 0.8 });
  const lc = PM.look({}, "mat:pm-chrome"), lo = PM.look({}, "mat:pm-oak", fakeBase), lg = PM.look({}, "mat:pm-glass"), lt = PM.look({}, "mat:pm-oak|#00ff00", fakeBase);
  check("look: chrome metal 1, near-mirror, reflects; oak = the building oak's grain in oak's colour (3.322.0 - grey grain tinted); glass see-through; a tint colours the grain",
    lc.metal === 1 && lc.rough < 0.1 && lc.env && lo.map === "OAKMAP" && lo.color === PM.get("oak").color && lo.metal === 0 && lg.opacity < 0.5 && lt.map === "OAKMAP" && lt.color === "#00ff00", [lc, lo, lg, lt]);
  check("density(so): the material's, none without", PM.density({ pm: "steel" }) === 7.85 && PM.density({ col: "#ff0000" }) === null && PM.density(null) === null);

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  const meshOf = (sh) => { const m = sh.mesh({ tolerance: 0.05, angularTolerance: 0.1 }); return { vertices: Array.from(m.vertices), triangles: Array.from(m.triangles), faceGroups: m.faceGroups.map((g) => [g.start, g.count, g.faceId]) }; };
  const box = meshOf(R.makeBox([0, 0, 0], [100, 60, 20]));
  const top = { p: [30, 30, 20], n: [0, 0, 1] }, side = { p: [100, 20, 10], n: [1, 0, 0] };
  const gTop = PM.faceOfRef(box, top), gSide = PM.faceOfRef(box, side);
  check("faceOfRef: a box's top (z 20, up) and its +x side are two different faces", gTop >= 0 && gSide >= 0 && gTop !== gSide, [gTop, gSide, box.faceGroups.length]);
  const so = { pm: "alu", col: null, fmat: [{ p: top.p, n: top.n, m: "walnut", c: null }, { p: side.p, n: side.n, m: null, c: "#ff0000" }] };
  const tm = PM.triMats(so, box), n = box.triangles.length / 3, G = box.faceGroups;
  const at = (gi) => tm[G[gi][0] / 3];
  check("triMats: one value per triangle; the top walnut, the +x side (a colour only) red; the rest aluminium",
    tm.length === n && at(gTop) === "mat:pm-walnut" && at(gSide) === "#ff0000" && tm.filter((v) => v === "mat:pm-alu").length === n - G[gTop][1] / 3 - G[gSide][1] / 3, [at(gTop), at(gSide)]);
  check("the whole solid tinted: material + tint on every unpicked triangle", PM.triMats({ pm: "steel", col: "#0000ff" }, box).every((v) => v === "mat:pm-steel|#0000ff"));
  check("no material: its plain colour as before (so.col), or nothing", PM.triMats({ col: "#c8a882" }, box).every((v) => v === "#c8a882") && PM.triMats({}, box).every((v) => v === null));
  // a rebuild: a hole drilled through - the faces renumber, the picked top is found again by place
  const drilled = meshOf(R.makeBox([0, 0, 0], [100, 60, 20]).cut(R.makeCylinder(8, 40, [70, 30, -10])));
  const tm2 = PM.triMats(so, drilled), g2 = PM.faceOfRef(drilled, top), tops = drilled.faceGroups[g2];
  check("after the solid changes (a hole drilled, faces renumbered): the picked top still walnut, all its triangles",
    g2 >= 0 && tm2.slice(tops[0] / 3, (tops[0] + tops[1]) / 3).every((v) => v === "mat:pm-walnut") && tm2.filter((v) => v === "mat:pm-walnut").length === tops[1] / 3, [g2, tops]);

  const GEO = require(path.join(ROOT, "ext", "pushpulldock", "ppgeo.js"));
  const M0 = { v: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], f: [{ id: 1, loops: [[0, 1, 2]], mat: "mat:pm-steel|#3366cc", grp: 2, t: 5 }, { id: 2, loops: [[0, 2, 1]], mat: "mat:pm-walnut", grp: 2, t: 0 }, { id: 3, loops: [[0, 1, 2]], mat: "mat:oak", grp: null }], e: [], g: [], n: 4 };
  const M1 = GEO.fromJson(JSON.parse(JSON.stringify(GEO.toJson(M0))));
  check("save / open (and every undo step - fromJson): the ◈ values and F.t kept, the building materials as before",
    M1.f[0].mat === "mat:pm-steel|#3366cc" && M1.f[0].t === 5 && M1.f[1].mat === "mat:pm-walnut" && M1.f[1].t === 0 && M1.f[2].mat === "mat:oak" && M1.f[2].t === undefined, M1.f);
  globalThis.PPMaterials = PM;
  const GL = require(path.join(ROOT, "ext", "pushpulldock", "ppglb.js")), bin = Buffer.from(GL.glb([{ color: "mat:pm-chrome", pos: [0, 0, 0, 1, 0, 0, 0, 1, 0], nrm: [0, 0, 1, 0, 0, 1, 0, 0, 1], idx: [0, 1, 2] }], "t"));
  const jl = bin.readUInt32LE(12), gj = JSON.parse(bin.slice(20, 20 + jl).toString("utf8").trim()), pbr = gj.materials[0].pbrMetallicRoughness;
  check(".glb: a ◈ material keeps its metal / roughness (chrome: metallic 1, rough 0.06)", gj.materials[0].name === "pp_chrome" && pbr.metallicFactor === 1 && Math.abs(pbr.roughnessFactor - 0.06) < 1e-9, gj.materials[0]);
  const FU = src("ppfurn.js"), VW = src("ppview.js"), SO = src("ppsolid.js"), IN = src("ppinspect.js"), EX = JSON.parse(src("ext.json"));
  check("the hooks: PPFurn.look / hex answer for ◈ values; ppview draws metalness, see-through and the studio reflection",
    /PPMaterials\.owns\(col\)\) return root\.PPMaterials\.look\(T, col, look\)/.test(FU) && /PPMaterials\.owns\(col\)\) return root\.PPMaterials\.hex\(col\)/.test(FU) &&
    /metalness: lk\.metal \|\| 0/.test(VW) && /see \? lk\.opacity/.test(VW) && /PPMaterials\.envMap\(T, R\)/.test(VW));
  check("ppsolid: each triangle's face takes triMats (the build and the colour-only change), F.t kept; the ◈ Material row under the name",
    /mat: FM \? FM\[t \/ 3\] : so\.col \|\| null, grp: so\.gid, t: t \/ 3/.test(SO) && /F\.mat = FM && F\.t != null/.test(SO) && /PPMaterials\.panelRow\(b, so, \{ now, picked:/.test(SO));
  check("Inspect: the solid's own material's mass first; ppmaterials.js loads after ppdrawout.js, ppviewlook still 3rd from last",
    /Mass: " \+ fmtM\(f\.volume \/ 1000 \* own\.density\)/.test(IN) && EX.scripts.indexOf("ppmaterials.js") === EX.scripts.indexOf("ppdrawout.js") + 1 && EX.scripts[EX.scripts.length - 3] === "ppviewlook.js", EX.scripts.slice(-4));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
