#!/usr/bin/env node
// 3.451.0 - 📓 a character's day (lib/characterDay.js). Tim (17 Dec, verbatim): "can you add a daily log for the character, so they know what
// they are wearing currently, where they are and went, so they don't change the scene or their clothes or assets and the scene doesn't drift"
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (c, m, got) => { if (c) { pass++; console.log("PASS", m); } else { fail++; console.log("FAIL", m, got === undefined ? "" : JSON.stringify(got).slice(0, 700)); } };
const D = require(path.join(ROOT, "lib/characterDay"));
const C = require(path.join(ROOT, "lib/characters")), M = require(path.join(ROOT, "lib/characterMind")), N = require(path.join(ROOT, "lib/characterNotes"));
const CP = require(path.join(ROOT, "lib/characterPictures")), L = require(path.join(ROOT, "lib/characterLook")), S = require(path.join(ROOT, "lib/characterSelfie")), core = require(path.join(ROOT, "lib/core"));

// ---- where the words put it (pure)
const K = ["kitchen", "corner shop"];
const P = (t) => D.placeIn(t, K);
ok(P("we're at the beach now") === "beach" && P("I'm in the kitchen making coffee") === "kitchen" && P("just got back home") === "home" && P("walked into the bakery") === "bakery", "where it IS: at the beach / in the kitchen / back home / walked into the bakery");
ok(P("I love the beach") === "" && P("I'm going to the beach later") === "" && P("let's go to the park") === "" && P("I want to go to the gym") === "", "…not where it only loves, plans or wants to go");
ok(P("went to the corner shop for milk") === "corner shop", "a place from its own notes (places.info) - the corner shop");
ok(P("in the kitchen, then we're at the beach") === "beach", "the LAST place it says");

(async () => {
  const NM = "Day451 Riley " + process.pid;
  try { C.remove(NM); } catch (e) { /* none */ }
  C.writeProfile(Object.assign(C.blank(NM), { name: NM, type: "person", age: 30, llm_file: "stand-in.gguf", bitgen: { speaksAs: "Riley" } }));
  const dir = M.mindDir(NM); fs.mkdirSync(dir, { recursive: true });
  try {
    N.saveNote(NM, "rooms.info", { lines: [{ text: "Kitchen", detail: "white tiles" }] });
    const sv = N.saveNote(NM, "wardrobe.info", { lines: [{ text: "Black dress", detail: "silk" }, { text: "Red dress", detail: "long, satin" }] });
    N.saveNote(NM, "assets.info", { lines: [{ text: "Fridge", detail: "silver" }] });
    const png = path.join(os.tmpdir(), "d451-" + process.pid + ".png"); fs.writeFileSync(png, Buffer.from("89504e470d0a1a0a", "hex"));
    CP.add(dir, "assets.info", "Fridge", png, "o.png"); CP.setState(dir, CP.list(dir)[0].id, "open");
    CP.add(dir, "assets.info", "Fridge", png, "c.png"); CP.setState(dir, CP.list(dir)[1].id, "closed");
    L.save(dir, Object.assign(L.fresh(+new Date(2026, 11, 17, 8, 0)), { outfit: { text: "Black dress - silk", id: sv.lines[0].id, since: +new Date(2026, 11, 17, 8, 0) } }));
    let lastSys = "";
    const talk = async (text, reply, at) => {
      const j = await M.talk(core, { name: NM, text, turns: [], now: at, complete: async (o) => { lastSys = o.messages[0].content; return { ok: true, text: reply }; }, agentRun: async () => ({ ok: true, text: reply, steps: [] }) });
      return j;
    };
    const T = (h, m) => new Date(2026, 11, 17, h, m || 0);
    await talk("morning!", "Morning! I'm in the kitchen making coffee.", T(9, 10));
    let d = D.today(dir, T(9, 11));
    ok(d.now.where.place === "kitchen" && d.lines.some((l) => /^09:10  in the kitchen/.test(l)), "a talk: \"I'm in the kitchen\" -> right now in the kitchen, the day's log says when (\"09:10  in the kitchen\")", d);
    await talk("open the fridge", "Opening the fridge - look, it's full of fruit!", T(9, 15));
    d = D.today(dir, T(9, 16));
    ok(d.now.things.some((x) => x.item === "Fridge" && x.state === "open"), "\"open the fridge\": her Fridge (open) is around her now", d.now.things);
    await talk("what are you up to?", "Just pouring juice.", T(9, 20));
    ok(/TODAY SO FAR[\s\S]*09:10  in the kitchen/.test(lastSys) && /RIGHT NOW: you are in the kitchen \(for 10 min\); wearing Black dress - silk; with your Fridge \(open\)/.test(lastSys) && /KEEP TO IT/.test(lastSys),
      "the next talk's prompt: today so far + RIGHT NOW (in the kitchen, the black dress, the fridge open) + keep to it", lastSys.split("TODAY SO FAR")[1]);
    await talk("put on your red dress", "Okay, one sec!", T(9, 30));
    d = D.today(dir, T(9, 31));
    ok(/^Red dress/.test(d.now.wearing) && d.lines.some((l) => /changed into Red dress/.test(l)), "\"put on your red dress\": she has it on (her look), the log says she changed", d);
    ok(/wearing Red dress/.test(lastSys), "…already in the prompt of that very answer");
    // a shot keeps to the day
    let ask = "";
    const sh = await S.prompt(core, { name: NM, kind: "image", now: T(9, 40), turns: [{ role: "user", content: "send me a selfie" }], complete: async (o) => { ask = o.messages[0].content; return { ok: true, text: "NOW: in the kitchen\nSAY: here!\nPROMPT: a selfie of a 30-year-old woman in a red satin dress in her white-tiled kitchen, the fridge open behind her" }; } });
    ok(/RIGHT NOW: you are in the kitchen[^\n]*wearing Red dress[^\n]*Fridge \(open\)/.test(ask), "a 🤳: its ask has RIGHT NOW (the kitchen, the red dress, the fridge open)", ask.split("RIGHT NOW")[1]);
    d = D.today(dir, T(9, 41));
    ok(sh.ok && d.lines.some((l) => /^09:40  🤳 a selfie in the kitchen/.test(l)) && /red dress/.test((d.now.scene || {}).text || "") /* 3.464.3: the wardrobe line's words */, "…the shot into the day: the log line, and its scene kept for the next one", d);
    await talk("let's go to the beach", "Yes! Grabbing my bag.", T(10, 0));
    ok(D.today(dir, T(10, 1)).now.where.place === "kitchen", "\"let's go to the beach\" is a plan - still in the kitchen");
    await talk("we're here", "We're at the beach! The sand is so warm.", T(10, 40));
    d = D.today(dir, T(10, 41));
    ok(d.now.where.place === "beach" && !d.now.things.length && d.lines.some((l) => /kitchen -> beach/.test(l)), "\"We're at the beach!\": at the beach now, the fridge stayed in the kitchen, the log says the move", d);
    await talk("how is it?", "Lovely, the water is warm.", T(10, 50));
    ok(/RIGHT NOW: you are at the beach/.test(lastSys) && !/last shown: [^\n]*kitchen/.test(lastSys), "the next prompt: at the beach - the kitchen scene is not 'the scene as it was last shown' any more", lastSys.split("RIGHT NOW")[1]);
    // a new day
    const n2 = D.today(dir, new Date(2026, 11, 18, 7, 0));
    ok(n2.date === "2026-12-18" && n2.lines.length === 0 && n2.now.where.place === "beach" && /^Red dress/.test(n2.now.wearing), "a new day: a new log; where she is and what she wears carry on");
    // Tim's corrections (the editor)
    const R = {}; const app = { get(u, ...f) { R["GET " + u] = f.pop(); }, post(u, ...f) { R["POST " + u] = f.pop(); } };
    require(path.join(ROOT, "routes/characterDay.js")).mount(app);
    const call = (k, req) => new Promise((res) => { const r = { status() { return r; }, json(j) { res(j); } }; R[k](req, r); });
    let j = await call("POST /api/characters/day", { body: { name: NM, place: "bedroom" } });
    ok(j.ok && j.now.where.place === "bedroom" && j.lines.some((l) => /beach -> bedroom \(Tim says\)/.test(l)), "POST place: Tim says where she is - kept, logged", j.now);
    j = await call("POST /api/characters/day", { body: { name: NM, wearing: "black dress" } });
    ok(/^Black dress/.test(j.now.wearing) && /^Black dress/.test(L.load(dir, Date.now()).outfit.text), "POST wearing: the black dress put on - her look too (its picture is the clothing reference)", j.now);
    j = await call("POST /api/characters/day", { body: { name: NM, clear: true } });
    ok(!j.now.scene && !j.now.things.length && j.now.where.place === "bedroom", "⟲ New scene: what is around and the last scene forgotten - where and what she wears stay");
    j = await call("GET /api/characters/day", { query: { name: NM } });
    ok(j.ok && Array.isArray(j.lines) && j.now, "GET /api/characters/day: the day");
    try { fs.unlinkSync(png); } catch (e) { /* gone */ }
  } catch (e) { ok(false, "crashed: " + (e.stack || e)); }
  try { C.remove(NM); } catch (e) { /* gone */ }
  const cm = fs.readFileSync(path.join(ROOT, "static/charmind.js"), "utf8");
  ok(/paintDay\(box, await api\(`\/api\/characters\/day/.test(cm) && /class="daywhere"/.test(cm) && /dayclear/.test(cm), "🏠 Home & places: the 📓 Today box (where now, wearing, around, the last scene, the day's log, ⟲ New scene)");
  console.log(`RESULT: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
