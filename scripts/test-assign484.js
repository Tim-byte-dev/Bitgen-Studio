#!/usr/bin/env node
/* 3.484.0 - Tim (21 Dec): "in environments docker - locations, add Assign button, this location belongs to a character. Riley's house as the
 * name doesn't assign it to Riley right now, i thin this is the reason the riley's house location isn't working for pictures and videos".
 * A location named for a character is theirs (lib/envLibrary.js namedFor / homeFor) - their "home" shots use it before anyone assigns it;
 * a new / renamed location named for a character with no home is assigned to them (autoAssign); 👤 Assign (ext/envdock) assigns it by hand. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "assign484-")); E.useBase(TMP); E.resetMigrate();
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), D = require(path.join(ROOT, "lib", "characterDay.js")), SC = require(path.join(ROOT, "lib", "characterScene.js"));
const FIRST = "Ryl" + process.pid, NAME = FIRST + " Lane", OTHER = "Kev" + process.pid;
const made = [];
(async () => {
  try {
    const p = { name: "Riley Lane" };
    check("namedFor: \"Riley's house\", \"Rileys House\", \"Riley’s flat\", \"Riley Lane's home\", \"Home of Riley\" are Riley Lane's; \"Ocean Grill\", \"Rileyville cafe\", \"Riley Street Bar\" are not",
      ["Riley's house", "Rileys House", "Riley’s flat", "Riley Lane's home", "Home of Riley"].every((n) => E.namedFor(n, p)) && !["Ocean Grill", "Rileyville cafe", "Riley Street Bar"].some((n) => E.namedFor(n, p)));
    for (const n of [NAME, OTHER]) { C.writeProfile(Object.assign(C.blank(n), { name: n, type: "person", llm_file: "x.gguf", pronouns: n === NAME ? "she/her" : "he/him" })); made.push(n); }
    const house = E.saveLocation({ name: FIRST + "'s house", kind: "house", description: "a brick house by the river" });
    const kit = house.subs.find((s) => s.name === "Kitchen");
    E.addMedia({ loc: house.id, sub: kit.id }, png, "kitchen.png", "her kitchen, white benches");
    E.addMedia({ loc: house.id, sub: house.subs[0].id }, png, "front.png", "the house from the street");
    const me = C.readProfile(NAME);
    check("Tim's case: nothing assigned (home_location empty) - the location named for her is still hers (homeFor by name)", !me.home_location && E.homeFor(me) && E.homeFor(me).loc.id === house.id && E.homeFor(me).by === "name", E.homeFor(me));
    check("…not the other character's", E.homeFor(C.readProfile(OTHER)) === null);
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    const sc = SC.sceneOf(dir, Date.now(), me);
    check("her scene at home = " + FIRST + "'s house (the location's lines and pictures go with her shots)", sc.env && sc.env.id === house.id && /at home - /.test(sc.words), { words: sc.words, env: sc.env && sc.env.name });
    D.fromTalk(dir, { name: NAME }, "where are you?", "I'm in the kitchen making tea.", Date.now());
    let seen = null;
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "NOW: making tea\nSAY: Hi!\nPROMPT: a selfie of a woman in her kitchen, morning light" }; } });
    const ask = seen.messages[seen.messages.length - 1].content, env = (r.refs || []).filter((x) => /\/api\/env\/file/.test(x.url));
    check("🤳 at home in the kitchen: her model is told the place (" + FIRST + "'s house, the kitchen) and the kitchen's picture rides the shot",
      new RegExp(`WHERE YOU ARE: at home - ${FIRST}'s house, in the kitchen`).test(ask) && env.some((x) => /kitchen/i.test(JSON.stringify(x))), { where: (/WHERE YOU ARE:[^\n]*/.exec(ask) || [])[0], env });
    check("…the day knows its rooms (\"I'm in the kitchen\" is a place of hers)", D.knownOf(dir).map((x) => String(x).toLowerCase()).includes("kitchen"));
    const got = E.autoAssign(house);
    check("autoAssign: a location named for a character with no home becomes hers (the profile's home_location), the dock is told who", got.join() === NAME && C.readProfile(NAME).home_location === house.id && E.homeFor(C.readProfile(NAME)).by === "assigned", got);
    const flat = E.saveLocation({ name: FIRST + "'s flat in town", kind: "house" });
    check("…not over a home she has already (her house stays; 👤 Assign decides)", E.autoAssign(flat).length === 0 && C.readProfile(NAME).home_location === house.id);
    E.setHome(flat.id, NAME);
    check("👤 Assign (setHome): the flat is her home now; the house no longer is (assigned wins over a name)", E.homeFor(C.readProfile(NAME)).loc.id === flat.id && E.locationFor("home", C.readProfile(NAME)).loc.id === flat.id);
    const R = fs.readFileSync(path.join(ROOT, "routes", "envLibrary.js"), "utf8"), DK = fs.readFileSync(path.join(ROOT, "ext", "envdock", "envdock.js"), "utf8");
    check("routes/envLibrary.js: a saved location is auto-assigned (assigned in the answer); homes carry named_home", /const assigned = E\(\)\.autoAssign\(l\)/.test(R) && /named_home: h && h\.by === "name"/.test(R));
    check("the 🌍 dock: 👤 Assign beside 💾 Save (a pick of the characters), a by-name owner shown with 📌 to make it sure", /id="evdAssign"/.test(DK) && /askText\("👤 Assign "/.test(DK) && /\(by its name\)/.test(DK) && /evdpinhome/.test(DK));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    for (const n of made) { try { fs.rmSync(M.mindDir(n), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(n); } catch (e) { /* left */ } }
    E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
