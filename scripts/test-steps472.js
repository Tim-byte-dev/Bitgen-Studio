#!/usr/bin/env node
/* 3.472.0 - Tim (20 Dec): "we could do loops to make more refinements … if assets or location or user added doesn't exist skip the render of
 * the round without images" - agreed "build it your way": clothes -> the place -> her things -> yours, her face in every step after the first.
 * lib/shotSteps.js plan(); lib/characterSelfie.js steps; static/charselfie.js runSteps / renderStep; static/qpwho.js 🪜 switch. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
const SS = require(path.join(ROOT, "lib", "shotSteps.js")), N = require(path.join(ROOT, "lib", "picNumbers.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), CI = require(path.join(ROOT, "lib", "characterItems.js"));
const all = (s) => { const m = {}; s.refs.forEach((x, i) => { m[i + 1] = i + 1; }); for (let i = 1; i <= (s.yours || 0); i++) m["y" + i] = s.refs.length + i; return N.resolve(s.prompt, m); };
const NAME = "Steps472 Ava " + process.pid, PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  try {
    const P = (k, w) => ({ role: k, why: w, url: "/" + w });
    const one = SS.plan({ prompt: "a selfie of a woman", two: [P("person", "a"), P("person", "b")], noun: "woman" });
    check("only her pictures and nothing else: one step (no round without pictures)", one.length === 1 && one[0].key === "clothes");
    const st = SS.plan({ prompt: "a selfie of a woman in the kitchen", two: [P("person", "a"), P("person", "b")], clothes: [P("clothing", "what it has on - Blue jeans")], pose: P("pose", "Sitting"),
      locs: [P("environment", "Kitchen")], objs: [P("object", "Fridge"), P("object", "Dog")], yours: 1, noun: "woman", her: "her" });
    check("the order: clothes -> location -> assets -> yours (the place before the things - a new place replaces the background)", st.map((s) => s.key).join() === "clothes,location,assets,yours");
    check("step 1: her two pictures, the clothes, the pose - the full shot", st[0].refs.map((r) => r.role).join() === "person,person,clothing,pose");
    check("step 2 (3.473.0: face + body): so far (1), her face (2), her body (3), the kitchen (4) - \"Put the woman in image 1 into the kitchen in image 4 … her face exactly as in image 2 and her body exactly as in image 3 - keep both the same\"",
      st[1].refs[0].from === "prev" && st[1].refs[1].role === "face" && st[1].refs[2].role === "body" && st[1].refs[3].role === "environment" && /^Put the woman in image 1 into the kitchen in image 4\. Keep her clothes, pose and expression exactly as in image 1, and her face exactly as in image 2 and her body exactly as in image 3 - keep both the same\./.test(all(st[1])), all(st[1]));
    check("step 3: so far + face + body + the fridge (4) and the dog (5)", st[2].refs.length === 5 && /her fridge in image 4 and her dog in image 5/.test(all(st[2])), all(st[2]));
    check("step 4: so far + face + body, then yours (image 4) - the page adds them (saved at the click)", st[3].refs.length === 3 && st[3].yours === 1 && /what is in image 4/.test(all(st[3])), all(st[3]));
    const many = SS.plan({ prompt: "x", two: [P("person", "a")], locs: Array.from({ length: 12 }, (x, i) => P("environment", "Place " + i)) });
    check("10 pictures at most in a step: 8 places after the picture so far and her face (one picture of her: no body)", many[1].refs.length === 10);
    // a shot
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she", age: "24" }));
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "# w\nBlue jeans\nRed shirt\n"); fs.writeFileSync(path.join(dir, "rooms.info"), "# r\nKitchen | bright\n"); fs.writeFileSync(path.join(dir, "assets.info"), "# a\nFridge\n");
    const tmp = path.join(os.tmpdir(), "s472.png"); fs.writeFileSync(tmp, PNG); const wi = CI.sync(dir, "wardrobe.info"), ai = CI.sync(dir, "assets.info");
    wi.forEach((w, i) => CP.add(dir, "wardrobe.info", w.text, tmp, "w" + i + ".png", Date.now(), w.id)); CP.add(dir, "assets.info", "Fridge", tmp, "f.png", Date.now(), ai[0].id); CP.add(dir, "rooms.info", "Kitchen", tmp, "k.png", Date.now());
    const LLM = async () => ({ ok: true, text: "NOW: x\nSAY: Hi\nWEARING: blue-jeans, red-shirt\nPICS: kitchen, fridge\nPROMPT: a selfie of a young woman in the kitchen beside the fridge" });
    const r = await S.prompt(core, { name: NAME, kind: "image", steps: true, turns: [], complete: LLM });
    check("a 🤳 with 🪜 on: clothes (her 2 + jeans + shirt), location (the kitchen), assets (the fridge)", (r.steps || []).map((s) => s.key + ":" + s.refs.length).join() === "clothes:4,location:4,assets:4", (r.steps || []).map((s) => s.key + ":" + s.refs.length));
    const r0 = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: LLM });
    check("…🪜 off (steps not asked): no steps - one render as before", r0.steps === undefined);
    const cs = rd("static", "charselfie.js");
    check("the page: 🪜 on unless turned off; yours saved at the click; each step waits for the one before; the last one is the shot (album, chat)",
      /steps: stepsOn\(\)/.test(cs) && /function yoursCopies\(\)/.test(cs) && /prev = await renderStep\(j, x, text, list, rows\[i\], i === n - 1, c\.kind\)/.test(cs) && /r\.from === "prev" \? await photoRef\("\/outputs\/" \+ encodeURIComponent\(prev\)/.test(cs));
    check("…a video's photo in steps too, then the video from the last one", /runSteps\(j, x, j\.steps, \{ first: photoRow[\s\S]{0,140}step2\(pic\)/.test(cs));
    check("the character's right-click menu: 🪜 Refine in steps ✓ / ☐", /data-act="steps"/.test(rd("static", "qpwho.js")) && /root\.H3Selfie\.setSteps\(!root\.H3Selfie\.stepsOn\(\)\)/.test(rd("static", "qpwho.js")));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
