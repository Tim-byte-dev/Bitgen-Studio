#!/usr/bin/env node
/* bitGen Studio 3.499.0 - 🖼 "can I have that?" (lib/refWants.js). Tim (22 Dec): "let the characters look through the reference pictures, if
 * they like something they ask, can i have (reference picture) and user can agree or disagree, if user agrees add to assets or wardrobe if it
 * is clothing automatically for that character". Pure parts + the asks file in a temp folder + a real talk (stand-in LLM answer). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const RW = require(path.join(ROOT, "lib", "refWants.js")), RD = require(path.join(ROOT, "lib", "refDocker.js"));
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "refwant499-")), D = path.join(T, "bitgen");
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js"));
  const NAME = "Riley499 " + process.pid; let made = false;
  try {
    fs.mkdirSync(path.join(T, "refs"), { recursive: true });
    for (const f of ["red_dress.png", "guitar.jpg"]) fs.writeFileSync(path.join(T, "refs", f), PNG);
    const L = [{ n: 1, file: "red_dress.png", path: path.join(T, "refs", "red_dress.png"), desc: "", look: "a red silk slip dress on a hanger" },
      { n: 2, file: "guitar.jpg", path: path.join(T, "refs", "guitar.jpg"), desc: "my old Maton guitar", look: "my old Maton guitar" }];
    check("kindOf: its own word (wear / clothing / own); else the clothing words (a dress = wear, a guitar = own)",
      RW.kindOf("lamp", "clothing") === "wear" && RW.kindOf("red dress", "own") === "own" && RW.kindOf("red silk dress") === "wear" && RW.kindOf("old guitar") === "own" && RW.kindOf("sneakers") === "wear");
    const b0 = RW.block(L, []), b1 = RW.block(L, [{ thing: "red dress", file: "red_dress.png", status: "no", kind: "wear" }, { thing: "guitar", file: "guitar.jpg", status: "yes", kind: "own" }]);
    check("block: it may ask in its own words, one thing, then WANT: <picture> | <thing> | wear or own; nothing when the docker is empty",
      /can I have that red dress/.test(b0) && /WANT: <picture number> \| <the thing, a few words> \| wear \(clothing\) or own/.test(b0) && /you do not have it until he says yes/.test(b0) && RW.block([], []) === "");
    check("…what it asked before and Tim's answer (a no = never again; a yes = it is yours)", /red dress \(red_dress\.png\): he said no - do not ask for it again/.test(b1) && /guitar \(guitar\.jpg\): he said yes - it is yours now \(in your things\)/.test(b1), b1);
    const p1 = RW.parse("Ooh, that dress is gorgeous - can I have it?\nWANT: Picture 1 | the red silk dress | wear", L);
    check("parse: the WANT line out of the reply -> {picture 1, its file, the thing (no \"the\"), wear}", p1.text === "Ooh, that dress is gorgeous - can I have it?" && p1.want && p1.want.n === 1 && p1.want.file === "red_dress.png" && p1.want.thing === "red silk dress" && p1.want.kind === "wear", p1);
    check("parse: a picture not in the docker / no thing = no want (the line still out); **WANT:** in bold is read",
      RW.parse("x\nWANT: 7 | a car | own", L).want === null && RW.parse("x\nWANT: 7 | a car | own", L).text === "x" && RW.parse("hi\n**WANT:** 2 | your guitar", L).want.kind === "own");
    // the asks
    const a1 = RW.ask(D, p1.want, L[0], new Date(2026, 11, 22, 10));
    check("ask: recorded once (wants.json: id, file, thing, kind, its 👁 look, asked) - the same thing from the same picture again = nothing",
      a1 && /^rw/.test(a1.id) && a1.status === "asked" && a1.look === "a red silk slip dress on a hanger" && RW.ask(D, { n: 1, file: "red_dress.png", thing: "red dress", kind: "wear" }, L[0]) === null && RW.asked(D).length === 1, RW.asked(D));
    fs.writeFileSync(path.join(D, "wardrobe.info"), "# what I wear\nblack dress | silk, knee length | 2026-12-01\n");
    const y = RW.decide(D, a1.id, true, L[0].path, new Date(2026, 11, 22, 10, 5));
    const wi = fs.readFileSync(path.join(D, "wardrobe.info"), "utf8"), pics = JSON.parse(fs.readFileSync(path.join(D, "pictures.json"), "utf8")), items = JSON.parse(fs.readFileSync(path.join(D, "items.json"), "utf8"));
    const line = (items["wardrobe.info"] || []).find((l) => l.text === "red silk dress");
    check("✓ Yes, clothing: a new 👗 wardrobe line (even though she has a dress) with its 🏷 id, and the reference picture on that line with its look",
      y.status === "yes" && y.file === "wardrobe.info" && /red silk dress \| from Tim's reference picture/.test(wi) && /black dress/.test(wi) && line && /^w/.test(line.id)
      && pics.length === 1 && pics[0].note === "wardrobe.info" && pics[0].item === "red silk dress" && pics[0].iid === line.id && pics[0].looks === "a red silk slip dress on a hanger"
      && fs.existsSync(path.join(D, "pictures", pics[0].file)) && y.picture && y.picture.id === pics[0].id, { y, wi, pics, items });
    check("…decided once (a second ✓ changes nothing)", RW.decide(D, a1.id, true, L[0].path).already === true && JSON.parse(fs.readFileSync(path.join(D, "pictures.json"), "utf8")).length === 1);
    const a2 = RW.ask(D, RW.parse("WANT: 2 | your old guitar | own", L).want, L[1]);
    const y2 = RW.decide(D, a2.id, true, path.join(T, "refs", "gone.png"));
    check("✓ Yes, a thing: into 🎒 assets.info; its picture had left the docker - the line still comes, no picture", y2.status === "yes" && y2.file === "assets.info" && /old guitar \| from Tim's reference picture/.test(fs.readFileSync(path.join(D, "assets.info"), "utf8")) && y2.picture === null, y2);
    const a3 = RW.ask(D, { n: 2, file: "guitar.jpg", thing: "guitar strap", kind: "own" }, L[1]), n3 = RW.decide(D, a3.id, false, L[1].path);
    check("✗ No: remembered (no line, no picture); told to it next time - never asked again", n3.status === "no" && !/guitar strap/.test(fs.readFileSync(path.join(D, "assets.info"), "utf8")) && /guitar strap \(guitar\.jpg\): he said no/.test(RW.block(L, RW.asked(D))));
    let bad = null; try { RW.decide(D, "rwnope", true, ""); } catch (e) { bad = e; }
    check("an unknown ask: 404", bad && bad.status === 404);

    // a real talk
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf" })); made = true;
    const list0 = RD.list; RD.list = () => L; let seen = null, j = null;
    try { j = await M.talk(core, { name: NAME, text: "look what I put in the reference pictures", turns: [], describeRefs: async () => [], complete: async (y) => { seen = y; return { ok: true, text: "Oh wow, that red dress! Could I have it? Please?\nWANT: 1 | red dress | wear" }; }, agentRun: async () => ({ ok: true, text: "x", steps: [] }) }); }
    finally { RD.list = list0; }
    check("a character's talk: its model is told it may ask (the rule under the docker's pictures)", seen && /ASKING TIM FOR SOMETHING IN HIS PICTURES/.test(seen.messages[0].content) && /TIM'S REFERENCE DOCKER/.test(seen.messages[0].content), seen && seen.messages[0].content.slice(-900));
    check("…its WANT line becomes the ask: out of the reply, {id, picture 1, red dress, wear, its /projrefs address} back to the page",
      j && j.ok && !/WANT:/.test(j.reply) && /Could I have it/.test(j.reply) && j.want && /^rw/.test(j.want.id) && j.want.n === 1 && j.want.thing === "red dress" && j.want.kind === "wear" && j.want.url === "/projrefs/images/red_dress.png", j && { reply: j.reply, want: j.want, err: j.error });
    RD.list = () => L;
    try { j = await M.talk(core, { name: NAME, text: "hmm", turns: [], describeRefs: async () => [], complete: async () => ({ ok: true, text: "Still dreaming of it.\nWANT: 1 | red dress | wear" }), agentRun: async () => ({ ok: true, text: "x", steps: [] }) }); }
    finally { RD.list = list0; }
    check("…asking again for the same thing: no second card (the line still out)", j && j.ok && !j.want && !/WANT:/.test(j.reply), j && { reply: j.reply, want: j.want });
    const R = fs.readFileSync(path.join(ROOT, "routes", "refWants.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8");
    check("routes: GET / POST /api/characters/refwant (the picture taken from the reference docker now), mounted in routes/index.js",
      /app\.post\("\/api\/characters\/refwant"/.test(R) && /refDocker"\)\.list\(core/.test(R) && /require\("\.\/refWants"\)\.mount\(app\)/.test(IX));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  if (made) { try { C.remove(NAME); } catch (e) { /* gone */ } }
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
