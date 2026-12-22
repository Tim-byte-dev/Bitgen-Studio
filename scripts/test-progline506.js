#!/usr/bin/env node
/* bitGen Studio 3.506.0 - "could we have the progress bar on one line please? same with downloads?" (Tim): static/progline.js on the lines
 * bitGen really prints - his own training lines, the add-ons' "… file 40 %", pip / Hugging Face bars, ComfyUI's steps - and lines that
 * are not progress. And lib/core.js: log_next past 4000 lines (the console stood still there). */
"use strict";
const path = require("path"), P = require(path.join(__dirname, "..", "static", "progline.js"));
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + "\n      got " + JSON.stringify(got).slice(0, 900)); } };
const his = ["[lora] step 72/1000 loss 6.838e-01  riley:   7%|▋         | 72/1000 [01:41<27:40,  1.79s/it, lr: 1.0e-04 loss: 6.838e-01]",
  "[lora] step 80/1000 loss 8.269e-01  riley:   8%|▊         | 80/1000 [01:52<13:02,  1.18it/s, lr: 1.0e-04 loss: 8.269e-01]",
  "[lora] step 100/1000 loss 4.889e-01  riley:  10%|█         | 100/1000 [02:18<16:05,  1.06s/it, lr: 1.0e-04 loss: 4.889e-01]"];
let r = P.fold(["[lora] training riley - 94 pictures, 1000 steps"].concat(his)); check("his training lines: one, the newest", r.length === 2 && r[1] === his[2], r);
r = P.fold(his.slice(0, 2).concat(["Saving at step 250", "Saved to riley_000000250.safetensors", his[2]])); check("other words between stay where they are; the bar goes on below them", r.length === 4 && r[3] === his[2], r);
r = P.fold([10, 20, 100].map((n) => `… model-00001-of-00002.safetensors ${n} %`).concat([0, 50].map((n) => `… model-00002-of-00002.safetensors ${n} %`))); check("downloads: one line a file", r.length === 2 && /00001-of.* 100 %/.test(r[0]) && /00002-of.* 50 %/.test(r[1]), r);
r = P.fold(["a.safetensors:  10%|█   | 1.0G/10.0G [00:10<01:12, 450MB/s]", "b.safetensors:   5%|▌   | 50.0M/1.00G [00:01<00:12, 80.1MB/s]", "a.safetensors:  20%|██  | 2.0G/10.0G [00:20<01:02, 449MB/s]", "b.safetensors:  90%|█████████ | 900M/1.00G [00:09<00:01, 99.2MB/s]"]);
check("two files side by side: a line each, both the newest", r.length === 2 && /20%/.test(r[0]) && /90%/.test(r[1]), r);
r = P.fold(["[comfy] step 1/16", "[comfy] step 2/16", "[comfy] step 16/16", "[worker] download 10% (120/1200 MB)", "[worker] download 20% (240/1200 MB)", "|=====>    | 3/20 - 1.23s/it", "|======>   | 4/20 - 1.20s/it"]);
check("ComfyUI's steps and the engine download fold too", r.filter((l) => /step/.test(l)).join() === "[comfy] step 16/16" && r.filter((l) => /download/.test(l)).length === 1, r);
const plain = ["[bitgen-studio] job a", "[lora] ✓ the config: fine", "file 3 of 5", "file 4 of 5", "Error: 2 errors", "[memory] ComfyUI's models were unloaded", "", ""]; check("lines that are not progress are left alone", P.fold(plain).length === plain.length, P.fold(plain));
const el = { textContent: "" }; P.add(el, ["start", his[0]]); P.add(el, [his[1]]); P.add(el, [his[2]]); P.add(el, ["done"]);
check("a log box, poll by poll: the bar moves in place, the text around it stays", el.textContent === ["start", his[2], "done", ""].join("\n"), el.textContent);
const big = { textContent: Array.from({ length: 50 }, (_x, i) => "line " + i).join("\n") + "\n" }, was = big.textContent; P.add(big, [his[0]]); P.add(big, [his[1]]);
check("…in a long log nothing above is lost", big.textContent === was + his[1] + "\n", big.textContent.slice(-300));
const core = require(path.join(__dirname, "..", "lib", "core.js")), job = { id: "x", params: { mode: "download" }, log: [], status: "running" };
for (let i = 0; i < 4500; i++) core.log(job, "l" + i);
const d = core.jobDict(job, 4400); core.log(job, "new"); const e = core.jobDict(job, d.log_next);
check("past 4000 lines the next poll still gets only the new ones", d.log[0] === "l4400" && d.log_next === 4500 && e.log.join() === "new", [d.log[0], d.log_next, e.log]);
console.log(`\nRESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
