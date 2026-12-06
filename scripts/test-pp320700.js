#!/usr/bin/env node
/* bitGen Studio 3.207.0 - 📐 A DRAWING OF A SOLID (claude/PROPOSAL-FORMA-IDEAS.md 5; forma's idea only): ext/pushpulldock/ppdrawing.js
 * pure, on a solid OpenCascade builds in Node - a 100 × 80 × 50 mm block with a ⌀ 40 hole through it (up) and four ⌀ 10 holes:
 * third-angle views + iso on an A3 sheet, scale 1:1; the TOP view shows the circles ("⌀ 40", "4× ⌀ 10"); the FRONT / RIGHT views
 * draw the holes' walls DASHED (hidden) and the block's outline solid; the overall sizes 100 / 80 / 50; a cylinder's outline (no
 * edge there) drawn from the triangles; the sheet is well-formed XML (Python's parser); the scale picked; the wiring.
 * (The page: scripts/test-pp320700-ui.js.) */
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..");
const B3 = require(path.join(ROOT, "static", "body3d.js")), DR = require(path.join(ROOT, "ext/pushpulldock/ppdrawing.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

(async () => {
  check("scaleFor: the biggest usual scale that fits (1:1 for 100 × 80 × 50 on ~250 × 190; 1:5 … 1:20 for a 1 m box)", DR.scaleFor(100, 80, 50, 251, 189, 32) === 1 && DR.scaleFor(1000, 1000, 1000, 251, 189, 32) === 0.05 && DR.scaleName(0.2) === "1:5" && DR.scaleName(2) === "2:1", [DR.scaleFor(1000, 1000, 1000, 222, 199, 26)]);
  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); return done(); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") })); globalThis.replicad = R;
  const O = require(path.join(ROOT, "static", "body3docc.js"));
  const rect = (x0, y0, x1, y1) => { const P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return { outer: P.map((a, i) => ({ k: "L", a, b: P[(i + 1) % 4] })), holes: [] }; };
  const circ = (x, y, r) => ({ outer: [{ k: "C", c: [x, y], r }], holes: [] });
  const ex = (id, profiles, dist, mode, z) => ({ op: "extrude", id, profiles, z: z || 0, dist, dist2: 0, dir: "one", mode, taper: 0 });
  const job = { ops: [ex("b", [rect(0, 0, 100, 80)], 50, "new"), ex("h", [circ(50, 40, 20)], 60, "cut", -5), ex("s", [circ(12, 12, 5), circ(88, 12, 5), circ(12, 68, 5), circ(88, 68, 5)], 60, "cut", -5)] };
  const body = O.buildWith(R, job).body, mesh = O.meshOf(body, 0.05, 0.1, null);
  const r = DR.sheet(mesh, { name: "Block <1>", date: "2026-12-06" });
  check("the sheet: scale 1:1, A3 (420 × 297 mm)", r.scale === 1 && /width="420mm" height="297mm" viewBox="0 0 420 297"/.test(r.svg), r.scaleName);
  check("five round edges found as circles (the ⌀ 40 top + bottom, four ⌀ 10 … each rim): r 20 and r 5 exactly", r.circles.length === 10 && r.circles.filter((c) => Math.abs(c.r - 20) < 0.02).length === 2 && r.circles.filter((c) => Math.abs(c.r - 5) < 0.02).length === 8, r.circles.map((c) => +c.r.toFixed(3)));
  const tc = r.views.top.circles.map((g) => g.ps.length + "×" + Math.round(2 * g.r)).sort();
  check("TOP view: ⌀ 40 once and 4× ⌀ 10 (each hole's two rims seen as one); none in the front / right views (seen edge-on)", tc.join() === "1×40,4×10" && !r.views.front.circles.length && !r.views.right.circles.length && /4× ⌀ 10/.test(r.svg) && />⌀ 40</.test(r.svg), tc);
  const bx = (v) => [v.box.x1 - v.box.x0, v.box.y1 - v.box.y0].map((x) => Math.round(x * 10) / 10).join("x");
  check("overall sizes: front 100 × 50, top 100 × 80, right 80 × 50 - each dimensioned on the sheet", bx(r.views.front) === "100x50" && bx(r.views.top) === "100x80" && bx(r.views.right) === "80x50" && ["100", "80", "50"].every((t) => r.svg.includes(">" + t + "</text>")), [bx(r.views.front), bx(r.views.top), bx(r.views.right)]);
  // hidden lines: in the front view the holes' walls are vertical lines INSIDE the outline, all dashed
  const inside = (v, l) => l.every((q) => q[0] > v.box.x0 + 1 && q[0] < v.box.x1 - 1);
  const fh = r.views.front.hid.filter((l) => inside(r.views.front, l)), fv = r.views.front.vis.filter((l) => inside(r.views.front, l) && l.some((q) => q[1] > r.views.front.box.y0 + 1 && q[1] < r.views.front.box.y1 - 1));
  const xs = [...new Set(fh.map((l) => Math.round(l[0][0])))].sort((a, b) => a - b);
  check("FRONT view: the holes' walls DASHED (hidden) at x 7, 17, 30, 70, 83, 93 - no solid line crosses the block's face", xs.join() === "7,17,30,70,83,93" && fv.length === 0 && /class="hid"/.test(r.svg), { xs, fv: fv.length });
  const vo = r.views.front.vis.flat(), corner = (x, y) => vo.some((q) => Math.abs(q[0] - x) < 1e-6 && Math.abs(q[1] - y) < 1e-6);
  check("FRONT view: the block's outline drawn solid (its four corners)", corner(0, 0) && corner(100, 0) && corner(100, 50) && corner(0, 50));
  const tv = r.views.top.hid.length;
  check("TOP view: nothing hidden (the holes go right through - their bottom rims lie under the top ones)", tv === 0, tv);
  // a cylinder seen from the side: its outline comes from the triangles (no edge of the solid there)
  const cyl = O.meshOf(O.buildWith(R, { ops: [ex("c", [circ(0, 0, 25)], 60, "new")] }).body, 0.05, 0.1, null), rc = DR.sheet(cyl, { name: "Cyl" });
  const fx = rc.views.front.vis.flat().map((q) => q[0]);
  check("a cylinder r 25 × 60 from the FRONT: its two side outlines at x −25 / 25 (drawn though no edge is there) - 50 × 60", Math.abs(Math.min(...fx) + 25) < 0.05 && Math.abs(Math.max(...fx) - 25) < 0.05 && bx(rc.views.front) === "50x60" && rc.views.top.circles.length === 1, { min: Math.min(...fx), max: Math.max(...fx), b: bx(rc.views.front) });
  const tmp = path.join(require("os").tmpdir(), "pp3207.svg"); fs.writeFileSync(tmp, r.svg);
  let xml = ""; try { xml = execFileSync("python3", ["-I", "-c", "import sys,xml.dom.minidom as m;d=m.parse(sys.argv[1]);print(len(d.getElementsByTagName('polyline')),d.getElementsByTagName('title')[0].firstChild.data)", tmp], { encoding: "utf8" }).trim(); } catch (e) { xml = "ERR " + e.message; }
  check("the .svg is well-formed XML (Python's parser), the name escaped (Block <1>)", /^\d+ Block <1>$/.test(xml) && /Block &lt;1&gt;/.test(r.svg), xml);
  check("the title strip: SCALE 1:1, UNITS mm, THIRD-ANGLE PROJECTION, the date; the views named", /SCALE 1:1/.test(r.svg) && /UNITS mm/.test(r.svg) && /THIRD-ANGLE PROJECTION/.test(r.svg) && /2026-12-06/.test(r.svg) && ["FRONT", "TOP", "RIGHT", "ISOMETRIC"].every((t) => r.svg.includes(">" + t)));
  // the wiring
  const EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts;
  check("ppdrawing.js right after ppfacemenu.js; the solid panel's 📐 Drawing; ⤓ Export ▸ .svg drawing", EJ.indexOf("ppdrawing.js") === EJ.indexOf("ppfacemenu.js") + 1 && /root\.PPDrawing\.save\(\[so\]\)/.test(read("ext/pushpulldock/ppsolid.js")) && /PPDrawing\.saveWorld\(meshes\(\), nameNow\(\)\)/.test(read("ext/pushpulldock/ppdock.js")));
  check("nothing in misc/server.js", !/PPDrawing|ppdrawing/.test(read("misc/server.js")));
  done();
})().catch((e) => { check("the run finished", false, String(e.stack || e)); done(); });
function done() { console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0); }
