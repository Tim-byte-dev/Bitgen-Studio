#!/usr/bin/env node
/* bitGen Studio - 3.444.0 ✍ A SPECIALIST'S LIBRARY DESCRIBED IN ITS OWN WORDS. Tim (17 Dec, verbatim): "add the library descriptions written by
 * the character and kevin critiquing his own work". lib/libraryDescribe.js (pending, messages, parse, apply, describe, counts),
 * lib/knowledgeLibrary.js build() (its own lines in the index, their words found; a changed entry falls back to its first words until written
 * again), routes/characterMemory.js (GET / POST /api/characters/library/describe), static/charmind.js (✍ in 🔎 Search their memory). */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const LD = require(path.join(ROOT, "lib", "libraryDescribe.js")), KL = require(path.join(ROOT, "lib", "knowledgeLibrary.js")), C = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), SH = require(path.join(ROOT, "lib", "characterShelf.js"));
const NAME = "LD444 Kevin " + process.pid;
(async () => {
  try {
    const m = LD.messages([{ topic: "printing", title: "Bleed", desc: "Bleed: 3 mm on every side" }, { topic: "books", book: true, title: "Poster Handbook", desc: "how to make posters" }], { persona: "I am Kevin, a designer.", who: "Kev" });
    check("messages(): its own mind first, YOUR OWN library, one line each in its own words, JSON by number; the entries numbered with topic and 📖",
      /^I am Kevin, a designer\./.test(m[0].content) && /You are Kev\. These are entries in YOUR OWN library/.test(m[0].content) && /what it is and when you would reach for it/.test(m[0].content) && /\{"1": "<line>"/.test(m[0].content)
      && m[1].content === "1. [printing] Bleed - Bleed: 3 mm on every side\n2. [books] 📖 Poster Handbook - how to make posters", m);
    const p1 = LD.parse('Sure!\n{"1": "\\"The 3 mm I add | so nothing gets cut off\\"", "2": "My go-to for posters", "9": "x"}', 2), p2 = LD.parse("1. When a job goes to print\n2) the poster book\n3. too many", 2);
    check("parse(): JSON (quotes and | cleaned, out-of-range numbers dropped) or numbered lines", p1[1] === "The 3 mm I add so nothing gets cut off" && p1[2] === "My go-to for posters" && !p1[9] && p2[1] === "When a job goes to print" && p2[2] === "the poster book" && !p2[3], [p1, p2]);
    const E = [{ ref: "a#k1", desc: "first words one" }, { ref: "a#k2", desc: "first words two" }];
    const ap = LD.apply(E, { d: { "a#k1": { desc: "mine", sig: LD.sigOf("first words one") }, "a#k2": { desc: "old", sig: LD.sigOf("what it said before") } } });
    check("apply(): its own line when current; when the entry changed since (another sig), the first words until it is written again", ap[0].desc === "mine" && ap[0].own && ap[0].auto === "first words one" && ap[1].desc === "first words two" && !ap[1].own);
    // a real character with a small library: 3 believed entries (1 heard - not in it) + a link
    C.writeProfile(Object.assign(C.blank(NAME), { name: NAME, persona: "A designer who loves letterpress.", llm_file: "", bitgen: { speaksAs: "Kev" } }));
    const dir = M.mindDir(NAME), K = path.join(dir, "knowledge"); fs.mkdirSync(K, { recursive: true });
    fs.writeFileSync(path.join(K, "k.kind"), "# id\tstatus\ttopic\tkeywords\nk1\tok\tprinting\tbleed\nk2\tok\tprinting\tcmyk\nk3\tok\tcolour\tpantone\nk4\theard\tcolour\trumour\n");
    const know = (t2) => `## k1 | printing | Bleed\n_2026-12-01_\n\nA print job needs 3 mm extra on every side so the cut never shows white.\n\n## k2 | printing | CMYK\n_2026-12-01_\n\n${t2}\n\n## k3 | colour | Pantone\n_2026-12-01_\n\nSpot colours are mixed inks matched by number.\n\n## k4 | colour | Rumour\n_2026-12-01_\n\nSomeone said blue sells.\n`;
    fs.writeFileSync(path.join(K, "k.know"), know("Printers use four inks; screens use light."));
    SH.addLink(dir, { title: "Letterpress Basics", url: "https://example.com/lp", note: "how type was set by hand", by: "tim" });
    const c0 = LD.counts(dir);
    check("counts(): 4 entries (3 believed + the link; the heard one is not in the library), none in its own words yet", c0.total === 4 && c0.written === 0 && c0.left === 4, c0);
    let e1 = ""; try { await LD.describe(null, { name: NAME, complete: async () => ({ ok: true, text: "{}" }) }); } catch (e) { e1 = e.message; }
    check("describe(): a character without an LLM is told to pick one", /has no LLM of its own yet - pick one/.test(e1), e1);
    const pr = C.readProfile(NAME); pr.llm_file = "kev.gguf"; C.writeProfile(pr);
    const calls = [];
    const complete = async (o) => { calls.push(o); const n = o.messages[1].content.split("\n").length; const j = {}; for (let i = 1; i <= n; i++) { const t = o.messages[1].content.split("\n")[i - 1]; j[i] = /Bleed/.test(t) ? "The extra 3 mm I always add so a trim never shows paper" : /CMYK/.test(t) ? "Why print colours never match the screen - four inks against light" : /Pantone/.test(t) ? "Spot inks by number - when a brand colour must be exact" : "My favourite read on hand-set type"; } return { ok: true, text: JSON.stringify(j) }; };
    const r1 = await LD.describe(null, { name: NAME, max: 3, complete });
    check("describe(): up to max (3), on ITS OWN LLM with its own mind (persona) - the rest left for the next press", r1.wrote === 3 && r1.left === 1 && r1.total === 4 && calls[0].llm_file === "kev.gguf" && /loves letterpress/.test(calls[0].messages[0].content), r1);
    const r2 = await LD.describe(null, { name: NAME, complete });
    check("…then the rest; all in its own words", r2.wrote === 1 && r2.left === 0 && LD.counts(dir).written === 4, r2);
    const idx = fs.readFileSync(path.join(KL.libDir(dir), "printing.index"), "utf8");
    check("the library's index now carries ITS lines (not the first words), and their words are found", /\| The extra 3 mm I always add so a trim never shows paper \|/.test(idx) && /trim/.test(idx.split("\n").find((l) => /\| k1 \|/.test(l)).split("|")[4]), idx);
    const hits = KL.descend(dir, "why does the colour not match the screen");
    check("a recall walks down by its words: 'match the screen' finds CMYK through its own line", hits.length && /CMYK|k2/.test(JSON.stringify(hits[0])), hits.slice(0, 2));
    fs.writeFileSync(path.join(K, "k.know"), know("Four process inks: cyan, magenta, yellow and black - totally new text."));
    const c2 = LD.counts(dir), idx2 = fs.readFileSync(path.join(KL.libDir(dir), "printing.index"), "utf8");
    check("an entry whose text changed: its old line set aside (the first words again), counted as left to write; the others keep theirs", c2.left === 1 && /Four process inks/.test(idx2) && /The extra 3 mm I always add/.test(idx2), [c2, idx2]);
    const bad = await LD.describe(null, { name: NAME, complete: async () => ({ ok: false, error: "the model is not loaded" }) });
    check("the LLM does not answer: nothing written, why said", bad.wrote === 0 && bad.left === 1 && /not loaded/.test(bad.error), bad);
    // the routes (handlers called as express would)
    const H = {}; require(path.join(ROOT, "routes", "characterMemory.js")).mount({ get: (u, ...f) => { H["GET " + u] = f.pop(); }, post: (u, ...f) => { H["POST " + u] = f.pop(); } });
    const g = await new Promise((ok) => H["GET /api/characters/library/describe"]({ query: { name: NAME } }, { status() { return this; }, json: ok }));
    check("GET /api/characters/library/describe: total / written / left and whether it has an LLM", g.ok && g.total === 4 && g.written === 3 && g.left === 1 && g.llm === true, g);
    const CM = fs.readFileSync(path.join(ROOT, "static", "charmind.js"), "utf8");
    check("the character editor's 🔎 Search their memory: '✍ Library in their own words: n of m' and '✍ Let <name> describe the rest' (⏹ between batches)", /✍ Library in their own words: \$\{c\.written\} of \$\{c\.total\}/.test(CM) && /✍ Let \$\{esc\(S\.name\)\} describe the rest/.test(CM) && /descStop = true/.test(CM));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  finally { try { C.remove(NAME); } catch (e) { /* fine */ } }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
