#!/usr/bin/env node
/* bitGen Studio — 3.431.0 unit tests: 📒 A SPECIALIST'S HISTORY BY YEAR, MONTH AND DAY; your reference pictures first.
 * Tim (17 Dec, verbatim): "if there are pictures in the reference images use them first for selfie, selfie video, video,photo, and next do
 * the specialist memory, do it like the thesis states, monthly index and yearly index with each day as a file, index references a memory and
 * can find it from 1 day to 100 years"
 * lib/historyStore.js (writeDay, migrate, descend), lib/characterMind.js (remember / rememberTurns / historyDays), lib/charMemory.js (past
 * talks down the indexes), static/index.html (yours first). A hundred years of days is written and searched. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");
const HS = require(path.join(ROOT, "lib", "historyStore.js")), M = require(path.join(ROOT, "lib", "characterMind.js")), MEM = require(path.join(ROOT, "lib", "charMemory.js"));

check("mergeWords: the words kept in order, new ones after, capped", HS.mergeWords(["a", "b"], ["b", "c"], 10).join() === "a,b,c" && HS.mergeWords(["a"], ["b", "c"], 2).join() === "a,b");
check("score: shared words (a plural finds its singular)", HS.score(["ammonites", "beach"], new Set(["ammonite", "beach"])) === 2 && HS.score(["x"], new Set()) === 0);
check("dayRel: <year>/<month>/<date>.hist", HS.dayRel("2026-12-17").replace(/\\/g, "/") === "2026/12/2026-12-17.hist");

const T = fs.mkdtempSync(path.join(os.tmpdir(), "h431-"));
try {
  // ---------- a new history: years / months / days ----------
  const A = path.join(T, "a");
  M.remember(A, "Kevin", "the Riverside Cafe wants a chalk menu board", "Dark green, white chalk.", new Date(2026, 11, 17, 9, 0));
  M.remember(A, "Kevin", "and a poster too", "A3, bold type.", new Date(2026, 11, 17, 9, 5));
  const H = path.join(A, "history");
  const top = M.parseIndex(fs.readFileSync(path.join(H, "index"), "utf8")), yr = M.parseIndex(fs.readFileSync(path.join(H, "2026", "index"), "utf8")), mo = M.parseIndex(fs.readFileSync(path.join(H, "2026", "12", "index"), "utf8"));
  check("each day its own file: history/2026/12/2026-12-17.hist (the original's heading + [time] lines, both talks in it)", /^Conversation with Kevin\n/.test(fs.readFileSync(path.join(H, "2026", "12", "2026-12-17.hist"), "utf8")) && (fs.readFileSync(path.join(H, "2026", "12", "2026-12-17.hist"), "utf8").match(/You:/g) || []).length === 2);
  check("the indexes: top = a line per YEAR (-> 2026/), the year = a line per MONTH (-> 12/), the month = a line per DAY (-> the file) - each with the words",
    top.length === 1 && top[0].kind === "year" && top[0].file === "2026/" && top[0].keywords.includes("riverside") && yr[0].kind === "month" && yr[0].id === "2026-12" && yr[0].file === "12/" && yr[0].keywords.includes("poster")
    && mo[0].kind === "day" && mo[0].file === "2026-12-17.hist" && mo[0].keywords.includes("chalk") && fs.readFileSync(path.join(H, ".layout"), "utf8").trim() === HS.LAYOUT, [top, yr, mo]);
  check("historyDays walks it (one day)", M.historyDays(A).length === 1 && M.historyDays(A)[0].date === "2026-12-17");
  M.rememberTurns(A, "Kevin", [{ who: "You", text: "the room talk about harbours" }, { who: "Ben", text: "Too many boats" }], new Date(2027, 0, 3, 10, 0));
  check("a room's talk on a new year: a new year line, month and day", M.parseIndex(fs.readFileSync(path.join(H, "index"), "utf8")).map((e) => e.id).join() === "2026,2027" && fs.existsSync(path.join(H, "2027", "01", "2027-01-03.hist")));

  // ---------- an old flat history moved into years / months (the original bitGen's month folder too) ----------
  const B = path.join(T, "b"), HB = path.join(B, "history");
  fs.mkdirSync(path.join(HB, "June 2025"), { recursive: true });
  fs.writeFileSync(path.join(HB, "index"), "# index\nmonth | 2025-06 | June 2025/ | | fossils, trilobite\nday | 2026-07-27 | 2026-07-27.hist | | ammonite, beach\nlegacy | old | old-notes.txt | | diary, school\n");
  fs.writeFileSync(path.join(HB, "June 2025", "index"), "day | 2025-06-10 | 2025-06-10.hist | | trilobite, museum\n");
  fs.writeFileSync(path.join(HB, "June 2025", "2025-06-10.hist"), "Conversation with Maya\n\n[10:00:00 am] You: the trilobite at the museum\n\n[10:00:01 am] Maya: Morocco.\n\n");
  fs.writeFileSync(path.join(HB, "2026-07-27.hist"), "Conversation with Maya\n\n[9:00:00 am] You: the ammonite on the beach\n\n[9:00:01 am] Maya: Lovely.\n\n");
  fs.writeFileSync(path.join(HB, "old-notes.txt"), "school diary");
  const mg = HS.migrate(B);
  check("migrate: both days moved into their years and months, the legacy line kept, the old index kept as a copy", mg.moved === 2 && fs.existsSync(path.join(HB, "2025", "06", "2025-06-10.hist")) && fs.existsSync(path.join(HB, "2026", "07", "2026-07-27.hist")) && !fs.existsSync(path.join(HB, "2026-07-27.hist"))
    && M.parseIndex(fs.readFileSync(path.join(HB, "index"), "utf8")).some((e) => e.kind === "legacy" && e.file === "old-notes.txt") && fs.existsSync(path.join(HB, "index.before-3.431")), mg);
  check("…the days' words carried (2025 / 2025-06 / 2025-06-10 know 'trilobite'); a second migrate does nothing", M.parseIndex(fs.readFileSync(path.join(HB, "2025", "06", "index"), "utf8"))[0].keywords.includes("trilobite") && HS.migrate(B).moved === 0 && M.historyDays(B).length === 3);
  const fb = HS.descend(B, "remember the trilobite?", { now: new Date(2026, 11, 17) });
  check("descend after the move: \"the trilobite\" -> 2025-06-10", fb[0] && fb[0].date === "2025-06-10", fb);

  // ---------- a hundred years ----------
  const C = path.join(T, "c"), t0 = Date.now();
  const topics = ["garden", "kitchen", "weather", "football", "market", "holiday", "music", "school", "bicycle", "library"];
  for (let y = 1927; y <= 2026; y++) for (const mth of [1, 4, 7, 10]) {
    const d = new Date(y, mth - 1, 12, 9, 0), w = topics[(y + mth) % topics.length];
    const extra = y === 1951 && mth === 7 ? " the zeppelin over the harbour" : y === 2026 && mth === 10 ? " the zeppelin model kit" : "";
    M.remember(C, "Kevin", `we talked about the ${w}${extra}`, `Yes, the ${w}.`, d);
  }
  const built = Date.now() - t0, days = M.historyDays(C);
  check("100 years of history written: 400 days, 100 year lines in the top index, 4 month lines a year", days.length === 400 && M.parseIndex(fs.readFileSync(path.join(C, "history", "index"), "utf8")).length === 100 && M.parseIndex(fs.readFileSync(path.join(C, "history", "1951", "index"), "utf8")).length === 4, [days.length, built]);
  // count what a recall reads
  const real = fs.readFileSync; let reads = 0;
  fs.readFileSync = function (p, ...a) { if (String(p).includes(path.join(C, "history"))) reads++; return real.call(fs, p, ...a); };
  let hits; try { hits = HS.descend(C, "do you remember the zeppelin over the harbour?", { now: new Date(2026, 11, 17) }); } finally { fs.readFileSync = real; }
  check("found from 75 years ago: \"the zeppelin over the harbour\" -> 1951-07-12 first (then the 2026 zeppelin)", hits[0] && hits[0].date === "1951-07-12" && hits.some((h) => h.date === "2026-10-12"), hits.slice(0, 4));
  check("…by reading only the indexes on the way (top + a few years + their months) - not 400 days", reads > 0 && reads < 40, reads);
  reads = 0; fs.readFileSync = function (p, ...a) { if (String(p).includes(path.join(C, "history"))) reads++; return real.call(fs, p, ...a); };
  let near; try { near = HS.descend(C, "what did we say yesterday?", { now: new Date(2026, 9, 13) }); } finally { fs.readFileSync = real; }
  check("…and yesterday (no shared words): the latest days of this month are kept", near.some((h) => h.date === "2026-10-12"), near);
  const f = MEM.find(C, "the zeppelin over the harbour", { budget: 3000, now: new Date(2026, 11, 17) });
  check("the talk turn's memory (lib/charMemory.js find): the 1951 exchange, from the day file the indexes led to", f.history.some((h) => /zeppelin over the harbour/.test(h.text) && h.date === "1951-07-12"), f.history.slice(0, 4));
  check("…the 🔎 counts days (400)", MEM.search(C, "zeppelin", 5).counts.history === 400);
} catch (e) { fail++; console.log("FAIL: crashed " + (e.stack || e)); }
try { fs.rmSync(T, { recursive: true, force: true }); } catch (e) { /* fine */ }
const IX = rd("static", "index.html");
// 3.468.0 (Tim, 20 Dec: "put the first 2 pics of the character in the reference docker … the prompt should read girl in image1 wearing clothes in
// image3"): the order turned round - the character's pictures FIRST (image 1 = it), yours after them
check("3.468.0: the character's pictures first, your reference pictures after them (🤳 🎥 📷 📹)", /const yours = refs\.length;\n[\s\S]{0,1200}?\n  if \(onceRefs\.length\) \{ refs\.unshift\(\.\.\.onceRefs\);/.test(IX) && !/refs\.push\(\.\.\.onceRefs\)/.test(IX) && /then your \$\{yours\} reference picture/.test(IX));
check("remember / rememberTurns write through historyStore.writeDay; historyDays walks years and months", /require\("\.\/historyStore"\)\.writeDay\(dir, d, histTurn\("You"/.test(rd("lib", "characterMind.js")) && /\(e\.kind === "month" \|\| e\.kind === "year"\) && depth < 3/.test(rd("lib", "characterMind.js")));
console.log(`RESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
