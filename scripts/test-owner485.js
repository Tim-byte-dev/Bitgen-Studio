#!/usr/bin/env node
/* 3.485.0 - Tim (21 Dec): "it would be better to have a dropdown of characters to the top of the location being added or edited, with list of
 * names belongs to, add "public" for all character ownership, "unknown" for an unknown character.. if our character meets another character
 * that owns the "petshop" then that character can be added to a list of NPC's". lib/envOwners.js (owners + 👥 NPCs), lib/envLibrary.js
 * (homeFor / autoAssign use the owner), lib/characterMind.js (the talk told whose place it is; NPC: lines -> the list). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js")), O = require(path.join(ROOT, "lib", "envOwners.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "owner485-")); E.useBase(TMP); E.resetMigrate();
const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), D = require(path.join(ROOT, "lib", "characterDay.js")), core = require(path.join(ROOT, "lib", "core.js"));
const A = "Ryo" + process.pid, B = "Kvo" + process.pid, made = [];
(async () => {
  try {
    for (const n of [A, B]) { C.writeProfile(Object.assign(C.blank(n), { name: n, type: "person", llm_file: "x.gguf" })); made.push(n); }
    // pure
    check("clean: public / unknown / a character / an NPC by id or name", O.clean("Public") === "public" && O.clean("?") === "unknown" && O.clean("Riley") === "char:Riley" && O.clean("char:Riley") === "char:Riley" && O.clean("") === "");
    const pr = O.parseNpc("Oh hi! This is Sarah.\nNPC: Sarah Bloom | a cheerful woman in her fifties, green apron | owner\nNPC: Tom | her nephew, stacks the shelves");
    check("parseNpc: the NPC: lines taken out of the reply; name, who they are, owner or not", pr.text === "Oh hi! This is Sarah." && pr.npcs.length === 2 && pr.npcs[0].name === "Sarah Bloom" && pr.npcs[0].owner && !pr.npcs[1].owner && /green apron/.test(pr.npcs[0].description), pr);
    // owners
    const house = E.saveLocation({ name: "The Lane house", kind: "house" }), shop = E.saveLocation({ name: "Pet shop", kind: "shop", description: "puppies in the window" }), park = E.saveLocation({ name: "City park", kind: "park" });
    O.setOwner(house.id, "char:" + A);
    check("Belongs to a character, a house: it is theirs AND their home (profile.home_location; homeFor)", E.locById(house.id).owner === "char:" + A && C.readProfile(A).home_location === house.id && E.homeFor(C.readProfile(A)).loc.id === house.id);
    O.setOwner(shop.id, "char:" + B);
    check("…a shop: theirs, not their home", E.locById(shop.id).owner === "char:" + B && !C.readProfile(B).home_location);
    O.setOwner(house.id, "public");
    check("the house made Public: the old owner's home goes with it", E.locById(house.id).owner === "public" && !C.readProfile(A).home_location && E.homeFor(C.readProfile(A)) === null);
    let threw = ""; try { O.setOwner(park.id, "char:Nobody" + process.pid); } catch (e) { threw = e.message; }
    check("…a character who does not exist refused", /no character/.test(threw), threw);
    O.setOwner(park.id, "public"); O.setOwner(shop.id, "unknown");
    const named = E.saveLocation({ name: A + "'s flat", kind: "apartment" });
    check("autoAssign (named for one character, owner not said): Belongs to = them, and their home (an apartment)", E.autoAssign(named).join() === A && E.locById(named.id).owner === "char:" + A && C.readProfile(A).home_location === named.id);
    const pub = E.saveLocation({ name: A + "'s cafe", kind: "cafe", owner: "public" });
    check("…not when its Belongs to was said (Public stays)", E.autoAssign(pub).length === 0 && E.locById(pub.id).owner === "public");
    const pubHouse = E.saveLocation({ name: B + "'s house", kind: "house", owner: "unknown" });
    check("a location named for B but owned by someone unknown is NOT B's home by its name", E.homeFor(C.readProfile(B)) === null);
    // what the talk is told
    const N = O.npcs();
    check("talkBlock: public / unknown (how to name the owner it meets - an NPC: line) / yours / someone else's / not said",
      /public place/.test(O.talkBlock(E.locById(park.id), N)) && /nobody knows yet who owns Pet shop[\s\S]*NPC: <their name> \| <who they are[\s\S]*\| owner/.test(O.talkBlock(E.locById(shop.id), N))
      && /is yours/.test(O.talkBlock(E.locById(named.id), N, A)) && new RegExp("belongs to " + A).test(O.talkBlock(E.locById(named.id), N, B)) && O.talkBlock(E.locById(pubHouse.id) && Object.assign({}, E.locById(pubHouse.id), { owner: "" }), N) === "");
    // a real talk at the pet shop (its owner unknown)
    const dir = M.mindDir(B); fs.mkdirSync(dir, { recursive: true });
    D.fromTalk(dir, { name: B }, "where are you?", "I'm at the Pet shop.", Date.now());
    let seen = null;
    const j = await M.talk(core, { name: B, text: "who runs that place?", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "I just met the owner - she's lovely!\nNPC: Sarah Bloom | a cheerful woman in her fifties, grey bob, green apron | owner" }; }, agentRun: async (y) => ({ ok: true, text: "I just met the owner - she's lovely!\nNPC: Sarah Bloom | a cheerful woman in her fifties, grey bob, green apron | owner", steps: [] }) });
    const sys = seen ? seen.messages[0].content : "", sarah = O.npcs().find((n) => n.name === "Sarah Bloom");
    check("the talk at the Pet shop: its model told nobody knows who owns it (and how to name them)", /WHOSE PLACE: nobody knows yet who owns Pet shop/.test(sys), (/WHOSE PLACE[^\n]*/.exec(sys) || [])[0] || sys.slice(-300));
    check("…its NPC: line: out of the reply; Sarah Bloom in the 👥 list (met by B at the Pet shop), the Pet shop hers now; the answer says who it met",
      j.ok && !/NPC:/.test(j.reply) && sarah && sarah.met.some((m) => m.by === B && m.where === "Pet shop") && E.locById(shop.id).owner === "npc:" + sarah.id && j.npcs.length === 1 && j.npcs[0].owns === "Pet shop", { reply: j.reply, npcs: j.npcs, owner: E.locById(shop.id).owner });
    seen = null;
    await M.talk(core, { name: B, text: "say hi to her", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "Hi Sarah!" }; }, agentRun: async () => ({ ok: true, text: "Hi Sarah!", steps: [] }) });
    check("the next talk there: told the Pet shop belongs to Sarah Bloom and who she is (the same NPC next time)", seen && /WHOSE PLACE: Pet shop belongs to Sarah Bloom - a cheerful woman/.test(seen.messages[0].content));
    O.removeNpc(sarah.id);
    check("deleting the NPC: the Pet shop's owner is ❓ Unknown again", E.locById(shop.id).owner === "unknown" && !O.npcs().some((n) => n.name === "Sarah Bloom"));
    // the routes + the dock
    const R = fs.readFileSync(path.join(ROOT, "routes", "envLibrary.js"), "utf8"), DK = fs.readFileSync(path.join(ROOT, "ext", "envdock", "envdock.js"), "utf8");
    check("routes: do owner / remove-npc, POST /api/env/npc, the NPC list in /api/env", /b\.do === "owner"/.test(R) && /b\.do === "remove-npc"/.test(R) && /app\.post\("\/api\/env\/npc"/.test(R) && /npcs: require\("\.\.\/lib\/envOwners"\)\.npcs\(\)/.test(R));
    check("the 🌍 dock: 👤 Belongs to at the TOP of the location (Public, Unknown, the characters, the NPCs, ＋ a new NPC) and a 👥 NPCs tab", /E\.innerHTML = ownerRow\(/.test(DK) && /🌐 Public - everyone's/.test(DK) && /❓ Unknown - someone not met yet/.test(DK) && /__newnpc/.test(DK) && /function paintNpc/.test(DK));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    for (const n of made) { try { fs.rmSync(M.mindDir(n), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(n); } catch (e) { /* left */ } }
    E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
