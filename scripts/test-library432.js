#!/usr/bin/env node
/* bitGen Studio — 3.432.0 unit tests: 📚 A SPECIALIST'S LIBRARY. Tim (17 Dec, verbatim): "do the same for knowledge, index the knowledge files
 * and links with descriptions - i think this will be able to outgrow the llm and give it valuable knowledge".
 * lib/knowledgeLibrary.js (slug, describe, build - topics + entries with descriptions, incremental; descend; pieces; toc), lib/charMemory.js
 * (knowledge + books from the library), lib/characterMind.js talk() (YOUR LIBRARY + the pieces). A 5,000-entry library is built and searched. */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const KL = require(path.join(ROOT, "lib", "knowledgeLibrary.js")), MEM = require(path.join(ROOT, "lib", "charMemory.js"));

check("slug: a topic's file name", KL.slug("Print & Bleed!") === "print-bleed" && KL.slug("") === "general");
check("describe: short text as it is; long text to a sentence end", KL.describe("Short.") === "Short." && KL.describe("One sentence here. " + "x ".repeat(200), 30) === "One sentence here.");
check("lineOf / parseLine: kind | id | where | description | words (a | in the description cannot break it)", (() => { const e = KL.parseLine(KL.lineOf({ kind: "entry", id: "k1", ref: "a.know#k1", desc: "bleed | 3 mm", words: ["bleed", "print"] })); return e.id === "k1" && e.ref === "a.know#k1" && e.desc === "bleed 3 mm" && e.words.join() === "bleed,print"; })());

(async () => {
  const Ch = require(path.join(ROOT, "lib", "characters.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), SH = require(path.join(ROOT, "lib", "characterShelf.js"));
  const NAME = "Lib432 Kevin";
  try {
    // the big library in a folder of its own (not a character in the shared characters/ folder while other tests run beside it)
    const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "lib432-")), K = path.join(dir, "knowledge"); fs.mkdirSync(K, { recursive: true });
    // 5,000 entries in 50 topics over 12 monthly .know files; one rare fact; one only heard
    const topics = Array.from({ length: 50 }, (_, i) => "topic" + String(i).padStart(2, "0") + " " + ["printing", "branding", "colour", "typography", "packaging"][i % 5]);
    const kind = [], know = Array.from({ length: 12 }, () => []);
    for (let i = 0; i < 5000; i++) {
      const id = "k" + i, t = topics[i % 50], rare = i === 3777;
      kind.push(`${id}\t${i === 42 ? "heard" : "ok"}\t${t}\t${rare ? "cyanotype,sunprint" : "work" + (i % 97)}`);
      know[i % 12].push(`## ${id} | ${t} | ${rare ? "Cyanotype prints" : "Note " + i}\n_2026-${String((i % 12) + 1).padStart(2, "0")}-01_\n\n${rare ? "A cyanotype is a sun print: paper coated with iron salts turns Prussian blue where light reaches it." : i === 42 ? "The secret glue recipe." : "Ordinary working note number " + i + " about " + t + " and job " + (i % 97) + "."}\n\n---`);
    }
    fs.writeFileSync(path.join(K, "Kevin.kind"), "# id\tstatus\ttopic\tkeywords\n" + kind.join("\n") + "\n");
    know.forEach((L, m) => fs.writeFileSync(path.join(K, `Kevin_2026-${String(m + 1).padStart(2, "0")}.know`), L.join("\n")));
    const bk = SH.addLink(dir, { title: "Poster Handbook", url: "https://example.com/posters", note: "how to make posters that read from across a room", by: "tim" });
    SH.setText(dir, bk.id, "Chapter one. A poster must read from three metres away. " + "Filler text about margins and grids. ".repeat(80) + "Chapter nine. Fluorescent inks glow under ultraviolet light and need a test print first.");
    const pdf = SH.list(dir); // (the link above)
    let t0 = Date.now(); const b1 = KL.build(dir), t1 = Date.now() - t0;
    const L = KL.libDir(dir), top = fs.readFileSync(path.join(L, "index"), "utf8").split("\n").filter((l) => l.startsWith("topic |"));
    check("build: 4,999 believed entries (the heard one left out) + 1 link, in 51 topics; a top index + a file per topic", b1.entries === 4999 && b1.books === 1 && b1.topics === 51 && top.length === 51 && fs.existsSync(path.join(L, "links.index")), [b1, t1]);
    const ent = fs.readFileSync(path.join(L, KL.slug(topics[3777 % 50]) + ".index"), "utf8"), line = ent.split("\n").find((l) => /\| k3777 \|/.test(l));
    check("an entry line: where it is (the .know file # its id), a DESCRIPTION, its words", line && /\| Kevin_2026-\d\d\.know#k3777 \| Cyanotype prints: A cyanotype is a sun print/.test(line) && /cyanotype, sunprint/.test(line), line);
    const lk = fs.readFileSync(path.join(L, "links.index"), "utf8");
    check("a link's line: books/<id> + its address, described by its note", new RegExp(`\\| books/${bk.id} https://example\\.com/posters \\| Poster Handbook - how to make posters that read from across a room`).test(lk), lk.slice(-300));
    t0 = Date.now(); const b2 = KL.build(dir);
    check("build again: nothing re-read", b2.changed === 0);
    fs.appendFileSync(path.join(K, "Kevin_2026-01.know"), "\n## knew | printing | Risograph\n\nA risograph prints one colour drum at a time.\n\n---");
    fs.appendFileSync(path.join(K, "Kevin.kind"), "knew\tok\tprinting\triso,risograph\n");
    KL._cache.clear();
    const b3 = KL.build(dir);
    check("a new entry: re-read are the .know files whose believed set changed (the .kind changed) - the entry is in", b3.entries === 5000 && /\| knew \|/.test(fs.readFileSync(path.join(L, "printing.index"), "utf8")), b3);
    // find a rare fact by reading only the indexes on the way
    const real = fs.readFileSync; let reads = 0;
    fs.readFileSync = function (p, ...a) { if (String(p).includes(L)) reads++; return real.call(fs, p, ...a); };
    let hits; try { hits = KL.descend(dir, "how does a cyanotype sun print work?"); } finally { fs.readFileSync = real; }
    check("descend: \"how does a cyanotype sun print work?\" -> k3777 first", hits[0] && hits[0].e.id === "k3777", hits.slice(0, 3).map((h) => [h.e.id, h.score]));
    check("…reading the top index and a few topics - not 5,000 entries", reads > 0 && reads <= 8, reads);
    const pc = KL.pieces(dir, hits.slice(0, 1), "cyanotype");
    check("pieces: the entry's knowledge section itself", pc[0] && pc[0].src === "knowledge" && /Prussian blue/.test(pc[0].text));
    const bh = KL.descend(dir, "fluorescent inks under ultraviolet for a poster"), bp = KL.pieces(dir, bh.filter((h) => /^books\//.test(h.e.ref)), "fluorescent inks ultraviolet");
    check("a long book: only its best pieces (chapter nine) - not the whole book", bp.length >= 1 && bp.length <= 3 && /Fluorescent inks glow/.test(bp[0].text), bp.map((x) => x.text.slice(0, 60)));
    check("the heard entry is never found", !KL.descend(dir, "secret glue recipe").some((h) => h.e.id === "k42"));
    const toc = KL.toc(dir, 5);
    check("toc: its topics, biggest first, with counts", toc.length === 5 && /\(\d+\)$/.test(toc[0]), toc);
    const s = MEM.search(dir, "cyanotype", 5);
    check("the 🔎: the cyanotype entry first; counts = the library's entries / books / topics", s.hits[0] && /cyanotype/i.test(s.hits[0].text) && s.counts.knowledge === 5000 && s.counts.book === 1 && s.counts.topics === 52, [s.hits[0], s.counts]);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* fine */ }
    // the talk: a character with a small library of its own (made and removed quickly)
    try { Ch.remove(NAME); } catch (e) { /* none */ }
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, llm_file: "stand-in.gguf" }));
    const cd = M.mindDir(NAME), CK = path.join(cd, "knowledge"); fs.mkdirSync(CK, { recursive: true });
    fs.writeFileSync(path.join(CK, "Kevin.kind"), "k3777\tok\tprinting\tcyanotype,sunprint\nk1\tok\tbranding\tlogo\n");
    fs.writeFileSync(path.join(CK, "Kevin_2026-10.know"), "## k3777 | printing | Cyanotype prints\n\nA cyanotype is a sun print: paper coated with iron salts turns Prussian blue where light reaches it.\n\n---\n## k1 | branding | Logos\n\nA logo must work in one colour.\n\n---");
    let seen = null; const complete = async (o) => { seen = o; return { ok: true, text: "Sun prints - lovely." }; };
    await M.talk({ BASE: ROOT }, { name: NAME, text: "remind me how a cyanotype works", now: new Date(2026, 11, 17, 10, 0), web: false, complete });
    const sys = seen ? seen.messages.map((m) => m.content).join("\n") : "";
    check("talk: YOUR LIBRARY (its topics) in the prompt, and the cyanotype knowledge itself", /YOUR LIBRARY \(the topics you have knowledge and books about/.test(sys) && /Prussian blue/.test(sys), sys.slice(0, 600));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
