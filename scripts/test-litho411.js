#!/usr/bin/env node
/* bitGen Studio 3.411.0: 💡 the lithophane maker in the Sketcher (ext/pushpulldock/pplitho.js). Tim (verbatim): "please add a
 * lithophane maker to sketcher". The pure parts: the thickness grid (dark = thick, the border), the solid for each shape (watertight,
 * outward, the right size), the binary STL, the .obj for the model, the backlit picture. The dialog: scripts/test-litho411-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const L = require(path.join(ROOT, "ext", "pushpulldock", "pplitho.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
// a 40 × 30 picture: black on the left, white on the right
const w = 40, h = 30, g = new Uint8Array(w * h);
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[j * w + i] = Math.round(i / (w - 1) * 255);
const closed = (m) => { const E = new Map(); for (let t = 0; t < m.idx.length; t += 3) for (let k = 0; k < 3; k++) { const key = m.idx[t + k] + "_" + m.idx[t + (k + 1) % 3]; E.set(key, (E.get(key) || 0) + 1); }
  let bad = 0; for (const [k, c] of E) { const [a, b] = k.split("_"); if (c !== 1 || E.get(b + "_" + a) !== 1) bad++; } return bad === 0; };

check("shapes: flat, curved, cylinder", L.SHAPES.map((s) => s[0]).join() === "flat,curved,cylinder");
const c = L.clean({ width: 5000, tmin: 0.1, tmax: 99, arc: 400, shape: "x", detail: 0, relief: "front", invert: "true" });
check("clean clamps: width 10 - 600, thinnest ≥ 0.3, thickest ≤ 10, arc 30 - 180, an unknown shape = flat, detail ≥ 0.1", c.width === 600 && c.tmin === 0.3 && c.tmax === 10 && c.arc === 180 && c.shape === "flat" && c.detail === 0.1 && c.relief === "front" && c.invert === true, c);
check("check: the thickest must be 0.3 mm more than the thinnest", /0\.3 mm more/.test(L.check({ tmin: 2, tmax: 2.1 })) && L.check({}) === "");
const G = L.gridOf(g, w, h, { width: 40, border: 2, frame: 3.5, detail: 0.5 }, 1e6);
const at = (u, v) => G.T[Math.round(v / G.dy) * G.nx + Math.round(u / G.dx)];
check("the grid: the picture + a 2 mm border all round (44 × 34 mm), a point every 0.5 mm", Math.abs(G.TW - 44) < 1e-9 && Math.abs(G.TH - 34) < 1e-9 && G.nx === 89 && G.ny === 69, [G.TW, G.TH, G.nx, G.ny]);
check("dark = thick, white = thin: the picture's black edge 3 mm, its white edge 0.8 mm; the border at its frame thickness", Math.abs(at(2.5, 17) - 3) < 0.15 && Math.abs(at(41.5, 17) - 0.8) < 0.15 && at(0.5, 17) === 3.5 && at(20, 0.5) === 3.5, [at(2.5, 17), at(41.5, 17), at(0.5, 17)]);
const Gi = L.gridOf(g, w, h, { width: 40, border: 0, invert: true, detail: 0.5 }, 1e6);
check("invert: black thin, white thick", Gi.T[Math.round(Gi.ny / 2) * Gi.nx + 1] < 1 && Gi.T[Math.round(Gi.ny / 2) * Gi.nx + Gi.nx - 2] > 2.8);
check("the detail grows when the points would pass the cap", L.gridOf(g, w, h, { width: 300, detail: 0.1 }, 10000).nx * L.gridOf(g, w, h, { width: 300, detail: 0.1 }, 10000).ny < 10600);
for (const shape of ["flat", "curved", "cylinder"]) for (const relief of ["back", "front"]) {
  const m = L.build(g, w, h, { shape, relief, width: 60, border: 2, detail: 1 }, 1e6);
  check(`${shape} / relief ${relief}: one closed solid (every edge shared once each way), normals outward (volume > 0)`, closed(m) && L.volume(m.pos, m.idx) > 0, { tris: m.tris });
}
const mf = L.build(g, w, h, { shape: "flat", width: 60, border: 2, detail: 1 }, 1e6);
check("flat: 64 × 49 mm standing (the picture 60 × 45 + the border), as deep as the thickest part (the 3.5 mm frame), on the bed", Math.abs(mf.size.w - 64) < 0.01 && Math.abs(mf.size.h - 49) < 0.01 && Math.abs(mf.size.d - 3.5) < 0.01, mf.size);
const vol = L.volume(mf.pos, mf.idx), est = 60 * 45 * (0.8 + 3) / 2 + (64 * 49 - 60 * 45) * 3.5;
check("flat: its volume is the picture's thicknesses + the frame (within 3 %)", Math.abs(vol - est) / est < 0.03, [vol, est]);
const mc = L.build(g, w, h, { shape: "cylinder", width: 100, detail: 1 }, 1e6);
check("cylinder: the picture round a circle - 100 mm wide = Ø 31.8 mm outside, no border at the seam, no side walls", Math.abs(mc.size.w - 100 / Math.PI) < 0.3 && closed(mc), mc.size);
const mcu = L.build(g, w, h, { shape: "curved", arc: 180, width: 100, border: 0, detail: 1 }, 1e6);
check("curved 180°: half a circle round the viewer (as wide as its diameter, half as deep)", Math.abs(mcu.size.w - 2 * 100 / Math.PI) < 4 && mcu.size.d > 100 / Math.PI * 0.9, mcu.size);
// STL + OBJ
const bin = L.stl(mf, "test"), dv = new DataView(bin.buffer);
check("binary STL: 84 + 50 bytes per triangle, the count in the header, 'bitGen Studio lithophane' at the start", bin.length === 84 + 50 * mf.tris && dv.getUint32(80, true) === mf.tris && Buffer.from(bin.slice(0, 24)).toString() === "bitGen Studio lithophane");
const nz = [dv.getFloat32(84, true), dv.getFloat32(88, true), dv.getFloat32(92, true)];
check("…each triangle with its unit normal", Math.abs(Math.hypot(...nz) - 1) < 1e-5, nz);
const o = L.obj(L.build(g, w, h, { width: 60, detail: 2 }, 1e6)), vs = o.split("\n").filter((l) => l.startsWith("v ")), fs2 = o.split("\n").filter((l) => l.startsWith("f "));
const ys = vs.map((l) => +l.split(" ")[2]);
check(".obj for the model: metres, Y up (its height on Y - 0 to ~0.05 m), triangles", vs.length > 100 && fs2.length > 100 && Math.min(...ys) >= -1e-9 && Math.max(...ys) < 0.06 && Math.max(...ys) > 0.04, [Math.min(...ys), Math.max(...ys)]);
const lit = L.backlit(G);
check("lit from behind: the thin (white) side bright, the thick (black) side dark, the frame darkest", lit[(34 * G.nx + 82) * 4] > 200 && lit[(34 * G.nx + 5) * 4] < 70 && lit[(34 * G.nx + 1) * 4] < lit[(34 * G.nx + 5) * 4] + 1);
check("the model copy stays under the importer's 40 000 triangles", L.build(g, w, h, { width: 300, detail: 0.1 }, L.MAX_MODEL).tris < 40000);
// wiring
check("the Sketcher: 💡 on the Shapes strip (ppdock.js), pplitho.js loads after ppboxgen.js", /const LI = root\.PPLitho; if \(LI\) one\(LI\.TOOL, LI\.HINT, "ppprim", \(\) => LI\.open\(\)\);/.test(rd("ext/pushpulldock/ppdock.js"))
  && (() => { const s = JSON.parse(rd("ext/pushpulldock/ext.json")).scripts; return s.indexOf("pplitho.js") === s.indexOf("ppboxgen.js") + 1; })());
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
