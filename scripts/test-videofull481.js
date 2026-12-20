#!/usr/bin/env node
/* 3.481.0 - Tim (21 Dec): "the video selfie is only showing the face, not the clothes or location".
 * A reference-model video (MiniMax H3 / FastH3 Omni - no photo first) took only the pictures its prompt DESCRIBED (3.454.3) - the LLM rarely
 * names her clothes or the room in a video prompt, so only her face went (3.480.0). Now what she has on and where she is always go
 * (lib/characterSelfie.js refsFor, kind video), RefMod or not, numbered in the words. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), CI = require(path.join(ROOT, "lib", "characterItems.js")), E = require(path.join(ROOT, "lib", "envLibrary.js"));
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const NAME = "VFull481 Ava " + process.pid, NAME2 = "VFull481 Bea " + process.pid;
const styleId = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, "styles", "video", file + ".json"), "utf8")).id;
const roles = (j) => (j.refs || []).map((r) => r.role + ":" + String(r.why || "").replace(/^what it has on - /, "").split(" - ")[0].split(",")[0]);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "vf481-"));
async function make(name, refmod) {
  C.writeProfile(Object.assign(C.blank(name), { name, type: "person", llm_file: "x.gguf", pronouns: "she", refmod }));
  const dir = M.mindDir(name); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "wardrobe.info"), "# my wardrobe\nBlue jeans | faded\nRed shirt | cotton\n");
  fs.writeFileSync(path.join(dir, "assets.info"), "# my things\nGuitar | an old acoustic\n");
  const wi = CI.sync(dir, "wardrobe.info"), ai = CI.sync(dir, "assets.info"), png = path.join(TMP, "p.png"); fs.writeFileSync(png, PNG);
  CP.add(dir, "wardrobe.info", "Blue jeans", png, "jeans.png", Date.now(), wi[0].id); CP.add(dir, "wardrobe.info", "Red shirt", png, "shirt.png", Date.now(), wi[1].id);
  CP.add(dir, "assets.info", "Guitar", png, "guitar.png", Date.now(), ai[0].id);
  const dd = C.datasetDir(name); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
  return dir;
}
(async () => {
  try {
    E.useBase(TMP); E.resetMigrate();
    const og = E.saveLocation({ name: "Ocean Grill", kind: "restaurant" }), ent = E.locById(og.id).subs[0];
    const png = path.join(TMP, "e.png"); fs.writeFileSync(png, PNG); E.addMedia({ loc: og.id, sub: ent.id }, png, "entrance.png", "a glass door under a neon sign");
    await make(NAME, "vfull_ava_1"); await make(NAME2, "");
    const FAST = styleId("FastH3 Omni"), REF = styleId("H3_Video_Ref");
    const llm = "NOW: smiling\nSAY: Hi Tim!\nWEARING: blue-jeans, red-shirt\nPROMPT: a young woman films a selfie video and waves";
    const go = (name, vs) => S.prompt(core, { name, kind: "video", video_style: vs, turns: [{ role: "user", content: "send me a video selfie at the Ocean Grill in your blue jeans and red shirt" }], complete: async () => ({ ok: true, text: llm }) });
    for (const [vs, nm] of [[FAST, "FastH3 Omni"], [REF, "H3_Video_Ref"]]) {
      const j = await go(NAME, vs), r = roles(j);
      check(nm + ", her RefMod, a prompt that names nothing: her face, BOTH pieces she has on, the Ocean Grill - no guitar (not described)", j.chain === false && j.refmodOnly === true && r.join() === "person:its face,clothing:Blue jeans,clothing:Red shirt,environment:Ocean Grill", r);
      check("…the words: wearing the jeans in image ⟦2⟧ and the shirt in image ⟦3⟧, the location sentence for image ⟦4⟧", /in image \u27e62\u27e7/.test(j.prompt) && /in image \u27e63\u27e7/.test(j.prompt) && /The location is Ocean Grill - Entrance \(a glass door under a neon sign\) in image \u27e64\u27e7/.test(j.prompt), j.prompt);
    }
    const j2 = await go(NAME2, FAST), r2 = roles(j2);
    check("no RefMod: her face AND body, both pieces, the place (a thing not in the shot stays out)", j2.refmodOnly !== true && r2.join() === "person:its face,person:its body,clothing:Blue jeans,clothing:Red shirt,environment:Ocean Grill", r2);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    for (const n of [NAME, NAME2]) { try { fs.rmSync(M.mindDir(n), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove(n); } catch (e) { /* left */ } }
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* left */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
