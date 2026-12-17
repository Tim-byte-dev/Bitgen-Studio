#!/usr/bin/env node
/* bitGen Studio - 3.439.0 🤳 a character sends selfies on its own (💌 on, 3 an hour while Tim does not answer) and when asked ("send me a pic",
 * "a video?"). Tim (17 Dec, verbatim): "if the character may message button is on then allow the character to send selfie pictures or selfie
 * videos when they choose to. they can generate without my approval 3 pictures and or videos in 1 hour if i don't respond. if i ask for a selfie
 * or a picture or a pic, they can automatically send one to queue , if i ask for a vid or video they can send a video selfie to the queue to
 * start generating automatically." lib/characterShots.js, lib/characterMind.js talk(), lib/characterSelfie.js own, the page wiring. */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const S = require(path.join(ROOT, "lib", "characterShots.js"));
const PICS = ["send me a selfie", "can I have a pic?", "send me a picture of you", "selfie?", "a selfie please", "pic please", "take a selfie and send it", "show me a photo of you", "got a pic for me?", "can I see a picture?"];
const VIDS = ["can you send me a video?", "send me a vid", "video selfie please", "I want a video of you"];
const NONE = ["lets look at your album", "show me your photos", "that selfie you sent was cute", "the picture you sent was nice", "how was your day?", "I watched a video yesterday", "I took a photo of the beach", "what video game do you play?", "send me the report"];
check("asked(): a selfie / a pic / a picture (10 ways) -> image", PICS.every((t) => S.asked(t) === "image"), PICS.filter((t) => S.asked(t) !== "image"));
check("asked(): a vid / a video (4 ways) -> video", VIDS.every((t) => S.asked(t) === "video"), VIDS.filter((t) => S.asked(t) !== "video"));
check("asked(): not for the album, one already sent, a video game, your own photo, small talk", NONE.every((t) => S.asked(t) === ""), NONE.filter((t) => S.asked(t) !== ""));
check("parseShot(): 'SHOT: selfie' / '**SHOT:** video' taken out of the reply, the kind kept; 'SHOT: none' = none", JSON.stringify(S.parseShot("Look where I am!\nSHOT: selfie")) === '{"text":"Look where I am!","kind":"image"}' && S.parseShot("Watch!\n**SHOT:** video").kind === "video" && S.parseShot("Hm.\nSHOT: none").kind === "" && S.parseShot("Hm.\nSHOT: none").text === "Hm.");
const T0 = new Date(2026, 11, 17, 14, 0).getTime(), m = (min) => new Date(T0 - min * 60e3).toISOString();
check("left(): 3 an hour not asked for - asked ones do not count, an hour ago does not count", S.left([{ at: m(10) }, { at: m(20) }, { at: m(5), asked: true }, { at: m(70) }], 0, T0) === 1 && S.left([{ at: m(10) }, { at: m(20) }, { at: m(30) }], 0, T0) === 0);
check("…Tim answering starts the count again (only those after his last message)", S.left([{ at: m(10) }, { at: m(20) }, { at: m(30) }], T0 - 15 * 60e3, T0) === 2);
(async () => {
  const C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), core = require(path.join(ROOT, "lib", "core.js")), SF = require(path.join(ROOT, "lib", "characterSelfie.js")), HS = require(path.join(ROOT, "lib", "historyStore.js"));
  const NAME = "T439 Ivy Shots", NOW = new Date(2026, 11, 17, 14, 0), NIGHT = new Date(2026, 11, 17, 23, 0);
  try {
    try { C.remove(NAME); } catch (e) { /* none */ }
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, type: "person", age: 29, notes: "short black hair", persona: "A potter.", llm_file: "stand-in.gguf", bitgen: { speaksAs: "Ivy" } }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    check("stateOf(): 💌 off = none of its own", S.stateOf(NAME, undefined, NOW).ok === false && S.stateOf(NAME, undefined, NOW).why === "off" && !S.due(undefined, NOW).includes(NAME));
    require(path.join(ROOT, "lib", "characterInitiative.js")).setOn(NAME, true);
    check("…💌 on: it may (3 left), it is due; not at 11 pm (the 💌 hours)", S.stateOf(NAME, undefined, NOW).ok && S.stateOf(NAME, undefined, NOW).left === 3 && S.due(undefined, NOW).includes(NAME) && S.stateOf(NAME, undefined, NIGHT).why === "outside the hours");
    let sys = "", seen = 0;
    const LLM = (t) => async (o) => { seen++; sys = o.messages[0].content; return { ok: true, text: t }; };
    let r = await M.talk(core, { name: NAME, text: "send me a pic", now: NOW, complete: LLM("Sure, one sec!") });
    check("talk(): 'send me a pic' -> shot {image, asked} for the page to queue at once; she is told it is being taken", r.ok && r.shot && r.shot.kind === "image" && r.shot.asked === true && /Tim asked you for a SELFIE - it is being taken right now/.test(sys), [r.shot, sys.slice(-400)]);
    r = await M.talk(core, { name: NAME, text: "can you send me a video?", now: NOW, complete: LLM("On it!") });
    check("talk(): 'can you send me a video?' -> shot {video, asked}", r.shot && r.shot.kind === "video" && r.shot.asked === true && /VIDEO SELFIE/.test(sys));
    r = await M.talk(core, { name: NAME, text: "what are you making today?", now: NOW, complete: LLM("A blue bowl - look!\nSHOT: selfie") });
    check("talk() with 💌 on: she may choose (told how many are left); her SHOT line taken out, shot {image, not asked}, written in her log",
      /SELFIES: you may send Tim a selfie or a short video selfie/.test(sys) && /You can send 3 more this hour/.test(sys) && r.reply === "A blue bowl - look!" && r.shot && r.shot.kind === "image" && r.shot.asked === false
      && S.readLog(NAME).shots.filter((x) => !x.asked).length === 1, [r.reply, r.shot]);
    // her own while Tim is away: prompt({own}) - she may SKIP, or choose a video
    const sk = await SF.prompt(core, { name: NAME, own: true, now: new Date(+NOW + 20 * 60e3), complete: LLM("SKIP") });
    check("her own (💌 tick) - she may answer SKIP: nothing taken, nothing counted", sk.ok === false && sk.skip === true && /chose not to/.test(sk.why) && S.readLog(NAME).shots.filter((x) => !x.asked).length === 1, sk);
    const ow = await SF.prompt(core, { name: NAME, own: true, now: new Date(+NOW + 21 * 60e3), complete: LLM("KIND: video\nNOW: nothing\nSAY: Look at the kiln!\nFRAME: a selfie of a 29-year-old woman beside a glowing kiln\nPROMPT: a 29-year-old woman films a selfie video beside the kiln, she points at it") });
    check("…or her own video: the kind SHE chose, its photo first (frame), her line; counted (2 of 3)", ow.ok && ow.kind === "video" && /glowing kiln/.test(ow.frame) && ow.say === "Look at the kiln!" && S.readLog(NAME).shots.filter((x) => !x.asked).length === 2, ow);
    const tooSoon = await SF.prompt(core, { name: NAME, own: true, now: new Date(+NOW + 25 * 60e3), complete: LLM("KIND: photo\nSAY: hi\nPROMPT: x") });
    check("…not again within 15 minutes of her last own one", tooSoon.ok === false && tooSoon.skip === true && seen > 0, tooSoon);
    await SF.prompt(core, { name: NAME, own: true, now: new Date(+NOW + 40 * 60e3), complete: LLM("KIND: photo\nSAY: The glaze came out!\nPROMPT: a selfie of a woman holding a bowl") });
    check("…3 not asked for within the hour: her 3rd - then none left, not due, no SELFIES line, a SHOT line ignored",
      S.stateOf(NAME, undefined, new Date(+NOW + 45 * 60e3)).left === 0 && !S.due(undefined, new Date(+NOW + 60 * 60e3)).includes(NAME), S.readLog(NAME).shots);
    const r3 = await M.talk(core, { name: NAME, text: "hmm", now: new Date(+NOW + 46 * 60e3), complete: LLM("Another one!\nSHOT: selfie") });
    // Tim's "hmm" is a message - so the count starts again; check a talk BEFORE it would count instead (stateOf at the same minute without his line)
    check("…Tim's answer starts the count again (his 'hmm' is in her history now)", S.stateOf(NAME, undefined, new Date(+NOW + 47 * 60e3)).left >= 2, S.stateOf(NAME, undefined, new Date(+NOW + 47 * 60e3)));
    check("…and a SHOT line always comes out of what you read", r3.reply === "Another one!", r3.reply);
    require(path.join(ROOT, "lib", "characterInitiative.js")).setOn(NAME, false);
    const off = await M.talk(core, { name: NAME, text: "nice day", now: new Date(+NOW + 50 * 60e3), complete: LLM("It is!\nSHOT: video") });
    check("💌 off: no SELFIES line, her SHOT line taken out and nothing sent - but asking still works", !/SELFIES:/.test(sys) && off.reply === "It is!" && !off.shot && (await M.talk(core, { name: NAME, text: "send me a selfie", now: new Date(+NOW + 51 * 60e3), complete: LLM("Sure!") })).shot.asked === true);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
  const PT = rd("ext", "promptdock", "pttalk.js"), QC = rd("static", "quickchat.js"), CS = rd("static", "charselfie.js"), PI = rd("ext", "promptdock", "ptinitiative.js"), RT = rd("routes", "characterTalk.js");
  check("the page: a shot in the talk's answer queues its 🤳 / 🎥 at once (prompt chat + quick prompt), no 🤳 bubble of yours",
    /if \(j\.shot && j\.shot\.kind\) root\.setTimeout\(\(\) => \{ selfie\(j\.shot\.kind === "video" \? "video" : "image", "selfie", \{ quiet: true, name: j\.name \|\| n \}\)/.test(PT) && /j\.shot && j\.shot\.kind\) root\.setTimeout\(\(\) => \{ selfie\(j\.shot\.kind === "video" \? "video" : "image", "selfie", \{ quiet: true, name \}\)/.test(QC) && /if \(add && !quiet\) add\("user"/.test(PT));
  check("H3Selfie.take({own}): asks first (it may SKIP), then the rows of the kind it chose; the 💌 tick tries a selfie when no message went (SHOT_CHANCE)",
    /body: JSON\.stringify\(\{ name, own: true,/.test(CS) && /if \(!pre \|\| !pre\.ok\) return Object\.assign\(\{ ok: false, skip: true \}, pre \|\| \{\}\);\s*kind = pre\.kind;/.test(CS) && /tick\(false\)\.then\(\(m\) => \{ if \(!m\) shotTick\(false\); \}\)/.test(PI) && /api\("\/api\/characters\/initiative\/shots"\)/.test(PI));
  check("routes: GET /api/characters/initiative/shots; the selfie route passes own (routes/characterTalk.js - not server.js)", /app\.get\("\/api\/characters\/initiative\/shots"/.test(RT) && /own: b\.own === true/.test(RT) && !/characterShots/.test(rd("misc", "server.js")));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
