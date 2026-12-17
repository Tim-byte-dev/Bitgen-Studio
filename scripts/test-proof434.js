#!/usr/bin/env node
/* bitGen Studio — 3.434.0 unit tests: 🎨 KEVIN'S FIRST JOB - a poster for print, end to end. Tim (17 Dec, verbatim): "lets do search by meaning
 * first, then kevins first job". ext/imageeditdock/pcproof.js (pure: wordsMissing, hexRgb, lum, ratio, minRatio, ptOf, safeMove), the goal's
 * editor_proof / editor_print_pdf (lib/editorAgentTools.js, ext/imageeditdock/pcagent.js), the plan for a print piece (lib/goalAgent.js), Kevin's
 * DESIGN brief (lib/designerKevin.js), the print PDF's link on the goal card (ext/promptdock/ptgoal.js), ext.json. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const P = require(path.join(ROOT, "ext", "imageeditdock", "pcproof.js"));
check("wordsMissing: case, spacing and punctuation forgiven; a missing price found", P.wordsMissing(["Jazz Night", "14 March", "$20", "The Blue Room"], ["JAZZ NIGHT", "Friday 14 March · 8 pm · The  Blue Room"]).join() === "$20");
check("…nothing missing -> []; nothing asked -> []", !P.wordsMissing(["jazz"], ["JAZZ night"]).length && !P.wordsMissing([], ["x"]).length);
check("hexRgb: #rgb, #rrggbb, rgba()", P.hexRgb("#fff").join() === "255,255,255" && P.hexRgb("#e8b04a").join() === "232,176,74" && P.hexRgb("rgba(10, 20, 30, 0.5)").join() === "10,20,30");
check("ratio (WCAG): white on black 21, a mid grey on black about 5", Math.round(P.ratio([255, 255, 255], [0, 0, 0])) === 21 && Math.abs(P.ratio([128, 128, 128], [0, 0, 0]) - 5.3) < 0.2);
check("minRatio: 3 for big type (18 pt+, or 14 pt bold), 4.5 below", P.minRatio(18, false) === 3 && P.minRatio(14, true) === 3 && P.minRatio(12, false) === 4.5);
check("ptOf: px at dpi -> points (31 px at 150 dpi = 14.9 pt)", P.ptOf(31, 150) === 14.9 && P.ptOf(150, 150) === 72);
check("safeMove: a box at the left edge moved in to the margin; one inside not moved; one past the bottom moved up", JSON.stringify(P.safeMove({ x: 10, y: 100, w: 200, h: 50 }, 1754, 2480, 30)) === '{"dx":20,"dy":0}' && JSON.stringify(P.safeMove({ x: 100, y: 100, w: 200, h: 50 }, 1754, 2480, 30)) === '{"dx":0,"dy":0}' && P.safeMove({ x: 100, y: 2460, w: 200, h: 40 }, 1754, 2480, 30).dy === -50);
const T = require(path.join(ROOT, "lib", "editorAgentTools.js")).TOOLS;
check("the goal's tools: editor_proof (words, safe zone, size, contrast, pictures, preflight - fixes what it can) and editor_print_pdf (bleed, crop marks, CMYK; never prints)", T.editor_proof && /FIXES what it can itself/.test(T.editor_proof.about) && T.editor_print_pdf && /does NOT print or send anything/.test(T.editor_print_pdf.about));
const AG = rd("ext", "imageeditdock", "pcagent.js");
check("the page half: editor_proof / editor_print_pdf -> PCProof.proof / printPdf", /if \(x\.do === "editor_proof" \|\| x\.do === "editor_print_pdf"\)/.test(AG) && /PP\.proof\(E, x\.opts \|\| \{\}\) : await PP\.printPdf\(E, x\.opts \|\| \{\}\)/.test(AG));
check("the plan for a print piece: design, proof with Tim's exact words, fix, proof again, print PDF - never print", /When the piece is for PRINT[\s\S]{0,200}1\. editor_design[\s\S]{0,200}2\. editor_proof with words = every exact word[\s\S]{0,300}4\. editor_print_pdf[\s\S]{0,200}never print or send it/.test(rd("lib", "goalAgent.js")));
const K = require(path.join(ROOT, "lib", "designerKevin.js"));
check("Kevin's DESIGN brief for print: the paper size (A3 if not said) + 'for print'; asks for the words first when they are missing", /put the paper size \(A3 if he did not say\) and \\?"for print\\?" in the brief/.test(K.designBlock()) && /ask for them first - in one short question/.test(K.designBlock()));
const G = require(path.join(ROOT, "ext", "promptdock", "ptgoal.js"));
check("the goal card: a print PDF's address becomes a link that opens it", /<a href="\/api\/dtp\/file\/Poster%20-%20print\.pdf" target="_blank" rel="noopener">📄 open the print PDF<\/a>/.test(G.stepHtml({ do: "make the print PDF", status: "done", said: "saved /api/dtp/file/Poster%20-%20print.pdf" }, 0, -1)));
const EJ = JSON.parse(rd("ext", "imageeditdock", "ext.json")), files = JSON.stringify(EJ);
check("ext.json loads pcproof.js after the designer (pcdesign.js, pcboxdesign.js, pcroster.js)", /"pcdesign\.js","pcboxdesign\.js","pcroster\.js","pcproof\.js"/.test(files.replace(/\s+/g, "")));
const DO = rd("ext", "imageeditdock", "pcdtpout.js"), PDFED = rd("ext", "imageeditdock", "pcpdf.js");
check("the print PDF's fonts: an .otf (CFF, \"OTTO\") embedded WHOLE in both exporters - the subsetter writes a broken CFF a print shop's RIP flags; .ttf still subset", /const isCff = \(b\) =>[^\n]*0x4f && u\[1\] === 0x54 && u\[2\] === 0x54 && u\[3\] === 0x4f/.test(DO) && /embedFont\(b, \{ subset: !isCff\(b\) \}\)/.test(DO) && /embedFont\(fb, \{ subset: !\(fb\[0\] === 0x4f/.test(PDFED) && !/embedFont\([^)]*\{ subset: true \}\)/.test(DO + PDFED));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
