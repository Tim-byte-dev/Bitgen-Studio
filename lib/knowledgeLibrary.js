// bitGen Studio — lib/knowledgeLibrary.js (3.432.0): 📚 A SPECIALIST'S LIBRARY - its knowledge and its shelf's books and links INDEXED, each
// with a description, by topic; a recall walks down only the topics and entries that fit and reads only the pieces it needs - so what a
// character knows can grow far past what its LLM could ever hold.
// Tim (17 Dec, verbatim): "do the same for knowledge, index the knowledge files and links with descriptions - i think this will be able to
// outgrow the llm and give it valuable knowledge". The same idea as its history (lib/historyStore.js - years > months > days).
//   knowledge/library/index            topic | printing | printing.index | 14 entries | every word of its entries (most-used first)
//   knowledge/library/<topic>.index    entry | k1 | Kevin_2026-12.know#k1 | Bleed: a print job needs 3 mm on every side… | its words
//                                      entry | b9x2a | books/b9x2a | The Poster Handbook - a poster must read from three metres… | its words
//   knowledge/library/sources.json     what each source file gave (re-read only when it changes)
//   Sources: every .kind (only "ok" is believed - what was only heard is never in the library) + every .know (a pack included - it is
//   merged into these), and the 📖 shelf (books / links: their note, else their first words, as the description).
//   build(dir) -> {topics, entries, books, changed}       the library brought up to date (only changed sources re-read)
//   descend(dir, query, o) -> [{e, score}]                topics -> entries, by the words they share with the question
//   pieces(dir, hits, query) -> chunks                    what those entries hold: a knowledge section; the best pieces of a book
//   toc(dir, n) -> ["printing (14)", …]                    its topics - the table of contents for its prompt
//   slug(t), describe(text, n), lineOf / parseLine (pure)
//   3.444.0: ✍ an entry's description is the CHARACTER'S OWN line when it has written one (lib/libraryDescribe.js - descriptions.json; until
//   then, or when the entry's text changed, its first words)
// Pure parts + a 5,000-entry library: scripts/test-library432.js.
"use strict";
const fs = require("fs");
const path = require("path");

const V = 1, TOPIC_CAP = 1500, ENTRY_CAP = 60, DESC = 200;
const M = () => require("./characterMind"), SH = () => require("./characterShelf"), LD = () => require("./libraryDescribe");   // 3.444.0: ✍ their own lines
const rd = (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return ""; } };
const sigOf = (f) => { try { const s = fs.statSync(f); return s.size + ":" + Math.floor(s.mtimeMs); } catch (e) { return "-"; } };
const libDir = (dir) => path.join(dir, "knowledge", "library");
/** a topic's file name - pure */
function slug(t) { return (String(t || "general").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)) || "general"; }
/** the first words of a text as its description (to a sentence end when one is near) - pure */
function describe(text, n) {
  const t = String(text || "").replace(/\s+/g, " ").trim(), N = n || DESC;
  if (t.length <= N) return t;
  const cut = t.slice(0, N), end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return (end > N * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…").trim();
}
const clean = (s) => String(s || "").replace(/[|\r\n]+/g, " ").replace(/\s+/g, " ").trim();
/** an index line (the history's shape: kind | id | file | the 4th column - here the description | words) - pure */
function lineOf(e) { return `${e.kind} | ${clean(e.id)} | ${clean(e.ref || e.file)} | ${clean(e.desc)} | ${(e.words || []).join(", ")}`; }
function parseLine(l) { const c = String(l || "").split("|").map((x) => x.trim()); return { kind: c[0] || "", id: c[1] || "", ref: c[2] || "", desc: c[3] || "", words: (c[4] || "").split(",").map((x) => x.trim()).filter(Boolean) }; }
function readLines(f) { return rd(f).split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#")).map(parseLine).filter((e) => e.kind && e.id); }
const topWords = (text, cap) => { const n = new Map(); for (const w of M().keywords(text)) n.set(w, (n.get(w) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).slice(0, cap || ENTRY_CAP).map(([w]) => w); };

/* ---- the sources -> entries */
function knowEntries(file, statuses, base) {
  const out = [], secs = M().parseKnow(rd(file));
  for (const [id, s] of Object.entries(secs)) {
    const st = statuses.get(id); if (!st || st.status !== "ok") continue;   // only what is believed
    const topic = s.topic || st.topic || "general";
    out.push({ kind: "entry", id, ref: path.basename(file) + "#" + id, topic, title: s.title || topic, desc: describe((s.title ? s.title + ": " : "") + s.text),
      words: [...new Set((st.keywords || []).map((w) => w.toLowerCase()).concat(topWords(s.title + " " + topic + " " + s.text)))].slice(0, ENTRY_CAP) });
  }
  return out;
}
function bookEntry(b, text) {
  const topic = b.kind === "link" ? "links" : "books";
  return { kind: "entry", id: b.id, ref: "books/" + b.id + (b.url ? " " + b.url : ""), topic, title: b.title, desc: describe(b.title + (b.note ? " - " + b.note : text ? " - " + text : "")),
    words: [...new Set(topWords(b.title + " " + (b.note || ""), 20).concat(topWords(text, ENTRY_CAP)))].slice(0, ENTRY_CAP), book: b.id };
}
/** every source with its signature */
function sourceList(dir) {
  const K = path.join(dir, "knowledge"), out = [];
  let files = []; try { files = fs.readdirSync(K).sort(); } catch (e) { files = []; }
  const kinds = files.filter((f) => f.endsWith(".kind")).map((f) => path.join(K, f));
  const kindSig = kinds.map(sigOf).join("|");
  for (const f of files.filter((x) => x.endsWith(".know"))) out.push({ key: "know/" + f, sig: sigOf(path.join(K, f)) + "|" + kindSig, file: path.join(K, f), type: "know" });
  let books = []; try { books = SH().list(dir); } catch (e) { books = []; }
  for (const b of books) { const tf = path.join(SH().shelfDir(dir), b.id + ".txt"); out.push({ key: "book/" + b.id, sig: sigOf(tf) + "|" + clean(b.title) + "|" + clean(b.note), file: tf, type: "book", b }); }
  return { out, kinds };
}
function statusesOf(kinds) { const m = new Map(); for (const k of kinds) for (const e of M().parseKind(rd(k))) m.set(e.id, e); return m; }

/* ---- the library */
const CACHE = new Map();   // dir -> {sig, topics: Map(slug -> {name, entries})}
function build(dir) {
  const L = libDir(dir), sf = path.join(L, "sources.json");
  let saved = {}; try { saved = JSON.parse(rd(sf) || "{}"); } catch (e) { saved = {}; }
  if (saved.v !== V) saved = { v: V, src: {} };
  const dstamp = LD().stamp(dir);   // 3.444.0: ✍ the character's own descriptions (lib/libraryDescribe.js) - a change rewrites the index files
  const { out, kinds } = sourceList(dir), sig = out.map((s) => s.key + "=" + s.sig).join(";") + "|d=" + dstamp;
  const have = CACHE.get(dir);
  if (have && have.sig === sig && fs.existsSync(path.join(L, "index"))) return Object.assign({ changed: 0 }, have.counts);
  let statuses = null, changed = 0;
  const src = {};
  for (const s of out) {
    const old = saved.src[s.key];
    if (old && old.sig === s.sig) { src[s.key] = old; continue; }
    statuses = statuses || statusesOf(kinds);
    let entries = [];
    try { entries = s.type === "know" ? knowEntries(s.file, statuses) : [bookEntry(s.b, rd(s.file))]; } catch (e) { entries = []; }
    src[s.key] = { sig: s.sig, entries }; changed++;
  }
  if (Object.keys(saved.src).some((k) => !src[k])) changed++;
  if ((saved.dsig || "-") !== dstamp) changed++;
  // the topics: an index file each + the top index
  const topics = new Map();
  const written = LD().read(dir);
  for (const v of Object.values(src)) for (const e0 of LD().apply(v.entries, written)) {
    const e = e0.own ? Object.assign({}, e0, { words: [...new Set(e0.words.concat(topWords(e0.desc, 12)))].slice(0, ENTRY_CAP) }) : e0;   // its own words found too
    const t = slug(e.topic); if (!topics.has(t)) topics.set(t, { name: e.topic, entries: [] }); topics.get(t).entries.push(e); }
  if (changed || !fs.existsSync(path.join(L, "index"))) {
    fs.mkdirSync(L, { recursive: true });
    const head = (what) => `# ${what} - this character's library (lib/knowledgeLibrary.js). Made from its knowledge and its shelf; rebuilt when they change.\n#   kind | id | where it is | description | words\n`;
    const keep = new Set(["index", "sources.json"]);
    for (const [t, T] of topics) {
      const f = path.join(L, t + ".index"), txt = head("topic: " + T.name) + T.entries.sort((a, b) => String(a.title).localeCompare(String(b.title))).map(lineOf).join("\n") + "\n";
      keep.add(t + ".index"); if (rd(f) !== txt) fs.writeFileSync(f, txt);
    }
    try { for (const f of fs.readdirSync(L)) if (f.endsWith(".index") && !keep.has(f)) fs.unlinkSync(path.join(L, f)); } catch (e) { /* fine */ }
    const top = [...topics].sort((a, b) => a[0].localeCompare(b[0])).map(([t, T]) => {
      const n = new Map(); for (const e of T.entries) for (const w of e.words) n.set(w, (n.get(w) || 0) + 1);
      return lineOf({ kind: "topic", id: t, ref: t + ".index", desc: `${T.name} - ${T.entries.length} entr${T.entries.length === 1 ? "y" : "ies"}`, words: [...n].sort((a, b) => b[1] - a[1]).slice(0, TOPIC_CAP).map(([w]) => w) });
    });
    fs.writeFileSync(path.join(L, "index"), head("topics") + top.join("\n") + "\n");
    fs.writeFileSync(sf, JSON.stringify({ v: V, src, dsig: dstamp }));
  }
  const counts = { topics: topics.size, entries: [...topics.values()].reduce((a, T) => a + T.entries.filter((e) => !e.book).length, 0), books: [...topics.values()].reduce((a, T) => a + T.entries.filter((e) => e.book).length, 0) };
  CACHE.set(dir, { sig, counts });
  return Object.assign({ changed }, counts);
}
const score = (words, q) => { let n = 0; for (const w of words || []) if (q.has(w) || (w.length > 3 && w.endsWith("s") && q.has(w.slice(0, -1)))) n++; return n; };
/** topics -> entries that share words with the question */
function descend(dir, query, o) {
  const x = o || {}; build(dir);
  const L = libDir(dir), q = new Set(M().keywords(String(query || "")).concat(M().keywords(String(x.recent || ""))));
  if (!q.size) return [];
  const topics = readLines(path.join(L, "index")).filter((e) => e.kind === "topic").map((e) => ({ e, s: score(e.words, q) })).filter((h) => h.s > 0).sort((a, b) => b.s - a.s).slice(0, x.topics || 6);
  const out = [];
  for (const t of topics) for (const e of readLines(path.join(L, path.basename(t.e.ref)))) { const s = score(e.words, q) + score(M().keywords(e.desc), q) * 0.5; if (s > 0) out.push({ e, score: s, topic: t.e.desc.split(" - ")[0] }); }
  return out.sort((a, b) => b.score - a.score).slice(0, x.entries || 14);
}
/** what the entries hold - a knowledge section (cut to pieces when long), a book's best pieces for the question -> charMemory chunks */
function pieces(dir, hits, query) {
  const out = [], K = path.join(dir, "knowledge"), knowCache = new Map(), MEM = require("./charMemory");
  for (const h of hits || []) {
    const e = h.e, ref = String(e.ref || "");
    if (ref.startsWith("books/")) {
      const id = ref.slice(6).split(" ")[0], txt = rd(path.join(SH().shelfDir(dir), id + ".txt")), title = (e.desc.split(" - ")[0] || "").trim();
      const ch = SH().chunks(txt).map((t, j) => ({ id: `b|${id}|${j}`, src: "book", ref: title, date: "", title, text: t }));
      const best = MEM.rank(ch, query, {}).slice(0, 3).map((r) => r.chunk);
      // a link not read yet (no words of its own): found by its description - the title, the note, where it is
      out.push(...(best.length ? best : ch.length ? ch.slice(0, 1) : [{ id: `b|${id}|d`, src: "book", ref: title, date: "", title, text: e.desc + (ref.includes(" ") ? " (" + ref.split(" ").slice(1).join(" ") + ")" : "") }]));
    } else {
      const [file, sid] = ref.split("#"); if (!file || !sid) continue;
      if (!knowCache.has(file)) knowCache.set(file, M().parseKnow(rd(path.join(K, path.basename(file)))));
      const s = knowCache.get(file)[sid]; if (!s) continue;
      const parts = s.text.length > 1500 ? SH().chunks(s.text) : [s.text];
      parts.forEach((t, j) => out.push({ id: `k|${sid}|${j}`, src: "knowledge", ref: sid, date: s.date || "", title: [s.title || s.topic, e.words.slice(0, 8).join(" ")].filter(Boolean).join(" - "), text: t, topic: s.topic, kid: sid, ktitle: s.title }));
    }
  }
  return out;
}
/** its topics, the biggest first - the table of contents for its prompt */
function toc(dir, n) {
  try { build(dir); } catch (e) { return []; }
  return readLines(path.join(libDir(dir), "index")).filter((e) => e.kind === "topic").map((e) => { const m = /^(.*) - (\d+) entr/.exec(e.desc); return { name: m ? m[1] : e.id, n: m ? +m[2] : 0 }; })
    .sort((a, b) => b.n - a.n).slice(0, n || 30).map((t) => `${t.name} (${t.n})`);
}
module.exports = { slug, describe, lineOf, parseLine, build, descend, pieces, toc, libDir, _cache: CACHE };
