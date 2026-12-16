#!/usr/bin/env node
/* bitGen Studio — 3.341.0: 👥 A ROOM - characters talking with each other and Tim, each on its own LLM (lib/characterRoom.js,
 * routes/characterRoom.js, ext/roomdock/; claude/PROPOSAL-LIVING-CHARACTERS.md stage 4). Tim (verbatim): "the characters aren't for videos
 * only , they are there so we can assign an llm to them so they can become real and learn and interact with each other and me according
 * to the thesis"; his answers: its own docker, N rounds, each character's history. Made-up characters; their LLMs stood in for.
 * Run: node scripts/test-room341.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const R = require("../lib/characterRoom");
const L = require("../lib/characterLearn");
const M = require("../lib/characterMind");
const C = require("../lib/characters");
const core = require("../lib/core");
const RD = require("../ext/roomdock/roomdock.js");
const A = "Ada Roomtest" + process.pid, B = "Ben Roomtest" + process.pid;

(async () => {
try {
  // ---- pure
  check("nextSpeaker: the first seat to begin; then the seat after the last CHARACTER who spoke (Tim's lines do not move the turn), round and round",
    R.nextSpeaker(["A", "B", "C"], []) === "A" && R.nextSpeaker(["A", "B", "C"], [{ who: "A" }]) === "B" && R.nextSpeaker(["A", "B", "C"], [{ who: "B" }, { who: "You" }]) === "C" && R.nextSpeaker(["A", "B", "C"], [{ who: "C" }]) === "A");
  const rm = R.roomMessages("Ada X", "Ada", [{ who: "Ben", text: "hello" }, { who: "You", text: "hi both" }, { who: "Ada", text: "hi" }, { who: "Ben", text: "how are you" }]);
  check("roomMessages: from the speaker's side - its own lines are its turns, everyone else's 'Name: …' (Tim as Tim), runs joined",
    rm.length === 3 && rm[0].role === "user" && rm[0].content === "Ben: hello\nTim: hi both" && rm[1].role === "assistant" && rm[1].content === "hi" && rm[2].content === "Ben: how are you", rm);
  check("cleanTurn: a reply that starts writing someone else's line is cut there", R.cleanTurn("I agree.\nBen: no you don't", ["Ben Roomtest"]) === "I agree." && R.cleanTurn("Ben said so: fine", ["Ben"]) === "Ben said so: fine");
  const rp = R.roomPrompt("Ada", ["Ben"], "bees");
  check("roomPrompt: who else is there (and Tim), the topic, ONE short turn as itself, never the others' lines, what others say is not knowledge",
    /talking with Ben - and Tim/.test(rp) && /The topic: bees/.test(rp) && /ONE turn as Ada/.test(rp) && /never write the others' lines/.test(rp) && /not something you know for sure/.test(rp));

  // ---- two characters
  C.writeProfile(Object.assign(C.blank(A), { persona: "A sailor." })); C.writeProfile(Object.assign(C.blank(B), { persona: "A baker." }));
  let seen = null; const fake = (t) => async (o) => { seen = o; return { ok: true, text: t }; };
  let e0 = null; try { await R.turn(core, { seats: [A], speaker: A, complete: fake("x") }); } catch (e) { e0 = e; }
  check("a room needs two characters or more", e0 && e0.status === 400);
  let r = await R.turn(core, { seats: [A, B], topic: "the harbour", lines: [], complete: fake("x") });
  check("a seat with no LLM of its own: refused, naming it (need: llm) - nothing borrowed", r.ok === false && r.need === "llm" && r.name === A && seen === null, r);
  check("check(): who still needs an LLM", R.check([A, B]).missing.length === 2 && R.check([A, B]).ok === false);
  M.setLlm(A, "ada.gguf"); M.setLlm(B, "ben.gguf");
  check("…both with their own: ready", R.check([A, B]).ok === true);
  const now = new Date(2026, 11, 12, 11, 0, 0);
  r = await R.turn(core, { seats: [A, B], topic: "the harbour", lines: [], say: ["What do you two think of the new harbour?"], now, complete: fake(`${A}: I like it.\nBen: I don't.`) });
  check("the first turn: Ada (the first seat) on HER OWN LLM, her prompt + the room (Ben, the topic), Tim's line given to her",
    r.ok && r.name === A && seen.llm_file === "ada.gguf" && /You are Ada Roomtest/.test(seen.messages[0].content) && /talking with Ben Roomtest\d* - and Tim/.test(seen.messages[0].content) && /The topic: the harbour/.test(seen.messages[0].content)
    && seen.messages[1].content === "Tim: What do you two think of the new harbour?", seen && seen.messages);
  check("…her reply cleaned (no name in front, Ben's made-up line cut off)", r.reply === "I like it.", r.reply);
  const lines = [{ who: "You", text: "What do you two think of the new harbour?" }, { who: A, text: r.reply }];
  r = await R.turn(core, { seats: [A, B], topic: "the harbour", lines, now: new Date(now.getTime() + 5000), complete: fake("Too many boats. My cousin says it floods.") });
  check("the next turn: Ben (after Ada), on HIS OWN LLM, Ada's line as hers ('Ada …: I like it.')",
    r.ok && r.name === B && seen.llm_file === "ben.gguf" && /You are Ben Roomtest/.test(seen.messages[0].content) && seen.messages.some((m) => m.role === "user" && new RegExp(A + ": I like it\\.").test(m.content)), seen && seen.messages);
  const ha = fs.readFileSync(path.join(M.mindDir(A), "history", "2026", "12", "2026-12-12.hist"), "utf8"), hb = fs.readFileSync(path.join(M.mindDir(B), "history", "2026", "12", "2026-12-12.hist"), "utf8") /* 3.431.0 */;
  check("every seated character remembers the room in its OWN history (Tim = You, itself by its own name, the other by name), with the index",
    /You: What do you two think of the new harbour\?/.test(ha) && /\] Ada: I like it\./.test(ha) && new RegExp(B + ": Too many boats").test(ha)
    && /You: What do you two think/.test(hb) && new RegExp(A + ": I like it\\.").test(hb) && /\] Ben: Too many boats/.test(hb) && /harbour/.test(fs.readFileSync(path.join(M.mindDir(A), "history", "index"), "utf8")), { ha, hb });
  // what Ben told Ada is hearsay for her
  const all = lines.concat([{ who: B, text: "Too many boats. My cousin says it floods." }]);
  const lr = await L.learn(core, { name: A, lines: all, room: [A, B], now, complete: fake(JSON.stringify([{ file: "knowledge", text: "The new harbour floods", topic: "harbour", source: "said", from: "Ben" }, { file: "owner.info", text: "Tim asked about the new harbour", topic: "harbour", source: "said", from: "Tim" }])) });
  check("learning after a room: Ada reads the room's lines (named), told that Ben's words are heard; what BEN said comes up as 👂 heard from Ben even if her LLM says 'said'; Tim's stays said",
    lr.ok && /This was a ROOM with Ben Roomtest\d*/.test(seen.messages[0].content) && /Ben Roomtest\d*: Too many boats/.test(seen.messages[1].content) && /Tim: What do you two think/.test(seen.messages[1].content)
    && lr.items.length === 2 && lr.items[0].source === "heard" && lr.items[0].from === B && lr.items[1].source === "said", { lr, sys: seen && seen.messages[0].content.slice(-300) });

  // ---- the routes and the page
  check("routes/characterRoom.js: POST /api/rooms/turn, GET /api/rooms/check - mounted from routes/index.js, not server.js; learn takes a room's lines",
    /app\.post\("\/api\/rooms\/turn"/.test(read("routes/characterRoom.js")) && /app\.get\("\/api\/rooms\/check"/.test(read("routes/characterRoom.js")) && /require\("\.\/characterRoom"\)\.mount\(app\)/.test(read("routes/index.js"))
    && !/characterRoom/.test(read("misc/server.js")) && /lines: Array\.isArray\(b\.lines\)/.test(read("routes/characterTalk.js")));
  const ej = JSON.parse(read("ext/roomdock/ext.json")), dh = read("ext/roomdock/dock.html");
  check("the 👥 Room docker (its own, Tim's answer): seats, topic, Rounds (default 3), ▶ / ■ / 🆕, 🌱 learn after (on), the talk, 💬 Say",
    ej.id === "roomdock" && ej.scripts.join() === "roomdock.js" && /id="roomdock"/.test(dh) && /id="rmAdd"/.test(dh) && /id="rmTopic"/.test(dh) && /id="rmRounds"[^>]*value="3"/.test(dh) && /id="rmGo"/.test(dh) && /id="rmStop"/.test(dh) && /id="rmNew"/.test(dh) && /id="rmLearn" type="checkbox" checked/.test(dh) && /id="rmLog"/.test(dh) && /id="rmSay"/.test(dh));
  check("roomdock seatHtml: the name, its own 🧠 picker (lit when none), ✕; lineHtml: who (you for Tim), escaped",
    /<b>A&amp;B<\/b>/.test(RD.seatHtml({ name: "A&B", llm_file: "" }, ["/m/x.gguf"])) && /outline:2px solid/.test(RD.seatHtml({ name: "A", llm_file: "" }, [])) && /value="x.gguf" selected/.test(RD.seatHtml({ name: "A", llm_file: "x.gguf" }, ["/m/x.gguf"]))
    && /<b style="color:var\(--tiger/.test(RD.lineHtml({ who: "You", text: "hi" }, ["A"])) && />you<\/b>/.test(RD.lineHtml({ who: "You", text: "hi" }, ["A"])) && /&lt;b&gt;/.test(RD.lineHtml({ who: "A", text: "<b>" }, ["A"])));
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally { for (const n of [A, B]) { try { C.remove(n); } catch (e) { /* fine */ } } }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
