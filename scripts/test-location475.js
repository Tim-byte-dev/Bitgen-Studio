#!/usr/bin/env node
/* 3.475.0 - Tim (20 Dec): "the location should come from environment, but location is not working to generate".
 * Found: a character's shot took its 🌍 place ONLY from its day (or a NOW: line its LLM had to write) - "send me a selfie at the Ocean Grill"
 * went out "… at the Ocean Grill restaurant … At home." with no picture of the place; and when the place's picture did go, the words were
 * "With Ocean Grill - Entrance in image 3", read as one more thing. Now: the place you ask for, then its NOW:, then a library location its
 * words name (lib/characterScene.js placeNamed, lib/characterSelfie.js); the place said as the place (lib/picNumbers.js - "The location is …
 * in image n - the woman is there: the same place, background and light as in image n."; the page's picResolve the same). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js")), SC = require(path.join(ROOT, "lib", "characterScene.js")), N = require(path.join(ROOT, "lib", "picNumbers.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const NAME = "Loc475 Ava " + process.pid;
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "loc475-"));
(async () => {
  try {
    /* 1 the words name a place (pure) */
    const lib = ["Ocean Grill", "Kevins house"], known = lib.concat(["kitchen", "beach", "home"]);
    const pn = (t, k) => SC.placeNamed(t, lib, k === undefined ? known : k);
    check("placeNamed: a library location anywhere in the words, any case, the apostrophe left out", pn("send me a selfie at the ocean grill") === "Ocean Grill" && pn("at Kevin's house please") === "Kevins house");
    check("...a known place only after at / in / to … (\"at the beach\"); home when going / at home; nothing in \"in your red dress\"",
      pn("selfie at the beach") === "beach" && pn("let's go home") === "home" && pn("a selfie in your red dress") === "" && pn("a beach umbrella") === "");
    check("...the words' fallback (library names only): \"a woman at a restaurant\" names none", pn("a woman at a restaurant", []) === "");

    /* 2 a shot */
    E.useBase(TMP); E.resetMigrate();
    const png = path.join(TMP, "p.png"); fs.writeFileSync(png, PNG);
    const og = E.saveLocation({ name: "Ocean Grill", kind: "restaurant" });
    let l = E.locById(og.id); const ent = l.subs.find((s) => s.name === "Entrance") || l.subs[0], bar = l.subs.find((s) => s.name === "Bar");
    E.addMedia({ loc: og.id, sub: ent.id }, png, "entrance.png", "a glass door under a neon sign");
    if (bar) E.addMedia({ loc: og.id, sub: bar.id }, png, "bar.png", "a long wooden bar with stools");
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she" }));
    const dd = C.datasetDir(NAME); fs.mkdirSync(dd, { recursive: true }); for (const f of ["a01.png", "a02.png"]) fs.writeFileSync(path.join(dd, f), PNG);
    const dir = M.mindDir(NAME);
    const shot = async (llm, turns) => {
      fs.rmSync(path.join(dir, "day"), { recursive: true, force: true });   // a fresh day: at home
      return S.prompt(core, { name: NAME, kind: "image", turns: turns || [], complete: async () => ({ ok: true, text: llm }) });
    };
    const envOf = (r) => (r.refs || []).filter((x) => x.role === "environment").map((x) => x.why);
    const a = await shot("NOW: smiling\nSAY: hi\nPROMPT: a selfie of a young woman at the Ocean Grill restaurant", [{ role: "user", content: "send me a selfie at the Ocean Grill" }]);
    check("you ask for a selfie AT the 🌍 location (its LLM says no move): the place's picture goes, no \"At home.\"",
      envOf(a).join() === "Ocean Grill - Entrance" && !/At home/.test(a.prompt), { env: envOf(a), prompt: a.prompt });
    check("...said as the place: \"The location is Ocean Grill - Entrance (a glass door under a neon sign) in image ⟦3⟧ - the woman is there: the same place, background and light as in image ⟦3⟧.\"",
      /The location is Ocean Grill - Entrance \(a glass door under a neon sign\) in image \u27e63\u27e7 - the woman is there: the same place, background and light as in image \u27e63\u27e7\.$/.test(a.prompt) && !/With Ocean Grill/.test(a.prompt), a.prompt);
    const b = await shot("NOW: \nSAY: hi\nPROMPT: a selfie of a woman sitting in Ocean Grill");
    check("its words name the 🌍 location (no NOW:, nothing asked): the place's picture goes, no \"At home.\"", envOf(b).join() === "Ocean Grill - Entrance" && !/At home/.test(b.prompt), { env: envOf(b), prompt: b.prompt });
    const c = await shot("NOW: we just walked into the Ocean Grill\nSAY: here\nPROMPT: a selfie at the restaurant", [{ role: "user", content: "lets go to ocean grill" }]);
    check("its NOW: line says it went there: the place's picture (as before)", envOf(c).join() === "Ocean Grill - Entrance", envOf(c));
    if (bar) {
      const d = await shot("NOW: \nSAY: cheers\nPROMPT: a selfie of a woman with a drink", [{ role: "user", content: "send me a pic from the bar at Ocean Grill" }]);
      check("a part named (\"the bar at Ocean Grill\"): THAT part's picture", envOf(d).join() === "Ocean Grill - Bar", { env: envOf(d), prompt: d.prompt });
    }
    const day = JSON.parse(fs.readFileSync(path.join(dir, "day", "now.json"), "utf8"));
    check("the shot moves its day there (the next one keeps to it)", day.where && day.where.place === "Ocean Grill", day.where);
    const h = await shot("NOW: \nSAY: hi\nPROMPT: a selfie of a woman on the couch");
    check("nothing names a place: at home as before (no library picture)", !envOf(h).length, envOf(h));

    /* 3 the numbers */
    const q = a.prompt;
    check("resolve: the location's picture sent as image 5 -> both numbers 5", /in image 5 - the woman is there: the same place, background and light as in image 5\.$/.test(N.resolve(q, { 1: 1, 2: 2, 3: 5 })), N.resolve(q, { 1: 1, 2: 2, 3: 5 }));
    check("resolve: the location's picture did not load -> its sentence goes whole", !/location|in image \u27e6|image 3/.test(N.resolve(q, { 1: 1, 2: 2 })), N.resolve(q, { 1: 1, 2: 2 }));
    const src = fs.readFileSync(path.join(ROOT, "static", "charselfie.js"), "utf8");
    const page = vm.runInNewContext(src.slice(src.indexOf("  function picResolve(prompt, map) {"), src.indexOf("  function numbered(prompt, list, only) {")) + "; picResolve");
    check("the page's picResolve = resolve on the location sentence", [{ 1: 1, 2: 2, 3: 5 }, { 1: 1, 2: 2 }, {}].every((m) => page(q, m) === N.resolve(q, m)));
    check("a pictured room of its own: \"The location is the kitchen in image ⟦2⟧\"", /The location is the kitchen in image \u27e62\u27e7 - the woman is there/.test(N.number("a selfie of a woman in the kitchen", [{ role: "person" }, { role: "environment", why: "Kitchen" }])));
    const SS = require(path.join(ROOT, "lib", "shotSteps.js")), Pk = (k, w) => ({ role: k, why: w, url: "/" + w });
    const st = SS.plan({ prompt: "a selfie", two: [Pk("person", "a"), Pk("person", "b")], locs: [Pk("environment", "Ocean Grill - Entrance")], noun: "woman", her: "her" });
    check("🪜 steps: the place step names the 🌍 location too - \"Put the woman in image ⟦1⟧ into the entrance of Ocean Grill in image ⟦4⟧\"", /^Put the woman in image \u27e61\u27e7 into the entrance of Ocean Grill in image \u27e64\u27e7\./.test(st[1].prompt), st[1].prompt);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove(NAME); } catch (e) { /* left */ }
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
