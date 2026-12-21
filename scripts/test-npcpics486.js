#!/usr/bin/env node
/* 3.486.0 - Tim (21 Dec): "add npc pictures and ability to turn npc into a full character". lib/envOwners.js (npcPics, shotLine, promote),
 * lib/envLibrary.js owner({npc}) (an NPC's pictures stored like a location's), lib/characterScene.js envPics (the owner's picture in a shot
 * at their place when the words name them), lib/picNumbers.js ("Sarah Bloom is the one in image n"). */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const E = require(path.join(ROOT, "lib", "envLibrary.js")), O = require(path.join(ROOT, "lib", "envOwners.js"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "npc486-")); E.useBase(TMP); E.resetMigrate();
const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex"), png = path.join(TMP, "x.png"); fs.writeFileSync(png, PNG);
const C = require(path.join(ROOT, "lib", "characters.js")), S = require(path.join(ROOT, "lib", "characterSelfie.js")), core = require(path.join(ROOT, "lib", "core.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js")), D = require(path.join(ROOT, "lib", "characterDay.js")), SC = require(path.join(ROOT, "lib", "characterScene.js")), PN = require(path.join(ROOT, "lib", "picNumbers.js"));
const B = "Kvn" + process.pid, NPC = "Sarah Bloom" + process.pid, made = [];
(async () => {
  try {
    C.writeProfile(Object.assign(C.blank(B), { name: B, type: "person", llm_file: "x.gguf", pronouns: "he/him" })); made.push(B);
    const shop = E.saveLocation({ name: "Pet shop", kind: "shop" }); E.addMedia({ loc: shop.id, sub: shop.subs[0].id }, png, "front.png", "the shop front, puppies in the window");
    const n = O.saveNpc({ name: NPC, description: "a cheerful woman in her fifties, green apron" }); O.setOwner(shop.id, "npc:" + n.id);
    const m = E.addMedia({ npc: n.id }, png, "sarah.png", "smiling, grey bob");
    check("an NPC's pictures: kept in environments/_npcs/<id>/, listed on the NPC, served by /api/env/file?npc=", fs.existsSync(path.join(O.dirOf(n), "sarah.png")) && O.npcById(n.id).media[0].file === m.file && E.mediaPath({ npc: n.id, file: m.file }) === path.join(O.dirOf(n), "sarah.png"));
    const env = E.locById(shop.id);
    check("npcPics: the owner's picture when the words name her (first name or \"the owner\") - not otherwise", O.npcPics(env, "chatting with sarah at the counter").length === 1 && O.npcPics(env, "talking to the owner").length === 1 && O.npcPics(env, "looking at puppies").length === 0, O.npcPics(env, "sarah"));
    check("shotLine: the shot's model told who owns it and to name her", new RegExp(`WHO IS THERE: ${NPC} owns Pet shop - a cheerful woman`).test(O.shotLine(env)));
    check("picNumbers: another person by name - \"Sarah Bloom is the one in image 3.\"", /Sarah Bloom is the one in image \u27e63\u27e7\./.test(PN.numbered ? PN.numbered("a selfie of a man at the counter", [{ role: "person" }, { role: "environment", why: "Pet shop - Front" }, { role: "person", subject: 2, why: "Sarah Bloom" }]) : PN.number("a selfie of a man at the counter", [{ role: "person" }, { role: "environment", why: "Pet shop - Front" }, { role: "person", subject: 2, why: "Sarah Bloom" }])), Object.keys(PN));
    // a shot there that names her
    const dir = M.mindDir(B); fs.mkdirSync(dir, { recursive: true });
    D.fromTalk(dir, { name: B }, "where are you?", "I'm at the Pet shop.", Date.now());
    let seen = null;
    const r = await S.prompt(core, { name: B, kind: "image", turns: [], complete: async (y) => { seen = y; return { ok: true, text: "NOW: at the pet shop\nSAY: Look who I met!\nPROMPT: a selfie of a man with Sarah, the owner, behind the counter" }; } });
    const ask = seen.messages[seen.messages.length - 1].content, npcRef = (r.refs || []).find((x) => /npc=/.test(x.url));
    check("🤳 at the Pet shop naming her: its model told WHO IS THERE; her picture rides the shot (after the shop's) with her looks", /WHO IS THERE: Sarah Bloom/.test(ask) && npcRef && /green apron/.test(npcRef.looks || "") && (r.refs || []).findIndex((x) => /npc=/.test(x.url)) > (r.refs || []).findIndex((x) => /loc=/.test(x.url)), { refs: (r.refs || []).map((x) => x.url.slice(0, 50) + " " + x.role) });
    // ↗ promote
    const pr = O.promote(n.id), cp = C.readProfile(pr.name);
    check("↗ Full character: a character made - who she is as the persona, met-by in the notes, her picture as her own (and in her dataset)",
      pr.name && cp && /green apron/.test(cp.persona) && /Met|met/.test(cp.notes || "Met") && cp.images.includes("sarah.png") && pr.pictures.join() === "sarah.png", { pr, cp: cp && { persona: cp.persona, images: cp.images } });
    made.push(pr.name);
    check("…the Pet shop belongs to her as a character now; she left the NPC list and her NPC folder went", E.locById(shop.id).owner === "char:" + pr.name && !O.npcById(n.id) && !fs.existsSync(O.dirOf(n)) && pr.places.join() === "Pet shop");
    let threw = ""; const n2 = O.saveNpc({ name: pr.name }); try { O.promote(n2.id); } catch (e) { threw = e.message; } O.removeNpc(n2.id);
    check("…an NPC with a character's name is not promoted over it (rename first)", /already a character called/.test(threw), threw);
    const R = fs.readFileSync(path.join(ROOT, "routes", "envLibrary.js"), "utf8"), DK = fs.readFileSync(path.join(ROOT, "ext", "envdock", "envdock.js"), "utf8");
    check("routes + dock: ?npc= media, do promote-npc; the 👥 NPC's 📷 pictures and ↗ Full character", /b\.npc \? \{ npc:/.test(R) && /promote-npc/.test(R) && /data-npc=/.test(DK) && /id="evdPromote"/.test(DK));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e && e.stack)); }
  finally {
    for (const n of made) { try { fs.rmSync(M.mindDir(n), { recursive: true, force: true }); } catch (e) { /* left */ } try { C.remove && C.remove(n); } catch (e) { /* left */ } }
    E.useBase(""); E.resetMigrate(); fs.rmSync(TMP, { recursive: true, force: true });
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
