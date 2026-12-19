#!/usr/bin/env node
/* bitGen Studio 3.460.0: Tim's image editor queue ("lets work on the open queue first"):
 *   1 a traced .svg kept in the PROJECT (lib/dtpStore.js save {unique} - never over an earlier one; ext/imageeditdock/pctrace.js posts it,
 *     downloads only when the project will not take it; named after the picture for its Background) + ✒ Trace to SVG on a picture's right-click
 *     (static/tracesvgmenu.js; static/assetgroups.js puts it in the Assets menu)
 *   2 docs/shortcuts.json's image editor rows = the editor's own command labels (Find and Replace, Duplicate Layer, Envelope, Blend, Quick
 *     Compare); "Esc (in the search box)" (the 🔎 is not in the guide PDF's font) - test-guidepdf.py checks the PDF itself
 *   3 a Vanishing Point picture kept LIVE in the .bgi (ext/imageeditdock/pcbgi.js vppics/<id>.png, restored with L._vpVer) - the browser
 *     round trip is test-vp3741-ui */
"use strict";
const fs = require("fs"), path = require("path");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const ROOT = path.join(__dirname, ".."), rd = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const DS = require("../lib/dtpStore"), T = "zzq460 " + process.pid, made = [];
try {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><path d="M0 0h10v10z"/></svg>');
  const a = DS.save(T + " traced.svg", svg, { unique: true }), b = DS.save(T + " traced.svg", svg, { unique: true }), c = DS.save(T + " traced.svg", svg, { unique: true });
  for (const r of [a, b, c]) made.push(path.join(DS.dir(), r.name));
  check("1 a traced .svg into the project's dtp folder - again = a name of its own (2), (3), never over the first", a.name === T + " traced.svg" && b.name === T + " traced (2).svg" && c.name === T + " traced (3).svg" && made.every((f) => fs.existsSync(f)), [a, b, c]);
  const o = DS.save(T + " traced.svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'));
  check("…without unique it still writes over (a print PDF saved again keeps its name - as before)", o.name === T + " traced.svg" && fs.readFileSync(made[0], "utf8").length < svg.length, o);
  const L = require("../lib/documentsList").list().filter((f) => f.name.startsWith(T));
  check("…and Gallery ▸ Documents lists them (an SVG = a vector)", L.length === 3 && L.every((f) => f.folder === "dtp" && f.kind === "vector"), L.map((f) => f.name));
  const TR = rd("ext/imageeditdock/pctrace.js");
  check("…pctrace.js posts the .svg to /api/dtp/save?unique=1 (a download only if the project will not take it); the Background is named after the picture",
    /\/api\/dtp\/save\?unique=1&name=/.test(TR) && /where = "your downloads \(the project did not take it/.test(TR) && /\^\(Background\|SVG: \.\*\)\$/.test(TR) && /E\.trace\.lastSaved = \{ folder: "dtp", name: sj\.name \}/.test(TR));
  global.window = { document: { addEventListener() {} }, innerWidth: 1600, innerHeight: 1000 }; require("../static/tracesvgmenu.js"); const TS = global.window.H3TraceSvg;
  const it = TS.menuItems({ dataset: { lbUrl: "/passets/images/a.png", agname: "a.png", agkind: "images" } }), gal = TS.menuItems({ dataset: { lbUrl: "/outputs/b.jpg", name: "b.jpg" } });
  check("✒ Trace to SVG… for a picture (an Assets picture, a Gallery picture) - never for a video or a sound", it.length === 1 && it[0][0] === "✒ Trace to SVG…" && gal.length === 1
    && TS.menuItems({ dataset: { lbUrl: "/passets/video/c.mp4", agname: "c.mp4", agkind: "video" } }).length === 0 && TS.menuItems({ dataset: { lbUrl: "/outputs/d.wav", name: "d.wav" } }).length === 0);
  check("…in the Assets docker's right-click menu (one picture picked) and loaded by the page", /H3TraceSvg\.menuItems\(el\)/.test(rd("static/assetgroups.js")) && /<script src="\/static\/tracesvgmenu\.js"><\/script>/.test(rd("static/index.html")));
  // 2 the shortcuts
  const sc = JSON.parse(rd("docs/shortcuts.json")), rows = new Map(sc.groups.filter((g) => /^Image editor - /.test(g.title)).flatMap((g) => g.rows.map(([k, v]) => [k, v])));
  check("2 the help's shortcuts carry the editor's own labels: Find and Replace Text…, Duplicate Layer, Envelope ×2, Blend the Picked Shapes, ◧ Quick Compare (before / after)",
    /^Find and Replace Text… - /.test(rows.get("Shift+Ctrl+H")) && /^Duplicate Layer - /.test(rows.get("Ctrl+D")) && /^Envelope: Make with Top Object - /.test(rows.get("Ctrl+Alt+C"))
    && /^Envelope: Make with Mesh… - /.test(rows.get("Ctrl+Alt+M")) && /^Blend the Picked Shapes - /.test(rows.get("Ctrl+Alt+B")) && /^◧ Quick Compare \(before \/ after\) - /.test(rows.get("Alt+Ctrl+Q")), [...rows].filter(([k]) => /Ctrl\+(D|Alt\+[CMB])$|Shift\+Ctrl\+H|Alt\+Ctrl\+Q/.test(k)));
  const keys = (f) => JSON.parse(rd(f)).groups.flatMap((g) => g.rows.map((r) => r[0]));
  check("…\"Esc (in the search box)\" in English and the three translations (no 🔎 the PDF's font drops)", ["docs/shortcuts.json", "docs/i18n/ja/shortcuts.json", "docs/i18n/zh-CN/shortcuts.json", "docs/i18n/zh-TW/shortcuts.json"].every((f) => keys(f).includes("Esc (in the search box)") && !keys(f).some((k) => /🔎/.test(k))));
  // 3 the .bgi
  const BG = rd("ext/imageeditdock/pcbgi.js");
  check("3 a live plane picture's flat pixels go into the .bgi (vppics/<id>.png) and come back live (L._vpVer = L.ver)",
    /set\.type === "pixel" && set\.vp && set\.vpPic && set\.vpPic\.width && set\.ver === set\._vpVer\) r\.vppic = await putPng\(`\$\{dir\}vppics\/\$\{id\}\.png`, set\.vpPic\)/.test(BG)
    && /if \(r\.vppic && files\.get\(r\.vppic\)\) \{ L\.vpPic = await canvasOf\(files, r\.vppic, r\.cw \|\| w, r\.ch \|\| h\); L\._vpVer = L\.ver; \}/.test(BG) && /"hi16", "vppic"\]\) delete set\[k\]/.test(BG));
} catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e)); }
finally { for (const f of made) { try { fs.unlinkSync(f); } catch (e) { /* gone */ } } }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
