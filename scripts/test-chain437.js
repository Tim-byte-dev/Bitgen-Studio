#!/usr/bin/env node
/* bitGen Studio - 3.437.0 🎥 / 📹 = THE PHOTO FIRST, THEN fl2va FROM IT. Tim (17 Dec, verbatim): "when doing a selfie video for the character, do
 * a selfie photo first then do fl2va video using the selfie photo, same with taking a video, take the photo first the do fl2va for the photo
 * just taken". lib/characterSelfie.js (FRAME in the video asks, parse, prompt() -> frame + frameRefs), static/charselfie.js chainVideo,
 * static/index.html (the photo alone + fl2va for that item), static/quickchat.js (the photo and the video both shown). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const S = require(path.join(ROOT, "lib", "characterSelfie.js"));
check("the 🎥 and 📹 asks have a FRAME line (the video's first frame as a still photo) before PROMPT (the video from it); 🤳 / 📷 do not",
  /FRAME: <the video's FIRST FRAME as a still photo[\s\S]*"a selfie of a <age>[\s\S]*\nPROMPT: <the video that starts from that photo/.test(S.ASK.video)
  && /FRAME: <the video's FIRST FRAME as a still photo[\s\S]*"a photo of a <age>[\s\S]*taken by a friend[\s\S]*\nPROMPT: <the video that starts from that photo/.test(S.ASK.film)
  && !/FRAME:/.test(S.ASK.image) && !/FRAME:/.test(S.ASK.photo));
const w = S.parse("NOW: nothing\nSAY: Hi Tim!\n**FRAME:** a selfie of a 29-year-old woman on a jetty at dusk,\nphone at arm's length.\nPROMPT: she waves and says \"hello\".");
check("parse(): FRAME read (bold, over two lines) apart from PROMPT", w.frame === "a selfie of a 29-year-old woman on a jetty at dusk, phone at arm's length." && w.prompt === "she waves and says \"hello\"." && w.say === "Hi Tim!", w);
check("parse(): no FRAME -> empty (the server writes a still of the same shot)", S.parse("SAY: x\nPROMPT: y").frame === "");
(async () => {
  const C = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const NAME = "T437 Ivy Marsh", PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082", "hex");
  try {
    try { C.remove(NAME); } catch (e) { /* none */ }
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", age: 29, notes: "short black hair", llm_file: "stand-in.gguf", images: ["ivy.png"], bitgen: { speaksAs: "Ivy" } }));
    fs.writeFileSync(path.join(C.charDir(NAME), "ivy.png"), PNG);
    const LLM = (t) => async () => ({ ok: true, text: t });
    const v = await S.prompt(core, { name: NAME, kind: "video", shot: "selfie", complete: LLM("NOW: nothing\nSAY: Look!\nFRAME: a selfie of a 29-year-old woman on a jetty at dusk, phone at arm's length\nPROMPT: a 29-year-old woman films a selfie video on a jetty, she waves and says \"hi Tim\"") });
    check("prompt() for 🎥: the frame (the photo first) with her look + 'Always the same', the video prompt, and the picture references for the photo",
      v.ok && /^a selfie of (?:a|the) 29-year-old woman(?: from picture \u27e61\u27e7)? on a jetty at dusk/.test(v.frame) /* 3.464.3: its picture by number */ && /Always the same/.test(v.frame) && /films a selfie video on a jetty/.test(v.prompt) && Array.isArray(v.frameRefs) && v.frameRefs.length >= 1 && v.frameRefs[0].role, v);
    const f = await S.prompt(core, { name: NAME, kind: "video", shot: "photo", complete: LLM("SAY: Rolling!\nPROMPT: a 29-year-old woman is filmed by a friend on a jetty") });
    check("📹 with no FRAME from the LLM: a still of the same shot - Tim's photo of her (a friend's, a few metres away)", /^a photo of (?:a|the) 29-year-old/.test(f.frame) && /taken by a friend/.test(f.frame) && /filmed by a friend/.test(f.prompt), f.frame);
    const i = await S.prompt(core, { name: NAME, kind: "image", complete: LLM("SAY: Hi\nPROMPT: a selfie of a woman") });
    check("🤳 (a picture): no frame, no frameRefs - as before", i.ok && i.frame === undefined && i.frameRefs === undefined);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  const CS = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8"), QC = fs.readFileSync(path.join(ROOT, "static", "quickchat.js"), "utf8");
  check("charselfie: a video holds TWO rows at the click (its photo, then the video), the photo goes with the frame's references, the video with that photo alone as its first frame (fl2va)",
    /const photoRow = H && k === "video" \? H\.add\("image"/.test(CS) && /if \(chain\) return chainVideo\(j, x,/.test(CS) && /first\.role = "first frame"/.test(CS)
    && /root\.H3GenOnce = \{ character: j\.name, ref: first, refs: \[first\], selfie: "video", only: true, mode: "fl2va"/.test(CS) && /root\.generateFrom\("image", j\.frame, \{ queue: true \}\)/.test(CS));
  check("…no photo = no video: its row says why (a failed / cancelled photo, or one that never started)", /onFail: \(why\) => \{ if \(row\) H\.drop\(row, "the photo " \+ \(why \|\| "failed"\) \+ " - no video"\)/.test(CS)
    && /detail: \{ mode: gm, text, job: null, status: "failed" \}/.test(IX));
  check("index.html: that item sends the photo ALONE and as fl2va, then your reference pictures and the dock's mode come back",
    /const onlyOnce = !!\(once && once\.only && onceRefs\.length\), keptRefs = onlyOnce \? refs\.splice\(0\) : null, keptMode = once && once\.mode \? mode : null;\s*if \(once && once\.mode\) mode = once\.mode;/.test(IX)
    && /if \(keptRefs\) refs\.push\(\.\.\.keptRefs\);[\s\S]{0,40}if \(keptMode !== null\) mode = keptMode;/.test(IX));
  check("✨ quick prompt: the photo AND then the video under her words (added, not replaced)", /me\.media = \[\.\.\.new Set\(\(me\.media \|\| \[\]\)\.concat\(names\)\)\]/.test(QC));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
