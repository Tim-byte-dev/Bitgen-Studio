#!/usr/bin/env node
/* bitGen Studio — 3.429.0 unit tests: 🔎 A SPECIALIST'S INDEXED MEMORY. Tim (17 Dec, verbatim): "the specialists will learn as well, use rag
 * to find information, have indexed knowledge and history so they can find what they need".
 * lib/charMemory.js (tokens, rank, pick, build - incremental, find, search), lib/characterMind.js talk() reading from it (a stand-in LLM sees
 * the prompt), lib/characterShelf.js before(found), routes/characterMemory.js, static/charmind.js 🔎. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const MEM = require(path.join(ROOT, "lib", "charMemory.js"));

// ---------- pure ----------
check("tokens: lower-case, stop words out, plurals / -ing / -ed trimmed", MEM.tokens("The Posters and printing, she printed THREE logos").join() === "poster,print,print,three,logo");
check("tokens: Chinese / Japanese one per character", MEM.tokens("海报 design").join() === "海,报,design");
const ch = [
  { id: "1", src: "history", date: "2026-12-01", text: "You: the cafe wants a new poster\nKevin: A3, warm colours" },
  { id: "2", src: "knowledge", text: "bleed is 3 mm on every side of a print job", title: "printing - bleed print" },
  { id: "3", src: "note", text: "Tim likes coffee" },
  { id: "4", src: "history", date: "2025-01-01", text: "You: the shop wants a new poster\nKevin: A4, cool colours" }
];
const r = MEM.rank(ch, "how much bleed for the poster print?", { now: "2026-12-17" });
check("rank (BM25): the bleed knowledge first for a bleed question, the coffee note not at all", r[0].chunk.id === "2" && !r.some((x) => x.chunk.id === "3"), r.map((x) => [x.chunk.id, x.score]));
const r2 = MEM.rank(ch, "poster", { now: "2026-12-17" });
check("rank: the same words - the recent talk ahead of the old one", r2[0].chunk.id === "1" && r2.findIndex((x) => x.chunk.id === "4") > 0);
check("rank: the recent turns count half", MEM.rank(ch, "", { recent: "coffee" })[0].chunk.id === "3" && !MEM.rank(ch, "", {}).length);
const big = Array.from({ length: 10 }, (_, i) => ({ chunk: { src: "history", text: "x".repeat(460) }, score: 10 - i })).concat([{ chunk: { src: "knowledge", text: "k".repeat(460) }, score: 0.1 }]);
const pk = MEM.pick(big, 2000);
check("pick: inside the budget, and one kind never crowds the others out (the low-scoring knowledge still gets in)", pk.reduce((a, x) => a + x.chunk.text.length + 40, 0) <= 2000 && pk.some((x) => x.chunk.src === "knowledge"), pk.map((x) => x.chunk.src));

(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), SH = require(path.join(ROOT, "lib", "characterShelf.js"));
  const NAME = "Mem429 Kevin", D = new Date(2026, 11, 17, 10, 0);
  try {
    try { Ch.remove(NAME); } catch (e) { /* none */ }
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, llm_file: "stand-in.gguf" }));
    const dir = M.mindDir(NAME); fs.mkdirSync(dir, { recursive: true });
    M.remember(dir, "Kevin", "the Riverside Cafe wants a new menu board, chalk style", "Love it - chalk lettering, dark green board.", new Date(2026, 11, 10, 9, 0));
    for (let i = 0; i < 12; i++) M.remember(dir, "Kevin", "how was your weekend " + i, "Quiet, went for a walk " + i, new Date(2026, 11, 12, 9, i));
    fs.mkdirSync(path.join(dir, "knowledge"), { recursive: true });
    fs.writeFileSync(path.join(dir, "knowledge", "Kevin.kind"), "k1\tok\tprinting\tbleed,print,margin\nk2\theard\trumour\tbleed,secret\n");
    fs.writeFileSync(path.join(dir, "knowledge", "Kevin_2026-12.know"), "## k1 | printing | Bleed\n_2026-12-01_\n\nA print job needs 3 mm bleed on every side and text 5 mm inside the trim.\n\n---\n## k2 | rumour | Heard\n\nThe secret bleed is 9 mm.\n\n---\n");
    fs.writeFileSync(path.join(dir, "interests.info"), "# interests\nsurfing at dawn | hobby | 2026-12-01\nvintage typography books | hobby | 2026-12-02\n");
    const bk = SH.addLink(dir, { title: "The Poster Handbook", url: "https://example.com/posters", by: "tim" }, D);
    SH.setText(dir, bk.id, "Chapter one. A poster must read from three metres. Use one big image and at most seven words in the headline. Contrast matters more than colour.");
    MEM._cache.clear();
    const b1 = MEM.build(dir);
    check("build: every kind indexed - the confirmed knowledge only (not the heard rumour), the notes, the book; 3.431.0: talks by the year / month / day indexes (2 days)", MEM.dayCount(dir) === 2 && !b1.counts.history && b1.counts.note === 1 && MEM.libCounts(dir).knowledge === 1 && MEM.libCounts(dir).book === 1 /* 3.432.0: knowledge + books in the library */ && fs.existsSync(path.join(dir, "memory", "chunks.json")), b1.counts);
    const b2 = MEM.build(dir);
    check("build again: nothing changed, nothing re-read", b2.changed === 0);
    fs.appendFileSync(path.join(dir, "interests.info"), "chalk lettering | skill | 2026-12-17\n");
    const b3 = MEM.build(dir);
    check("…a note added: only that file re-read", b3.changed === 1);
    MEM._cache.clear();
    check("…a restart: the index read back from disk (nothing re-read)", MEM.build(dir).changed === 0);
    const f = MEM.find(dir, "what bleed does the cafe poster need?", { budget: 4000, now: D });
    check("find: knowledge (bleed), the book (posters), the talk about the cafe - not the weekend chatter", f.knowledge.some((k) => /3 mm bleed/.test(k.text)) && f.books.some((x) => x.title === "The Poster Handbook") && f.history.some((h) => /Riverside Cafe/.test(h.text)) && !f.history.some((h) => /weekend/.test(h.text)) && !f.knowledge.some((k) => /9 mm/.test(k.text)), f);
    const s = MEM.search(dir, "typography", 5);
    check("search (the 🔎): hits with where they come from", s.hits[0] && s.hits[0].src === "note" && /vintage typography/.test(s.hits[0].text) && s.counts.history === 2, s);
    // the talk reads it (a stand-in LLM sees the prompt)
    let seen = null; const complete = async (o) => { seen = o; return { ok: true, text: "3 mm all round." }; };
    const t = await M.talk({ BASE: ROOT }, { name: NAME, text: "remind me - what bleed should the Riverside Cafe poster have?", now: D, web: false, complete });
    const sys = seen ? seen.messages.map((m) => m.content).join("\n") : "";
    check("talk: the prompt carries the talk about the cafe, the confirmed bleed, the book's piece - from the one index", /Riverside Cafe wants a new menu board/.test(sys) && /3 mm bleed on every side/.test(sys) && /three metres/.test(sys) && !/secret bleed/.test(sys) && t.found && t.found.count >= 3, [t.found, sys.slice(-1500)]);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  check("the route + the editor: 🔎 Search their memory in 📚 Knowledge (counts, hits with their source)", /app\.get\("\/api\/characters\/memory"/.test(rd("routes", "characterMemory.js")) && /require\("\.\/characterMemory"\)\.mount\(app\)/.test(rd("routes", "index.js")) && /<b>🔎 Search their memory<\/b>/.test(rd("static", "charmind.js")) && /wireMem\(host\);/.test(rd("static", "charmind.js")));
  check("the shelf takes the index's pieces (one search, not two)", /if \(Array\.isArray\(found\)\) return block\(L, found\);/.test(rd("lib", "characterShelf.js")) && /SH\.before\(dir, [^\n]*memFound \? memFound\.books : null\)/.test(rd("lib", "characterMind.js")));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
