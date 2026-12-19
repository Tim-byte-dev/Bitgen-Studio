#!/usr/bin/env node
/* 3.463.0 - a character's 🤳 at a 🌍 location (lib/envLibrary.js -> lib/characterScene.js -> lib/characterSelfie.js). Tim: "kevins house
 * will have sub locations ... (kevins house - kitchen - fridge doors open)" + "assets only have to be added as refs when they are in the fov".
 * Kevin's home IS the location (profile.home_location): at home in the kitchen his model is told the place, the part and what is there;
 * the kitchen's picture whose words fit rides (a built one with the fridge in it - the fridge not sent again); the dog only when in view;
 * a library location by its name ("we're at Ocean Grill") works too. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "envshot463-")); E.useBase(TMP); E.resetMigrate();
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), D = require(path.join(ROOT, "lib", "characterDay.js"));
const NAME = "EnvShot463 Kev " + process.pid;
(async () => {
  try {
    const house = E.saveLocation({ name: "Kevins house", kind: "house", description: "a weatherboard house in the hills" });
    const kit = house.subs.find((s) => s.name === "Kitchen"), yard = house.subs.find((s) => s.name === "Backyard");
    const fridge = E.saveAsset({ name: "Fridge", cls: "kitchen" }), dog = E.saveAsset({ name: "Dog", cls: "animals", description: "a golden retriever" });
    E.addMedia({ asset: fridge.id }, png, "fridge.png"); E.addMedia({ asset: dog.id }, png, "dog.png");
    E.saveSub(house.id, { id: kit.id, assets: [fridge.id, dog.id] });
    E.addMedia({ loc: house.id, sub: kit.id }, png, "kitchen.png", "empty kitchen");
    E.addMedia({ loc: house.id, sub: kit.id }, png, "built.png", "kitchen with the fridge", { built: true, from: [fridge.id] });
    E.addMedia({ loc: house.id, sub: yard.id }, png, "yard.png", "the backyard, lawn and gum trees");
    const grill = E.saveLocation({ name: "Ocean Grill", kind: "restaurant" }); E.addMedia({ loc: grill.id, sub: grill.subs[1].id }, png, "dining.png", "dining room, a big tank");
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "he/him" }));
    E.setHome(house.id, NAME);
    check("🏠 Home of: the character's profile points at the location", C.readProfile(NAME).home_location === house.id);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    D.fromTalk(dir, { name: NAME }, "where are you?", "I'm in the kitchen making coffee.", Date.now());
    let seen = null;
    const shot = (text) => S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async (y) => { seen = y; return { ok: true, text }; } });
    const r1 = await shot("NOW: making coffee\nSAY: Morning!\nPROMPT: a selfie of a man smiling, morning light");
    const ask = seen.messages[seen.messages.length - 1].content;
    check("his model is told: at home - Kevins house, in the kitchen; the place, its parts and what is in them",
      /WHERE YOU ARE: at home - Kevins house, in the kitchen\./.test(ask) && /THE PLACE - Kevins house: a weatherboard house/.test(ask) && /- Kitchen \(Fridge, Dog\)/.test(ask), ask.slice(-900));
    const envRefs = (r) => (r.refs || []).filter((x) => /\/api\/env\/file/.test(x.url)).map((x) => x.why);
    check("the kitchen's built picture rides (the fridge is in it - not sent again), the place said, no dog (not in view)",
      envRefs(r1).join() === "Kevins house - Kitchen" && (r1.refs || []).some((x) => /file=built\.png/.test(x.url)) && /Kevins house/.test(r1.prompt) && !(r1.refs || []).some((x) => x.why === "Dog"), { refs: r1.refs, prompt: r1.prompt });
    const r2 = await shot("NOW: in the kitchen\nSAY: Say hi, buddy!\nPROMPT: a selfie of a man crouching next to his dog, the dog licking his face");
    check("the dog in view -> its picture rides as well", envRefs(r2).includes("Dog"), { refs: r2.refs });
    const r3 = await shot("NOW: out in the backyard\nSAY: Nice day!\nPROMPT: a selfie of a man on the lawn in the backyard");
    check("the backyard named -> the backyard's picture", (r3.refs || []).some((x) => /file=yard\.png/.test(x.url)), { refs: r3.refs });
    const r4 = await shot("NOW: we're at Ocean Grill for dinner\nSAY: Look at this place!\nPROMPT: a selfie of a man at a table in the dining room");
    check("a library location by its name (Ocean Grill): its dining room's picture", (r4.refs || []).some((x) => /file=dining\.png/.test(x.url)) && r4.place === "Ocean Grill", { refs: r4.refs, place: r4.place });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(NAME); } catch (e) { /* left */ } E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
