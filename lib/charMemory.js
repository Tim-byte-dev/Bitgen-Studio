// bitGen Studio — lib/charMemory.js (3.429.0): 🔎 A SPECIALIST'S INDEXED MEMORY - one index over everything a character has: its past
// conversations, its confirmed knowledge (its pack included), its notes and the books / links on its 📖 shelf; each talk turn takes what
// fits from ALL of it, ranked (BM25), inside one budget.
// Tim (17 Dec, verbatim): "the specialists will learn as well, use rag to find information, have indexed knowledge and history so they can
// find what they need". Before this each kind was searched on its own by counting shared words (lib/characterMind.js recallFrom /
// knowledgeFrom, lib/characterShelf.js best) - a long talk about one thing could crowd out the one fact that mattered.
//   The index: bitgen/memory/chunks.json {v, files: {<rel path>: {sig, chunks: [{id, src, ref, date, title, text, turns?}]}}} - a file is
//   re-read only when its size / time changed (sig); kept in memory between turns. src: history (one exchange: your line + the answer),
//   knowledge (a confirmed .know section - "ok" in the .kind; what was only heard is never in it), note (lines of a .info file), book (a
//   ~700-character piece of a shelf book / link).
//   tokens(text) (pure)            lower-case words (2+ letters, a light plural / -ing / -ed trim, stop words out; CJK one per character)
//   rank(chunks, query, o) (pure)   BM25 (k1 1.2, b 0.75) + a small lean to recent talk -> [{chunk, score}]
//   pick(ranked, budget) (pure)     the best inside the budget, no one kind over 60 % of it while others have hits
//   build(dir) -> {chunks, counts, changed}      the index brought up to date
//   find(dir, query, o) -> {history [{date,time,who,text}], knowledge [{id,topic,title,text}], notes [{file,text}], books [{title,text}],
//                           count, counts}       what a talk turn reads (o.recent = the last turns, weighed half; o.budget; o.now)
//   search(dir, query, n) -> [{src, ref, date, title, text, score}]   the 🔎 in the character editor
// 3.430.0 (planned): meaning search - a local embedding model's vectors beside these chunks, fused with BM25.
// Pure parts: scripts/test-memory429.js.
"use strict";
const fs = require("fs");
const path = require("path");

const V = 1, BOOK_CHUNK = 700, NOTE_CHUNK = 420, KNOW_MAX = 1500;
const STOP = new Set(("a an and are as at be been but by can could did do does for from had has have he her hers him his how i if in into is it its "
  + "just me my no not of on or our ours she so some than that the their them then there these they this those to too up us was we were what "
  + "when where which while who whom why will with would you your yours yes ok okay oh about also any all one get got like want know think "
  + "really very much more most well say said tell told let lets").split(" "));
/** words for the index - pure */
function tokens(text) {
  const out = [], s = String(text || "").toLowerCase();
  for (const m of s.matchAll(/[\p{L}\p{N}]+/gu)) {
    const w = m[0];
    if (/[぀-ヿ㐀-鿿가-힯]/.test(w)) { for (const ch of w) if (/[぀-ヿ㐀-鿿가-힯]/.test(ch)) out.push(ch); continue; }
    if (w.length < 2 || STOP.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}
function stem(w) {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed")) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("es") && /(?:s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}
/** BM25 over the chunks -> [{chunk, score}] best first - pure (o.recent: words weighed half; o.now: the date for the lean to recent talk) */
function rank(chunks, query, o) {
  const x = o || {}, q = new Map();
  for (const t of tokens(query)) q.set(t, (q.get(t) || 0) + 1);
  for (const t of tokens(x.recent || "")) q.set(t, (q.get(t) || 0) + 0.5);
  if (!q.size || !chunks.length) return [];
  const N = chunks.length, df = new Map(), docs = chunks.map((c) => { const tf = new Map(); const T = c._t || (c._t = tokens((c.title ? c.title + " " : "") + c.text)); for (const t of T) tf.set(t, (tf.get(t) || 0) + 1); return { c, tf, len: T.length }; });
  for (const d of docs) for (const t of d.tf.keys()) if (q.has(t)) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((a, d) => a + d.len, 0) / N || 1, k1 = 1.2, b = 0.75, today = x.now ? +new Date(x.now) : Date.now();
  const out = [];
  for (const d of docs) {
    let s = 0;
    for (const [t, w] of q) { const f = d.tf.get(t); if (!f) continue; const n = df.get(t) || 0, idf = Math.log(1 + (N - n + 0.5) / (n + 0.5)); s += w * idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avg)); }
    if (s <= 0) continue;
    if (d.c.src === "history" && d.c.date) { const age = Math.max(0, (today - Date.parse(d.c.date + "T12:00:00")) / 864e5); if (isFinite(age)) s *= 1 + 0.15 * Math.exp(-age / 30); }
    out.push({ chunk: d.c, score: s });
  }
  return out.sort((a, b2) => b2.score - a.score);
}
/** the best inside the budget (characters), no kind over 60 % while another kind has hits - pure */
function pick(ranked, budget) {
  const B = budget || 4800, kinds = new Set(ranked.map((r) => r.chunk.src)), cap = kinds.size > 1 ? B * 0.6 : B, used = {}, out = [];
  let n = 0;
  const take = (r, capped) => { const len = r.chunk.text.length + 40; if (n + len > B) return false; if (capped && (used[r.chunk.src] || 0) + len > cap) return false; used[r.chunk.src] = (used[r.chunk.src] || 0) + len; n += len; out.push(r); return true; };
  const rest = [];
  for (const r of ranked) if (!take(r, true)) rest.push(r);
  for (const r of rest) take(r, false);
  return out;
}

/* ---- the sources */
const M = () => require("./characterMind"), SH = () => require("./characterShelf");
const rdf = (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return ""; } };
const sigOf = (files) => files.map((f) => { try { const s = fs.statSync(f); return s.size + ":" + Math.floor(s.mtimeMs); } catch (e) { return "-"; } }).join("|");
/** the files the index reads, grouped: [{rel, files, make() -> chunks}] */
function sources(dir) {
  const out = [], rel = (f) => path.relative(dir, f).replace(/\\/g, "/");
  // 3.431.0: past talks are NOT in this flat index any more - they are found down the years / months / days indexes (lib/historyStore.js
  // descend), so a hundred years of days costs what one does
  // 3.432.0: knowledge and the 📖 shelf are NOT in this flat index any more - they are found down the library's topics and entries
  // (lib/knowledgeLibrary.js), so it can grow far past what the LLM holds
  // notes - each .info file
  let nf = []; try { nf = fs.readdirSync(dir).filter((f) => /\.info$/i.test(f)).sort(); } catch (e) { nf = []; }
  for (const f of nf) out.push({ rel: f, files: [path.join(dir, f)], make: () => noteChunks(f, rdf(path.join(dir, f))) });
  return out;
}
function historyChunks(date, text) {
  const T = M().splitTurns(text), out = [];
  for (let i = 0; i < T.length; i++) {
    const you = /^you$/i.test(T[i].who), pair = you && T[i + 1] && !/^you$/i.test(T[i + 1].who) ? [T[i], T[i + 1]] : [T[i]];
    const turns = pair.map((t) => ({ time: t.time, who: t.who, text: t.text.length > 600 ? t.text.slice(0, 600) + "…" : t.text }));
    out.push({ id: `h|${date}|${i}`, src: "history", ref: date + " " + T[i].time, date, title: "", text: turns.map((t) => `${t.who}: ${t.text}`).join("\n"), turns });
    if (pair.length === 2) i++;
  }
  return out;
}
function knowledgeChunks(dir) {
  let K = { kind: [], know: {} }; try { K = M().knowledgeOf(dir, ""); } catch (e) { /* none */ }
  const ok = new Map(K.kind.filter((k) => k.status === "ok").map((k) => [k.id, k])), out = [];
  for (const [id, e] of Object.entries(K.know)) {
    if (!ok.has(id)) continue;   // only what Tim confirmed (or the pack shipped as known) - heard things are not knowledge
    const k = ok.get(id), parts = e.text.length > KNOW_MAX ? SH().chunks(e.text) : [e.text];
    parts.forEach((t, j) => out.push({ id: `k|${id}|${j}`, src: "knowledge", ref: id, date: e.date || "", title: [e.title || k.topic, (k.keywords || []).join(" ")].filter(Boolean).join(" - "), text: t, topic: k.topic, kid: id, ktitle: e.title }));
  }
  return out;
}
function noteChunks(file, text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")), out = [];
  let cur = [], n = 0;
  const flush = () => { if (cur.length) out.push({ id: `n|${file}|${out.length}`, src: "note", ref: file, date: "", title: file.replace(/\.info$/i, ""), text: cur.join("\n") }); cur = []; n = 0; };
  for (const l of lines) { if (n + l.length > NOTE_CHUNK && cur.length) flush(); cur.push(l); n += l.length + 1; }
  flush();
  return out;
}
function bookChunks(bk, text) {
  return SH().chunks(text).map((t, j) => ({ id: `b|${bk.id}|${j}`, src: "book", ref: bk.title, date: "", title: bk.title, text: t.length > BOOK_CHUNK * 1.5 ? t.slice(0, BOOK_CHUNK * 1.5) : t }));
}

/* ---- the index */
const CACHE = new Map();   // dir -> {files}
const idxFile = (dir) => path.join(dir, "memory", "chunks.json");
function load(dir) {
  if (CACHE.has(dir)) return CACHE.get(dir);
  let j = null; try { j = JSON.parse(fs.readFileSync(idxFile(dir), "utf8")); } catch (e) { j = null; }
  const ix = j && j.v === V && j.files ? j : { v: V, files: {} };
  CACHE.set(dir, ix);
  return ix;
}
function save(dir, ix) {
  try { fs.mkdirSync(path.dirname(idxFile(dir)), { recursive: true }); const t = idxFile(dir) + ".tmp"; fs.writeFileSync(t, JSON.stringify({ v: V, files: ix.files }, (k, v) => (k === "_t" ? undefined : v))); fs.renameSync(t, idxFile(dir)); } catch (e) { /* the index lives on in memory */ }
}
/** bring the index up to date (re-reads only the files that changed) -> {chunks, counts, changed} */
function build(dir) {
  const ix = load(dir), seen = new Set(); let changed = 0;
  for (const s of sources(dir)) {
    seen.add(s.rel);
    const sig = sigOf(s.files), have = ix.files[s.rel];
    if (have && have.sig === sig) continue;
    let ch = []; try { ch = s.make(); } catch (e) { ch = []; }
    ix.files[s.rel] = { sig, chunks: ch }; changed++;
  }
  for (const k of Object.keys(ix.files)) if (!seen.has(k)) { delete ix.files[k]; changed++; }
  if (changed) save(dir, ix);
  const chunks = [], counts = { history: 0, knowledge: 0, note: 0, book: 0 };
  for (const f of Object.values(ix.files)) for (const c of f.chunks) { chunks.push(c); counts[c.src] = (counts[c.src] || 0) + 1; }
  return { chunks, counts, changed };
}
/** 3.431.0: the past talks for a question - the days the year / month / day indexes lead to (lib/historyStore.js), each read once and
 *  kept while its file is unchanged -> their exchanges as chunks */
const DAYS = new Map();   // file -> {sig, chunks}
function historyFor(dir, query, o, more) {
  let days = []; try { days = require("./historyStore").descend(dir, query, o); } catch (e) { days = []; }
  for (const d of more || []) if (!days.some((x) => x.file === d.file)) days.push(d);   // 3.433.0: + the days found by meaning
  const out = [];
  for (const d of days) {
    const sig = sigOf([d.file]), have = DAYS.get(d.file);
    let ch = have && have.sig === sig ? have.chunks : null;
    if (!ch) { try { ch = historyChunks(d.date, rdf(d.file)); } catch (e) { ch = []; } DAYS.set(d.file, { sig, chunks: ch }); if (DAYS.size > 600) DAYS.delete(DAYS.keys().next().value); }
    out.push(...ch);
  }
  return out;
}
function libCounts(dir) { try { const c = require("./knowledgeLibrary").build(dir); return { knowledge: c.entries, book: c.books, topics: c.topics }; } catch (e) { return { knowledge: 0, book: 0, topics: 0 }; } }
/** how many days it remembers (the month indexes' day lines) - for the 🔎 counts */
function dayCount(dir) { let n = 0; try { n = M().historyDays(dir).length; } catch (e) { n = 0; } return n; }
/** 3.432.0: what its library holds for a question - down the topics and entries (lib/knowledgeLibrary.js) */
function libraryFor(dir, query, o, more) {
  try { const KL = require("./knowledgeLibrary"), hits = KL.descend(dir, query, o); for (const h of more || []) if (!hits.some((x) => x.e.id === h.e.id)) hits.push(h); return KL.pieces(dir, hits, query); } catch (e) { return []; }
}
/** what a talk turn reads, in the shapes lib/characterMind.js already writes into its prompt */
function find(dir, query, o) {
  const x = o || {}, B = build(dir), H = historyFor(dir, query, { recent: x.recent, now: x.now }), K = libraryFor(dir, query, { recent: x.recent }), ranked = rank(B.chunks.concat(H, K), query, { recent: x.recent, now: x.now });
  return byDay(shape(ranked, x, B.counts), dir, query, x);
}
/** ranked chunks -> what a talk turn reads (the budget, the kinds) */
function shape(ranked, x, counts) {
  const kinds = x.kinds ? new Set(x.kinds) : null, got = pick(kinds ? ranked.filter((r) => kinds.has(r.chunk.src)) : ranked, x.budget);
  const out = { history: [], knowledge: [], notes: [], books: [], count: got.length, counts };
  for (const { chunk: c } of got) {
    if (c.src === "history") for (const t of c.turns || []) out.history.push({ date: c.date, time: t.time, who: t.who, text: t.text });
    else if (c.src === "knowledge") out.knowledge.push({ id: c.kid || c.ref, topic: c.topic || "", title: c.ktitle || c.title, text: c.text });
    else if (c.src === "note") out.notes.push({ file: c.ref, text: c.text });
    else if (c.src === "book") out.books.push({ title: c.title, text: c.text });
  }
  return inOrder(out);
}
/** "9:05 am" before "12:10 pm" before "1:00 pm" (3.596.0: they were sorted as words, "1:00 pm" came first) */
const clockKey = (t) => { const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap])/i.exec(String(t || "")); return m ? String(+m[1] % 12 + (/p/i.test(m[4]) ? 12 : 0)).padStart(2, "0") + m[2] + (m[3] || "00") : ""; };
const inOrder = (out) => { out.history = out.history.map((h, i) => [h, i]).sort((a, b) => (a[0].date + clockKey(a[0].time)).localeCompare(b[0].date + clockKey(b[0].time)) || a[1] - b[1]).map((q) => q[0]); return out; };
/** 3.596.0: 🕘 a question about a day ("what do I still have to do today?") shares no word with what was said on it: the talks of those days come along too, the latest first,
 *  inside a budget of their own. o.skip = what stands in the conversation already. Found by the memory test (lib/mindTest.js) */
function byDay(out, dir, query, x) {
  let sp = null, days = []; const TS = require("./timeSense"), now = x.now ? new Date(x.now) : new Date(); if (x.kinds && !x.kinds.includes("history")) return out; try { sp = TS.spanOf(query, now); if (sp) days = M().historyDays(dir).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date)); } catch (e) { sp = null; } if (!sp) return out;
  const at = (n) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n), q = (v) => String(v).padStart(2, "0"); return `${d.getFullYear()}-${q(d.getMonth() + 1)}-${q(d.getDate())}`; }, skip = new Set((x.skip || []).map((t) => String(t).trim())); days.sort((a, b) => b.date.localeCompare(a.date));
  const L = sp.last ? days.slice(0, 2) : days.filter((d) => d.date >= at(sp.from) && d.date <= at(sp.to)); let left = x.dayBudget || 1400, n = 0; const have = new Set(out.history.map((h) => h.date + h.time + h.text));
  for (const d of L) for (const c of historyChunks(d.date, rdf(d.file)).reverse()) { const T = c.turns.filter((t) => !skip.has(t.text.trim()) && !have.has(c.date + t.time + t.text)); if (!T.length) continue; const len = T.reduce((a, t) => a + t.text.length + 40, 0); if (len > left) { left = 0; break; } left -= len; for (const t of T) { out.history.push({ date: c.date, time: t.time, who: t.who, text: t.text }); n++; } }
  if (n) { out.byDay = n; out.count += n; inOrder(out); } return out;
}
/** 3.433.0: 🧠 BY WORDS AND BY MEANING (lib/meaning.js, the model in lib/embedder.js): the days and library entries the meaning vectors lead to
 *  join the ones the words do, and both rankings count (reciprocal rank fusion). No model = find() exactly. The index catches up after. */
async function deep(dir, query, o) {
  const x = o || {}, MN = require("./meaning");
  let qv = null; try { qv = await MN.query(query + (x.recent ? " " + String(x.recent).slice(0, 400) : "")); } catch (e) { qv = null; }
  const B = build(dir);
  const H = historyFor(dir, query, { recent: x.recent, now: x.now }, qv ? MN.historyDays(dir, qv) : []);
  const K = libraryFor(dir, query, { recent: x.recent }, qv ? MN.libraryHits(dir, qv) : []);
  const pool = B.chunks.concat(H, K), bm = rank(pool, query, { recent: x.recent, now: x.now });
  const ranked = qv ? MN.fuse(dir, pool, bm, qv) : bm;
  try { MN.queue(dir); } catch (e) { /* no model */ }
  return { ranked, counts: B.counts, meaning: !!qv };
}
async function findDeep(dir, query, o) { const x = o || {}, d = await deep(dir, query, x); const out = byDay(shape(d.ranked, x, d.counts), dir, query, x); out.meaning = d.meaning; return out; }
async function searchDeep(dir, query, n) {
  const d = await deep(dir, query, {});
  const counts = Object.assign(d.counts, { history: dayCount(dir) }, libCounts(dir));
  return { counts, meaning: d.meaning, hits: d.ranked.slice(0, Math.max(1, Math.min(50, n || 12))).map((r) => ({ src: r.chunk.src, ref: r.chunk.ref, date: r.chunk.date || "", title: r.chunk.title || "", text: r.chunk.text, score: Math.round(r.score * 1000) / 1000 })) };
}
/** the 🔎 in the character editor -> [{src, ref, date, title, text, score}] */
function search(dir, query, n) {
  const B = build(dir), H = historyFor(dir, query, {}), K = libraryFor(dir, query, {});
  B.counts.history = dayCount(dir);   // 3.431.0: days remembered
  Object.assign(B.counts, libCounts(dir));   // 3.432.0: the library's entries, books, topics
  return { counts: B.counts, hits: rank(B.chunks.concat(H, K), query, {}).slice(0, Math.max(1, Math.min(50, n || 12))).map((r) => ({ src: r.chunk.src, ref: r.chunk.ref, date: r.chunk.date || "", title: r.chunk.title || "", text: r.chunk.text, score: Math.round(r.score * 100) / 100 })) };
}
module.exports = { byDay, findDeep, searchDeep, shape, tokens, stem, rank, pick, sources, historyChunks, historyFor, libraryFor, libCounts, dayCount, knowledgeChunks, noteChunks, bookChunks, build, find, search, _cache: CACHE, _days: DAYS };
