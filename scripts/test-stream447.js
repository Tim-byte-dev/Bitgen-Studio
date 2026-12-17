#!/usr/bin/env node
/* bitGen Studio - 3.447.0 💬 A CHARACTER'S ANSWER AS IT IS WRITTEN. Tim (17 Dec, verbatim): "yes please build the streaming" (after: "we may be able
 * to do realtime chat with the llm"). static/talkstream.js (visible, sentences, speakable, parseSse), lib/talkSse.js (wants, sse),
 * lib/characterMind.js talk() (onToken -> the LLM's stream), routes/characterTalk.js + routes/quickChat.js (Accept: text/event-stream ->
 * start / token / done events; JSON as before), lib/quickChat.js talkWith (onToken), the pages (pttalk / index.html / quickchat / roleplay). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const TS = require(path.join(ROOT, "static", "talkstream.js")), SS = require(path.join(ROOT, "lib", "talkSse.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), C = require(path.join(ROOT, "lib", "characters.js")), core = require(path.join(ROOT, "lib", "core.js"));
const NAME = "Stream447 Kev " + process.pid;
(async () => {
  try {
    check("visible(): the words so far; a control line (DESIGN: / SHOT: / HANDOFF: …) never shown - not even half written ('DES')", TS.visible("Right - on it.\nDES") === "Right - on it." && TS.visible("Right - on it.\nDESIGN: an A3 poster\nAnd") === "Right - on it.\nAnd" && TS.visible("Hi Tim") === "Hi Tim" && TS.visible("Hi\nSHOT: selfie") === "Hi");
    check("…thinking never shown (an unfinished <think> hides all after it)", TS.visible("<think>let me see") === "" && TS.visible("<think>x</think>Hello there") === "Hello there");
    const s1 = TS.sentences("Hi *leans back* Tim. Next one! And mo", 0), s2 = TS.sentences("Hi *leans back* Tim. Next one! And more. Last", s1.next);
    check("sentences(): the finished ones since last time (actions not spoken); the half sentence waits", s1.said.join("|") === "Hi Tim.|Next one!" && s2.said.join("|") === "And more." && s2.next > s1.next, [s1, s2]);
    check("…code and <tags> never spoken (Kevin's HTML)", TS.sentences("Here it is.\n```html\n<!DOCTYPE html>\n<h1>Hi.</h1>\n```\nDone now. And", 0).said.join("|") === "Here it is.|Done now.");
    const ps = TS.parseSse('event: token\ndata: {"t":"Hi"}\n\nevent: done\ndata: {"ok":true}\n\nevent: tok');
    check("parseSse(): events and the unfinished rest", ps.out.length === 2 && ps.out[0].event === "token" && ps.out[0].data.t === "Hi" && ps.out[1].event === "done" && ps.rest === "event: tok");
    // talk(): the LLM's stream reaches onToken; the done answer is still the cleaned one
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A designer.", llm_file: "kev.gguf", bitgen: { speaksAs: "Kev" } }));
    const PIECES = ["Hey ", "Tim! ", "Coffee's ", "on.", "\nOWN: a red mug"];
    // 3.449.3: as lib/llmChat.js really streams - {content, reasoning} pieces (a plain-text stand-in hid "[object Object]" on the page)
    const complete = async (o) => { if (typeof o.onToken === "function") { o.onToken({ content: "", reasoning: "Tim says morning, I should greet him." }); for (const p of PIECES) o.onToken({ content: p, reasoning: "" }); } return { ok: true, text: PIECES.join("") }; };
    const got = []; const j = await M.talk(core, { name: NAME, text: "morning", turns: [], complete, onToken: (t) => got.push(t) });
    check("talk(onToken): the model's words as they come (asked for from the LLM with onToken); the answer as before (OWN line out)", got.join("") === PIECES.join("") && got.every((t) => typeof t === "string") && j.ok && j.reply === "Hey Tim! Coffee's on." , { got, reply: j.reply });
    const j2 = await M.talk(core, { name: NAME, text: "morning", turns: [], complete: async (o) => ({ ok: true, text: "no " + (typeof o.onToken) }) });
    check("…no onToken: the LLM is not asked to stream (the JSON talk as before)", j2.reply === "no undefined", j2.reply);
    // the SSE helper on a fake response
    const fakeRes = () => { const r = { head: null, body: "", ended: false, writeHead(c, h) { this.head = h; }, write(t) { this.body += t; }, end() { this.ended = true; } }; return r; };
    const r1 = fakeRes(); await SS.sse({ on() {} }, r1, async (onToken) => { onToken("Hi"); onToken(" there"); return { ok: true, reply: "Hi there" }; });
    const ev1 = TS.parseSse(r1.body + "\n\n").out;
    check("talkSse.sse(): text/event-stream, start, a token each, then done with the whole answer; ended", /event-stream/.test(r1.head["Content-Type"]) && ev1.map((e) => e.event).join() === "start,token,token,done" && ev1[3].data.reply === "Hi there" && r1.ended, r1.body);
    const r2 = fakeRes(); await SS.sse({ on() {} }, r2, async () => { throw Object.assign(new Error("no LLM"), { status: 409 }); });
    check("…a failure: done {ok:false, error}", /"ok":false,"error":"no LLM"/.test(r2.body));
    check("wants(): only with Accept: text/event-stream", SS.wants({ headers: { accept: "text/event-stream" } }) && !SS.wants({ headers: { accept: "application/json" } }) && !SS.wants({}));
    // the routes: the SAME address streams when asked, JSON otherwise
    const H = {}; const fakeApp = { get() {}, post(u, ...f) { H[u] = f.pop(); }, use() {}, delete() {} };
    require(path.join(ROOT, "routes", "characterTalk.js")).mount(fakeApp);
    const orig = M.talk; M.talk = async (cr, o) => { if (o.onToken) { o.onToken("Hel"); o.onToken("lo."); } return { ok: true, reply: "Hello.", name: o.name, streamed: !!o.onToken }; };
    const r3 = fakeRes(); await H["/api/characters/talk"]({ body: { name: NAME, text: "hi" }, headers: { accept: "text/event-stream" }, on() {} }, r3);
    const ev3 = TS.parseSse(r3.body + "\n\n").out;
    const jr = await new Promise((ok) => H["/api/characters/talk"]({ body: { name: NAME, text: "hi" }, headers: {}, on() {} }, { status() { return this; }, json: ok }));
    check("POST /api/characters/talk: Accept text/event-stream -> the tokens then done (talk got onToken); plain -> JSON (no onToken)", ev3.map((e) => e.event).join() === "start,token,token,done" && ev3[3].data.streamed === true && jr.reply === "Hello." && jr.streamed === false, { ev3, jr });
    const Q = require(path.join(ROOT, "lib", "quickChat.js")), QH = {}; Q.setTalk(async (o) => { if (o.onToken) o.onToken("Yo."); return { ok: true, reply: "Yo.", name: o.name, streamed: !!o.onToken }; });
    require(path.join(ROOT, "routes", "quickChat.js")).mount({ get() {}, post(u, ...f) { QH[u] = f.pop(); }, use() {}, delete() {} });
    const r4 = fakeRes(); await QH["/api/quick/talk"]({ body: { name: NAME, text: "hi" }, headers: { accept: "text/event-stream" }, on() {} }, r4);
    check("POST /api/quick/talk (the ✨ quick prompt) streams the same way", TS.parseSse(r4.body + "\n\n").out.map((e) => e.event).join() === "start,token,done" && /"streamed":true/.test(r4.body), r4.body);
    Q.setTalk(null); M.talk = orig;
    const PT = fs.readFileSync(path.join(ROOT, "ext", "promptdock", "pttalk.js"), "utf8"), IX = fs.readFileSync(path.join(ROOT, "static", "index.html"), "utf8"), QC = fs.readFileSync(path.join(ROOT, "static", "quickchat.js"), "utf8"), RP = fs.readFileSync(path.join(ROOT, "static", "roleplay.js"), "utf8");
    check("the pages: the prompt chat's talk streams (H3TalkStream.post, the …thinking bubble filled, finished sentences spoken with 🎭 + 🔊, not again at the end); the quick prompt too; talkstream.js loaded",
      /root\.H3TalkStream\.post\("\/api\/characters\/talk", body, o\.onText\)/.test(PT) && /H3Talk\.route\(t, \{ onText \}\)/.test(IX) && /tx\.textContent = v; think\.classList\.remove\("thinkmsg"\)/.test(IX) && /H3CharVoice\.say\(st\.name, x\)/.test(IX)
      && /spoken: !!r\.spoken/.test(IX) && /&& !j\.spoken\) root\.H3CharVoice\.say/.test(RP) && /root\.H3TalkStream\.post\("\/api\/quick\/talk", qbody, onText\)/.test(QC) && /<script src="\/static\/talkstream\.js"><\/script>/.test(IX)
      && /T\.route = async \(t, o\) => \{\n      const r = await orig\(t, o\);/.test(fs.readFileSync(path.join(ROOT, "ext", "promptdock", "ptlearn.js"), "utf8")));   // the 🌱 wrapper passes the stream on
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
