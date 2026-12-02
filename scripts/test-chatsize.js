#!/usr/bin/env node
/* bitGen Studio 3.133.0: Tim - "add a slider to the top toolbar in chat docker to resize text".
 * Pure: the percentage kept in range / on its steps, the rem it makes; the wiring (the bar, ext.json, the labels in em). */
"use strict";
const fs = require("fs"), path = require("path");
const C = require("../ext/chatdock/chatsize.js");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
check("clamp: 70 - 200 %, 5 % steps, rubbish = 100", C.clamp(50) === 70 && C.clamp(260) === 200 && C.clamp(123) === 125 && C.clamp("x") === 100 && C.clamp(null) === 100 && C.clamp(100) === 100);
check("remOf: 100 % = the chat's old 0.8rem, 150 % = 1.2rem, 70 % = 0.56rem", C.remOf(100) === 0.8 && C.remOf(150) === 1.2 && C.remOf(70) === 0.56);
const rd = (...p) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf8");
const dh = rd("ext", "chatdock", "dock.html"), ej = JSON.parse(rd("ext", "chatdock", "ext.json")), ix = rd("static", "index.html");
check("the slider is in the chat's top bar (#chatBar, before the note); chatsize.js loaded by the docker; the speaker labels in em (they follow)",
  dh.indexOf('id="chatTextSize"') > dh.indexOf('id="chatBar"') && dh.indexOf('id="chatTextSize"') < dh.indexOf('id="chatnote"') && /type="range" id="chatTextSize" min="70" max="200" step="5"/.test(dh)
  && JSON.stringify(ej.scripts) === '["chatsize.js"]' && /#chatlog \.cm \.who \{ font-size: \.85em;/.test(ix));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
