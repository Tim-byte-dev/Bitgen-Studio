#!/usr/bin/env node
/* 3.461.0 - Tim (19 Dec): "the character is still not interacting with their assets that are in the pictures and the environment/location
 * is still random" + "and still not wearing whats in the wardrobe only" + "she sent a message to kevin asking who is the best person to
 * design business cards instead of saying to kevin, tim is looking to design some business cards".
 *  1. lib/characterScene.js: WHERE it is (its day's place, else home) is told to its LLM, said in the prompt, its picture a reference;
 *     its things in the shot are USED in the words.
 *  2. lib/characterLook.js onlyWardrobe: clothes the shot's words made up are swapped for what it has on (from its wardrobe).
 *  3. lib/characterTeam.js: a HANDOFF carries a note about Tim in the third person (briefOk / briefFrom), sent to the specialist. */
"use strict";
const path = require("path"), fs = require("fs");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const SC = require(path.join(ROOT, "lib", "characterScene.js")), L = require(path.join(ROOT, "lib", "characterLook.js")), T = require(path.join(ROOT, "lib", "characterTeam.js"));
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), CP = require(path.join(ROOT, "lib", "characterPictures.js"));
const NAME = "Scene461 Mia " + process.pid;
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
(async () => {
  try {
    // ---- 1. the pure parts
    check("whereAsk: the shot is taken THERE, no made-up place, a move goes on the NOW: line",
      /WHERE YOU ARE: in the kitchen at home\. The shot is taken THERE/.test(SC.whereAsk({ place: "kitchen", words: "in the kitchen at home" })) && /Don't make up another place/.test(SC.whereAsk({ place: "home", words: "at home" })) && SC.whereAsk(null) === "");
    check("inPlace: the place said when the prompt leaves it out; left alone when it says it",
      /In the kitchen at home\.$|in the kitchen at home\.$/i.test(SC.inPlace("a woman smiles at the camera", { place: "kitchen", words: "in the kitchen at home" }))
      && SC.inPlace("a woman smiles in her kitchen", { place: "kitchen", words: "in the kitchen at home" }) === "a woman smiles in her kitchen");
    const things = [{ id: "a1", item: "Fridge", role: "object" }, { id: "a2", item: "Dog", role: "object" }, { id: "r1", item: "Kitchen", role: "environment" }];
    const used = SC.useLines("a woman stands beside a tall silver fridge, her dog at her feet", things, { pronouns: "she/her" });
    check("useLines: its objects in the shot are USED (the fridge held open, the dog petted); a place is not 'used'",
      /She holds her fridge open\./.test(used) && /She pets her dog\./.test(used) && !/kitchen/i.test(used.split("feet")[1] || ""), used);
    check("useLines: a thing already in use in the words is left as it is", SC.useLines("she opens her fridge and smiles", things.slice(0, 1), {}) === "she opens her fridge and smiles");
    check("placePics: home = its accommodation picture, a room = that room's - as an environment reference",
      SC.placePics("home", [{ id: "h", note: "accommodation.info", item: "Flat" }, { id: "k", note: "rooms.info", item: "Kitchen" }]).map((x) => x.id + ":" + x.role).join() === "h:environment"
      && SC.placePics("kitchen", [{ id: "h", note: "accommodation.info", item: "Flat" }, { id: "k", note: "rooms.info", item: "Kitchen" }]).map((x) => x.id).join() === "k");

    // ---- 2. the wardrobe only
    const red = { id: "w1", label: "Red dress - long satin" };
    // 3.464.3: every clothes phrase = the ONE description of what it has on (it kept "a dress" phrases before - another dress than the picture)
    check("onlyWardrobe: clothes its words made up (white t-shirt and blue jeans) -> what it has on, from its wardrobe",
      L.onlyWardrobe("a selfie of a woman in a white t-shirt and blue jeans, smiling in her kitchen", red) === "a selfie of a woman wearing the red dress, long satin, smiling in her kitchen", L.onlyWardrobe("a selfie of a woman in a white t-shirt and blue jeans, smiling in her kitchen", red));
    check("onlyWardrobe: a phrase that says it word for word stays; another dress (a short blue one) is swapped; no clothes = untouched",
      L.onlyWardrobe("a woman wearing the red dress, long satin in the kitchen", red) === "a woman wearing the red dress, long satin in the kitchen" && L.onlyWardrobe("a woman in a short blue dress in the kitchen", red) === "a woman wearing the red dress, long satin in the kitchen" && L.onlyWardrobe("a woman in the park", red) === "a woman in the park");
    const two = L.onlyWardrobe("a woman in a grey hoodie and a leather jacket, smiling", red);
    check("onlyWardrobe: two made-up garments go, what it has on said once", two === "a woman wearing the red dress, long satin, smiling", two);
    const wt = L.wornText({ text: "Red dress - long satin" }, [{ looks: "" }, { looks: "a long red satin slip dress with thin straps." }]);
    check("wornText: the wardrobe line + the description under its picture; no description = the line", wt === "red dress (a long red satin slip dress with thin straps)" && L.wornText({ text: "Red dress - long satin" }, []) === "red dress, long satin", wt);
    check("onlyWardrobe with the picture's words: another dress -> exactly the picture's description", L.onlyWardrobe("a woman in a short blue dress", red, wt) === "a woman wearing the red dress (a long red satin slip dress with thin straps)");

    // ---- 3. the hand-off note
    const SAM = { name: "Sam Lee", speaks: "Sam" }, KEV = { name: "Kevin Smith", speaks: "Kev", specialty: "graphic designer" };
    const ho = T.parseHandoff("Kev's your man for that.\nHANDOFF: Kevin Smith | Tim is looking to get some business cards designed", [KEV], { me: SAM.name });
    check("parseHandoff: the note after | rides along (third person, about Tim)", ho.handoff && ho.handoff.to === "Kevin Smith" && ho.handoff.brief === "Tim is looking to get some business cards designed." && ho.text === "Kev's your man for that.", ho);
    const bad = T.parseHandoff("HANDOFF: Kevin Smith | Who is the best person to design business cards for Tim?", [KEV], { me: SAM.name });
    check("parseHandoff: a note asking them 'who is best' is dropped (the mind writes one from Tim's words)", bad.handoff && !bad.handoff.brief, bad);
    check("briefFrom: Tim's question turned round - 'who is the best person to design business cards?' -> Tim is looking for someone to design business cards.",
      T.briefFrom("who is the best person to design business cards?") === "Tim is looking for someone to design business cards." && T.briefFrom("who can design business cards for me?") === "Tim is looking for someone to design business cards for him.");
    check("briefFrom: 'I need …' -> 'Tim needs …'; anything else quoted after 'Tim is looking for help with this'",
      T.briefFrom("I need some business cards designed") === "Tim needs some business cards designed." && /^Tim is looking for help with this: "can you sort out my website"$/.test(T.briefFrom("can you sort out my website")));
    const tb = T.teamBlock({ name: "Sam Lee", specialty: "executive assistant" }, [KEV], "");
    check("teamBlock: the HANDOFF line asks for the note to them about Tim", /HANDOFF: <their name> \| <one sentence TO them saying what Tim wants/.test(tb) && /never asking them who is best/.test(tb));
    const MD = fs.readFileSync(path.join(ROOT, "lib", "characterMind.js"), "utf8"), PT = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "pttalk.js"), "utf8"), QC = fs.readFileSync(path.join(ROOT, "static", "quickchat.js"), "utf8");
    check("the mind writes the note when its LLM wrote none; both chats send the note, shown as ↪ who → whom",
      /handoff\.brief = TM\.briefFrom\(text\)/.test(MD) && /root\.chatSend\(note, \{ shown: /.test(PT) && /S\.shown = `↪ /.test(QC) && /return send\(note\)/.test(QC));

    // ---- 4. a shot: her day says the kitchen, her fridge in it, her red dress on - and her LLM wrote a beach and jeans
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", llm_file: "x.gguf", pronouns: "she/her" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "assets.info"), "Fridge - a tall silver fridge\n");
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "Red dress - a long red satin dress\n");
    fs.writeFileSync(path.join(dir, "rooms.info"), "Kitchen - white tiles, a window over the sink\n");
    fs.writeFileSync(path.join(dir, "accommodation.info"), "a two-bedroom flat | Brunswick, top floor\n");
    const tmp = path.join(require("os").tmpdir(), "scene461.png"); fs.writeFileSync(tmp, PNG);
    CP.add(dir, "assets.info", "Fridge", tmp, "fridge.png", Date.now()); CP.add(dir, "rooms.info", "Kitchen", tmp, "kitchen.png", Date.now());
    CP.add(dir, "accommodation.info", "a two-bedroom flat", tmp, "flat.png", Date.now());
    let seen = null;
    const r = await S.prompt(core, { name: NAME, kind: "image", turns: [{ role: "user", content: "send me a selfie in your red dress" }],
      complete: async (y) => { seen = y; return { ok: true, text: "NOW: making a snack\nSAY: Snack time!\nPROMPT: a selfie of a woman in a white t-shirt and jeans, standing next to a tall silver fridge, smiling" }; } });
    const lastAsk = seen && seen.messages[seen.messages.length - 1].content;
    check("its LLM is told WHERE IT IS (home - its flat) and that its things are in use; no 'think about where you would be'",
      /WHERE YOU ARE: at home - a two-bedroom flat \(Brunswick, top floor\)/.test(lastAsk) && /YOUR THINGS IN THE SHOT ARE IN USE/.test(lastAsk) && !/where you would be/.test(lastAsk), lastAsk && lastAsk.slice(-900));
    check("the shot: the place said (at home), its fridge in use, and its red dress - not the t-shirt and jeans its LLM wrote",
      r.ok && /at home/i.test(r.prompt) && /She holds her fridge open/.test(r.prompt) && /Red dress/i.test(r.prompt) && !/t-shirt|jeans/i.test(r.prompt) && r.place === "home", r.prompt);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove && C.remove(NAME); } catch (e) { /* left */ } try { fs.rmSync(M.mindDir(NAME), { recursive: true, force: true }); } catch (e) { /* left */ } }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
