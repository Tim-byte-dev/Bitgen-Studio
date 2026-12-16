#!/usr/bin/env node
/* bitGen Studio — 3.408.1 unit tests: 🧩 the model manager's ☑ Override picks a prompt docker style that suits the model.
 * Tim (16 Dec, verbatim): "in modelmanager when overide settings is checked and a model is picked, change the style in the prompt docker to a
 * style that suits the model". lib/famFilter.js styleFor (pure), POST /api/famfilter/stylefor, static/modelmgr.js (as written - test-mm408-ui
 * clicks it). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 700))); } };
const FF = require(path.join(ROOT, "lib", "famFilter.js"));
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

const st = (id, name, arch, x) => Object.assign({ id, name, arch, runs_on: "local", workflow: "comfy_workflows/img_t2i.json" }, x || {});
const IMG = [
  st("a", "Anima", "anima"),
  st("i", "Illustrious", "sdxl"), st("p", "Pony", "sdxl"), st("s", "SDXL", "sdxl"), st("s2", "SDXL img2img", "sdxl", { workflow: "comfy_workflows/img_sdxl_i2i.json" }),
  st("rs", "R_SDXL", "sdxl", { runs_on: "remote" }),
  st("ff", "FLUX Fill inpaint", "flux"), st("fk", "FLUX.1 Kontext edit", "flux"), st("rf", "R_FLUX.1 dev", "flux", { runs_on: "remote", model: "flux1-dev.safetensors" }),
  st("rf2", "R_FLUX.1 schnell", "flux", { runs_on: "remote", model: "flux1-schnell.safetensors" }),
  st("ch", "SDXL chain", "sdxl", { chain: true }),
  st("fb", "Fibo 2.0 Dev", "fibo2"), st("fbe", "Fibo 2.0 Edit Turbo", "fibo2"),
];
const VID = [st("h", "FastH3 Omni", "minimax-h3"), st("sw", "mmh3_chr_swap", "minimax-h3", { swap: true }), st("l3", "LTX 2.3", "ltx-2.3"), st("w1", "Wan 2.1", "wan21"), st("w2", "Wan 2.2", "wan22")];
const S = (card, kind, cur, L) => FF.styleFor(L || (kind === "video" ? VID : IMG), card, kind || "image", cur || "");

check("SDXL family -> the style named for it (SDXL), on this computer, not the img2img / RunPod / chain one", S({ family: "sdxl", category: "image", name: "juggernautXL_v9.safetensors" }).id === "s");
check("Pony / Illustrious families -> the style of that name", S({ family: "pony", category: "image", name: "ponyV6.safetensors" }).id === "p" && S({ family: "illustrious", category: "image", name: "x.safetensors" }).id === "i");
check("the current style already fits -> kept (keep: true, nothing changes)", JSON.stringify(S({ family: "sdxl", category: "image", name: "j" }, "image", "p")) === JSON.stringify({ id: "p", name: "Pony", why: "the style already fits", keep: true }));
check("…a current style of the family, type and place is kept even if it is img2img (your own choice); a RunPod style for a local model is not",
  S({ family: "sdxl", category: "image", name: "j" }, "image", "s2").keep === true && S({ family: "sdxl", category: "image", name: "j" }, "image", "rs").id === "s");
check("choosing fresh, a plain style beats an img2img one (it needs a picture to start from)", FF.styleFor([IMG[4], st("x", "XL base", "sdxl")], { family: "sdxl", category: "image", name: "j" }, "image", "").id === "x");
const fl = S({ family: "flux", category: "image", name: "flux1-dev.safetensors" });
check("a local Flux.1 model: only inpaint / edit / RunPod Flux styles here -> none, said (✚ New style) - never an inpaint style for a picture model",
  fl.id === "" && /no Flux\.1 picture style on this computer/.test(fl.why) && /New style/.test(fl.why), fl);
check("a RunPod Flux.1 card -> a RunPod style, the one whose own model is that file", S({ family: "flux", category: "image", name: "flux1-schnell.safetensors", place: "runpod" }).id === "rf2" && S({ family: "flux", category: "image", name: "flux1-dev.safetensors", place: "runpod" }).id === "rf");
check("an edit model -> an edit style of its family (Fibo's family is edit-only: either Fibo style)", ["fb", "fbe"].includes(S({ family: "fibo", category: "image edit", name: "fibo.safetensors" }).id));
check("video: H3 -> FastH3 Omni (never the character-swap style), LTX -> LTX 2.3, Wan -> a Wan style",
  S({ family: "h3", category: "video", name: "h3.gguf" }, "video").id === "h" && S({ family: "ltx", category: "video", name: "l.gguf" }, "video").id === "l3" && ["w1", "w2"].includes(S({ family: "wan", category: "video", name: "w.safetensors" }, "video").id));
check("no family known / no style of that family / an OpenRouter model -> none, with the reason",
  S({ family: "other", category: "image", name: "x" }).id === "" && /not known/.test(S({ family: "", name: "x" }).why) && /no image style for HiDream models/.test(S({ family: "hidream", category: "image", name: "x" }).why)
  && /OpenRouter/.test(S({ family: "flux", category: "image", name: "x", place: "openrouter" }).why));
check("an empty or missing style list -> none", FF.styleFor([], { family: "sdxl", category: "image", name: "j" }, "image", "").id === "" && FF.styleFor(null, { family: "sdxl", category: "image", name: "j" }, "image", "").id === "");

// the route + the page (as written)
const RT = rd("routes", "famFilter.js"), MM = rd("static", "modelmgr.js");
check("POST /api/famfilter/stylefor: the styles of that kind, the card (family, category, name, place), the current style -> styleFor",
  /app\.post\("\/api\/famfilter\/stylefor"/.test(RT) && /FF\.styleFor\(S\.read\(C\.STYLES_DIR, kind\), card, kind, String\(b\.current \|\| ""\)\)/.test(RT));
check("modelmgr: apply() asks for the style FIRST (pickStyle), then Basic Settings (applyBasic); a later answer than the last pick is dropped",
  /pickStyle\(m0, m0 && m0\.category === "video" \? "video" : "image"\)\.then\(function \(ps\) \{ if \(seq === S\.applySeq && S\.override\) applyBasic\(ps\); \}\)/.test(MM) && /S\.applySeq = \(S\.applySeq \|\| 0\) \+ 1;   \/\/ 3\.408\.1/.test(MM));
check("modelmgr: the style set like a pick (its change event - Basic Settings and the family filter follow), the old one kept per kind, put back by ☐, kept across a reload",
  /sel\.value = j\.id; sel\.dispatchEvent\(new Event\("change", \{ bubbles: true \}\)\)/.test(MM) && /if \(!\(kind in S\.prevStyle\)\) S\.prevStyle\[kind\] = sel\.value/.test(MM)
  && /Object\.keys\(S\.prevStyle\)\.forEach/.test(MM) && /prevStyle: S\.prevStyle \|\| null/.test(MM) && /S\.prevStyle = saved\.prevStyle \|\| null/.test(MM));
check("modelmgr: the message says the style it picked, or why none fits", /"Prompt docker style: " \+ ps\.name/.test(MM) && /\(ps && ps\.why \? " \(" \+ ps\.why \+ "\)" : ""\)/.test(MM));
// 3.408.2 (Tim: "sync the temporary lora's in basic settings with modelmanager in overide in modelmanager is set ... if overide is not set
// anywhere then use the styles model and settings") - as written; test-mm4082-ui clicks it
check("3.408.2 ☑ Override: Basic Settings' temporary LoRAs are EXACTLY the pick (no mergeLoras), what it had kept per kind (prevTL) and put back by ☐ (and kept across a reload)",
  /var next = S\.sel\.loras\.map\(function \(l\) \{ return \{ path: l\.path, weight: l\.weight \}; \}\);/.test(MM) && /if \(!\(kind in S\.prevTL\)\) S\.prevTL\[kind\] = tl\(kind, null, true\);/.test(MM)
  && /Object\.keys\(S\.prevTL\)\.forEach\(function \(k\) \{ mount\(k,/.test(MM) && /prevTL: S\.prevTL \|\| null/.test(MM) && /S\.prevTL = saved\.prevTL \|\| null/.test(MM));
check("3.408.2 a LoRA row ＋ / ✕ in Basic Settings syncs the pick (a MutationObserver on #tliRows / #tlvRows - a ✕ is a click, no change event); more than 4 or a LoRA with no card is said",
  /function watchRows\(\)/.test(MM) && /\["tliRows", "tlvRows"\]\.forEach/.test(MM) && /observe\(box, \{ childList: true \}\)/.test(MM) && /holds " \+ MAX_LORAS \+ " LoRAs at most/.test(MM) && /is not one of the model manager's LoRA cards/.test(MM));
check("3.408.2 ☐ Override style in Basic Settings turns the model manager's Override off too (never half an Override), and it stays off",
  /function onOvrStyle\(e\)/.test(MM) && /t\.id !== "ovrStyle" \|\| t\.checked \|\| !S\.override/.test(MM) && /S\.prevOvr = false;/.test(MM) && /document\.addEventListener\("change", onOvrStyle, true\)/.test(MM));
const IX = rd("static", "index.html");
check("3.408.2 Override nowhere = the style's own: imgBasicsBody sends nothing with Override style off; the model manager's pick changes Basic Settings only while its Override is on",
  /if \(!ovrStyleOn\(\)\) return body;/.test(IX) && /function changed\(\) \{ lsSet\(\); if \(S\.override\) apply\(\); \}/.test(MM));
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
