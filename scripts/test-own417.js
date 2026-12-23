#!/usr/bin/env node
/* bitGen Studio — 3.417.0 unit tests: 🎒 A CHARACTER HAS ONLY WHAT IT HAS · THE SAME PERSON IN EVERY PICTURE · 📷 📹 TIM TAKES THE SHOT.
 * Tim (16 Dec, verbatim): "the character can't mention things they don't have, if they do then add it to their assets, but limit what they
 * have to the assets,wardrobe etc. make sure the characters face,body,hair and head is always the same." and "also, allow user to take the
 * photo or video, add the buttons to the prompt chat".
 * lib/characterOwn.js (pure + files), lib/characterMind.js talk (the rule, the lines out, the things added), lib/characterSelfie.js (photo /
 * film asks, sameLine, withLook), routes/characterTalk.js (shot), the buttons. Characters of the test's own, removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const O = require(path.join(ROOT, "lib", "characterOwn.js"));
const S = require(path.join(ROOT, "lib", "characterSelfie.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Own417 Ruby Hale", D = new Date(2026, 11, 16, 15, 0);

// ---------- pure ----------
const B = O.block({ assets: ["a blue hatchback - 2015"], wardrobe: ["denim jacket"] });
check("block: what it owns, what it wears, nothing else; OWN: / WEAR: lines only for something truly new", /WHAT YOU HAVE - only this, nothing else/.test(B) && /You own: a blue hatchback - 2015/.test(B)
  && /You wear: denim jacket/.test(B) && /Never mention owning, driving, riding, wearing or using a thing of your own that is not in these lists/.test(B) && /OWN: <the thing> \| <a short detail>/.test(B) && /WEAR: <the item>/.test(B));
check("…an empty list says so", /You own: \(nothing listed yet\)/.test(O.block({})));
const pr = O.parse("Sure, I just bought one!\nOWN: a kayak | yellow, two seats\n**WEAR:** straw hat");
check("parse: OWN / WEAR lines out of the reply (bold tolerated)", pr.text === "Sure, I just bought one!" && pr.own[0].text === "a kayak" && pr.own[0].detail === "yellow, two seats" && pr.wear[0].text === "straw hat", pr);
const mn = O.mentioned("I drove my old red car to the shop with my dog, wearing my blue hoodie. My day was long and my friend came.", { assets: ["a dog - Rex"], wardrobe: [] });
check("mentioned: \"my old red car\", \"my blue hoodie\" (not in its lists); its dog is listed; my day / my friend are not things", mn.length === 2 && mn[0].text === "old red car" && mn[0].kind === "own" && mn[1].text === "blue hoodie" && mn[1].kind === "wear", mn);
check("has: its main word, plurals too", O.has(["white linen sundress - summer"], "sundress") && O.has(["cars"], "car") && !O.has(["denim jacket"], "hoodie"));

// ---------- the same person, Tim's own shots ----------
const P0 = { name: "x", age: 27, pronouns: "she/her", notes: "long auburn hair, freckles, green eyes" };
check("sameLine: the same 27-year-old woman every time, her notes, her face / body / hair / head as in the references", S.sameLine(P0) === "the same 27-year-old woman every time: long auburn hair, freckles, green eyes (her face, body, hair and head exactly as in the reference pictures)", S.sameLine(P0));
check("withLook: \"Always <the same person>.\" then \"Right now: <the look>.\" - each once", S.withLook("a photo of her in a park.", "wearing denim jacket", "the same woman") === "a photo of her in a park. Always the same woman. Right now: wearing denim jacket."
  && S.withLook("x. Always the same woman. Right now: wearing denim jacket.", "wearing denim jacket", "the same woman") === "x. Always the same woman. Right now: wearing denim jacket.");
check("asks: 📷 photo (Tim holds the camera, not a selfie), 📹 film; askKey picks them", /Tim is taking a PHOTO OF YOU/.test(S.ASK.photo) && /not a selfie - no phone in your hand/.test(S.ASK.photo) && /Tim is FILMING YOU/.test(S.ASK.film)
  && S.askKey("image", "photo") === "photo" && S.askKey("video", "photo") === "film" && S.askKey("video", "selfie") === "video" && S.askKey("image") === "image" && /only your wardrobe/.test(S.ASK.photo));
check("fallback for Tim's shots: taken by a friend from a few metres away", /a photo of a 27-year-old person taken by a friend/.test(S.fallbackPrompt({ age: 27, type: "person" }, "image", "photo")) && /is filmed by a friend/.test(S.fallbackPrompt({ type: "person" }, "video", "photo")));

(async () => {
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, type: "person", age: 31, pronouns: "she", notes: "short silver pixie cut, tall", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ruby" } }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "assets.info"), "# what I own\na blue hatchback | 2015\n");
    fs.writeFileSync(path.join(dir, "wardrobe.info"), "denim jacket\n");
    let seen = null;
    const r = await M.talk(core, { name: NAME, text: "what did you do today?", turns: [], now: D, complete: async (y) => { seen = y; return { ok: true, text: "I took my blue hatchback to the beach and then rode my new bike home in my yellow raincoat.\nOWN: a surfboard | bought today, 7 ft" }; } });
    check("talk: the rule in its system prompt with its lists", /WHAT YOU HAVE - only this, nothing else/.test(seen.messages[0].content) && /You own: a blue hatchback - 2015/.test(seen.messages[0].content) && /You wear: denim jacket/.test(seen.messages[0].content), seen && seen.messages[0].content.slice(-700));
    check("…the OWN line is out of the reply; what it named that it had not got is ADDED (a surfboard, the new bike, the yellow raincoat)",
      r.ok && !/OWN:/.test(r.reply) && /rode my new bike/.test(r.reply) && r.owned.map((o) => o.text).sort().join("|") === "a surfboard|new bike|yellow raincoat", r.owned);
    const A = fs.readFileSync(path.join(dir, "assets.info"), "utf8"), W = fs.readFileSync(path.join(dir, "wardrobe.info"), "utf8");
    check("…assets.info / wardrobe.info: dated lines (the original bitGen's text | detail | date), the old lines kept", /a blue hatchback \| 2015/.test(A) && /a surfboard \| bought today, 7 ft \| 2026-12-1\d/.test(A) && /new bike \| said in a talk \| 2026/.test(A)
      && /denim jacket/.test(W) && /yellow raincoat \| said in a talk/.test(W), [A, W]);
    const hist = require(path.join(ROOT, "lib", "characterMind.js")).historyDays(dir).map((d) => fs.readFileSync(d.file, "utf8")).join("\n") /* 3.431.0: years / months / days */;
    check("…remembered: \"(now in my assets: a surfboard; …)\"", /now in my assets: a surfboard/.test(hist) && /wardrobe: yellow raincoat/.test(hist), hist.slice(-400));
    const r2 = await M.talk(core, { name: NAME, text: "and now?", turns: [], now: D, complete: async () => ({ ok: true, text: "Still riding my bike around, surfboard under my arm." }) });
    check("…the next time it is hers: nothing added again", r2.ok && r2.owned.length === 0, r2.owned);

    // Tim takes the photo
    let s2 = null;
    const rp = await S.prompt(core, { name: NAME, kind: "image", shot: "photo", turns: [], now: D, complete: async (y) => { s2 = y; return { ok: true, text: "NOW: nothing\nSAY: Get my good side!\nPROMPT: a photo of a 31-year-old woman leaning on a blue hatchback" }; } });
    check("📷 Tim takes her photo: the photo ask, NEVER CHANGES in her look, the shot says the same person + her look",
      rp.ok && rp.shot === "photo" && s2.messages[s2.messages.length - 1].content.startsWith(S.ASK.photo) /* 3.461.0: + WHERE YOU ARE */ && /NEVER CHANGES: your face, body, hair \(its colour, length and style\) and head are always the same/.test(s2.messages[0].content)
      && /Always the same 31-year-old woman every time: short silver pixie cut, tall \(her face, body, hair and head exactly as in the reference pictures\)/.test(rp.prompt) && /Right now: wearing /.test(rp.prompt), rp.prompt);
    const hist2 = require(path.join(ROOT, "lib", "characterMind.js")).historyDays(dir).map((d) => fs.readFileSync(d.file, "utf8")).join("\n") /* 3.431.0: years / months / days */;
    check("…remembered as Tim took a photo of her", /\(Tim took a photo of them\)/.test(hist2));
    const rv = await S.prompt(core, { name: NAME, kind: "video", shot: "photo", turns: [], now: D, complete: async (y) => { s2 = y; return { ok: false }; } });
    check("📹 Tim films her (LLM down): the film ask, the fallback filmed by a friend, her line", rv.ok && s2.messages[s2.messages.length - 1].content.startsWith(S.ASK.film) && /is filmed by a friend/.test(rv.prompt) && rv.say === "Okay, rolling!", rv);
    const rs = await S.prompt(core, { name: NAME, kind: "image", turns: [], now: D, complete: async () => ({ ok: true, text: "NOW: nothing\nSAY: Look at my new skateboard!\nPROMPT: a selfie" }) });
    check("a selfie's line naming a thing she had not got -> added too", rs.owned.some((o) => o.text === "new skateboard") && /new skateboard/.test(fs.readFileSync(path.join(dir, "assets.info"), "utf8")), rs.owned);

    // ---------- the route + the page (source) ----------
    const RT = rd("routes", "characterTalk.js"), QC = rd("static", "quickchat.js"), PT = rd("ext", "promptdock", "pttalk.js"), DK = rd("ext", "chatdock", "dock.html"), CS = rd("static", "charselfie.js"), CT = rd("ext", "chatdock", "chattabs.js"), MD = rd("lib", "characterMind.js");
    check("route: shot photo | selfie to the lib; the quick talk keeps 📷 / 📹 as your ask", /shot: b\.shot === "photo" \? "photo" : "selfie"/.test(RT) && /"📷 \(you take their photo\)"/.test(RT) && /"📹 \(you film them\)"/.test(RT));
    check("the ✨ quick prompt: 📷 / 📹 icon buttons (shown only while talking to someone) -> selfie(kind, \"photo\")", /id: "qpPhoto"[\s\S]{0,300}?text: "📷", onclick: \(\) => selfie\("image", "photo"\)/.test(QC) && /id: "qpVideo"[\s\S]{0,300}?text: "📹", onclick: \(\) => selfie\("video", "photo"\)/.test(QC)
      && /const SHOTS = \["qpSelfie", "qpVSelfie", "qpPhoto", "qpVideo"(?:, "qpImm")?\]/.test(QC) && /shot: shot \|\| "selfie"/.test(QC));
    check("the prompt chat: #chatPhoto 📷 / #chatVideo 📹 beside 🤳 🎥 (hidden until you talk with someone), wired in pttalk; a group tab hides them",
      /id="chatPhoto"[^>]*style="display:none">📷</.test(DK) && /id="chatVideo"[^>]*style="display:none">📹</.test(DK) && /\["chatPhoto", "image", "photo"\], \["chatVideo", "video", "photo"\]/.test(PT) && /"chatSelfie", "chatVSelfie", "chatPhoto", "chatVideo"(?:, "chatFilm")?(?:, "chatImm")?\]\.forEach/.test(PT)
      && /"chatSelfie", "chatVSelfie", "chatPhoto", "chatVideo"(?:, "chatFilm")?(?:, "chatImm")?\]/.test(CT));
    check("charselfie take() sends the shot", /shot: x\.shot === "photo" \? "photo" : "selfie"/.test(CS));
    check("talk(): the rule added, settle() after the reply, owned returned", /sys \+= "\\n\\n" \+ OW\.block\(OW\.lists\(dir, p\)\)/.test(MD) && /const ow = OW\.settle\(dir, p, reply, x\.now\)/.test(MD) && /handoff, design, (?:jobs, direction, looked, )?(?:photos, )?owned,/.test(MD));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
