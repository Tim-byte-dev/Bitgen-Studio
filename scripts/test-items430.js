#!/usr/bin/env node
/* bitGen Studio — 3.430.0 unit tests: 🏷 IDS FOR WARDROBE AND ASSETS, the worn one's picture as the reference; CFG / steps and ☑ Use their model
 * settings. Tim (17 Dec, verbatim): "give the assets and wardrobe an id, when user is wearing a black dress from her wardrobe then use the
 * black dress the character chose to wear as the reference image (the character might have 10 black dresses). add cfg and steps to the
 * character editor as well. put a checkbox in the character to use character model settings if checked use character model settings if
 * not use prompt docker style and if overide is checked use overide settings"
 * lib/characterItems.js, lib/characterNotes.js (ids through the editor's save), lib/characterLook.js (the outfit's id), lib/characterPictures.js
 * (iid, ofItem), lib/characterSelfie.js (outfitPic, refsFor), lib/characterModel.js (use, CFG / steps), routes/index.js (who decides). */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const I = require(path.join(ROOT, "lib", "characterItems.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), CM = require(path.join(ROOT, "lib", "characterModel.js"));

// ---------- ids (pure) ----------
const ten = Array.from({ length: 10 }, () => ({ text: "black dress", detail: "" }));
const m1 = I.match([], ten, "w");
check("ten black dresses = ten ids (w + 6 letters)", new Set(m1.map((x) => x.id)).size === 10 && m1.every((x) => I.ID.test(x.id) && x.id[0] === "w"));
const m2 = I.match(m1, m1.map((x) => ({ text: x.text, detail: x.detail })), "w");
check("…read again with no ids: each keeps one of them, none new", new Set(m2.map((x) => x.id)).size === 10 && m2.every((x) => m1.some((y) => y.id === x.id)));
const st = [{ id: "wabc123", text: "red scarf", detail: "wool" }, { id: "wdef456", text: "blue jeans", detail: "" }];
const m3 = I.match(st, [{ text: "crimson scarf", detail: "wool", id: "wabc123" }, { text: "blue jeans", detail: "ripped" }, { text: "new hat", detail: "" }], "w");
check("a renamed line keeps the id the editor sends; same thing, new detail keeps its id; a new line gets a new one", m3[0].id === "wabc123" && m3[1].id === "wdef456" && I.ID.test(m3[2].id) && m3[2].id !== "wabc123" && m3[2].id !== "wdef456", m3);
check("lineOf: thing - detail", I.lineOf({ text: "black dress", detail: "silk" }) === "black dress - silk");

// ---------- the outfit is a THING (pure) ----------
const W = L.wardrobeList([{ id: "w000001", text: "black dress", detail: "" }, { id: "w000002", text: "black dress", detail: "" }, { id: "w000003", text: "blue jeans", detail: "" }], "", [{ file: "bikini.png", color: "red", type: "bikini" }]);
check("wardrobeList: each line its own thing (two black dresses stay two) + the clothing pictures (c:<file>)", W.length === 4 && W[0].id === "w000001" && W[1].id === "w000002" && W[3].id === "c:bikini.png" && W[3].label === "red bikini");
const rnd = (v) => () => v;
const s1 = L.apply(L.fresh(1000), ["dress"], W, 2000, "I put on my black dress", rnd(0.9));
check("\"I put on my black dress\" -> one of the two black dresses, and WHICH one (its id)", s1.outfit.text === "black dress" && s1.outfit.id === "w000002", s1.outfit);
const s2 = L.apply(s1, ["dress"], W, 3000, "changed into my black dress again", rnd(0.1));
check("…named again while she has it on: the same one stays", s2.outfit.id === "w000002");
check("same(): by id when both have one, else by words", L.same({ id: "w000001", label: "x" }, { id: "w000002", text: "x" }) === false && L.same("x", { text: "x" }) === true);

// ---------- CFG / steps / the switch (pure) ----------
const cm = CM.choose({ image_style: "s1", image_cfg: 4.5, image_steps: 28, video_cfg: 1, video_steps: 8 }, "image", () => true), cv = CM.choose({ video_style: "v1", video_cfg: 1, video_steps: 8 }, "video", () => true);
check("their CFG / steps go with their pictures (and videos)", cm.style_id === "s1" && cm.cfg === 4.5 && cm.steps === 28 && /CFG 4\.5, 28 steps/.test(cm.note) && cv.cfg === 1 && cv.steps === 8, [cm, cv]);
const off = CM.choose({ use: false, image_style: "s1", image_cfg: 4 }, "image", () => true);
check("☐ Use their model settings -> nothing of theirs (the prompt docker's style)", off.style_id === "" && off.cfg === "" && off.use === false);
check("clean: on by default; CFG 0..30, steps 1..200, blank = the style's", CM.clean({}).use === true && CM.clean({ image_cfg: 99, image_steps: 0 }).image_cfg === 30 && CM.clean({ image_steps: 0 }).image_steps === 1 && CM.clean({ image_cfg: "" }).image_cfg === "" && CM.clean({ use: "false" }).use === false);

(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), N = require(path.join(ROOT, "lib", "characterNotes.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js"));
  const NAME = "Items430 Mia";
  try {
    try { Ch.remove(NAME); } catch (e) { /* none */ }
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", pronouns: "she" }));
    const dir = M.mindDir(NAME);
    const sv = N.saveNote(NAME, "wardrobe.info", { lines: [{ text: "black dress", detail: "silk, knee length" }, { text: "black dress", detail: "" }, { text: "black dress", detail: "lace" }] });
    check("the editor's save: each wardrobe line comes back with its id (items.json beside the notes - not in the lines)", sv.lines.length === 3 && sv.lines.every((l) => I.ID.test(l.id)) && sv.lines.every((l) => !fs.readFileSync(path.join(dir, "wardrobe.info"), "utf8").includes(l.id)) && fs.existsSync(path.join(dir, "items.json")), sv.lines);
    const ids = sv.lines.map((l) => l.id);
    const sv2 = N.saveNote(NAME, "wardrobe.info", { lines: [{ text: "black dress", detail: "lace, long", id: ids[2] }, { text: "black dress", detail: "silk, knee length", id: ids[0] }] });
    check("…reordered, one renamed, one removed: each keeps its id", sv2.lines[0].id === ids[2] && sv2.lines[1].id === ids[0] && N.notes(NAME).notes.find((x) => x.file === "wardrobe.info").lines.map((l) => l.id).join() === [ids[2], ids[0]].join());
    check("…assets have ids too (a)", N.saveNote(NAME, "assets.info", { lines: [{ text: "Ute", detail: "white" }] }).lines[0].id[0] === "a" && I.get(dir, ids[0]).detail === "silk, knee length");
    // a picture of each black dress
    const png = path.join(dir, "x.png"); fs.writeFileSync(png, Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"));
    const pLace = CP.add(dir, "wardrobe.info", "black dress", png, "lace.png", 1000, ids[2]), pSilk = CP.add(dir, "wardrobe.info", "black dress", png, "silk.png", 2000, ids[0]);
    check("pictures of a wardrobe line carry its id; ofItem tells the two black dresses apart", pLace.iid === ids[2] && CP.ofItem(CP.list(dir), ids[0], "black dress").map((x) => x.id).join() === pSilk.id && CP.ofItem(CP.list(dir), ids[2], "black dress").map((x) => x.id).join() === pLace.id);
    check("a black dress is never put in a shot because a word names it (only the one worn rides)", !CP.about("in her black dress", CP.list(dir)).length);
    // she puts one on -> its picture is the reference
    const wd = S.wardrobeOf(Ch.readProfile(NAME), dir);
    check("wardrobeOf: the two black dresses with their ids", wd.length === 2 && wd[0].id === ids[2] && wd[1].id === ids[0]);
    let s = L.apply(L.fresh(1000), ["dress"], wd, 2000, "I put on my black dress", rnd(0.9));
    const p = Ch.readProfile(NAME), op = S.outfitPic(p, s, undefined, encodeURIComponent(NAME));
    check("the dress she chose -> ITS picture is the clothing reference", s.outfit.id === ids[0] && op && op.own && op.role === "clothing" && op.url.endsWith("id=" + pSilk.id), [s.outfit, op]);
    const refs = S.refsFor(p, s, { photo: "/api/characters/x/file/mia.png", photoName: "mia.png", from: "photo" }, undefined, 3000, { kind: "image", shot: "selfie" });
    check("a picture: ONE of her + the picture of the dress she has on", refs.length === 2 && refs[0].role === "person" && refs[1].role === "clothing" && refs[1].url.endsWith("id=" + pSilk.id), refs);
    s = L.apply(s, ["dress"], wd, 4000, "changed", rnd(0.0));
    const op2 = S.outfitPic(p, s, undefined, encodeURIComponent(NAME));
    check("…she changes into the other black dress -> the other picture", s.outfit.id === ids[2] && op2.url.endsWith("id=" + pLace.id), [s.outfit, op2 && op2.url]);
    const lk = S.lookOf(NAME, undefined, { event: "dress", outfit_id: ids[0] });
    check("Tim picks a wardrobe THING by its id (👗 Their look)", lk.outfit_id === ids[0] && lk.wardrobe_items.length === 2 && lk.wardrobe.join() === "black dress - lace, long,black dress - silk, knee length", lk);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  const IX = rd("routes", "index.js");
  check("who decides a picture: Override (b.basic_override / mm_override) > their ☑ settings (style, checkpoint, CFG, steps) > the prompt docker's", /ovr = b\.basic_override === true \|\| b\.mm_override === true;/.test(IX) && /if \(has && ovr\) \{ charModelNote = charW\.note;/.test(IX)   /* 3.455.1: Override + the Use model / Use temporary LoRAs ticks decide (test-ovr4551) */ && /if \(cm\.cfg !== ""\) b\.cfg = cm\.cfg; if \(cm\.steps !== ""\) b\.steps = cm\.steps;/.test(IX)
    && /body\.basic_override = true;/.test(rd("static", "index.html")));
  check("who decides a video: Override (f.basic) > their video style, CFG, steps", /const W = require\("\.\.\/lib\/characterOverride"\)\.now\(!!basicOverride\.parse\(f\.basic\), "video"\);/.test(IX)   /* 3.455.1 (test-ovr4551) */ && /if \(cm\.cfg !== ""\) f\.cfg = String\(cm\.cfg\); if \(cm\.steps !== ""\) f\.steps = String\(cm\.steps\);/.test(IX));
  const CJ = rd("static", "charmind.js");
  check("the editor: ☑ Use their model settings, picture / video CFG + steps; 🏷 ids on wardrobe / asset lines; 📷 on wardrobe lines by id", /class="mmuse"/.test(CJ) && /Use their model settings<\/label>/.test(CJ) && /class="mmicfg"/.test(CJ) && /class="mmisteps"/.test(CJ) && /class="mmvcfg"/.test(CJ) && /class="mmvsteps"/.test(CJ)
    && /const ID_NOTES = \["wardrobe\.info", "assets\.info"\];/.test(CJ) && /if \(r\.dataset\.id\) fd\.append\("iid", r\.dataset\.id\);/.test(CJ) && /"wardrobe\.info"(?:, "actions\.info")?\];   \/\/ 3\.430\.0: \+ 👗 wardrobe/.test(CJ) /* 3.469.0: + actions */);
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
