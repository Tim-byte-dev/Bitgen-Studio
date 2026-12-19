#!/usr/bin/env node
/* 3.468.0 - Tim (20 Dec, verbatim): "the wardrobe is still not working, so maybe we do this, put the first 2 pics of the character in the
 * reference docker. Then find her clothes in the wardrobe by id and put that in the reference docker. then the prommpt should read girl in
 * image1 wearing clothes in image3".
 *   lib/characterPortrait.js likenesses() - its first two pictures (its own, then YOUR dataset pictures, made_* only when nothing else)
 *   lib/characterSelfie.js refsFor (a picture) - those two, then the wardrobe line it has on BY ITS ID, then its things; never the last selfie
 *   lib/picNumbers.js - "the woman in image ⟦1⟧ (image ⟦2⟧ is the same woman) wearing the red dress in image ⟦3⟧"; yours = ⟦yN⟧ (after hers)
 *   static/charselfie.js - the same resolve; hers numbered first; shown in the dock (H3Refs.putShot); yoursNow skips them
 *   static/index.html - H3Refs.putShot; generateOne sends the character's pictures FIRST, the dock's shown ones out while it is sent */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const N = require(path.join(ROOT, "lib", "picNumbers.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const P = require(path.join(ROOT, "lib", "characterPortrait.js")), CI = require(path.join(ROOT, "lib", "characterItems.js"));
const NAME = "Dock468 Lena " + process.pid;
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const rd = (...a) => fs.readFileSync(path.join(ROOT, ...a), "utf8");
(async () => {
  try {
    // ---- 1. her first two pictures
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her", age: "24" }));
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true });
    for (const f of ["made_001.png", "b02.png", "a01.png", "c03.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    let two = P.likenesses(C.readProfile(NAME), undefined, 2);
    check("likenesses(): YOUR first two dataset pictures, sorted - never its AI shots (made_*) while there are yours", two.map((x) => x.photoName).join() === "a01.png,b02.png" && two.every((x) => x.from === "dataset"), two);
    C.writeProfile(Object.assign(C.readProfile(NAME), { images: ["face.png"] }));
    two = P.likenesses(C.readProfile(NAME), undefined, 2);
    check("…its own picture (✏ the character editor) first, then the dataset's", two.map((x) => x.photoName).join() === "face.png,a01.png" && two[0].from === "photo", two);

    // ---- 2. the clothes by id: two red dresses, the second on
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nRed dress | short cotton\nRed dress | long satin\n");
    const items = CI.sync(dir, "wardrobe.info");
    const tmp = path.join(os.tmpdir(), "dock468.png"); fs.writeFileSync(tmp, PNG);
    CP.add(dir, "wardrobe.info", "Red dress", tmp, "short.png", Date.now(), items[0].id);
    CP.add(dir, "wardrobe.info", "Red dress", tmp, "long.png", Date.now(), items[1].id);
    const pics = CP.list(dir), longPic = pics.find((x) => x.iid === items[1].id);
    const st = L.load(dir, Date.now()); st.outfit = { text: "Red dress - long satin", id: items[1].id, since: Date.now(), why: "test" };
    st.selfie = { file: "last_selfie.png", at: Date.now() - 60000, outfit: "Red dress - long satin", shot: "selfie" }; L.save(dir, st);
    fs.writeFileSync(path.join(dir, "last_selfie.png"), PNG);
    const lk = P.likeness(C.readProfile(NAME));
    const refs = S.refsFor(C.readProfile(NAME), L.load(dir, Date.now()), lk, undefined, Date.now(), { kind: "image", shot: "selfie", things: [] });
    check("refsFor (a picture): image 1, 2 = her first two pictures; image 3 = the dress she has on, found BY ITS ID (the long one, not the short)",
      refs.length === 3 && refs[0].role === "person" && refs[0].name === "face.png" && refs[1].role === "person" && refs[1].name === "a01.png" && refs[2].role === "clothing" && longPic && refs[2].url.includes(encodeURIComponent(longPic.id)), refs);
    check("…never the last selfie (one that came out in the wrong clothes was the next one's reference, and the dress never went with it)", refs.every((x) => !/\/selfie\?at=/.test(x.url)), refs);

    // ---- 3. the words: "girl in image1 wearing clothes in image3"
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async () => ({ ok: true, text: "NOW: getting ready\nSAY: Like it?\nPROMPT: a selfie of a young woman in a short blue dress in the hallway, smiling" }) });
    check("a shot's prompt: the woman in image ⟦1⟧ (image ⟦2⟧ is the same woman) wearing the red dress in image ⟦3⟧ - her blue dress gone",
      /the young woman \(face in image \u27e61\u27e7, body in image \u27e62\u27e7\)/ /* 3.473.0: face + body */.test(r.prompt) && /red dress in image \u27e63\u27e7/.test(r.prompt) && !/blue/.test(r.prompt) && r.refs.length === 3 && r.refs[2].role === "clothing", { prompt: r.prompt, refs: r.refs });
    check("…resolved for the dock (hers first): image 1, image 2, image 3", /the young woman \(face in image 1, body in image 2\)[\s\S]*red dress in image 3/.test(N.resolve(r.prompt, { 1: 1, 2: 2, 3: 3 })), N.resolve(r.prompt, { 1: 1, 2: 2, 3: 3 }));
    // YOUR pictures (in the dock) - after hers now
    const ry = await S.prompt(core, { name: NAME, kind: "image", turns: [], yours: [{ n: 1, name: "cup.png", desc: "a blue mug", role: "object" }],
      complete: async () => ({ ok: true, text: "NOW: coffee\nSAY: Morning!\nPROMPT: a selfie of a woman holding the mug from <Picture 1> in the kitchen" }) });
    check("your picture, as its LLM named it (<Picture 1>), becomes ⟦y1⟧ - numbered after hers by the page", /mug in image \u27e6y1\u27e7/.test(ry.prompt) && N.resolve(ry.prompt, { 1: 1, 2: 2, 3: 3, y1: 4 }).includes("mug in image 4"), ry.prompt);
    check("yours(): \"in picture 2\" / \"image 1\" / a number above yours left alone", N.yours("on the beach in picture 2 with image 1 and picture 5", 2) === "on the beach in image \u27e6y2\u27e7 with the one in image \u27e6y1\u27e7 and picture 5", N.yours("on the beach in picture 2 with image 1 and picture 5", 2));
    check("a picture that did not load: its words stay, its number goes (and \"(image 2 is the same woman)\" too)", N.resolve(r.prompt, { 1: 1, 3: 2 }).includes("young woman in image 1 wearing") && N.resolve(r.prompt, { 1: 1, 3: 2 }).includes("red dress in image 2"), N.resolve(r.prompt, { 1: 1, 3: 2 }));
    const rs = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async () => ({ ok: true, text: "NOW: home\nSAY: Hi!\nPROMPT: a selfie of a girl sitting on the couch, smiling" }) });
    check("its words never said the clothes: \"the girl in image 1 (image 2 is the same girl) wearing the red dress in image 3 sitting on the couch\"",
      /^a selfie of the girl \(face in image 1, body in image 2\) wearing the red dress in image 3 sitting on the couch[\s\S]*The face exactly as in image 1\. The body exactly as in image 2 - keep both the same\./.test(N.resolve(rs.prompt, { 1: 1, 2: 2, 3: 3 })), N.resolve(rs.prompt, { 1: 1, 2: 2, 3: 3 }));
    check("no words for her at all: \"The person is the one in image 1 and image 2.\"", N.resolve(N.number("Smiling at the camera.", [{ role: "person" }, { role: "person" }]), { 1: 1, 2: 2 }) === "Smiling at the camera. The person is the one in image 1 and image 2.");

    // ---- 4. the page's copy + numbering
    const src = rd("static", "charselfie.js");
    const fn = src.slice(src.indexOf("  function picResolve(prompt, map) {"), src.indexOf("  function numbered(prompt, list, only) {"));
    const page = vm.runInNewContext(fn + "; picResolve");
    const cases = [[r.prompt, { 1: 1, 2: 2, 3: 3 }], [r.prompt, { 1: 1, 3: 2 }], [r.prompt, {}], [ry.prompt, { 1: 1, 2: 2, 3: 3, y1: 4 }], [ry.prompt, { 1: 1 }], [N.number("Smiling.", [{ role: "person" }, { role: "person" }]), { 2: 1 }]];
    check("the page's picResolve = lib/picNumbers.js resolve on every case", cases.every(([a, m]) => page(a, m) === N.resolve(a, m)), cases.map(([a, m]) => [page(a, m), N.resolve(a, m)]));
    const nfn = src.slice(src.indexOf("  function numbered(prompt, list, only) {"), src.indexOf("  /* 3.468.0: her pictures shown"));
    const numbered = vm.runInNewContext(fn + nfn + "; numbered", { yoursNow: () => [{ n: 1 }] });
    check("the page: hers numbered first (srvIdx order), yours after them", numbered(ry.prompt, [{ srvIdx: 1 }, { srvIdx: 2 }, { srvIdx: 3 }], false).includes("mug in image 4") && numbered(r.prompt, [{ srvIdx: 1 }, { srvIdx: 2 }, { srvIdx: 3 }], false).includes("young woman (face in image 1, body in image 2)"));
    check("…shown in the reference docker before it is sent (H3Refs.putShot), and yoursNow never counts them as yours", /showInDock\(j\.name, refs\);[\s\S]{0,200}if \(chain\) return chainVideo/.test(src) && /!r\.fromSelfie && !r\.charShot/.test(src));
    const IX = rd("static", "index.html");
    check("index.html H3Refs.putShot: the last shot's pictures out, these FIRST in the dock (copies, marked charShot)", /putShot: \(name, list\) => \{[\s\S]{0,300}refs\[i\]\.charShot[\s\S]{0,600}charShot: String\(name \|\| ""\)[\s\S]{0,80}refs\.unshift\(\.\.\.mine\)/.test(IX));
    check("index.html generateOne: the dock's shown ones out while THIS item's set is sent, the character's first, shown again after",
      /const shownShot = onceRefs\.length \? refs\.filter\(\(r\) => r && r\.charShot\) : \[\];/.test(IX) && /refs\.unshift\(\.\.\.onceRefs\)/.test(IX) && /if \(shownShot\.length\) refs\.unshift\(\.\.\.shownShot\);/.test(IX));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
