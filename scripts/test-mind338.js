#!/usr/bin/env node
/* bitGen Studio — 3.338.0: 🧠 A CHARACTER'S OWN MIND - its own LLM, talking to it, its memory in the original bitGen's format
 * (lib/characterMind.js, routes/characterTalk.js, ext/promptdock/pttalk.js). Tim (verbatim): "the characters aren't for videos only , they
 * are there so we can assign an llm to them so they can become real and learn and interact with each other and me according to the
 * thesis". The character here is MADE UP, in the old layout (bitgen/ files, history/ with an index and a past month, knowledge/).
 * Run: node scripts/test-mind338.js */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 800))); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const M = require("../lib/characterMind");
const C = require("../lib/characters");
const core = require("../lib/core");
const PT = require("../ext/promptdock/pttalk.js");
const NAME = "Maya Mindtest" + process.pid;

const INDEX = "# index — this character's conversation history. Safe to edit by hand.\n#   kind | id | file | projects | keywords\n"
  + "month | 2026-06 | 2026-06/ |  | \nday | 2026-07-27 | 2026-07-27.hist |  | maya, fossils, beach, ammonite, cliff\n";
const DAY = "Conversation with Maya\nMon Jul 27 2026\n\n[3:32:23 pm] You: we found an ammonite on the beach below the cliff\n\n[3:32:29 pm] Maya: An ammonite! Those spirals are about 150 million years old.\n\n"
  + "[3:40:00 pm] You: what should we have for dinner\n\n[3:40:05 pm] Maya: Fish, I think.\n\n";
const JUNE_INDEX = "day | 2026-06-10 | 2026-06-10.hist |  | trilobite, museum\n";
const JUNE = "Conversation with Maya\nWed Jun 10 2026\n\n[10:00:00 am] You: the trilobite at the museum was huge\n\n[10:00:09 am] Maya: The big ones are from Morocco.\n\n";
const KIND = "k1\tok\tfossils\tammonite,fossil,spiral,trilobite\nk2\tpending\tgossip\tammonite,rumour\n";
const KNOW = "## k1 | fossils | What she knows about fossils\n_2026-07-27_\n\nAmmonites are extinct molluscs with coiled shells.\n\n---\n## k2 | gossip | Something she heard\n_2026-07-28_\n\nSomeone said ammonites are alive in the deep sea.\n\n---\n";

(async () => {
try {
  // ---- pure
  check("keywords: lower case, apostrophes kept, small / common words left out", JSON.stringify(M.keywords("Hi Tim, I'm sitting in the office with THE statistics")) === JSON.stringify(["tim", "i'm", "sitting", "office", "statistics"]), M.keywords("Hi Tim, I'm sitting in the office with THE statistics"));
  const ix = M.parseIndex(INDEX);
  check("parseIndex: the original index (comments skipped; day / month lines; keywords)", ix.length === 2 && ix[0].kind === "month" && ix[1].file === "2026-07-27.hist" && ix[1].keywords.includes("ammonite"));
  check("…indexLine writes it back the same way", M.indexLine(ix[1]) === "day | 2026-07-27 | 2026-07-27.hist |  | maya, fossils, beach, ammonite, cliff");
  const tt = M.splitTurns(DAY);
  check("splitTurns: [time] Who: text blocks", tt.length === 4 && tt[0].who === "You" && tt[1].who === "Maya" && /150 million/.test(tt[1].text) && tt[0].time === "3:32:23 pm", tt);
  const rc = M.recallFrom([{ date: "2026-07-27", turns: tt }], "tell me about that ammonite again", 2600);
  check("recallFrom: the moment that shares the words + the answer to it (not the dinner talk)", rc.length === 2 && /ammonite/.test(rc[0].text) && /150 million/.test(rc[1].text) && !rc.some((r) => /dinner/.test(r.text)), rc);
  check("…kept to its budget", M.recallFrom([{ date: "d", turns: tt }], "ammonite beach cliff spirals", 60).length <= 1);
  const kind = M.parseKind(KIND), know = M.parseKnow(KNOW);
  check("parseKind / parseKnow: the .kind index and the .know sections", kind.length === 2 && kind[1].status === "pending" && know.k1.title === "What she knows about fossils" && know.k1.date === "2026-07-27" && /coiled shells/.test(know.k1.text));
  const kf = M.knowledgeFrom(kind, know, "is the ammonite still alive?", 2200);
  check("knowledgeFrom: only CONFIRMED (ok) knowledge is believed - the heard rumour is not", kf.length === 1 && kf[0].id === "k1", kf);
  check("clock: the original bitGen's 3:05:09 pm", M.clock(new Date(2026, 6, 27, 15, 5, 9)) === "3:05:09 pm" && M.clock(new Date(2026, 6, 27, 0, 1, 2)) === "12:01:02 am");
  check("speaker / cleanReply: it speaks as \"Maya\"; a copied \"Maya:\" or \"[3:05 pm]\" is taken off the reply", M.speaker({ name: "Maya Testwell" }) === "Maya" && M.speaker({ name: "Maya T", bitgen: { speaksAs: "May" } }) === "May"
    && M.cleanReply("[3:05 pm] Maya: Hello.", { name: "Maya Testwell" }) === "Hello." && M.cleanReply("**Maya Testwell**: Hi", { name: "Maya Testwell" }) === "Hi");
  const sp = M.systemPrompt({ name: "Maya Testwell", persona: "A careful geologist.", backstory: "Grew up by the sea." },
    { files: { "instructions.gen": "Speak plainly.", "interests.info": "# interests\nfossils | beach | 2026-07-27\n", "owner.info": "friend | Tim | an old friend", "emotions_2026-07.feel": "2026-07-27 | calm | 1 | a quiet day\n" } }, new Date(2026, 11, 12, 9, 30, 0));
  check("systemPrompt: who she is (persona, instructions, life story, her notes), how she has felt, the date and time",
    /You are Maya Testwell \(people call you Maya\)/.test(sp) && /A careful geologist/.test(sp) && /Speak plainly/.test(sp) && /Grew up by the sea/.test(sp) && /\[interests.info\]\nfossils/.test(sp) && /\[owner.info\]/.test(sp) && /calm/.test(sp) && /NOW: Saturday 12 December 2026, 9:30 am - morning/.test(sp), sp.slice(0, 400));
  check("…and the thesis's rule: what it was never told it does not know - it says so and asks, never invents; heard = not known", /say honestly that you do not know and ask them/.test(sp) && /Never invent facts/.test(sp) && /things you heard, not things you know/.test(sp));
  const big = {}; for (const f of ["profile.info", "owner.info", "family.info", "interests.info", "places.info", "behaviour.info", "vocab.info", "goals.info", "hopes.info"]) big[f] = "x".repeat(5000);
  check("…its notes trimmed each and capped together (a small model's window)", M.systemPrompt({ name: "A" }, { files: big }).length < 9000);

  // ---- a character with a mind, in the shared folder
  const prof = C.writeProfile(Object.assign(C.blank(NAME), { persona: "A careful geologist who loves fossils.", backstory: "Grew up by the sea." }));
  const dir = M.mindDir(NAME), H = path.join(dir, "history"), K = path.join(dir, "knowledge");
  fs.mkdirSync(path.join(H, "2026-06"), { recursive: true }); fs.mkdirSync(K, { recursive: true });
  fs.writeFileSync(path.join(dir, "instructions.gen"), "Speak plainly and warmly.");
  fs.writeFileSync(path.join(dir, "owner.info"), "friend | Tim | an old friend");
  fs.writeFileSync(path.join(H, "index"), INDEX); fs.writeFileSync(path.join(H, "2026-07-27.hist"), DAY);
  fs.writeFileSync(path.join(H, "2026-06", "index"), JUNE_INDEX); fs.writeFileSync(path.join(H, "2026-06", "2026-06-10.hist"), JUNE);
  fs.writeFileSync(path.join(K, "maya.kind"), KIND); fs.writeFileSync(path.join(K, "maya_2026-07.know"), KNOW);
  check("historyDays: the days in the index + the past month's folder (its own index)", M.historyDays(dir).map((d) => d.date).sort().join() === "2026-06-10,2026-07-27");
  let seen = null;
  const fake = (reply) => async (o) => { seen = o; return { ok: true, text: reply }; };
  let r = await M.talk(core, { name: NAME, text: "hello", complete: fake("hi") });
  check("talk without an LLM of its own: refused, saying so (need: llm) - it never borrows the assistant's", r.ok === false && r.need === "llm" && /no LLM of its own/.test(r.error) && seen === null, r);
  M.setLlm(NAME, "/models/maya-model.gguf");
  check("setLlm: its own model in the profile (the file's name)", C.readProfile(NAME).llm_file === "maya-model.gguf");
  const now = new Date(2026, 11, 12, 10, 15, 0);
  r = await M.talk(core, { name: NAME, text: "remember the ammonite we found? is it still alive somewhere?", turns: [{ role: "user", content: "morning" }, { role: "assistant", content: "Good morning, Tim." }], now, complete: fake("Maya Mindtest" + process.pid + ": Of course - but ammonites are long extinct.") });
  const sys = seen.messages[0].content;
  check("talk: ITS OWN LLM (llm_file), its prompt from its files", r.ok && seen.llm_file === "maya-model.gguf" && r.llm === "maya-model.gguf" && /You are Maya Mindtest/.test(sys) && /Speak plainly and warmly/.test(sys) && /\[owner.info\]/.test(sys), { r, llm: seen.llm_file });
  check("…MEMORY: the ammonite moment recalled from its history (with the date), not the dinner talk", /FROM YOUR MEMORY/.test(sys) && /\[2026-07-27 3:32:23 pm, 5 months ago \(July\)\] You: we found an ammonite/.test(sys) && !/dinner/.test(sys) && r.recalled === 2, sys.slice(sys.indexOf("FROM YOUR MEMORY"), sys.indexOf("FROM YOUR MEMORY") + 300));
  check("…its CONFIRMED knowledge that fits (the rumour it only heard is left out)", /WHAT YOU KNOW FOR SURE/.test(sys) && /coiled shells/.test(sys) && !/alive in the deep sea/.test(sys) && r.knowledge === 1);
  check("…this conversation's recent turns, then what you said", seen.messages.length === 4 && seen.messages[1].content === "morning" && seen.messages[3].content === "remember the ammonite we found? is it still alive somewhere?");
  check("…the reply without the name it copied in front", r.reply === "Of course - but ammonites are long extinct.", r.reply);
  const today = path.join(H, "2026", "12", "2026-12-12.hist"), body = fs.readFileSync(today, "utf8");   // 3.431.0: years / months / days
  check("REMEMBERED in the original format: history/2026-12-12.hist with its heading, [time] You: / Maya: lines", body.startsWith("Conversation with Maya\nSat Dec 12 2026\n\n") && /\[10:15:00 am\] You: remember the ammonite/.test(body) && /\[10:15:01 am\] Maya: Of course/.test(body), body);
  // 3.431.0: the day line is in the MONTH's index (history/2026/12/index); the year / top lines carry its words; the old days moved into
  // their years and months (the original's 2026-06 folder and the flat 2026-07-27.hist)
  let idx = M.parseIndex(fs.readFileSync(path.join(H, "2026", "12", "index"), "utf8"));
  const dl = idx.find((e) => e.id === "2026-12-12"), top = M.parseIndex(fs.readFileSync(path.join(H, "index"), "utf8"));
  check("…and a day line in history/index with the conversation's keywords (the old lines kept, comments too)", dl && dl.file === "2026-12-12.hist" && dl.keywords.includes("ammonite") && dl.keywords.includes("extinct") && top.some((e) => e.kind === "year" && e.id === "2026" && e.keywords.includes("ammonite")) && fs.existsSync(path.join(H, "2026", "06", "2026-06-10.hist")) && fs.existsSync(path.join(H, "2026", "07", "2026-07-27.hist")) && /^# index/.test(fs.readFileSync(path.join(H, "index"), "utf8")), idx);
  await M.talk(core, { name: NAME, text: "and the trilobite at the museum?", now: new Date(2026, 11, 12, 10, 20, 0), complete: fake("Morocco, I said.") });
  check("…a second talk the same day: the same file appended, the day line's keywords merged; the past MONTH's folder recalled", (fs.readFileSync(today, "utf8").match(/Conversation with/g) || []).length === 1 && /Morocco, I said/.test(fs.readFileSync(today, "utf8"))
    && M.parseIndex(fs.readFileSync(path.join(H, "2026", "12", "index"), "utf8")).find((e) => e.id === "2026-12-12").keywords.includes("trilobite") && /2026-06-10 10:00:00 am, 6 months ago \(June\)\] You: the trilobite/.test(seen.messages[0].content));
  const mo = M.mindOf(NAME);
  check("mindOf: its LLM, its files, how many days it remembers, its last day, its confirmed knowledge", mo.llm_file === "maya-model.gguf" && mo.files.includes("instructions.gen") && mo.days === 3 && mo.last === "2026-12-12" && mo.knowledge === 1, mo);
  check("an imported character speaks as its old name (charImport keeps bitgen.speaksAs)", /speaksAs: String\(c\.preferredName \|\| c\.firstName/.test(read("lib/charImport.js")));
  // ---- the page + wiring
  check("pttalk optionsHtml: the assistant first, then the characters (the picked one selected, escaped)", /^<option value="">the assistant<\/option><option value="A&amp;B" selected>A&amp;B<\/option>/.test(PT.optionsHtml([{ name: "A&B" }], "A&B")));
  check("…llmOptionsHtml: pick its own LLM…, the LLM folder's models, a missing one shown as missing", /🧠 pick its own LLM…/.test(PT.llmOptionsHtml(["/m/a.gguf"], "")) && /<option value="a.gguf" selected>🧠 a.gguf/.test(PT.llmOptionsHtml(["/m/a.gguf"], "a.gguf")) && /not in the LLM folder/.test(PT.llmOptionsHtml(["a.gguf"], "gone.gguf")));
  const routes = []; require("../routes/characterTalk").mount({ get: (p) => routes.push("GET " + p), post: (p) => routes.push("POST " + p) });
  check("routes: POST talk, POST llm, GET mind; mounted from routes/index.js; never in server.js", ["POST /api/characters/talk", "POST /api/characters/llm", "GET /api/characters/mind"].every((x) => routes.includes(x))
    && /require\("\.\/characterTalk"\)\.mount\(app\)/.test(read("routes/index.js")) && !/characterTalk|characterMind/.test(read("misc/server.js")), routes);
  const pd = JSON.parse(read("ext/promptdock/ext.json")).scripts;
  check("ext.json: pttalk.js after ptgoal.js; the chat docker's bar: 🗣 #chatTalk + 🧠 #chatTalkLlm before the note", pd.indexOf("pttalk.js") === pd.indexOf("ptgoal.js") + 1
    && /id="chatTalk"[\s\S]*id="chatTalkLlm"[\s\S]*id="chatnote"/.test(read("ext/chatdock/dock.html")));
  const ixh = read("static/index.html");
  check("chatSend: talking with a character goes first (before 🎯 and the screenplay matcher), its name on the reply", ixh.indexOf("H3Talk.route(t") > 0 && ixh.indexOf("H3Talk.route(t") < ixh.indexOf("H3Goal.route(t)") /* 3.447.0: route(t, { onText }) */ && /(w\.textContent = |chatWho\(w, )(r\.speaks \|\| )?r\.who/.test(ixh) /* 3.438.0: chatWho keeps its time */);
} catch (e) { fail++; console.log("FAIL: " + (e && e.stack || e)); }
finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
