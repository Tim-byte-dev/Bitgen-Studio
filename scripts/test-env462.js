#!/usr/bin/env node
/* 3.462.0 - Tim (19 Dec): "add an environment docker, put the button in the menu icon only docker, add assets, people(extras), animals,
 * vehicles, location to the environment docker, each location can have assets, like a fish tank with octopuss in the restaurant ... the
 * character videos /images will use the location images with assets/animals/vehicles/people" + "the picture will take the reference when
 * the character says look at the octopuss, or i see an octopuss, not each time, assets only have to be added as refs when they are in the
 * fov of the character".
 *  1. lib/envLibrary.js - the library (a scratch folder): save / here / pictures / remove; locationIn, block, picsFor (only what is named).
 *  2. ext/envdock/envdock.js pure: filterOf, subOf. static/menudock.js: 🌍 in the menu docker.
 *  3. A character at the library's Ocean Grill: told the place and what is there; the location's picture rides; the octopus only when the
 *     shot names it (or its line: "look at the octopus"); "She feeds the octopus" / "She looks at the octopus" - used. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "env462-")); E.useRoot(TMP);
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), D = require(path.join(ROOT, "lib", "characterDay.js"));
const NAME = "Env462 Ana " + process.pid;
(async () => {
  try {
    // ---- 1. the library
    const grill = E.save({ kind: "location", name: "Ocean Grill", notes: "an old seafood restaurant, dim, a big tank by the bar" });
    const octo = E.save({ kind: "animal", name: "Octopus", notes: "a red octopus in the tank" });
    const waiter = E.save({ kind: "person", name: "Waiter", notes: "an older waiter in a white apron" });
    const tank = E.save({ kind: "asset", name: "Fish tank", notes: "a big round tank" });
    const farm = E.save({ kind: "location", name: "Hill Farm" }), horse = E.save({ kind: "animal", name: "Horse" });
    E.save({ id: grill.id, here: [octo.id, waiter.id, tank.id, farm.id, "nope"] }); E.save({ id: farm.id, here: [horse.id] });
    check("a location keeps its things - never another location, never an unknown id", E.get(grill.id).here.join() === [octo.id, waiter.id, tank.id].join());
    let threw = ""; try { E.save({ kind: "animal", name: "octopus" }); } catch (e) { threw = e.message; }
    check("one name per kind (an octopus twice is refused); a kind it does not know is refused", /already a animal called octopus|already/.test(threw) && (() => { try { E.save({ kind: "planet", name: "Mars" }); return false; } catch (e) { return /kind:/.test(e.message); } })(), threw);
    E.addPicture(grill.id, png, "grill.png"); E.addPicture(octo.id, png, "octo.jpg"); E.addPicture(waiter.id, png, "waiter.png");
    check("pictures kept in the library's folder, served by id", fs.existsSync(E.filePath(grill.id, E.get(grill.id).pictures[0].id)) && /\.jpg$/.test(E.get(octo.id).pictures[0].file));
    let notPic = ""; try { const t = path.join(TMP, "t.txt"); fs.writeFileSync(t, "hello there friend"); E.addPicture(octo.id, t, "t.png"); } catch (e) { notPic = e.message; }
    check("a file that is not a picture is refused", /not a picture/.test(notPic), notPic);
    check("locationIn: the location the words name (case, inside a sentence)", E.locationIn("we're having dinner at ocean grill tonight").id === grill.id && E.locationIn("nowhere special") === null);
    const blk = E.block(E.get(grill.id));
    check("block: the place, what it is like, and what is HERE - in the shot only when in view",
      /THE PLACE - Ocean Grill: an old seafood restaurant/.test(blk) && /- Octopus \(animal: a red octopus in the tank\)/.test(blk) && /- Waiter \(person/.test(blk) && /only when it is in view/.test(blk), blk);
    const p1 = E.picsFor(E.get(grill.id), "she sits at a table and smiles"), p2 = E.picsFor(E.get(grill.id), "she points at the octopus in the tank, the waiter brings a plate");
    check("picsFor: the location's picture always; a thing there only when the words name it (and it has a picture)",
      p1.map((x) => x.role + ":" + x.item).join() === "environment:Ocean Grill" && p2.map((x) => x.role + ":" + x.item).join() === "environment:Ocean Grill,object:Octopus,person:Waiter" && p2[2].subject === 3 && /^\/api\/env\/file\?id=/.test(p2[1].url), [p1, p2]);
    // ---- 2. the docker's pure part + the menu docker
    const ED = require(path.join(ROOT, "ext", "envdock", "envdock.js")), all = E.list();
    check("the docker's lists: by kind and the find box; a card's line (things here / where it is)",
      ED.filterOf(all, "location", "").map((e) => e.name).join() === "Hill Farm,Ocean Grill" && ED.filterOf(all, "animal", "red").map((e) => e.name).join() === "Octopus"
      && ED.subOf(E.get(grill.id), all) === "3 things here" && ED.subOf(E.get(octo.id), all) === "at Ocean Grill" && ED.subOf(E.save({ kind: "vehicle", name: "Tractor" }), E.list()) === "not in a location yet");
    const MD = require(path.join(ROOT, "static", "menudock.js"));
    check("🌍 Environments in the menu docker (after 📅 Calendar), and joined once to a menu kept from before",
      MD.DEFAULT.indexOf("dock:envdock") === MD.DEFAULT.indexOf("dock:calendardock") + 1 && MD.KNOWN["dock:envdock"].join() === "🌍,Environments"
      && /LSK \+ ".env462"/.test(fs.readFileSync(path.join(ROOT, "static", "menudock.js"), "utf8")));
    const X = JSON.parse(fs.readFileSync(path.join(ROOT, "ext", "envdock", "ext.json"), "utf8")), H = fs.readFileSync(path.join(ROOT, "ext", "envdock", "dock.html"), "utf8");
    check("the docker: its five tabs, ＋ New and the editor's places", X.id === "envdock" && ["location", "asset", "person", "animal", "vehicle"].every((k) => H.includes(`data-kind="${k}"`)) && /id="evdNew"/.test(H) && /id="evdEdit"/.test(H));
    check("the routes are mounted from routes/index.js (never server.js)", /require\("\.\/envLibrary"\)\.mount\(app\)/.test(fs.readFileSync(path.join(ROOT, "routes", "index.js"), "utf8")));
    // ---- 3. a character at Ocean Grill
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    check("the library's locations are places a character knows; said \"at Ocean Grill\"", D.knownOf(dir).includes("Ocean Grill") && D.whereWords("ocean grill", dir) === "at Ocean Grill");
    D.fromTalk(dir, { name: NAME }, "let's go to dinner", "We're at Ocean Grill now!", Date.now());
    let seen = null;
    const shot = (text) => S.prompt(core, { name: NAME, kind: "image", turns: [], complete: async (y) => { seen = y; return { ok: true, text }; } });
    const r1 = await shot("NOW: dinner\nSAY: This place is lovely!\nPROMPT: a selfie of a woman smiling at a candle-lit table");
    const ask = seen.messages[seen.messages.length - 1].content;
    check("its LLM is told where it is (Ocean Grill, what it is like) and what is there",
      /WHERE YOU ARE: at Ocean Grill\./.test(ask) && /THE PLACE - Ocean Grill: an old seafood restaurant/.test(ask) && /HERE \(in this place/.test(ask) && /- Octopus \(animal/.test(ask), ask.slice(-700));
    check("a shot that does not name the octopus: the restaurant's picture only (no octopus), the place said",
      r1.place === "Ocean Grill" && (r1.refs || []).some((x) => /\/api\/env\/file/.test(x.url) && x.role === "environment") && !(r1.refs || []).some((x) => /octopus/i.test(x.why || "")) && /Ocean Grill/.test(r1.prompt), { refs: r1.refs, prompt: r1.prompt });
    const r2 = await shot("NOW: by the tank\nSAY: Look at the octopus!\nPROMPT: a selfie of a woman smiling at a candle-lit table");
    check("its line says \"look at the octopus\" -> the octopus's picture rides (in view), the prompt has her looking at it",
      (r2.refs || []).some((x) => x.why === "Octopus" && /\/api\/env\/file/.test(x.url)) && /octopus/i.test(r2.prompt), { refs: r2.refs, prompt: r2.prompt });
    const r3 = await shot("NOW: ordering\nSAY: Hi!\nPROMPT: a woman at a table, a waiter beside her");
    check("an extra in view: the waiter's picture as another subject (3), never her; she talks with the waiter",
      (r3.refs || []).some((x) => x.why === "Waiter" && x.role === "person" && x.subject === 3) && /She talks with the waiter/.test(r3.prompt), { refs: r3.refs, prompt: r3.prompt });
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(NAME); } catch (e) { /* left */ } E.useRoot(""); fs.rmSync(TMP, { recursive: true, force: true }); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
