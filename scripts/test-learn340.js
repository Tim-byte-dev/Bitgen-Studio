#!/usr/bin/env node
/* bitGen Studio — 3.340.0: 🌱 A CHARACTER LEARNS, WITH TIM AS THE GATE (lib/characterLearn.js, routes/characterTalk.js,
 * ext/promptdock/ptlearn.js; claude/PROPOSAL-LIVING-CHARACTERS.md stage 3). Tim (verbatim): "the characters aren't for videos only ,
 * they are there so we can assign an llm to them so they can become real and learn and interact with each other and me according to
 * the thesis". Its own LLM proposes; nothing is believed until ✓; ✕ is remembered; what it only heard is marked so. The character and
 * its LLM's answers here are MADE UP. Run: node scripts/test-learn340.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const L = require("../lib/characterLearn");
const M = require("../lib/characterMind");
const C = require("../lib/characters");
const core = require("../lib/core");
const PL = require("../ext/promptdock/ptlearn.js");
const NAME = "Rosa Learntest" + process.pid;

(async () => {
try {
  // ---- pure
  const ps = L.parseProposals('Sure! Here:\n[{"file":"owner","text":"Tim has a daughter called Ann","topic":"family","source":"said","from":"Tim"},'
    + '{"file":"behavior.info","text":"Tim wants short answers in the morning","topic":"mornings"},{"file":"weird.txt","text":"Ammonites are molluscs","topic":"fossils"},'
    + '{"file":"family.info","text":"Ann\'s teacher says she sings well","topic":"ann","source":"heard","from":"Tim"},{"text":"x"},"junk",],');
  check("parseProposals: the first JSON array in the answer (a trailing comma forgiven); 'owner' -> owner.info, behavior -> behaviour.info, an unknown file -> knowledge; too-short lines dropped",
    ps.length === 4 && ps[0].file === "owner.info" && ps[1].file === "behaviour.info" && ps[2].file === "knowledge" && ps[3].source === "heard" && ps[3].from === "Tim" && ps[0].source === "said", ps);
  check("…no array / broken JSON = nothing (never a guess)", L.parseProposals("I learned that Tim likes tea.").length === 0 && L.parseProposals("[{broken").length === 0);
  check("…at most 6 at a time; pipes and new lines taken out of the text (it becomes one line of a pipe file)",
    L.parseProposals(JSON.stringify(Array.from({ length: 9 }, (_, i) => ({ file: "interests.info", text: "likes thing number " + i })))).length === 6
    && L.parseProposals('[{"file":"owner.info","text":"a | b\\nc d e"}]')[0].text === "a b c d e");
  check("similar: a line whose words are mostly in a known line is not new", L.similar("Tim has a daughter called Ann", ["daughter | Ann | Tim's daughter is called Ann"]) && !L.similar("Tim plays the drums", ["daughter | Ann | Tim's daughter is called Ann"]));
  const d = new Date(2026, 11, 12, 9, 0, 0);
  check("infoLine: the original's \"thing | detail | date\" line", L.infoLine({ text: "Tim has a daughter called Ann", topic: "family" }, d) === "Tim has a daughter called Ann | family | 2026-12-12");
  check("kindLine + knowSection: a .kind row with status ok and keywords, a .know section (heard -> who from)",
    /^L1\tok\tfossils\t.*ammonites/.test(L.kindLine("L1", { text: "Ammonites are molluscs", topic: "fossils" })) && /^## L1 \| ann \| Ann sings\n_2026-12-12_\n\nAnn sings \(heard from Tim\)\n\n---\n$/.test(L.knowSection("L1", { text: "Ann sings", topic: "ann", source: "heard", from: "Tim" }, d)));
  const pp = L.proposePrompt({ name: "Rosa" }, "friend | Tim", "You: hi\nRosa: hello");
  check("proposePrompt: only NEW things actually said, a JSON array, the files it may write, hearsay marked; its notes so it does not repeat them",
    /Only NEW things that were actually said/.test(pp[0].content) && /JSON array only/.test(pp[0].content) && /"source":"heard"|source\\":\\"heard/.test(JSON.stringify(pp[0].content)) && /owner\.info/.test(pp[0].content) && /YOUR NOTES NOW/.test(pp[1].content) && /You: hi/.test(pp[1].content));

  // ---- a character, its talk, its LLM's proposals
  C.writeProfile(Object.assign(C.blank(NAME), { persona: "A florist." }));
  const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "owner.info"), "# owner\nfriend | Tim | an old friend\n");
  let seen = null;
  const fake = (text) => async (o) => { seen = o; return { ok: true, text }; };
  let r = await L.learn(core, { name: NAME, complete: fake("[]") });
  check("learn without an LLM of its own: refused, saying so (need: llm)", r.ok === false && r.need === "llm" && seen === null, r);
  M.setLlm(NAME, "rosa.gguf");
  r = await L.learn(core, { name: NAME, complete: fake("[]"), now: d });
  check("…with nothing said yet: nothing to learn (and its LLM not asked)", r.ok && r.items.length === 0 && seen === null && /talk with/.test(r.note), r);
  M.remember(dir, "Rosa", "my daughter Ann starts school on Monday", "How exciting for Ann!", d);
  const ANSWER = JSON.stringify([
    { file: "family.info", text: "Tim's daughter Ann starts school on Monday", topic: "ann", source: "said", from: "Tim" },
    { file: "owner.info", text: "Tim is an old friend", topic: "friend" },                                   // already in its notes
    { file: "knowledge", text: "Tim's neighbour says the school has a new head", topic: "school", source: "heard", from: "Tim" },
    { file: "behaviour.info", text: "Tim likes it when Rosa asks about Ann", topic: "ann" }]);
  r = await L.learn(core, { name: NAME, complete: fake(ANSWER), now: d });
  check("learn: ITS OWN LLM reads today's talk from its history (no turns sent) and proposes; what it already has is skipped",
    r.ok && seen.llm_file === "rosa.gguf" && /my daughter Ann starts school/.test(seen.messages[1].content) && /friend \| Tim/.test(seen.messages[1].content) && r.items.length === 3 && r.skipped === 1 && r.pending === 3, { r, msg: seen && seen.messages[1].content });
  check("…nothing is believed yet: its notes and knowledge are untouched, the proposals wait in learning/proposed.json",
    !/Ann/.test(fs.readFileSync(path.join(dir, "owner.info"), "utf8")) && !fs.existsSync(path.join(dir, "family.info")) && !fs.existsSync(path.join(dir, "knowledge")) && fs.existsSync(path.join(dir, "learning", "proposed.json")));
  const again = await L.learn(core, { name: NAME, complete: fake(ANSWER), now: new Date(d.getTime() + 60000) });
  check("…asked again: the same things are not proposed twice", again.ok && again.items.length === 0 && again.skipped === 4, again);
  const P = L.pending(NAME).items;
  const fam = P.find((i) => i.file === "family.info"), kn = P.find((i) => i.file === "knowledge"), beh = P.find((i) => i.file === "behaviour.info");
  check("pending + the counts for the cards' 🌱 badges", P.length === 3 && L.pendingAll()[NAME] === 3);
  let w = L.decide(NAME, fam.id, true, "Tim's daughter Ann starts school on Monday 14 Dec", undefined, d);
  check("✓ (corrected first): written into family.info as \"thing | detail | date\" - believed from now on (its prompt reads it)",
    w.ok && w.wrote === "family.info" && /Tim's daughter Ann starts school on Monday 14 Dec \| ann \| 2026-12-12/.test(fs.readFileSync(path.join(dir, "family.info"), "utf8"))
    && /Ann starts school on Monday 14 Dec/.test(M.systemPrompt(C.readProfile(NAME), { files: M.readFiles(dir) })), w);
  w = L.decide(NAME, kn.id, true, null, undefined, d);
  const K = M.knowledgeOf(dir, "");
  check("✓ on something it only HEARD: into its knowledge (.kind ok + .know, \"heard from Tim\" kept) - now it is believed",
    /knowledge\/rosa\.kind/.test(w.wrote) && K.kind.length === 1 && K.kind[0].status === "ok" && /new head \(heard from Tim\)/.test(K.know[K.kind[0].id].text)
    && M.knowledgeFrom(K.kind, K.know, "who is the school head?", 2200).length === 1, { w, K });
  w = L.decide(NAME, beh.id, false, null, undefined, d);
  check("✕: nothing written, kept as rejected - and not proposed again", w.item.status === "rejected" && !fs.existsSync(path.join(dir, "behaviour.info")) && L.pending(NAME).items.length === 0 && !L.pendingAll()[NAME]);
  const third = await L.learn(core, { name: NAME, complete: fake(ANSWER), now: new Date(d.getTime() + 120000) });
  check("…the rejected one stays out the next time too", third.items.length === 0);
  let e1 = null; try { L.decide(NAME, "nope", true); } catch (e) { e1 = e; }
  check("a decision on a proposal that is not there: 404", e1 && e1.status === 404);

  // ---- the routes and the page
  const rt = read("routes/characterTalk.js");
  check("the routes: POST /api/characters/learn, GET /api/characters/learning (?name = its list, none = the counts), POST …/learning/decide - in routes/characterTalk.js, not server.js",
    /app\.post\("\/api\/characters\/learn"/.test(rt) && /app\.get\("\/api\/characters\/learning"/.test(rt) && /app\.post\("\/api\/characters\/learning\/decide"/.test(rt) && !/characterLearn/.test(read("misc/server.js")));
  check("ptlearn rowHtml: where it goes, the text editable, 👂 for heard, ✓ / ✕ (escaped)",
    /📚 knowledge/.test(PL.rowHtml({ id: "a", file: "knowledge", text: "x<y", source: "heard", from: "Tim" })) && /value="x&lt;y"/.test(PL.rowHtml({ id: "a", file: "knowledge", text: "x<y" })) && /👂 Tim/.test(PL.rowHtml({ id: "a", file: "owner.info", text: "t", source: "heard", from: "Tim" })) && /class="ghost lok"/.test(PL.rowHtml({ id: "a", file: "owner.info", text: "t" })) && PL.fileLabel("behaviour.info") === "🧭 how to behave");
  const pd = JSON.parse(read("ext/promptdock/ext.json")).scripts;
  check("ext.json: ptlearn.js right after pttalk.js; the chat bar's 🌱 #chatLearn after 🧠, before the note; every 8th exchange it thinks it over",
    pd.indexOf("ptlearn.js") === pd.indexOf("pttalk.js") + 1 && /id="chatTalkLlm"[\s\S]*id="chatLearn"[\s\S]*id="chatnote"/.test(read("ext/chatdock/dock.html")) && /const EVERY = 8/.test(read("ext/promptdock/ptlearn.js")));
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
