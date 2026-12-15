#!/usr/bin/env node
/* bitGen Studio — 3.404.0 unit tests: 🧩 THE MODEL MANAGER, COMPLETE. Tim (16 Dec, verbatim): "in the model manager docker, if user clicks
 * overide then select that model as the overide model and check use model or use lora in basic settings, allow user to select multiple
 * loras in model manager, sync the model checkpoint selected and loras with basic settings - if user selects a different checkpoint uncheck
 * all the checkpoints and check the selected one. allow up to 4 loras to be selected as well".
 * static/modelmgr.js pickSel / cardFor / selFromBasic (pure) + the page's wiring (source), static/ovruse.js set(). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const MM = require(path.join(ROOT, "static", "modelmgr.js"));
const OU = require(path.join(ROOT, "static", "ovruse.js"));
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

const M1 = { key: "m:pony", kind: "model", name: "ponyDiffusionV6XL.safetensors" }, M2 = { key: "m:jug", kind: "model", name: "SDXL/juggernautXL_v9.safetensors" };
const L = [1, 2, 3, 4, 5].map((i) => ({ key: "l:" + i, kind: "lora", name: "loras_" + i + ".safetensors" }));
check("MAX_LORAS is 4", MM.MAX_LORAS === 4);
let r = MM.pickSel({ model: null, loras: [] }, M1);
check("pickSel: a model ticked = THE model", r.sel.model === "m:pony" && !r.refused, r);
r = MM.pickSel(r.sel, M2);
check("…another model ticked: the first is unticked, the new one is the model (one at a time)", r.sel.model === "m:jug", r);
check("…the same model again: none", MM.pickSel(r.sel, M2).sel.model === null);
let s = { model: "m:jug", loras: [] };
for (const l of L.slice(0, 4)) s = MM.pickSel(s, l).sel;
check("LoRAs: several at once - 4 ticked, each with weight 1, the model kept", s.loras.length === 4 && s.loras.every((l) => l.weight === 1) && s.loras[2].path === "loras_3.safetensors" && s.model === "m:jug", s);
r = MM.pickSel(s, L[4]);
check("…a 5th is refused with a word - the 4 kept", r.refused === "Up to 4 LoRAs - untick one first" && r.sel.loras.length === 4 && !r.sel.loras.some((l) => l.key === "l:5"), r);
r = MM.pickSel(s, L[1]);
check("…a ticked one unticked; then the 5th fits", r.sel.loras.length === 3 && !r.sel.loras.some((l) => l.key === "l:2") && MM.pickSel(r.sel, L[4]).sel.loras.length === 4);
check("pickSel never changes what it was given", s.loras.length === 4 && s.model === "m:jug");
check("cardFor: the same path, the same file name in another folder (Windows slashes too), none", MM.cardFor([M1, M2], "SDXL\\juggernautXL_v9.safetensors") === M2
  && MM.cardFor([M1, M2], "other/ponyDiffusionV6XL.safetensors") === M1 && MM.cardFor([M1, M2], "nope.safetensors") === null && MM.cardFor([M1], "") === null);
const b = MM.selFromBasic([M1, M2], L, "SDXL/juggernautXL_v9.safetensors", [{ path: "loras_1.safetensors", weight: 0.6 }, { path: "x/loras_2.safetensors", weight: 1, on: false }, { path: "unknown.safetensors", weight: 1 },
  { path: "loras_3.safetensors", weight: 0.8 }, { path: "loras_4.safetensors" }, { path: "loras_5.safetensors", weight: 1 }, { path: "loras_6.safetensors", weight: 1 }]);
check("selFromBasic: Basic Settings' checkpoint is the model; its ON temporary LoRAs with cards are the LoRAs (weights kept, at most 4); an OFF one and one with no card are not",
  b.model === "m:jug" && b.loras.map((l) => l.key).join() === "l:1,l:3,l:4,l:5" && b.loras[0].weight === 0.6 && b.loras[2].weight === 1 && b.unknown.join() === "unknown.safetensors,loras_6.safetensors", b);
check("…no checkpoint in Basic Settings: no model", MM.selFromBasic([M1], L, "", []).model === null);
check("ovruse: the four spots (Use model / Use temporary LoRAs, pictures + video)", OU.SPOTS.map((x) => x[0]).join() === "image_model,image_loras,video_model,video_loras");

const MJ = rd("static", "modelmgr.js"), OJ = rd("static", "ovruse.js");
check("cards: a ☑ box on every local card (not Civitai's), ticked when picked; its label's own click is ignored (no double pick)",
  /var tick = away \|\| S\.tab === "civitai" \? "" : '<label class="mmck"/.test(MJ) && /\+ tick\n/.test(MJ) && /e\.target\.classList\.contains\("mmck"\)\) return;/.test(MJ));
check("pick(): pickSel - a refusal is said (bad) and repainted (the box unticks)", /var r = pickSel\(S\.sel, c\);/.test(MJ) && /if \(r\.refused\) \{ say\(r\.refused, "bad"\); paint\(\); return; \}/.test(MJ));
check("☑ Override: a video model becomes Basic Settings' video Model; ☑ Use model / ☑ Use temporary LoRAs ticked (H3OvrUse.set) and put back on untick",
  /vm\.value = m\.name; vm\.dispatchEvent\(new Event\("change"/.test(MJ) && /useFlags\(kind\);/.test(MJ) && /U\.set\(mk, true\)/.test(MJ) && /U\.set\(lk, true\)/.test(MJ)
  && /Object\.keys\(S\.prevUse\)\.forEach\(function \(k\) \{ root\.H3OvrUse\.set\(k, S\.prevUse\[k\]\); \}\)/.test(MJ));
check("…nothing picked yet: Basic Settings' pick is adopted first", /if \(on && !S\.sel\.model && !S\.sel\.loras\.length\) syncFromBasic\("image"\);/.test(MJ));
check("sync: Basic Settings' checkpoint / video Model / temporary LoRA edits (change + input, capture) follow into the pick while Override is on - never our own writes (quietTill)",
  /document\.addEventListener\("change", onBasicEdit, true\); document\.addEventListener\("input", onBasicEdit, true\);/.test(MJ) && /if \(!S\.override \|\| Date\.now\(\) < \(S\.quietTill \|\| 0\)\) return;/.test(MJ)
  && /t\.closest\("#imgCkptCombo"\)/.test(MJ) && /t\.closest\("#tlvRows"\)/.test(MJ) && /S\.quietTill = Date\.now\(\) \+ 900;/.test(MJ));
check("ticking box after box: the description card waits 150 ms on a card and never opens over its ☑ box", /if \(c && e\.target\.closest\("\.mmck"\)\) \{ if \(S\.hoverEl !== c\) hideSoon\(\); return; \}/.test(MJ) && /c\.matches\(":hover"\)\) \{ S\.hoverEl = c; showHover\(c\); \} \}, 150\)/.test(MJ));
check("a saved pick with more than 4 LoRAs is cut to 4", /saved\.sel\.loras\.slice\(0, MAX_LORAS\)/.test(MJ));
check("ovruse set(key, on): one of the four only, shown + saved", /set: function \(key, on\) \{ if \(!SPOTS\.some\(function \(s\) \{ return s\[0\] === key; \}\)\) return false; U\[key\] = !!on; paint\(\); save\(\); return true; \}/.test(OJ));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
