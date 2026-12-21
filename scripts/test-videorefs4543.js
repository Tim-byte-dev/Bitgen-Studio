#!/usr/bin/env node
/* 3.454.3 - Tim (18 Dec): "can we check why video files are using refmod(h3) but not the asset reference image, or wardrobe images?" … "is it
 * sending the dataset pictures and the refmod, maybe?" - yes: a reference-model 🎥 (FastH3 Omni) of a character with a RefMod sent 2-3 more
 * pictures of the PERSON (its dataset, its photo / last selfie) beside the mod - which already carries it - and the 🎒 / 👗 pictures were the
 * minority. Tim: "it should only use the images the llm describes in the prompt + refmod" - now (lib/characterSelfie.js refsFor x.mod) no
 * picture of the person, only what its prompt describes (what it wears, its things; or picked by tag); none described = the words + the mod.
 * routes/index.js logs a character shot's reference pictures in its Queue row. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const NAME = "VRefs4543 Riley " + process.pid;
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const styleId = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, "styles", "video", file + ".json"), "utf8")).id;
const said = "NOW: at home in the kitchen opening the fridge, in my red dress\nSAY: Look what's in here!\nFRAME: a woman in a long red satin dress opening a tall silver fridge in her kitchen\nPROMPT: a woman in a long red satin dress opens a tall silver fridge in her kitchen";
// 3.482.0: H3 reference models now make her dressed picture first - these checks are the direct path, kept as noDress
const ask = (vs, extra) => S.prompt(core, Object.assign({ name: NAME, kind: "video", video_style: vs, noDress: true, turns: [{ role: "user", content: "open the fridge in your kitchen, wear your red dress" }], complete: async () => ({ ok: true, text: said }) }, extra || {}));
const roles = (j) => (j.refs || []).map((r) => r.role + ":" + String(r.why || "").split(" - ")[0].split(",")[0]);
(async () => {
  try {
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", refmod: "vrefs_riley_1" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "assets.info"), "Fridge - a tall silver fridge\n");
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "Red dress - a long red satin dress\n");
    fs.writeFileSync(path.join(dir, "rooms.info"), "Kitchen - white tiles, a window over the sink\n");
    const tmp = path.join(require("os").tmpdir(), "vrefs4543.png"); fs.writeFileSync(tmp, PNG);
    CP.add(dir, "assets.info", "Fridge", tmp, "fridge.png", Date.now()); CP.add(dir, "wardrobe.info", "Red dress", tmp, "dress.png", Date.now()); CP.add(dir, "rooms.info", "Kitchen", tmp, "kitchen.png", Date.now());
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a.png", "b.png", "made_1.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const FAST = styleId("FastH3 Omni"), REF = styleId("H3_Video_Ref");
    let j = await ask(FAST);
    const r1 = roles(j);
    // 3.480.0 (Tim: "it says ref2v needs at least 1 picture, but it should already have the reference pictures"): her FACE picture first now
    check("🎥 on FastH3 Omni with her RefMod: her face picture (3.480.0), then only what its prompt describes - her red dress, her fridge, her kitchen",
      j.chain === false && j.refmod === "vrefs_riley_1" && j.refmodOnly === true && /^person:its face/.test(r1[0]) && r1.filter((x) => /^person/.test(x)).length === 1 && /^clothing:what it has on/.test(r1[1]) && r1.some((x) => /^object:Fridge/.test(x)) && r1.some((x) => /^environment:Kitchen/.test(x)) && r1.length === 4, r1);
    j = await ask(REF);
    check("the same on H3_Video_Ref (a reference model too)", j.chain === false && j.refmodOnly === true && roles(j).filter((x) => /^person/.test(x)).length === 1 && roles(j).length === 4, roles(j));
    // its prompt names the fridge only: the dress stays out; 3.461.0 (Tim: "the environment/location is still random"): the place it IS in
    // (its day - the kitchen) is said in the prompt and its picture goes too
    j = await S.prompt(core, { name: NAME, kind: "video", video_style: FAST, noDress: true, turns: [{ role: "user", content: "open the fridge in your kitchen" }], complete: async () => ({ ok: true, text: "NOW: opening the fridge\nSAY: Snacks!\nPROMPT: a woman opens a tall silver fridge and smiles" }) });
    check("3.481.0: its prompt names only the fridge -> her face, the red dress she HAS ON (described or not), the kitchen she is in, the fridge (+ the RefMod)", roles(j).join() === "person:its face,clothing:what it has on,environment:Kitchen,object:Fridge" && /wearing the red dress in image \u27e62\u27e7/.test(j.prompt) && /The location is the kitchen in image \u27e63\u27e7/.test(j.prompt), { roles: roles(j), prompt: j.prompt });
    // the LLM picked the kitchen by its tag (PICS: kitchen) - described by it even when the prompt's words do not name it
    j = await S.prompt(core, { name: NAME, kind: "video", video_style: FAST, noDress: true, turns: [{ role: "user", content: "show me where you cook" }], complete: async () => ({ ok: true, text: "NOW: cooking\nSAY: Dinner soon!\nPICS: kitchen\nPROMPT: a woman stirs a pot at the stove" }) });
    check("a picture its LLM picked by tag (PICS: kitchen): there, after her face and her dress", roles(j).join() === "person:its face,clothing:what it has on,environment:Kitchen", roles(j));
    // nothing described -> no pictures at all
    j = await S.prompt(core, { name: NAME, kind: "video", video_style: FAST, noDress: true, turns: [{ role: "user", content: "send me a video" }], complete: async () => ({ ok: true, text: "NOW: on the couch\nSAY: Hi!\nPROMPT: a woman waves on a couch" }) });
    check("its prompt describes none of her pictures -> her face + the dress she has on (3.481.0) (+ the RefMod); no fridge", roles(j).join() === "person:its face,clothing:what it has on" && j.refmodOnly === true, roles(j));
    // no RefMod: as before (the person pictures carry it)
    C.writeProfile(Object.assign(C.readProfile(NAME), { refmod: "" }));
    j = await ask(FAST);
    check("no RefMod: as before - its person pictures lead (they are what carries its look), no refmodOnly", /^person/.test(roles(j)[0]) && !j.refmodOnly, roles(j));
    C.writeProfile(Object.assign(C.readProfile(NAME), { refmod: "vrefs_riley_1" }));
    // a first-frame style: the photo first (chain) - its picture references unchanged
    j = await ask("");
    check("a first-frame style (the photo first, then fl2va): unchanged - the photo takes the pictures", j.chain === true && Array.isArray(j.frameRefs) && j.frameRefs.some((r) => r.role === "clothing"), { chain: j.chain, fr: (j.frameRefs || []).map((r) => r.role) });
    // another character with her RefMod but no pictures of things or clothes: as before
    const N2 = NAME + " B"; try { C.writeProfile(Object.assign(C.blank(N2), { name: N2, type: "person", llm_file: "x.gguf", refmod: "vrefs_b_1" }));
      const d2 = C.datasetDir(N2); fs.mkdirSync(d2, { recursive: true }); for (const f of ["a.png", "b.png"]) fs.writeFileSync(path.join(d2, f), PNG);
      j = await S.prompt(core, { name: N2, kind: "video", video_style: FAST, noDress: true, turns: [{ role: "user", content: "send me a video" }], complete: async () => ({ ok: true, text: "NOW: on the couch\nSAY: Hi!\nPROMPT: a woman waves on a couch" }) });
      check("another character with a RefMod and no pictures of things / clothes: its face picture alone (+ its RefMod)", roles(j).length === 1 && /^person/.test(roles(j)[0]) && j.refmodOnly === true, roles(j));
    } finally { try { C.remove(N2); } catch (e) { /* fine */ } }
    const ix = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("the Queue row's log lists a character shot's reference pictures", /\[character\] \$\{referenceNames\.length\} reference picture\(s\): \$\{referenceNames\.join\(", "\)\}/.test(ix));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
