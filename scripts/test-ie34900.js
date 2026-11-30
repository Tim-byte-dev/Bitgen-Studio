#!/usr/bin/env node
/* bitGen Studio — 3.49.0: DYNAMIC TEXT - paragraph text whose size fills its box (pctype.js fitSize / fitTo, pcdoc.js
 * paint, pctextplus.js ☐ Dynamic text). IMAGE-EDITOR-GAP Round 1 item 3's leftover. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), X = path.join(ROOT, "ext", "imageeditdock");
const TY = require(path.join(X, "pctype.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 500))); } };
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const t = (str, w, h, more) => Object.assign({ str, size: 20, x: 0, y: 0, align: "left", box: { w, h }, dyn: true }, more || {});
const fits = (tt) => { const L = TY.layout(tt); return !L.overflow && L.lines.every((l) => l.gap || l.w <= tt.box.w + 0.5); };
const s1 = TY.fitSize(t("Hello world", 300, 120)), s2 = TY.fitSize(t("Hello world", 600, 240)), s3 = TY.fitSize(t("Hello world, this is a much longer line of words", 300, 120));
check("fitSize: the text fills the box - it fits at that size and not at a size 4 px bigger", fits(t("Hello world", 300, 120, { size: s1 })) && !fits(t("Hello world", 300, 120, { size: s1 + 4 })), s1);
check("a bigger box = bigger text; more words = smaller text", s2 > s1 * 1.6 && s3 < s1, { s1, s2, s3 });
check("half-pixel steps, between 4 and 1000 px", s1 * 2 === Math.round(s1 * 2) && s1 >= 4 && s1 <= 1000 && TY.fitSize(t("x".repeat(400), 20, 10)) === 4);
check("point text (no box) keeps its size", TY.fitSize({ str: "a", size: 33 }) === 33);
check("leading counts: a bigger leading = smaller text", TY.fitSize(t("one\ntwo\nthree", 300, 150, { leading: 2 })) < TY.fitSize(t("one\ntwo\nthree", 300, 150)));
const doc = read("ext/imageeditdock/pcdoc.js"), tp = read("ext/imageeditdock/pctextplus.js");
check("the layer is fitted as it is drawn (pcdoc paint: t.dyn + t.box -> PCType.fitTo)", /L\.text\.dyn && L\.text\.box && root\.PCType && root\.PCType\.fitTo/.test(doc) && /L\.text\.size = s/.test(doc));
check("Properties: ☐ Dynamic text (fit the box), only for paragraph text", /id="ppTDyn"/.test(tp) && /if \(e\.target\.checked && x\.box\) x\.dyn = true; else delete x\.dyn;/.test(tp));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
