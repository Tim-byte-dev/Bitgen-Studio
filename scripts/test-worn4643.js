#!/usr/bin/env node
/* 3.464.3 - Tim (19 Dec): "the prompt is still wrong, it is saying something different from the description in the picture in wardrobe".
 * A character in its red dress, the dress's wardrobe picture described ("a long red satin slip dress with thin straps"): its model is told
 * YOU ARE WEARING that, word for word; when it still writes its own ("a short blue dress"), the prompt says the picture's description -
 * photo and video, prompt and frame. lib/characterLook.js wornText / onlyWardrobe, lib/characterSelfie.js wornOf. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const PN = require(path.join(ROOT, "lib", "picNumbers.js"));   // 3.464.3: the words compared without the picture numbers
const NAME = "Worn4643 Ava " + process.pid, LOOKS = "a long red satin slip dress with thin straps and a low back";
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  try {
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nRed dress | long satin\nJeans | blue, ripped knees\n");
    const tmp = path.join(os.tmpdir(), "worn4643.png"); fs.writeFileSync(tmp, PNG);
    const pic = CP.add(dir, "wardrobe.info", "Red dress", tmp, "dress.png", Date.now()); CP.setLooks(dir, pic.id, LOOKS);
    const st = L.load(dir, Date.now()); st.outfit = { text: "Red dress - long satin", id: "", since: Date.now(), why: "test" }; L.save(dir, st);
    let seen = null;
    const shot = (kind, text) => S.prompt(core, { name: NAME, kind, turns: [], complete: async (y) => { seen = y; return { ok: true, text }; } });
    const r = await shot("image", "NOW: getting ready to go out\nSAY: How do I look?\nPROMPT: a selfie of a woman in a short blue dress with white polka dots, smiling in the hallway");
    const ask = seen.messages[seen.messages.length - 1].content;
    check("its model is told what it wears, word for word - the line + the picture's description", ask.includes(`YOU ARE WEARING (from your wardrobe): the red dress (${LOOKS})`) /* 3.469.0: + " (WEARING: red-dress)" */, ask.slice(-600));
    check("it still wrote its own (a short blue polka-dot dress): the prompt says the picture's description, never the blue one",
      PN.strip(r.prompt).includes(`wearing the red dress (${LOOKS})`) && /red dress in image \u27e6\d\u27e7/ /* 3.468.0: "in image n" */.test(r.prompt) && !/blue|polka/i.test(r.prompt), r.prompt);
    check("…once only (the look line says the same words - not a second dress)", (r.prompt.match(/red dress/g) || []).length <= 2 && !/wearing red dress - long satin/.test(r.prompt), r.prompt);
    const v = await shot("video", "NOW: dancing\nSAY: Watch this!\nPROMPT: a woman in a white tracksuit dancing in the lounge\nFRAME: a woman in a white tracksuit in the lounge");
    check("a video too - its prompt and its first frame (a made-up white tracksuit)", v.prompt.includes(`wearing the red dress (${LOOKS})`) && !/tracksuit/i.test(v.prompt) && (!v.frame || (PN.strip(v.frame).includes(`red dress (${LOOKS})`) && !/tracksuit/i.test(v.frame))), { prompt: v.prompt, frame: v.frame });
    check("naming another line of its wardrobe still changes into it (jeans) - its own wardrobe, its words", PN.strip((await shot("image", "NOW: changed\nSAY: Comfy!\nPROMPT: a selfie of a woman in her jeans on the couch")).prompt).includes("wearing the jeans, blue, ripped knees"));
    { const s2 = L.load(dir, Date.now()); s2.outfit = { text: "Red dress - long satin", id: "", since: Date.now(), why: "test" }; L.save(dir, s2); }
    // no picture description: the line as written
    CP.setLooks(dir, pic.id, "");
    const r2 = await shot("image", "NOW: out\nSAY: Hi\nPROMPT: a selfie of a woman in a green hoodie at the park");
    check("no description under the picture: the wardrobe line's own words (red dress, long satin)", /wearing the red dress(?: in image \u27e6\d\u27e7)?, long satin/.test(r2.prompt) && !/hoodie/.test(r2.prompt), r2.prompt);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
