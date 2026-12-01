#!/usr/bin/env node
/* bitGen Studio 3.74.0: Variables and Data Sets (ext/imageeditdock/pcdatasets.js) - the pure parts + the wiring.
 * IMAGE-EDITOR-GAP Round 4 item 15 (Tim: "lets start round 4"). */
"use strict";
const fs = require("fs"), path = require("path");
const P = require("../ext/imageeditdock/pcdatasets.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const F = ["Name", "Job Title", "Photo", "Show Badge"];
const R = ["Ann Lee", "Chef", "C:\\team\\ann.JPG", "yes"];

check("truthy: yes / 1 / x / true / show / ✓ show; no / 0 / false / hide / empty hide; other words show",
  ["yes", "1", "x", "TRUE", "show", "✓", "anything"].every(P.truthy) && !["no", "0", "false", "Hide", "", "  ", "-", "off"].some(P.truthy));
check("columns by name, any case and spacing: fieldIdx / valueOf", P.fieldIdx(F, " job  title ") === 1 && P.valueOf(F, R, "photo") === "C:\\team\\ann.JPG" && P.fieldIdx(F, "nope") === -1 && P.valueOf(F, R, "nope") === null);
check("tokensIn: only the {Column} tokens that name a column, + {#}", JSON.stringify(P.tokensIn("Hi {Name}, {job title} - {nope} #{#}", F)) === JSON.stringify(["Name", "job title", "#"]), P.tokensIn("Hi {Name}, {job title} - {nope} #{#}", F));
check("fillTokens: {Column} filled, {#} = the data set's number, an unknown {token} left alone",
  P.fillTokens("{Name} - {Job Title} (no. {#}) {nope}", F, R, 4) === "Ann Lee - Chef (no. 5) {nope}", P.fillTokens("{Name} - {Job Title} (no. {#}) {nope}", F, R, 4));
const box = { x: 100, y: 50, w: 200, h: 100 };
check("placeRect Fit: a 400 × 400 picture in a 200 × 100 box = 100 × 100, in the middle", JSON.stringify(P.placeRect(400, 400, box, "fit", "c")) === JSON.stringify({ x: 150, y: 50, w: 100, h: 100 }), P.placeRect(400, 400, box, "fit", "c"));
check("placeRect Fill: covers the box (200 × 200, centred, overflowing top and bottom)", JSON.stringify(P.placeRect(400, 400, box, "fill", "c")) === JSON.stringify({ x: 100, y: 0, w: 200, h: 200 }));
check("placeRect As is + bottom right: its own size, against the box's bottom-right corner", JSON.stringify(P.placeRect(40, 30, box, "asis", "br")) === JSON.stringify({ x: 260, y: 120, w: 40, h: 30 }));
check("placeRect Conform: stretched to the box exactly", JSON.stringify(P.placeRect(7, 900, box, "conform", "tl")) === JSON.stringify({ x: 100, y: 50, w: 200, h: 100 }));
check("placeRect Fit + top left / left", JSON.stringify(P.placeRect(400, 400, box, "fit", "tl")) === JSON.stringify({ x: 100, y: 50, w: 100, h: 100 }) && P.placeRect(400, 400, box, "fit", "l").x === 100);
const names = ["ann.jpg", "Bob.PNG", "cara.webp"];
check("findPicture: a Windows / web path by its file name, any case, with or without the extension",
  P.findPicture("C:\\team\\ann.JPG", names) === "ann.jpg" && P.findPicture("https://x.y/pics/bob.png?v=2", names) === "Bob.PNG" && P.findPicture("cara", names) === "cara.webp" && P.findPicture("dan.jpg", names) === null && P.findPicture("", names) === null);
check("fileNameFor: {doc}_{#} padded to the count, {Column} values, unsafe characters made safe",
  P.fileNameFor("{doc}_{#}", F, R, 4, 120, "card.png", "png") === "card_005.png" && P.fileNameFor("{Name} - {Job Title}", F, R, 0, 3, "card", "jpg") === "Ann Lee - Chef.jpg" && P.fileNameFor("{Photo}", F, R, 0, 3, "card", "png") === "C_team_ann.JPG.png",
  [P.fileNameFor("{doc}_{#}", F, R, 4, 120, "card.png", "png"), P.fileNameFor("{Name} - {Job Title}", F, R, 0, 3, "card", "jpg"), P.fileNameFor("{Photo}", F, R, 0, 3, "card", "png")]);
check("fileNameFor: an empty result falls back to the document's name + number; pdf kept", P.fileNameFor("{nope}", F, R, 1, 9, "x.png", "png") === "x_2.png" && /\.pdf$/.test(P.fileNameFor("{doc}", F, R, 0, 1, "x", "pdf")));
const v = P.cleanVars({ visible: " Show Badge ", fit: "bogus", align: "zz", box: [1, 2, 3, 4], clip: false, orig: { visible: false, str: "hi" } });
check("cleanVars: names trimmed, a bad fit / align -> fit / middle, the box kept, clip off kept, orig kept", v.visible === "Show Badge" && v.fit === "fit" && v.align === "c" && v.box.join() === "1,2,3,4" && v.clip === false && v.orig.str === "hi" && v.orig.visible === false && !P.anyVar({}) && P.anyVar(v));
check("cleanVars: a box with no size is dropped", P.cleanVars({ box: [0, 0, 0, 5] }).box === null);
const s = P.cleanSets({ fields: ["A", "", "C"], rows: [["1", 2], "bad", ["x", "y", "z", "extra"]], cur: 5 });
check("cleanSets: unnamed columns named, rows padded / cut to the columns, a bad row dropped, cur out of range = -1", s.fields.join() === "A,Column 2,C" && s.rows.length === 2 && s.rows[0].join("|") === "1|2|" && s.rows[1].length === 3 && s.cur === -1, s);
const pr = P.problems({ fields: F, rows: [R, ["Bob", "Cook", "bob.png", "no"], ["Dan", "Boss", "dan.jpg", "1"]] }, [{ name: "Portrait", vars: { picture: "Photo" } }, { name: "Title", vars: { text: "Role" } }], names);
check("problems: a variable whose column is missing; pictures not picked (named)", pr.length === 2 && pr.some((x) => /Title.*no column "Role"/.test(x)) && pr.some((x) => /Portrait.*1 picture not among.*dan\.jpg/.test(x)), pr);

// the wiring
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const ext = JSON.parse(read("ext/imageeditdock/ext.json"));
check("ext.json: pcdatasets.js right after pcscripts.js", ext.scripts.indexOf("pcdatasets.js") === ext.scripts.indexOf("pcscripts.js") + 1);
check("imageedit.js installs it", /PCDataSets\.install\(E\)/.test(read("ext/imageeditdock/imageedit.js")));
check("the data sets go with the document (pcdocs DOC_KEYS) and the .bgi (written and read)", /"dataSets"/.test(read("ext/imageeditdock/pcdocs.js")) && /dataSets: clone\(S\.dataSets/.test(read("ext/imageeditdock/pcbgi.js")) && /S\.dataSets = m\.dataSets/.test(read("ext/imageeditdock/pcbgi.js")));
check("a layer's variables are in its undo snapshot (pcdoc DEEP)", /DEEP\.push\("vars"\)/.test(read("ext/imageeditdock/pcdoc.js")));
const src = read("ext/imageeditdock/pcdatasets.js");
check("the commands: Image ▸ Variables ▸ Define / Data Sets, File ▸ Data Sets as Files, right-click ▸ Variables", ["image.vardefine", "image.datasets", "file.exportdatasets", "layer.variables"].every((id) => src.includes(`C("${id}"`)) && /label: "Variables"/.test(src));
check("the export saves through the existing routes (batch / pdf) - nothing new in server.js", /\/api\/batch\/save/.test(src) && /\/api\/pdf\/save/.test(src) && !/dataset/i.test(read("misc/server.js")));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
