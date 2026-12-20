#!/usr/bin/env node
/* 3.464.3 - Tim (19 Dec): "it should match the picture id... make the dress image(n) , (next available number), assets = image n too, the
 * character image1, so describe the scene like the girl in image 1 wearing dress in image(n) sitting on lounge in image(x) in the lounge
 * room in image(x)". lib/picNumbers.js number() / resolve(); static/charselfie.js picResolve() (the same rules, in the page) + numbered() (your
 * own reference pictures go first); lib/characterSelfie.js: a shot's prompt + its photo's frame carry ⟦k⟧ for its references. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const N = require(path.join(ROOT, "lib", "picNumbers.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const NAME = "Pics4643 Zoe " + process.pid;
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  try {
    // ---- 1. the numbers
    const refs = [{ role: "person", why: "its picture" }, { role: "clothing", why: "what it has on - Red dress - long satin" }, { role: "object", why: "Lounge suite", subject: 2 }, { role: "environment", why: "Kevins house - Lounge room" }];
    const p0 = "a selfie of a 27-year-old woman wearing the red dress (a long red satin slip dress) sitting on the lounge suite in the lounge room, smiling";
    const q = N.number(p0, refs, { outfit: "Red dress - long satin" });
    check("number(): the woman in image ⟦1⟧ wearing the red dress in image ⟦2⟧ (its description kept) on the lounge suite in image ⟦3⟧ in the lounge room in image ⟦4⟧ (3.468.0 wording) + 3.475.0's location sentence",
      q === "a selfie of the 27-year-old woman in image \u27e61\u27e7 wearing the red dress in image \u27e62\u27e7 (a long red satin slip dress) sitting on the lounge suite in image \u27e63\u27e7 in the lounge room in image \u27e64\u27e7, smiling. The location is Kevins house - Lounge room in image \u27e64\u27e7 - the woman is there: the same place, background and light as in image \u27e64\u27e7.", q);
    check("resolve(): the real numbers - with 1 of yours first, she is picture 2, the dress 3 …", N.resolve(q, { 1: 2, 2: 3, 3: 4, 4: 5 }) === "a selfie of the 27-year-old woman in image 2 wearing the red dress in image 3 (a long red satin slip dress) sitting on the lounge suite in image 4 in the lounge room in image 5, smiling. The location is Kevins house - Lounge room in image 5 - the woman is there: the same place, background and light as in image 5.");
    check("a picture that did not load: its \"in image\" goes, the words stay", N.resolve(q, { 1: 1, 2: 2, 4: 3 }) === "a selfie of the 27-year-old woman in image 1 wearing the red dress in image 2 (a long red satin slip dress) sitting on the lounge suite in the lounge room in image 3, smiling. The location is Kevins house - Lounge room in image 3 - the woman is there: the same place, background and light as in image 3.");
    const q2 = N.number("a selfie of a man at the beach", [{ role: "person" }, { role: "object", why: "Surfboard" }]);
    check("a thing the words never name: a short line at the end (and out again when not sent)", q2 === "a selfie of the man in image \u27e61\u27e7 at the beach. The surfboard is the one in image \u27e62\u27e7." && N.resolve(q2, { 1: 1 }) === "a selfie of the man in image 1 at the beach.", q2);
    check("an extra (another subject) is named by its own name, never as the character", N.number("a woman at a table, a waiter beside her", [{ role: "person" }, { role: "person", why: "Waiter", subject: 3 }]) === "the woman in image \u27e61\u27e7 at a table, a waiter in image \u27e62\u27e7 beside her");
    // ---- 2. the page's copy behaves the same
    const src = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
    const fn = src.slice(src.indexOf("  function picResolve(prompt, map) {"), src.indexOf("  function numbered(prompt, list, only) {"));
    const page = vm.runInNewContext(fn + "; picResolve");
    const cases = [[q, { 1: 2, 2: 3, 3: 4, 4: 5 }], [q, { 1: 1, 2: 2, 4: 3 }], [q, { 1: 1, 2: 2, 3: 3 }], [q2, { 1: 1 }], [q2, {}]];
    check("the page's picResolve = lib/picNumbers.js resolve on every case", cases.every(([a, m]) => page(a, m) === N.resolve(a, m)), cases.map(([a, m]) => [page(a, m), N.resolve(a, m)]));
    check("3.468.0: the page numbers the character's pictures FIRST (yours after them - ⟦yN⟧) and keeps each picture's ⟦k⟧ (srvIdx)", /one\.srvIdx = ri \+ 1/.test(src) && /map\["y" \+ \(i \+ 1\)\] = L\.length \+ i \+ 1/.test(src) && /j\.prompt = numbered\(j\.prompt, refs, false\)/.test(src) && /j\.frame = numbered\(j\.frame, refs, false\)/.test(src));
    // ---- 3. a shot
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her", image: "" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nRed dress | long satin\n");
    fs.writeFileSync(path.join(dir, "assets.info"), "# my things\nLounge suite | a grey three-seater\n");
    const tmp = path.join(os.tmpdir(), "pics4643.png"); fs.writeFileSync(tmp, PNG);
    CP.add(dir, "wardrobe.info", "Red dress", tmp, "dress.png", Date.now()); CP.add(dir, "assets.info", "Lounge suite", tmp, "lounge.png", Date.now());
    const st = L.load(dir, Date.now()); st.outfit = { text: "Red dress - long satin", id: "", since: Date.now(), why: "test" }; L.save(dir, st);
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async () => ({ ok: true, text: "NOW: relaxing\nSAY: Comfy!\nPROMPT: a selfie of a woman sitting on her lounge suite, smiling" }) });
    const ids = (r.refs || []).map((x) => x.why);
    const k = (w) => ids.findIndex((x) => x && x.includes(w)) + 1;
    check("a shot: each of its references named by ⟦k⟧ in the order sent - the dress and the lounge suite", k("Red dress") > 0 && r.prompt.includes(`red dress in image \u27e6${k("Red dress")}\u27e7`) && r.prompt.includes(`lounge suite in image \u27e6${k("Lounge suite")}\u27e7`), { prompt: r.prompt, refs: ids });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(NAME); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
