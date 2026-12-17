#!/usr/bin/env node
/* bitGen Studio — 3.433.0 unit tests: 🧠 SEARCH BY MEANING. Tim (17 Dec, verbatim): "lets do search by meaning first, then kevins first job".
 * lib/embedder.js (unit, status, the stand-in hook), lib/meaning.js (enc / dec / dot / mean, indexDir - only what changed, the year / month /
 * day and topic / entry vectors, historyDays, libraryHits, fuse), lib/charMemory.js findDeep / searchDeep, lib/characterMind.js talk().
 * The model is stood in by a small one that knows a few word families (a dog = a pup = a hound; wet = soggy = rain) - the real one is
 * nomic-embed-text v1.5 on llama.cpp. Without it everything works by words exactly as before. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const EM = require(path.join(ROOT, "lib", "embedder.js")), MN = require(path.join(ROOT, "lib", "meaning.js")), MEM = require(path.join(ROOT, "lib", "charMemory.js")), M = require(path.join(ROOT, "lib", "characterMind.js"));

// ---------- pure ----------
const v = EM.unit([3, 4]);
check("unit: cut to 256 numbers, length 1", v.length === EM.DIM && Math.abs(v[0] - 0.6) < 1e-6 && Math.abs(v[1] - 0.8) < 1e-6);
check("enc / dec: a vector as base64 and back", (() => { const d = MN.dec(MN.enc(v)); return d.length === EM.DIM && Math.abs(d[1] - 0.8) < 1e-6; })());
check("dot of unit vectors = cosine; mean = the direction of the sum", Math.abs(MN.dot(v, v) - 1) < 1e-6 && Math.abs(MN.dot(MN.mean([EM.unit([1, 0]), EM.unit([0, 1])]), EM.unit([1, 1])) - 1) < 1e-6);
check("the model: nomic-embed-text v1.5 Q8_0 (Apache-2.0) from nomic-ai's Hugging Face repo; the search_query / search_document prefixes", EM.MODEL.file === "nomic-embed-text-v1.5.Q8_0.gguf" && /huggingface\.co\/nomic-ai\/nomic-embed-text-v1\.5-GGUF\/resolve\/main\//.test(EM.MODEL.url) && EM.PREFIX.query === "search_query: " && EM.PREFIX.doc === "search_document: ");

// a stand-in model: words in families share a direction; anything else hashes to its own
const FAM = [["dog", "dogs", "pup", "puppy", "hound", "pooch"], ["wet", "soggy", "rain", "rainy", "damp", "drenched"], ["sun", "sunlight", "daylight", "sunshine"], ["print", "prints", "printing", "image", "images", "photo", "picture"], ["blue", "cyan", "prussian"], ["cat", "kitten"], ["harbour", "port", "dock", "boats"]];
const fam = new Map(); FAM.forEach((f, i) => f.forEach((w) => fam.set(w, i)));
const fake = async (texts) => texts.map((t) => { const a = new Array(256).fill(0); for (const w of String(t).toLowerCase().replace(/^search_(query|document): /, "").match(/[a-z]+/g) || []) { if (fam.has(w)) a[fam.get(w)] += 1; else { let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) % 240; a[16 + h] += 0.15; } } return a; });

(async () => {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), "m433-"));
  try {
    const dir = path.join(T, "kevin");
    for (let y = 2001; y <= 2026; y++) for (const m of [2, 8]) M.remember(dir, "Kevin", `we talked about the ${["garden", "kitchen", "market", "football"][(y + m) % 4]}`, "Yes indeed.", new Date(y, m - 1, 9, 9, 0));
    M.remember(dir, "Kevin", "we saw the black dog in the rain at the park", "It was drenched!", new Date(2003, 4, 20, 9, 0));
    fs.mkdirSync(path.join(dir, "knowledge"), { recursive: true });
    fs.writeFileSync(path.join(dir, "knowledge", "Kevin.kind"), "k1\tok\tprinting\tcyanotype\nk2\tok\tbranding\tlogo\n");
    fs.writeFileSync(path.join(dir, "knowledge", "Kevin_2026-12.know"), "## k1 | printing | Cyanotype\n\nA cyanotype turns prussian blue where sunlight reaches the coated paper.\n\n---\n## k2 | branding | Logos\n\nA logo must work in one colour.\n\n---");
    // no model: words only (the soggy pup is not found - no shared words)
    EM.setFake(null);
    const w0 = await MEM.findDeep(dir, "remember that soggy pup?", { budget: 3000, now: new Date(2026, 11, 17) });
    check("no model: words only, exactly as before (the 'soggy pup' shares no word with the day - not found)", w0.meaning === false && !w0.history.some((h) => /black dog/.test(h.text)), w0.history.slice(0, 2));
    check("…the index cannot be built without it (and says so)", (await MN.indexDir(dir)).stopped === "not installed");
    // the stand-in model
    EM.setFake(fake);
    check("status: installed with the model there", EM.status().installed === true);
    const r1 = await MN.indexDir(dir);
    check("indexDir: the history's exchanges, days, months, years and the library's entries get their vectors", r1.state === "done" && r1.embedded > 50 && fs.existsSync(path.join(dir, "history", "vectors.json")) && fs.existsSync(path.join(dir, "history", "2003", "vectors.json")) && fs.existsSync(path.join(dir, "history", "2003", "05", "vectors.json")) && fs.existsSync(path.join(dir, "knowledge", "library", "vectors.json")), r1);
    const r2 = await MN.indexDir(dir);
    check("…again: nothing new (only what changed is embedded)", r2.embedded === 0, r2);
    const qv = await MN.query("remember that soggy pup?");
    const hd = MN.historyDays(dir, qv);
    check("historyDays: down the year / month / day vectors - 'that soggy pup' -> 2003-05-20 (the black dog in the rain) first", hd[0] && hd[0].date === "2003-05-20", hd.slice(0, 3));
    const f1 = await MEM.findDeep(dir, "remember that soggy pup?", { budget: 3000, now: new Date(2026, 11, 17) });
    check("findDeep: by meaning - the black dog in the rain is found, though no word is shared", f1.meaning === true && f1.history.some((h) => /black dog in the rain/.test(h.text)), f1.history.slice(0, 3));
    const lh = MN.libraryHits(dir, await MN.query("making images with daylight"));
    check("libraryHits: down the topic / entry vectors - 'making images with daylight' -> the cyanotype entry", lh[0] && lh[0].e.id === "k1", lh.map((h) => [h.e.id, h.score]));
    const s = await MEM.searchDeep(dir, "pictures from sunshine", 5);
    check("the 🔎 (searchDeep): by meaning too - the cyanotype knowledge", s.meaning === true && s.hits.some((h) => h.src === "knowledge" && /cyanotype/i.test(h.text)), s.hits.slice(0, 3));
    const both = await MEM.searchDeep(dir, "the market", 5);
    check("words still count: 'the market' -> the market days (word and meaning ranks fused)", both.hits.length && /market/.test(both.hits[0].text), both.hits[0]);
    // a new talk -> only that day is embedded next time
    M.remember(dir, "Kevin", "the hound got soaked in the downpour", "Poor thing.", new Date(2026, 11, 17, 10, 0));
    const r3 = await MN.indexDir(dir);
    check("a new talk: only its exchange (and today) embedded, the month / year / top means updated", r3.embedded === 1 && r3.days === 1, r3);
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  // the talk turn uses it
  const Ch = require(path.join(ROOT, "lib", "characters.js")), NAME = "Mean433 Kevin";
  try {
    try { Ch.remove(NAME); } catch (e) { /* none */ }
    Ch.writeProfile(Object.assign(Ch.blank(NAME), { name: NAME, llm_file: "stand-in.gguf" }));
    const cd = M.mindDir(NAME);
    M.remember(cd, "Kevin", "we saw the black dog in the rain at the park", "It was drenched!", new Date(2003, 4, 20, 9, 0));
    M.remember(cd, "Kevin", "the kitchen tiles are white", "Nice.", new Date(2026, 11, 16, 9, 0));
    await MN.indexDir(cd);
    let seen = null; await M.talk({ BASE: ROOT }, { name: NAME, text: "remember that soggy pup?", now: new Date(2026, 11, 17, 10, 0), web: false, complete: async (o) => { seen = o; return { ok: true, text: "The black dog!" }; } });
    const sys = seen ? seen.messages.map((m) => m.content).join("\n") : "";
    check("talk: 'that soggy pup' - its memory brings the black dog in the rain (2003) into the prompt", /black dog in the rain/.test(sys), sys.slice(-500));
  } catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
  EM.setFake(null);
  try { Ch.remove(NAME); } catch (e) { /* gone */ }
  try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { /* fine */ }
  check("the routes: the model's status / install (the Download / Cancel box 'meaning'), build a character's index now", /app\.get\("\/api\/memory\/meaning\/status"/.test(rd("routes", "characterMemory.js")) && /app\.post\("\/api\/memory\/meaning\/install"/.test(rd("routes", "characterMemory.js")) && /app\.post\("\/api\/memory\/meaning\/index"/.test(rd("routes", "characterMemory.js")) && /meaning: \{ name: "🧠 Meaning model \(nomic-embed-text v1\.5\)"/.test(rd("static", "needinstall.js")));
  check("the editor: 🧠 Search by meaning in 📚 Knowledge ▸ 🔎 - ⬇ Get the meaning model / 🧠 Build their meaning index", /⬇ Get the meaning model/.test(rd("static", "charmind.js")) && /🧠 Build their meaning index/.test(rd("static", "charmind.js")) && /NI\.ensure\("meaning"/.test(rd("static", "charmind.js")));
  console.log(`RESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
