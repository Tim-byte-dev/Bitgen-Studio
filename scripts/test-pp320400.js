#!/usr/bin/env node
/* bitGen Studio 3.204.0 - ⤓ .3mf export (millimetres, colours - 3D printing; claude/PROPOSAL-FORMA-IDEAS.md 4). ppglb.js
 * threemf + zipStore + crc32 (pure): a two-coloured 1 m cube as the Sketcher hands it (per-colour groups, every triangle its own
 * corners) -> a zip Python's zipfile reads and checks (CRCs), [Content_Types].xml + _rels/.rels + 3D/3dmodel.model; the model
 * XML: unit millimeter, the corners JOINED (8, a closed body: every edge used by exactly 2 triangles), 1000 mm sizes, 2
 * colours in basematerials and the second colour's triangles pointing at it. The menu line by source. */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const O = require(path.join(ROOT, "ext/pushpulldock/ppglb.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 600))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
check("crc32 of \"123456789\" = cbf43926 (the standard check value)", O.crc32(new TextEncoder().encode("123456789")).toString(16) === "cbf43926");
const C = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
const grp = (color, qs) => { const g = { color, pos: [], nrm: [], idx: [] }; qs.forEach(([a, b, c, d]) => [[a, b, c], [a, c, d]].forEach((t) => t.forEach((i) => { g.idx.push(g.pos.length / 3); g.pos.push(...C[i]); g.nrm.push(0, 0, 1); }))); return g; };
const z = O.threemf([grp("#cc3333", quads.slice(0, 5)), grp("#3366cc", quads.slice(5))], "cube & co");
const tmp = path.join(os.tmpdir(), "pp3204-" + process.pid + ".3mf"); fs.writeFileSync(tmp, z);
const py = cp.spawnSync("python3", ["-I", "-c", `
import zipfile, sys, json, xml.etree.ElementTree as ET
z = zipfile.ZipFile(sys.argv[1]); bad = z.testzip(); names = sorted(z.namelist())
m = ET.fromstring(z.read("3D/3dmodel.model")); ns = {"m": "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"}
vs = [[float(v.get(k)) for k in "xyz"] for v in m.iterfind(".//m:vertex", ns)]
ts = [(int(t.get("v1")), int(t.get("v2")), int(t.get("v3")), t.get("p1")) for t in m.iterfind(".//m:triangle", ns)]
edges = {}
for a, b, c, _ in ts:
  for e in ((a, b), (b, c), (c, a)): k = tuple(sorted(e)); edges[k] = edges.get(k, 0) + 1
cols = [b.get("displaycolor") for b in m.iterfind(".//m:base", ns)]
ET.fromstring(z.read("[Content_Types].xml")); ET.fromstring(z.read("_rels/.rels"))
print(json.dumps({"bad": bad, "names": names, "unit": m.get("unit"), "nv": len(vs), "nt": len(ts), "closed": all(n == 2 for n in edges.values()), "max": max(max(v) for v in vs), "cols": cols, "p1": sorted(set(str(t[3]) for t in ts)), "title": [x.text for x in m.iterfind("m:metadata", ns) if x.get("name") == "Title"]}))
`, tmp], { encoding: "utf8" });
fs.unlinkSync(tmp);
let r = null; try { r = JSON.parse(py.stdout); } catch (e) { r = { err: py.stderr }; }
check("a zip Python's zipfile reads with good CRCs: [Content_Types].xml, _rels/.rels, 3D/3dmodel.model (each valid XML)", r && r.bad === null && JSON.stringify(r.names) === '["3D/3dmodel.model","[Content_Types].xml","_rels/.rels"]', r);
check("the model: millimetres, the corners joined (8 vertices, 12 triangles), a CLOSED body (each edge twice), 1000 mm", r && r.unit === "millimeter" && r.nv === 8 && r.nt === 12 && r.closed && r.max === 1000, r);
check("two colours in basematerials; the second colour's 2 triangles point at it (p1 = 1); the title kept (& escaped)", r && r.cols.join() === "#CC3333FF,#3366CCFF" && r.p1.join() === "1,None" && r.title[0] === "cube & co", r);
const DK = read("ext/pushpulldock/ppdock.js"), FR = read("ext/pushpulldock/ppframe.js");
check("⤓ Export ▸ To this computer: .3mf (millimetres, colours); the File menu says .3mf", /\.3mf \(millimetres, colours - 3D printing\)/.test(DK) && /O\(\)\.threemf\(meshes\((true)?\), nameNow\(\)\), "model\/3mf"/.test(DK) && /\.stl · \.3mf/.test(FR));
console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
