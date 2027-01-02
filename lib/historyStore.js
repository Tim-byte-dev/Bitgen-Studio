// bitGen Studio — lib/historyStore.js (3.431.0): 📒 A SPECIALIST'S HISTORY AS THE THESIS KEEPS IT - each day its own file, a MONTHLY index of
// the days, a YEARLY index of the months and the top index of the years; every index line points at what holds the memory, and a recall
// walks down only the branches whose words fit - the same few reads whether the history is one day or a hundred years.
// Tim (17 Dec, verbatim): "do the specialist memory, do it like the thesis states, monthly index and yearly index with each day as a file,
// index references a memory and can find it from 1 day to 100 years".
//   history/index                          year  | 2026       | 2026/            |  | its words   (+ the original bitGen's legacy lines)
//   history/2026/index                     month | 2026-12    | 12/              |  | its words
//   history/2026/12/index                  day   | 2026-12-17 | 2026-12-17.hist  |  | its words
//   history/2026/12/2026-12-17.hist        "Conversation with Kevin" + "[3:05:09 pm] You: …" (the original bitGen's day file, unchanged)
//   The same line shape as the original bitGen's index (kind | id | file | projects | keywords), so a day line is what it always was;
//   a month / year line's words are every word of the days below it (most-used first) - a word said once in 2031 still leads to 2031.
//   dayFile(dir, date) / dayRel(date)        where a day lives
//   writeDay(dir, date, text, words, head)   append to the day's file + its word into the day / month / year lines (one write each)
//   migrate(dir)                            once: a flat history (history/<date>.hist + day lines, and old month folders) moved into
//                                            years / months; the original's "legacy" lines kept as they are; history/.layout marks it
//   descend(dir, query, o) -> [{date, file, score}]   the days to read for a question: years -> months -> days, each level ranked by
//                                            the words they share with it (+ a small lean to recent), the best few kept at each level
//   score(words, q) (pure), mergeWords(a, b, cap) (pure)
// Pure parts + a 100-year history: scripts/test-history431.js.
"use strict";
const fs = require("fs");
const path = require("path");

const LAYOUT = "years-months-days 3.431.0", DAY_CAP = 150, MONTH_CAP = 1500, YEAR_CAP = 4000;
const HEAD = "# index — this character's conversation history. Safe to edit by hand.\n#   kind | id | file | projects | keywords\n";
const M = () => require("./characterMind");
const rd = (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return ""; } };
const ymdOf = (d) => { const x = d instanceof Date ? d : new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const dayRel = (date) => { const s = String(date); return path.join(s.slice(0, 4), s.slice(5, 7), s + ".hist"); };
const dayFile = (dir, date) => path.join(dir, "history", dayRel(date));

/** words in order of how often they were said, the new ones counted in - pure */
function mergeWords(have, add, cap) {
  const out = [...(have || [])], seen = new Set(out);
  for (const w of add || []) if (w && !seen.has(w)) { seen.add(w); out.push(w); }
  return out.slice(0, cap || MONTH_CAP);
}
/** how well an index line fits the question - its words shared (a word as said, or its singular) - pure */
function score(words, q) {
  if (!q || !q.size) return 0;
  let n = 0; for (const w of words || []) { if (q.has(w) || (w.length > 3 && w.endsWith("s") && q.has(w.slice(0, -1)))) n++; }
  return n;
}
function readIndex(file) { return M().parseIndex(rd(file)); }
function writeIndex(file, entries, keep) {
  const head = (rd(file).split(/\r?\n/).filter((l) => l.startsWith("#")).join("\n") || HEAD.trim()) + "\n";
  const lines = (keep || []).concat(entries.map((e) => M().indexLine(e)));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".part"; fs.writeFileSync(tmp, head + lines.join("\n") + "\n", "utf8"); fs.renameSync(tmp, file);
}
/** one level's line for `id` gets the new words (made if missing), the lines kept sorted by id */
function upsert(file, kind, id, rel, words, cap) {
  const all = readIndex(file), others = all.filter((e) => !(e.kind === kind && e.id === id));
  const e = all.find((x) => x.kind === kind && x.id === id) || { kind, id, file: rel, projects: "", keywords: [] };
  e.keywords = mergeWords(e.keywords, words, cap); e.file = rel;
  const legacy = others.filter((x) => x.kind !== kind), same = others.filter((x) => x.kind === kind);
  writeIndex(file, same.concat([e]).sort((a, b) => String(a.id).localeCompare(String(b.id))), legacy.map((x) => M().indexLine(x)));
}
/** append to a day + its words up the three indexes */
function writeDay(dir, date, text, words, head) {
  migrate(dir);
  const id = typeof date === "string" ? date : ymdOf(date), y = id.slice(0, 4), m = id.slice(5, 7), H = path.join(dir, "history");
  const f = dayFile(dir, id); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, (fs.existsSync(f) ? "" : head || "") + text, "utf8");
  const w = (words || []).slice(0, DAY_CAP);
  upsert(path.join(H, y, m, "index"), "day", id, id + ".hist", w, DAY_CAP);
  upsert(path.join(H, y, "index"), "month", `${y}-${m}`, m + "/", w, MONTH_CAP);
  upsert(path.join(H, "index"), "year", y, y + "/", w, YEAR_CAP);
  return f;
}
/** once: the flat history (and old month folders) into years / months */
function migrate(dir) {
  const H = path.join(dir, "history"), mark = path.join(H, ".layout");
  if (!fs.existsSync(H)) { try { fs.mkdirSync(H, { recursive: true }); fs.writeFileSync(mark, LAYOUT + "\n"); } catch (e) { /* fine */ } return { moved: 0 }; }   // a new history starts in the new shape
  if (rd(mark).trim() === LAYOUT) return { moved: 0 };
  const top = readIndex(path.join(H, "index")), legacy = [], moved = [], keepNew = [];
  const take = (base, entries, depth) => {
    for (const e of entries) {
      if ((e.kind === "month" || e.kind === "year") && depth < 3 && /\/$/.test(e.file)) {
        const sub = path.join(base, e.file.replace(/\/$/, ""));
        if (/^\d{4}(-\d{2})?$/.test(e.id) && path.relative(H, sub).replace(/\\/g, "/") === (e.kind === "year" ? e.id : e.id.slice(0, 4) + "/" + e.id.slice(5, 7))) { if (depth === 0) keepNew.push(e); continue; }   // already the new shape - kept
        take(sub, readIndex(path.join(sub, "index")), depth + 1);
      } else if (e.kind === "day" && /^\d{4}-\d{2}-\d{2}$/.test(e.id)) moved.push({ id: e.id, src: path.join(base, e.file), keywords: e.keywords });
      else if (depth === 0) legacy.push(e);   // the original's legacy lines: kept as they are
    }
  };
  take(H, top, 0);
  const H0 = path.join(H, "index");
  if (fs.existsSync(H0)) { try { fs.copyFileSync(H0, H0 + ".before-3.431"); } catch (e) { /* fine */ } }
  // the new top index: the legacy lines; the years come back in as the days are written
  writeIndex(H0, keepNew, legacy.map((x) => M().indexLine(x)));
  let n = 0;
  for (const d of moved.sort((a, b) => a.id.localeCompare(b.id))) {
    const dest = dayFile(dir, d.id);
    try {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (path.resolve(d.src) !== path.resolve(dest)) {
        if (fs.existsSync(dest)) { fs.appendFileSync(dest, "\n" + rd(d.src)); fs.unlinkSync(d.src); }
        else fs.renameSync(d.src, dest);
      }
      const y = d.id.slice(0, 4), m = d.id.slice(5, 7);
      upsert(path.join(H, y, m, "index"), "day", d.id, d.id + ".hist", d.keywords, DAY_CAP);
      upsert(path.join(H, y, "index"), "month", `${y}-${m}`, m + "/", d.keywords, MONTH_CAP);
      upsert(path.join(H, "index"), "year", y, y + "/", d.keywords, YEAR_CAP);
      n++;
    } catch (e) { /* that day stays where it was */ }
  }
  fs.writeFileSync(mark, LAYOUT + "\n");
  return { moved: n };
}
/** the days to read for a question - down the years, months and days that share its words (the newest kept too) */
function descend(dir, query, o) {
  migrate(dir);
  const x = o || {}, H = path.join(dir, "history"), q = new Set(M().keywords(String(query || "")).concat(M().keywords(String(x.recent || ""))));
  const now = x.now ? new Date(x.now) : new Date(), cy = String(now.getFullYear()), cm = ymdOf(now).slice(0, 7);
  const K = { years: x.years || 6, months: x.months || 8, days: x.days || 12 };
  const best = (entries, keepId, k) => {
    const sc = entries.map((e) => ({ e, s: score(e.keywords, q) }));
    const hit = sc.filter((h) => h.s > 0).sort((a, b) => b.s - a.s || String(b.e.id).localeCompare(String(a.e.id))).slice(0, k);
    const latest = sc.filter((h) => keepId(h.e)).filter((h) => !hit.includes(h));
    return hit.concat(latest);
  };
  const out = [];
  const top = readIndex(path.join(H, "index"));
  for (const yh of best(top.filter((e) => e.kind === "year"), (e) => e.id === cy, K.years)) {
    const ydir = path.join(H, yh.e.file.replace(/\/$/, ""));
    for (const mh of best(readIndex(path.join(ydir, "index")).filter((e) => e.kind === "month"), (e) => e.id === cm, K.months)) {
      const mdir = path.join(ydir, mh.e.file.replace(/\/$/, ""));
      const days = readIndex(path.join(mdir, "index")).filter((e) => e.kind === "day"), newest = days.map((d) => d.id).sort().slice(-2);
      for (const dh of best(days, (e) => mh.e.id === cm && newest.includes(e.id), K.days)) out.push({ date: dh.e.id, file: path.join(mdir, dh.e.file), score: dh.s });
    }
  }
  // the original bitGen's legacy lines (and any old-shape month folder) - by their words
  for (const e of top.filter((t) => t.kind === "legacy" || t.kind === "day")) { const s = score(e.keywords, q); if (s > 0) out.push({ date: e.id, file: path.join(H, e.file), score: s }); }
  return out.sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date))).slice(0, x.max || 40);
}
/** 3.605.0 (BG-A09): a day was forgotten - the month's, the year's and the top line are made again from what is left (they kept its words: a question with one
 *  of them still led there, and the words could be read), its vectors go, and the copy of the index from before 3.431.0 */
function forgotten(dir, date) {
  const H = path.join(dir, "history"), y = date.slice(0, 4), m = date.slice(5, 7), ydir = path.join(H, y), mdir = path.join(ydir, m), lines = (f) => readIndex(f), words = (L) => L.slice().sort((a, b) => String(a.id).localeCompare(String(b.id))).reduce((a, e) => mergeWords(e.keywords, a), []);
  const redo = (f, kind, id, file, L, cap) => { const E = lines(f).filter((e) => !(e.kind === kind && e.id === id)); if (L.length) E.push({ kind, id, file, keywords: words(L).slice(0, cap) }); const keepLegacy = rd(f).split(/\r?\n/).filter((l) => /^\s*legacy\s*\|/.test(l)); writeIndex(f, E.filter((e) => e.kind !== "legacy").sort((a, b) => String(a.id).localeCompare(String(b.id))), keepLegacy); };
  if (fs.existsSync(path.join(ydir, "index"))) redo(path.join(ydir, "index"), "month", `${y}-${m}`, m + "/", lines(path.join(mdir, "index")).filter((e) => e.kind === "day" && e.id !== date), MONTH_CAP);
  if (fs.existsSync(path.join(H, "index"))) redo(path.join(H, "index"), "year", y, y + "/", lines(path.join(ydir, "index")).filter((e) => e.kind === "month"), YEAR_CAP);
  for (const f of [path.join(H, "index.before-3.431"), path.join(mdir, "vectors.json"), path.join(ydir, "vectors.json"), path.join(H, "vectors.json")]) { try { fs.unlinkSync(f); } catch (e) { /* not there; the vectors are made again when bitGen is idle */ } }
}
module.exports = { forgotten, LAYOUT, DAY_CAP, MONTH_CAP, YEAR_CAP, dayRel, dayFile, ymdOf, mergeWords, score, writeDay, migrate, descend, readIndex };
