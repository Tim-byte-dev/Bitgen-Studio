#!/usr/bin/env node
/* 3.471.0 - Tim (20 Dec): "when generating a video, remove the character and clothes from the reference docker after generating the image to
 * use as reference put the new image into the reference docker, use <subject1> is the person <picture1>, the location is in <picture(2)> the
 * pose is in <picture3>, <picture4> will be the users picture + refmod + voice .. for minimax h3 video".
 *   lib/videoStyleKind.js h3Ref · lib/characterSelfie.js refAfter / videoRefs / the video's ⟦k⟧ · lib/characterVoice.js clipOf ·
 *   routes/index.js char_voice · static/charselfie.js refVideo · static/index.html char_voice */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), N = require(path.join(ROOT, "lib", "picNumbers.js"));
const K = require(path.join(ROOT, "lib", "videoStyleKind.js")), CV = require(path.join(ROOT, "lib", "characterVoice.js"));
const NAME = "H3v471 Ava " + process.pid, PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  try {
    check("h3Ref: no style (the dock's own MiniMax H3) = yes", K.h3Ref("") === true);
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she", age: "24" }));
    check("clipOf: no voice clip = null", CV.clipOf(NAME) === null);
    fs.writeFileSync(path.join(C.charDir(NAME), "v.wav"), "RIFF"); C.writeProfile(Object.assign(C.readProfile(NAME), { voices: ["v.wav"] }));
    check("clipOf: its first voice clip (the one its videos use)", (CV.clipOf(NAME) || {}).file === "v.wav" && fs.existsSync(CV.clipOf(NAME).path));
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "rooms.info"), "# r\nKitchen | bright\n"); fs.writeFileSync(path.join(dir, "actions.info"), "# a\nSitting cross-legged\n");
    const tmp = path.join(os.tmpdir(), "h3v471.png"); fs.writeFileSync(tmp, PNG);
    CP.add(dir, "rooms.info", "Kitchen", tmp, "k.png", Date.now()); CP.add(dir, "actions.info", "Sitting cross-legged", tmp, "p.png", Date.now());
    const r = await S.prompt(core, { name: NAME, kind: "video", turns: [], complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Hi Tim!\nPICS: kitchen, sitting-cross-legged\nFRAME: a selfie of a young woman sitting cross-legged on the kitchen floor\nPROMPT: a young woman films a selfie video sitting cross-legged on the kitchen floor, she waves" }) });
    check("a 🎥 on MiniMax H3: the photo first (chain), then the video referenced (refAfter)", r.chain === true && r.refAfter === true, { chain: r.chain, refAfter: r.refAfter });
    check("…its references: the photo (person, subject 1), the kitchen (environment, subject 2), the pose (subject 1)",
      (r.videoRefs || []).map((x) => x.role + ":" + x.subject).join() === "person:1,environment:2,pose:1" && /the location - Kitchen/.test(r.videoRefs[1].desc) && /the pose - Sitting cross-legged/.test(r.videoRefs[2].desc), r.videoRefs);
    const words = N.resolve(r.prompt, { 1: 1, 2: 2, 3: 3 });
    check("…its words name them: the woman in image 1, cross-legged in image 3, the kitchen in image 2", /young woman in image 1/.test(words) && /cross-legged in image 3/.test(words) && /kitchen in image 2/.test(words), words);
    const src = rd("static", "charselfie.js");
    check("the page: the photo as the person, the place and the pose shown in the dock (her pictures and clothes gone), ref2va + charVoice, \"<Picture n>\"",
      /if \(j\.refAfter\) return refVideo\(first, pic\)/.test(src) && /showInDock\(j\.name, vr\)/.test(src) && /mode: "ref2va", charVoice: true/.test(src) && /function asPictures\(t\)/.test(src));
    check("index.html: char_voice sent with a character's job when H3GenNow.charVoice", /H3GenNow\.charVoice\) fd\.append\("char_voice", "1"\)/.test(rd("static", "index.html")));
    const RI = rd("routes", "index.js");
    check("routes/index.js: char_voice + ref2va -> its voice clip after the dock's sounds, named as the voice timbre", /f\.char_voice === "1" && mode === "ref2va" \? require\("\.\.\/lib\/characterVoice"\)\.clipOf/.test(RI) && /if \(charVoice && refAudios\.length < 3\) refAudios\.push\(charVoice\.path\)/.test(RI) && /auNames\.push\(charVoice\.name \+ "_voice"\)/.test(RI));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
