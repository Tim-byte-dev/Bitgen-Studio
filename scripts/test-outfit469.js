#!/usr/bin/env node
/* 3.469.0 - Tim (20 Dec, verbatim): "looks like this is working. now if the character is wearing more than 1 item of clothing,dynamically add the
 * rest of the clothing, example blue jeans and red shirt, will be image3 and image4. and continue with this same idea for location, image5 and
 * asset, image6 and image7 and action image8 , image9 and image10 will be reserverved for user additions - all images are referenced by the id
 * the llm describes".
 *   lib/characterLook.js wornItems / wardrobeTags / byWearTags / wearSet / wearAll - an outfit of several wardrobe things
 *   lib/characterSelfie.js - its LLM says WEARING: <tags> and PICS: <tags>; refsFor = her 2, each piece, the place, 2 things, the action (8 at most)
 *   lib/picNumbers.js - "… wearing the blue jeans in image 3 and the red shirt in image 4 … the kitchen in image 5 … The pose is the one in image 8."
 *   lib/characterPictures.js / characterNotes.js / static/charmind.js / static/index.html - 🎬 Actions with a picture each (role pose) */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
const N = require(path.join(ROOT, "lib", "picNumbers.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const CI = require(path.join(ROOT, "lib", "characterItems.js")), CN = require(path.join(ROOT, "lib", "characterNotes.js"));
const NAME = "Outfit469 Ava " + process.pid;
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
(async () => {
  try {
    // ---- 1. several pieces on (pure + saved)
    const W = [{ label: "Blue jeans", id: "w000001" }, { label: "Red shirt - cotton", id: "w000002" }, { label: "Red dress", id: "w000003" }, { label: "Black dress", id: "w000004" }];
    check("wardrobeTags: one tag per thing (blue-jeans, red-shirt …)", L.wardrobeTags(W).map((x) => x.tag).join() === "blue-jeans,red-shirt,red-dress,black-dress");
    check("byWearTags: its WEARING: tags -> those things, in its order (an unknown tag ignored)", L.byWearTags(["red-shirt", "blue-jeans", "nope"], W).map(L.lab).join("|") === "Red shirt - cotton|Blue jeans");
    const tmpd = fs.mkdtempSync(path.join(os.tmpdir(), "o469-"));
    let st = L.wearAll(tmpd, "put on your blue jeans and red shirt", W, Date.now());
    check("wearAll: \"blue jeans and red shirt\" = both on (the jeans the outfit, the shirt with it)", st && L.wornItems(st).map((x) => x.id).join() === "w000001,w000002", st && st.outfit);
    check("…\"in her red shirt\" afterwards changes nothing (it is on, with the jeans)", L.wearNamed(tmpd, "a photo of her in her red shirt", W, Date.now()) === null && L.wearAll(tmpd, "in her red shirt", W, Date.now()) === null);
    st = L.wearAll(tmpd, "wear the red dress", W, Date.now());
    check("…\"wear the red dress\" = only the dress (the jeans and shirt off)", st && L.wornItems(st).map((x) => x.id).join() === "w000003", st && st.outfit);
    check("describe: the look line says every piece", L.describe(L.wearSet(tmpd, [W[0], W[1]], Date.now()), Date.now()).outfit === "wearing Blue jeans");
    fs.rmSync(tmpd, { recursive: true, force: true });

    // ---- 2. a shot: two pieces, the kitchen, the fridge, the dog, an action - named by the LLM by tag
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her", age: "24" }));
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nBlue jeans | faded\nRed shirt | cotton\nRed dress\n");
    fs.writeFileSync(path.join(dir, "assets.info"), "# my things\nFridge | white\nDog | a beagle\n");
    fs.writeFileSync(path.join(dir, "rooms.info"), "# rooms\nKitchen | bright\n");
    fs.writeFileSync(path.join(dir, "actions.info"), "# what I do\nSitting cross-legged | on the floor\n");
    const items = CI.sync(dir, "wardrobe.info"), tmp = path.join(os.tmpdir(), "o469.png"); fs.writeFileSync(tmp, PNG);
    items.forEach((it, i) => CP.add(dir, "wardrobe.info", it.text, tmp, "w" + i + ".png", Date.now(), it.id));
    const aitems = CI.sync(dir, "assets.info");
    CP.add(dir, "assets.info", "Fridge", tmp, "fridge.png", Date.now(), aitems[0].id); CP.add(dir, "assets.info", "Dog", tmp, "dog.png", Date.now(), aitems[1].id);
    CP.add(dir, "rooms.info", "Kitchen", tmp, "kitchen.png", Date.now()); CP.add(dir, "actions.info", "Sitting cross-legged", tmp, "pose.png", Date.now());
    const tags = CP.tagLines(CP.list(dir));
    check("🎬 an action's picture has a tag like any other thing (sitting-cross-legged) - its LLM can name it", tags.some((x) => /^sitting-cross-legged - /.test(x)), tags);
    let seen = null;
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [{ role: "user", content: "send me a selfie" }], complete: async (y) => { seen = y; return { ok: true, text: "NOW: relaxing\nSAY: Hi!\nWEARING: blue-jeans, red-shirt\nPICS: kitchen, fridge, dog, sitting-cross-legged\nPROMPT: a selfie of a young woman in a green hoodie sitting on the kitchen floor beside the fridge with her dog, smiling" }; } });
    const ask = seen ? seen.messages[seen.messages.length - 1].content : "";
    check("its ask lists the wardrobe by tag and asks for a WEARING: line", /YOUR WARDROBE \(tag - thing\): blue-jeans - Blue jeans - faded; red-shirt - Red shirt - cotton/.test(ask) && /WEARING: <the tags of EVERY piece/.test(ask), ask.slice(-900));
    const roles = (r.refs || []).map((x) => x.role + ":" + (x.why || ""));
    check("the pictures: image 1, 2 her; 3 the jeans; 4 the shirt (by the tags it said); 5 the kitchen; 6, 7 the fridge, the dog; 8 the action",
      r.refs.length === 8 && r.refs[0].role === "person" && r.refs[1].role === "person" && /Blue jeans/.test(r.refs[2].why) && r.refs[2].role === "clothing" && /Red shirt/.test(r.refs[3].why)
      && r.refs[4].role === "environment" && r.refs[5].role === "object" && r.refs[6].role === "object" && r.refs[7].role === "pose", roles);
    const words = N.resolve(r.prompt, { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8 });
    check("the prompt: \"the young woman in image 1 (image 2 is the same woman) wearing the blue jeans in image 3 and the red shirt in image 4 …\" - no green hoodie",
      /the young woman in image 1 \(image 2 is the same woman\) wearing the blue jeans in image 3 \(?[^.]*and the red shirt in image 4/.test(words) && !/hoodie/.test(words), words);
    check("…the kitchen in image 5, the fridge in image 6, the dog in image 7, the pose in image 8", /kitchen in image 5/.test(words) && /fridge in image 6/.test(words) && /dog in image 7/.test(words) && /image 8/.test(words), words);
    check("…your own two pictures after them are image 9 and 10 (the page numbers yours after hers)", N.resolve(N.yours("holding the cup from <Picture 1> and picture 2", 2), { y1: 9, y2: 10 }) === "holding the cup in image 9 and the one in image 10");
    const st2 = L.load(dir, Date.now());
    check("…and both pieces stay on (the next shot keeps them)", L.wornItems(st2).map((x) => x.text).join("|") === "Blue jeans - faded|Red shirt - cotton", st2.outfit);
    // a shot that says nothing about clothes: still both (from what is on)
    const r2 = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Hey\nPROMPT: a selfie of a young woman on the couch" }) });
    check("no WEARING: line - what is on still goes: both pieces, image 3 and 4", r2.refs.filter((x) => x.role === "clothing").length === 2 && /wearing the blue jeans in image 3 \(?[^.]*and the red shirt in image 4/.test(N.resolve(r2.prompt, { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 })), N.resolve(r2.prompt, { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 }));

    // ---- 3. the editor: 🎬 Actions with pictures
    check("🎬 Actions: a notes file with pictures (role pose), its own tab in the character editor, read by its LLM",
      CN.NOTES.some((x) => x.file === "actions.info" && x.tab === "actions") && CP.NOTES.includes("actions.info") && CP.ROLE["actions.info"] === "pose"
      && /actions: "🎬 Actions"/.test(rd("static", "charmind.js")) && /PIC_NOTES = \[[^\]]*"actions\.info"/.test(rd("static", "charmind.js"))
      && /data-chtab="chTabActions"/.test(rd("static", "index.html")) && /id="chTabActions" class="chtab" data-mind="actions"/.test(rd("static", "index.html")) && /"actions\.info", "fantasies\.info"\]/.test(rd("lib", "characterMind.js")));
    check("byRole: 1 place, 2 things, 1 action - in that order", S.byRole([{ role: "object", id: 1 }, { role: "pose", id: 2 }, { role: "environment", id: 3 }, { role: "object", id: 4 }, { role: "object", id: 5 }, { role: "environment", id: 6 }]).map((x) => x.id).join() === "3,1,4,2");
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
