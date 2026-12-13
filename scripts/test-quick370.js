#!/usr/bin/env node
/* bitGen Studio 3.370.0: the quick prompt's ✏ Edit follows the prompt docker's own style. Tim: "The prompt from the prompt docker
 * works and returns an expected result, the quick prompt returns nonsense". quickchat.js styles(keep) kept the quick prompt's OLD
 * pick whenever the prompt docker's list refilled (editOptions(…, keep && was ? was : src.value)) and generate() then pushed that
 * pick onto the prompt docker (qpStyle2.onchange) - so an Edit from the quick prompt ran a different model. Pure + source checks. */
"use strict";
const fs = require("fs"), path = require("path");
const Q = require(path.join(__dirname, "..", "static", "quickchat.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got))); } };
const opts = [{ value: "krea", text: "Krea 2" }, { value: "q21e", text: "Qwen Image 2.1 edit" }, { value: "fk", text: "Flux Kontext" }, { value: "q21", text: "Qwen Image 2.1" }];
const ids = ["q21e", "fk"];
check("the prompt docker's edit style wins over the quick prompt's old pick", Q.editOptions(opts, ids, "fk", "q21e").pick === "fk", Q.editOptions(opts, ids, "fk", "q21e"));
check("the quick prompt's pick is used when the prompt docker's style cannot edit", Q.editOptions(opts, ids, "krea", "fk").pick === "fk", Q.editOptions(opts, ids, "krea", "fk"));
check("neither can edit: Qwen Image 2.1 edit by name", Q.editOptions(opts, ids, "krea", "q21").pick === "q21e", Q.editOptions(opts, ids, "krea", "q21"));
check("an empty old pick is ignored", Q.editOptions(opts, ids, "krea", "").pick === "q21e");
check("only edit styles are listed", Q.editOptions(opts, ids, "fk").list.map((o) => o.value).join() === "q21e,fk");
const src = fs.readFileSync(path.join(__dirname, "..", "static", "quickchat.js"), "utf8");
check("styles() asks with the prompt docker's value first", /editOptions\([^;]*,\s*ids,\s*src\.value,\s*keep \? was : null\)/.test(src));
check("the old 'keep && was ? was : src.value' is gone", !/keep && was \? was : src\.value/.test(src));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
