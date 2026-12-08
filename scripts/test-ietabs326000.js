#!/usr/bin/env node
/* bitGen Studio 3.260.0 - pcui.js opens the remembered panel tabs AFTER the editor has started (a setTimeout), each in try / catch:
 * the Properties tab remembered as open used to call props() before `let propsFor` existed - a TDZ error that stopped the start. */
"use strict";
const fs = require("fs"), path = require("path");
const UI = fs.readFileSync(path.join(__dirname, "..", "ext", "imageeditdock", "pcui.js"), "utf8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n); } };
const i = UI.indexOf('for (const g of ["color", "props", "layers"])'), pre = UI.slice(Math.max(0, i - 40), i);
check("the remembered tabs open in a setTimeout (after the start), each showTab in try / catch", i > 0 && /win\.setTimeout\(\(\) => \{ $/.test(pre) && /try \{ showTab\(t\); \} catch \(e\)/.test(UI.slice(i, i + 300)));
check("…no synchronous restore left before the Properties panel's `let propsFor`", !/\n    for \(const g of \["color", "props", "layers"\]\)/.test(UI));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
