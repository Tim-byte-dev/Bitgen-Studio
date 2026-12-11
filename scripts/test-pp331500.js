#!/usr/bin/env node
/* bitGen Studio 3.315.0: 📐 THE DRAWING AS .pdf AND .dxf (ext/pushpulldock/ppdrawout.js) - FUSION-GAP 9: the sheet's own .svg read back
 * into pieces (prims) and written as an R12 .dxf (mm, y up, a layer per kind with its line type, arrowheads as SOLIDs, ⌀ = %%c) and a
 * one-page A3 vector .pdf (Helvetica, dashes, colours; the section hatched by real 45° lines - hatch, even-odd). Built on the vendored
 * OpenCascade: a 100 × 60 × 20 plate with two ⌀ 10 holes and a ⌀ 20, cut through the ⌀ 20 (SECTION A-A). Checked here by parsing both
 * files (group codes / the xref table); during development also by ezdxf (0 audit errors) and qpdf / pdftotext / pdftoppm.
 * The real run: scripts/test-pp331500-ui.js. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawing.js")), X = require(path.join(ROOT, "ext", "pushpulldock", "ppdrawout.js"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const segLen = (S) => S.reduce((a, [p, q]) => a + Math.hypot(q[0] - p[0], q[1] - p[1]), 0);
(async () => {
  // the hatch alone first: a 10 × 10 square = 100 mm² / 2 mm apart ≈ 50 mm of line; with a 4 × 4 hole in it ≈ 42, none inside the hole
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]], hole = [[3, 3], [7, 3], [7, 7], [3, 7]];
  const h1 = X.hatch([sq]), h2 = X.hatch([sq, hole]), inHole = h2.some(([p, q]) => { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return m[0] > 3 && m[0] < 7 && m[1] > 3 && m[1] < 7; });
  check("hatch: 45° lines 2 mm apart fill a square (≈ area / 2 of line) and leave a hole in it open (even-odd)", Math.abs(segLen(h1) - 50) < 3 && Math.abs(segLen(h2) - 42) < 3 && !inHole && h1.every(([p, q]) => Math.abs(Math.abs(q[0] - p[0]) - Math.abs(q[1] - p[1])) < 1e-6), { l1: segLen(h1), l2: segLen(h2), inHole });
  check("textWidth: Helvetica's widths (\"100\" at 3.5 = 3 × 0.556 × 3.5)", Math.abs(X.textWidth("100", 3.5) - 5.838) < 1e-6 && X.textWidth("⌀ 20", 3.5) > X.textWidth("20", 3.5));

  const VEND = path.join(ROOT, "static", "vendor", "replicad");
  if (!fs.existsSync(path.join(VEND, "replicad_single.wasm"))) { check("static/vendor/replicad/ is there", false); console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(1); }
  const R = require(path.join(VEND, "replicad.umd.js")), init = (await import("file://" + path.join(VEND, "replicad_single.js"))).default;
  R.setOC(await init({ locateFile: () => path.join(VEND, "replicad_single.wasm") }));
  let plate = R.makeBox([-50, -30, 0], [50, 30, 20]);
  [[-30, -15], [30, 15]].forEach(([x, y]) => { plate = plate.cut(R.makeCylinder(5, 60, [x, y, -20])); });
  plate = plate.cut(R.makeCylinder(10, 60, [10, 0, -20]));
  const m0 = plate.mesh({ tolerance: 0.02, angularTolerance: 0.05 }), mesh = { vertices: Array.from(m0.vertices), triangles: Array.from(m0.triangles) };
  const r = D.sheet(mesh, { name: "Plate (A)", section: { n: [0, 1, 0], k: 0 } }), P = X.prims(r.svg), by = {};
  P.items.forEach((i) => { const k = i.t + ":" + i.st.layer; by[k] = (by[k] || 0) + 1; });
  check("prims: the sheet read back - visible + hidden lines, centre marks, dimensions with arrowheads, the cut, the A-A line, texts; the paper left out",
    P.w === 420 && P.h === 297 && by["poly:VISIBLE"] > 0 && by["poly:HIDDEN"] > 0 && by["line:CENTER"] === 6 && by["fill:DIM"] > 0 && by["line:DIM"] > 0 && by["cut:CUT"] === 1 && by["line:CUTLINE"] === 5 && by["fill:CUTLINE"] === 2 && by["text:CUTLINE"] === 2 && by["poly:BORDER"] === 2, by);
  const T = P.items.filter((i) => i.t === "text"), top = T.find((i) => i.s === "TOP"), ord = T.find((i) => i.s === "80" && i.ang === 90), dia = T.find((i) => /⌀ 20/.test(i.s));
  check("prims: texts keep their anchor (TOP centred), their turn (an ordinate value standing up = 90°), size / bold, ⌀ and & decoded",
    top && top.anchor === "middle" && top.st.bold && ord && ord.anchor === "end" && dia && dia.st.layer === "DIM" && T.some((i) => i.s === "Plate (A)" && i.st.size === 5), { top, ord, dia });

  // .dxf: group-code pairs
  const dx = X.dxf(r.svg), L = dx.split("\n"), pairs = []; for (let i = 0; i + 1 < L.length; i += 2) pairs.push([L[i].trim(), L[i + 1]]);
  const ents = []; let sec = null, cur = null;
  pairs.forEach(([c, v]) => { if (c === "2" && cur && cur.type === "SECTION") sec = v; if (c === "0") { cur = { type: v, sec, g: {} }; ents.push(cur); } else if (cur) (cur.g[c] = cur.g[c] || []).push(v); });
  const E = ents.filter((e) => e.sec === "ENTITIES" && !/^(SECTION|ENDSEC|EOF|VERTEX|SEQEND)$/.test(e.type)), lay = (t, l) => E.filter((e) => e.type === t && e.g["8"][0] === l).length;
  const LT = Object.fromEntries(ents.filter((e) => e.type === "LAYER").map((e) => [e.g["2"][0], { lt: e.g["6"][0], col: +e.g["62"][0] }]));
  check(".dxf: R12 (AC1009), millimetres, an even list of group codes ending in EOF", pairs[0][0] === "0" && pairs[0][1] === "SECTION" && /\$ACADVER\n1\nAC1009/.test(dx) && /\$INSUNITS\n70\n4/.test(dx) && L.length % 2 === 1 && pairs[pairs.length - 1][1] === "EOF", pairs.slice(-2));
  check(".dxf: a layer per kind with its line type - HIDDEN dashed, CENTER centre, CUTLINE dash-dot, DIM blue (5); the line types defined",
    LT.HIDDEN && LT.HIDDEN.lt === "DASHED" && LT.CENTER.lt === "CENTER" && LT.CUTLINE.lt === "DASHDOT" && LT.DIM.col === 5 && LT.VISIBLE.lt === "CONTINUOUS" && LT["0"] && ["DASHED", "CENTER", "DASHDOT", "CONTINUOUS"].every((n) => ents.some((e) => e.type === "LTYPE" && e.g["2"][0] === n)), LT);
  check(".dxf: the pieces on their layers - outlines, hidden, 6 centre lines, dimensions + SOLID arrowheads, the cut's 2 outlines + its HATCH lines",
    lay("POLYLINE", "VISIBLE") > 0 && lay("LINE", "HIDDEN") + lay("POLYLINE", "HIDDEN") > 0 && lay("LINE", "CENTER") === 6 && lay("SOLID", "DIM") === by["fill:DIM"] && lay("POLYLINE", "CUT") === 2 && lay("LINE", "HATCH") > 10, { VIS: lay("POLYLINE", "VISIBLE"), CEN: lay("LINE", "CENTER"), CUT: lay("POLYLINE", "CUT"), HATCH: lay("LINE", "HATCH") });
  const tx = E.filter((e) => e.type === "TEXT"), tTop = tx.find((e) => e.g["1"][0] === "TOP"), tDia = tx.find((e) => /%%c 20/.test(e.g["1"][0])), t80 = tx.find((e) => e.g["1"][0] === "80" && e.g["50"]);
  check(".dxf: texts - y flipped (297 − the sheet's y), centred ones justified (72 = 1 + their 11 / 21 point), ⌀ as %%c, standing ones at 90°",
    tTop && Math.abs(+tTop.g["20"][0] - (297 - top.p[1])) < 1e-3 && tTop.g["72"][0] === "1" && +tTop.g["21"][0] === +tTop.g["20"][0] && tDia && t80 && +t80.g["50"][0] === 90 && t80.g["72"][0] === "2", { tTop: tTop && tTop.g, t80: t80 && t80.g });

  // .pdf: the bytes
  const pb = X.pdf(r.svg, { title: "Plate (A)" }), ps = Buffer.from(pb).toString("latin1");
  const xr = +(/startxref\n(\d+)/.exec(ps) || [])[1], xt = ps.slice(xr).split("\n"), n = +xt[1].split(" ")[1];
  const offs = xt.slice(3, 3 + n - 1).map((l) => +l.slice(0, 10)), okOffs = offs.every((o, i) => ps.startsWith((i + 1) + " 0 obj", o));
  const sm = /<< \/Length (\d+) >>\nstream\n/.exec(ps), slen = sm ? ps.indexOf("\nendstream", sm.index) - (sm.index + sm[0].length) : -1;
  check(".pdf: 1.4, its xref table points at every object, startxref at the table, the stream's /Length right", ps.startsWith("%PDF-1.4\n") && ps.startsWith("xref", xr) && okOffs && n === 8 && sm && +sm[1] === slen && /%%EOF\n$/.test(ps), { n, okOffs, len: sm && sm[1], slen });
  check(".pdf: one A3 landscape page (1190.551 × 841.89 pt), Helvetica + Helvetica-Bold (WinAnsi), drawn in millimetres", /\/MediaBox \[0 0 1190\.551 841\.89\]/.test(ps) && /\/BaseFont \/Helvetica \/Encoding \/WinAnsiEncoding/.test(ps) && /\/BaseFont \/Helvetica-Bold/.test(ps) && /^q 2\.835 0 0 -2\.835 0 841\.89 cm/m.test(ps));
  check(".pdf: the drawing's look - hidden lines dashed [2 1.2], centre lines [3 0.8 0.6 0.8], dimensions blue, filled arrowheads, the hatch",
    /\[2 1\.2\] 0 d/.test(ps) && /\[3 0\.8 0\.6 0\.8\] 0 d/.test(ps) && /0\.102 0\.373 0\.706 RG/.test(ps) && / h f\n/.test(ps) && (ps.match(/ l S\n/g) || []).length > 50);
  check(".pdf: the texts - (TOP) set upright, an ordinate value turned (0 -1 -1 0), ⌀ as Ø (\\330), the title in the document info",
    /\/F2 3\.5 Tf 1 0 0 -1 [\d.]+ [\d.]+ Tm \(TOP\) Tj/.test(ps) && /Tf 0 -1 -1 0 [\d.]+ [\d.]+ Tm \(80\) Tj/.test(ps) && /\(\\330 20\) Tj/.test(ps) && /\/Title \(Plate \\\(A\\\)\)/.test(ps));

  // the wiring
  const DR = read("ext/pushpulldock/ppdrawing.js"), SO = read("ext/pushpulldock/ppsolid.js"), DK = read("ext/pushpulldock/ppdock.js"), EJ = JSON.parse(read("ext/pushpulldock/ext.json")).scripts;
  check("the page: 📐 Drawing opens .svg / .pdf / .dxf (PPDrawing.menu), out() writes the chosen one through PPDrawOut; ⤓ Export ▸ .pdf / .dxf drawing",
    /\(e\) => \(root\.PPDrawing\.menu \? root\.PPDrawing\.menu\(e && e\.currentTarget, \[so\]\)/.test(SO) && /data = f === "svg" \? r\.svg : f === "pdf" \? X\.pdf\(r\.svg, \{ title: nm(, bg: pbg)? \}\) : X\.dxf\(r\.svg\)/.test(DR) && /" drawing\." \+ f/.test(DR)
    && /saveWorld\(meshes\(\), nameNow\(\), "pdf"\)/.test(DK) && /saveWorld\(meshes\(\), nameNow\(\), "dxf"\)/.test(DK));
  check("ext.json: ppdrawout.js right after ppjoints.js (ppviewlook stays 3rd from last); nothing in misc/server.js",
    EJ.indexOf("ppdrawout.js") === EJ.indexOf("ppjoints.js") + 1 && EJ.indexOf("ppviewlook.js") === EJ.length - 3 && !/ppdrawout|PPDrawOut/.test(read("misc/server.js")));
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL: threw " + (e.stack || e)); console.log("\nRESULT: " + pass + " passed, " + (fail + 1) + " failed"); process.exit(1); });
