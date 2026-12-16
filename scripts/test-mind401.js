#!/usr/bin/env node
/* bitGen Studio — 3.401.0 unit tests: 🧠 THE THESIS PARTS OF A CHARACTER IN THE CHARACTER EDITOR. Tim (16 Dec, verbatim): "only sam(the
 * assistant will have access to my emails )etc., add all the bitgen thesis parts of the character to the character editor, assets,
 * wardrobe,knowledge,history,fantasies,mistakes,goals". lib/characterNotes.js (the notes in the original bitGen's "thing | detail | date"
 * shape, knowledge add / edit / remove + the 🌱 proposals, history days / search / forget), routes/characterNotes.js, lib/characterMind.js
 * (mistakes read early and labelled; only the assistant sees the mail), the editor's tabs. Characters of the test's own, removed after. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const N = require(path.join(ROOT, "lib", "characterNotes.js"));
const M = require(path.join(ROOT, "lib", "characterMind.js"));
const Ch = require(path.join(ROOT, "lib", "characters.js"));
const A = require(path.join(ROOT, "lib", "assistantCal.js"));
const NAME = "Mind401 Kevin", SAM = "Mind401 Sam", D = new Date(2026, 11, 16, 10, 0);

// ---------- pure ----------
check("NOTES: Tim's parts each have a tab - assets, wardrobe, fantasies, mistakes, goals (+ hopes, ambition) and the rest under more; instructions.gen is free text",
  ["assets", "wardrobe", "fantasies", "mistakes", "goals"].every((t) => N.NOTES.some((n) => n.tab === t)) && N.NOTES.filter((n) => n.tab === "goals").map((n) => n.file).join() === "goals.info,hopes.info,ambition.info"
  && N.NOTES.find((n) => n.file === "instructions.gen").raw === true && N.NOTES.filter((n) => n.tab === "more").length === 9 && N.NOTES.filter((n) => n.tab === "home").map((n) => n.file).join() === "accommodation.info,rooms.info,places.info");   // 3.418.0: places moved to 🏠 Home & places
const P = N.parseInfo("# assets - what they own\nUte | white Hilux, 2019 | 2026-12-01\nA dog called Rex\n\nHouse | Ainslie | renovated | 2026-11-02\n");
check("parseInfo: the original's \"thing | detail | date\" lines (a bare line, a detail with a bar in it), the # head kept", P.head.join() === "# assets - what they own" && P.lines.length === 3 && P.lines[0].detail === "white Hilux, 2019" && P.lines[0].date === "2026-12-01" && P.lines[1].text === "A dog called Rex" && !P.lines[1].date && P.lines[2].detail === "Ainslie | renovated", P);
check("infoText: back to the same shape", N.infoText(P.head, P.lines) === "# assets - what they own\nUte | white Hilux, 2019 | 2026-12-01\nA dog called Rex\nHouse | Ainslie | renovated | 2026-11-02\n", N.infoText(P.head, P.lines));
check("cleanField: no new lines, tabs or bars inside a field (the line shape stays whole)", N.cleanField("a | b\nc\td") === "a b c d");

(async () => {
  try {
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, llm_file: "stand-in.gguf" }));
    A.ensure(undefined, SAM, { sam: true }); Ch.writeProfile(Object.assign({}, Ch.readProfile(SAM), { llm_file: "stand-in.gguf" }));
    const dir = M.mindDir(NAME);
    // ---------- notes ----------
    N.saveNote(NAME, "assets.info", { lines: [{ text: "Ute", detail: "white Hilux", date: "2026-12-01" }, { text: "Tools | everything", detail: "a shed\nfull" }, { text: "   " }] }, undefined, D);
    const at = fs.readFileSync(path.join(dir, "assets.info"), "utf8");
    check("saveNote: lines into bitgen/assets.info - its date kept, a new line dated today, a bar / new line inside a field flattened, an empty one dropped, a # head made",
      /^# assets - What they own/.test(at) && /\nUte \| white Hilux \| 2026-12-01\n/.test(at) && /\nTools everything \| a shed full \| 2026-12-16\n$/.test(at) && at.split("\n").filter(Boolean).length === 3, at);
    N.saveNote(NAME, "mistakes.info", { lines: [{ text: "Said the meeting was on Monday", detail: "It is on Tuesdays" }] }, undefined, D);
    N.saveNote(NAME, "fantasies.info", { lines: [{ text: "Sailing to Fiji", detail: "one day" }] }, undefined, D);
    N.saveNote(NAME, "wardrobe.info", { lines: [{ text: "Blue overalls", detail: "work days" }] }, undefined, D);
    N.saveNote(NAME, "instructions.gen", { text: "Speak plainly.\nNo jargon." }, undefined, D);
    let bad = null; try { N.saveNote(NAME, "../../x.info", { lines: [] }); } catch (e) { bad = e; }
    check("…instructions.gen as free text; a file that is not one of its notes is refused (no path tricks)", fs.readFileSync(path.join(dir, "instructions.gen"), "utf8") === "Speak plainly.\nNo jargon.\n" && bad && bad.status === 400 && !fs.existsSync(path.join(dir, "..", "..", "x.info")));
    const n = N.notes(NAME);
    check("notes(): every note with its tab / label / about and its lines (assets 2, mistakes 1); an ordinary character never sees the mail (mail false)",
      n.notes.length === N.NOTES.length && n.notes.find((x) => x.file === "assets.info").lines.length === 2 && n.notes.find((x) => x.file === "mistakes.info").lines[0].detail === "It is on Tuesdays" && n.mail === false && n.assistant === false
      && n.notes.find((x) => x.file === "instructions.gen").text === "Speak plainly.\nNo jargon.\n", n);
    check("…your assistant does (mail true) - Sam alone", N.notes(SAM).mail === true && N.notes(SAM).assistant === true);
    const sys = M.systemPrompt(Ch.readProfile(NAME), { files: M.readFiles(dir) }, D);
    check("its LLM reads them: [mistakes.info - corrections you were given …] early (right after the profile notes), wardrobe / assets / fantasies labelled, instructions as how it speaks",
      /\[mistakes\.info - corrections you were given - what you got wrong \| what is right; never repeat these mistakes\]\nSaid the meeting was on Monday \| It is on Tuesdays/.test(sys) && sys.indexOf("[mistakes.info") < sys.indexOf("[assets.info")
      && /\[wardrobe\.info - what you wear\]/.test(sys) && /\[fantasies\.info - your daydreams and what-ifs - you know they are not real\]/.test(sys) && /HOW YOU SPEAK AND BEHAVE:\nSpeak plainly\./.test(sys) && M.INFO_ORDER.indexOf("mistakes.info") === 2, sys.slice(0, 1500));
    // ---------- knowledge ----------
    let k = N.knowEdit(NAME, { do: "add", topic: "work", title: "The workshop", text: "The workshop opens at 7 am on weekdays." }, undefined, D);
    const id = k.added, e1 = k.entries.find((e) => e.id === id);
    check("knowledge ＋ add: believed at once (ok) with its topic, title, date, keywords - in the .kind and this month's .know", e1 && e1.status === "ok" && e1.topic === "work" && e1.title === "The workshop" && e1.date === "2026-12-16" && e1.keywords.includes("workshop") && /^T/.test(id)
      && fs.readdirSync(path.join(dir, "knowledge")).some((f) => /_2026-12\.know$/.test(f)), k);
    const K1 = M.knowledgeOf(dir, NAME);
    check("…its LLM finds it when asked (knowledgeFrom)", M.knowledgeFrom(K1.kind, K1.know, "when does the workshop open?", 2000).some((x) => /7 am/.test(x.text)));
    k = N.knowEdit(NAME, { do: "edit", id, topic: "work", title: "The workshop", text: "The workshop opens at 6:30 am on weekdays." }, undefined, D);
    const K2 = M.knowledgeOf(dir, NAME);
    check("✎ edit: the same entry changed in place (one section, the new words)", k.entries.filter((e) => e.id === id).length === 1 && /6:30/.test(k.entries.find((e) => e.id === id).text) && /6:30/.test(K2.know[id].text) && !/7 am/.test(JSON.stringify(K2.know)));
    k = N.knowEdit(NAME, { do: "remove", id }, undefined, D);
    const K3 = M.knowledgeOf(dir, NAME);
    check("✕ remove: status \"removed\" - gone from the list, no longer believed", !k.entries.some((e) => e.id === id) && K3.kind.find((e) => e.id === id).status === "removed" && !M.knowledgeFrom(K3.kind, K3.know, "when does the workshop open?", 2000).length);
    const CL = require(path.join(ROOT, "lib", "characterLearn.js"));
    await CL.learn({ BASE: ROOT }, { name: NAME, turns: [{ role: "user", content: "my sister Jo lives in Perth" }, { role: "assistant", content: "Noted." }], complete: async () => ({ ok: true, text: '[{"file":"family.info","text":"Tim\'s sister Jo lives in Perth","topic":"family","source":"told"}]' }) });
    k = N.knowledge(NAME);
    check("🌱 what it learned from a talk waits there for ✓ / ✕ (lib/characterLearn.js pending)", k.pending.length === 1 && /Jo lives in Perth/.test(k.pending[0].text) && k.pending[0].file === "family.info", k.pending);
    // ---------- history ----------
    M.remember(dir, "Kevin", "remember the black dog in the rain?", "Oh yes, by the bus stop.", new Date(2026, 11, 10, 9, 0));
    M.remember(dir, "Kevin", "what's for lunch?", "Pies, I reckon.", new Date(2026, 11, 14, 12, 0));
    let h = N.history(NAME, "");
    check("history: the days, newest first, with their line counts and keywords", h.days.map((d) => d.date).join() === "2026-12-14,2026-12-10" && h.days[0].turns === 2 && h.days[1].keywords.includes("dog") && h.total === 2, h);
    h = N.history(NAME, "black dog");
    check("🔍 search: the day and the moment (\"remember the black dog in the rain\")", h.days.length === 1 && h.days[0].date === "2026-12-10" && h.hits.some((x) => /black dog/.test(x.text) && x.who === "You"), h);
    const dd = N.historyDay(NAME, "2026-12-10");
    check("a day's talk: who said what, when", dd.turns.length === 2 && dd.turns[1].who === "Kevin" && /bus stop/.test(dd.turns[1].text));
    N.forget(NAME, "2026-12-10");
    h = N.history(NAME, "");
    check("🗑 forget a day: gone from the index (never recalled), the file kept in history/forgotten/", h.days.length === 1 && !M.historyDays(dir).some((d) => d.date === "2026-12-10") && fs.existsSync(path.join(dir, "history", "forgotten", "2026-12-10.hist")));
    // ---------- only Sam sees the mail ----------
    const MAIL = [{ ref: "m1", acc: "w", uid: 1, from: "Ann", subject: "Visa letter", date: D.toISOString(), level: 3, seen: false }];
    let seen = null; const complete = async (o) => { seen = o; return { ok: true, text: "Righto." }; };
    await M.talk({ BASE: ROOT }, { name: NAME, text: "anything in my mail?", now: D, web: false, complete, mailInbox: () => MAIL });
    const ordinary = seen.messages[0].content;
    await M.talk({ BASE: ROOT }, { name: SAM, text: "anything in my mail?", now: D, web: false, complete, mailInbox: () => MAIL });
    check("✉ only your assistant sees your mail: Kevin's prompt has none of it, Sam's has it", !/TIM'S MAIL|Visa letter/.test(ordinary) && /TIM'S MAIL/.test(seen.messages[0].content) && /Visa letter/.test(seen.messages[0].content));
    // ---------- only Sam knows where Tim is and has maps (Tim, 16 Dec: "only sam can know my location and have access to maps as well.
    // nobody else has the info") ----------
    const core = require(path.join(ROOT, "lib", "core.js")), MP = require(path.join(ROOT, "lib", "maps.js")), cfg0 = JSON.parse(JSON.stringify(core.getConfig().maps || null));
    try {
      MP.save({ home: "12 Example St, Ainslie ACT", work: "1 College Rd, Bruce ACT" });
      Ch.writeProfile(Object.assign({}, Ch.readProfile(NAME), { web: true }));   // Kevin with 🌐 Internet ticked
      const LOC = { lat: -35.2809, lng: 149.13, acc: 10 }, runs = [];
      const agentRun = async (c, o) => { runs.push({ sys: o.messages[0].content, tools: Object.keys(o.tools) }); return { ok: true, text: "Righto.", steps: [], sources: [] }; };
      await M.talk({ BASE: ROOT }, { name: NAME, text: "how far is the shops from here?", now: D, loc: LOC, agentRun, complete, mailInbox: () => [] });
      await M.talk({ BASE: ROOT }, { name: SAM, text: "how far is the shops from here?", now: D, loc: LOC, agentRun, complete, mailInbox: () => [] });
      const [k1, s1] = runs;
      check("📍 another character with 🌐 Internet: the web only - no maps_route, no WHERE TIM IS, not his phone's position, home or work",
        k1 && k1.tools.join() === "web_search,web_read" && !/WHERE TIM IS|maps_route|Example St|College Rd|-35\.2809|149\.13/.test(k1.sys), k1 && { tools: k1.tools, tail: k1.sys.slice(-600) });
      check("…Sam: maps_route, and where he is (the phone's position, home, work)", s1 && s1.tools.includes("maps_route") && /WHERE TIM IS: Tim is asking from his phone, which is at -35\.280900,149\.130000/.test(s1.sys) && /12 Example St/.test(s1.sys), s1 && s1.tools);
    } finally { const c = core.getConfig(); if (cfg0) c.maps = cfg0; else delete c.maps; core.setConfig(c); }
    // ---------- routes + page ----------
    const H = {}; require(path.join(ROOT, "routes", "characterNotes.js")).mount({ get: (p, ...f) => { H["GET " + p] = f[f.length - 1]; }, post: (p, ...f) => { H["POST " + p] = f[f.length - 1]; } });
    check("routes: notes / knowledge / history / history/day / history/forget", ["GET /api/characters/notes", "POST /api/characters/notes", "GET /api/characters/knowledge", "POST /api/characters/knowledge", "GET /api/characters/history", "GET /api/characters/history/day", "POST /api/characters/history/forget"].every((x) => typeof H[x] === "function")
      && /require\("\.\/characterNotes"\)\.mount\(app\)/.test(rd("routes", "index.js")));
    const IX = rd("static", "index.html"), CJ = rd("ext", "videodock", "characters.js"), MJ = rd("static", "charmind.js");
    check("the editor: 👗 Wardrobe (was Clothing) + 🎒 Assets 🎯 Goals 💭 Fantasies ✏ Mistakes 📚 Knowledge 🕘 History 🧠 More notes tabs and their panes; charmind.js loaded",
      [">👗 Wardrobe</button>", 'data-chtab="chTabAssets"', 'data-chtab="chTabGoals"', 'data-chtab="chTabFantasies"', 'data-chtab="chTabMistakes"', 'data-chtab="chTabKnowledge"', 'data-chtab="chTabHistory"', 'data-chtab="chTabMore"'].every((x) => IX.includes(x))
      && ["assets", "goals", "fantasies", "mistakes", "knowledge", "history", "more"].every((t) => IX.includes(`data-mind="${t}"`)) && IX.includes('id="chMindWardrobe"') && IX.includes('<script src="/static/charmind.js"></script>') && /flex-wrap:wrap">\s*<button class="ghost gbtn chtabbtn" type="button" data-chtab="chTabProfile"/.test(IX));
    check("…chTabShow opens them for the character being edited (a new one: save first)", /pane\.dataset\.mind && window\.H3CharMind\) window\.H3CharMind\.open\(pane, pane\.dataset\.mind, mindName\)/.test(CJ) && /window\.H3CharMind\.open\(el\("chMindWardrobe"\), "wardrobe", mindName\)/.test(CJ) && /Save the character first/.test(MJ));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  for (const n of [NAME, SAM]) { try { Ch.remove(n); } catch (e) { /* gone */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
