// bitGen Studio — lib/meaning.js (3.433.0): 🧠 SEARCH BY MEANING over a specialist's history and library - vectors kept BESIDE the indexes
// they belong to, so a meaning search walks down the same tree a word search does (years > months > days, topics > entries) and still
// costs the same handful of reads at a hundred years.
// Tim (17 Dec, verbatim): "lets do search by meaning first, then kevins first job". The model: lib/embedder.js (none = words only, as before).
//   history/<y>/<m>/vectors.json   {chunks: {<hash of an exchange>: vector}, days: {<date>: {sig, vec}}}   a day = the mean of its exchanges
//   history/<y>/vectors.json       {months: {<yyyy-mm>: {sig, vec}}}                                       a month = the mean of its days
//   history/vectors.json           {years: {<yyyy>: {sig, vec}}}                                           a year = the mean of its months
//   knowledge/library/vectors.json {entries: {<id>: {h, vec}}, topics: {<slug>: vec}}  an entry = its description + words; a topic = mean
//   memory/vectors.json            {chunks: {<hash>: vector}}                                                its notes
//   enc / dec / dot / mean / hashOf (pure)    a vector as base64 Float32; dot = cosine (vectors are length 1)
//   indexDir(dir, o) -> {embedded, days, entries}   fill what is missing (only changed days / entries); o.budgetMs
//   queue(dir)                                 the same, in the background, a little after a talk
//   query(text) -> vector | null               the question's meaning (null: no model - words only)
//   historyDays(dir, qv, o) -> [{date, file, score}]   down the year / month / day vectors
//   libraryHits(dir, qv, o) -> [{e, score}]            down the topic / entry vectors (the shape lib/knowledgeLibrary.js descend gives)
//   fuse(dir, pool, bm25, qv) -> [{chunk, score}]       words and meaning ranked together (reciprocal rank fusion, k 60)
// Pure parts + a stand-in model: scripts/test-meaning433.js.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const E = () => require("./embedder"), M = () => require("./characterMind");
const rd = (p) => { try { return fs.readFileSync(p, "utf8"); } catch (e) { return ""; } };
const readJ = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return d; } };
const writeJ = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); const t = p + ".part"; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, p); };
const sigOf = (f) => { try { const s = fs.statSync(f); return s.size + ":" + Math.floor(s.mtimeMs); } catch (e) { return "-"; } };
/* ---- pure */
function enc(v) { return Buffer.from(Float32Array.from(v).buffer).toString("base64"); }
function dec(s) { if (!s) return null; const b = Buffer.from(String(s), "base64"); return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)); }
function dot(a, b) { if (!a || !b) return 0; let s = 0; const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; }
function mean(vs) {
  const L = (vs || []).filter(Boolean); if (!L.length) return null;
  const n = L[0].length, a = new Float32Array(n); for (const v of L) for (let i = 0; i < n; i++) a[i] += v[i];
  let m = 0; for (let i = 0; i < n; i++) m += a[i] * a[i]; m = Math.sqrt(m) || 1; for (let i = 0; i < n; i++) a[i] /= m; return a;
}
const hashOf = (t) => crypto.createHash("sha1").update(String(t || "")).digest("hex").slice(0, 16);

/* ---- indexing (only what changed) */
async function embedMissing(texts) {   // [{key, text}] -> Map key -> vector (only what the model gave)
  const out = new Map(); if (!texts.length) return out;
  const vs = await E().embed(texts.map((x) => x.text), "doc"); if (!vs) return out;
  texts.forEach((x, i) => { if (vs[i]) out.set(x.key, vs[i]); }); return out;
}
async function indexHistory(dir, deadline) {
  const H = path.join(dir, "history"), HS = require("./historyStore"), MEM = require("./charMemory");
  let n = 0, days = 0;
  try { HS.migrate(dir); } catch (e) { /* as it is */ }
  const years = HS.readIndex(path.join(H, "index")).filter((e) => e.kind === "year").sort((a, b) => b.id.localeCompare(a.id));
  const topF = path.join(H, "vectors.json"), top = readJ(topF, { years: {} }); top.years = top.years || {};
  for (const y of years) {
    const ydir = path.join(H, y.file.replace(/\/$/, "")), yF = path.join(ydir, "vectors.json"), yv = readJ(yF, { months: {} }); yv.months = yv.months || {};
    let yChanged = false;
    for (const m of HS.readIndex(path.join(ydir, "index")).filter((e) => e.kind === "month").sort((a, b) => b.id.localeCompare(a.id))) {
      if (Date.now() > deadline) break;
      const mdir = path.join(ydir, m.file.replace(/\/$/, "")), mF = path.join(mdir, "vectors.json"), mv = readJ(mF, { chunks: {}, days: {} });
      mv.chunks = mv.chunks || {}; mv.days = mv.days || {};
      let mChanged = false;
      for (const d of HS.readIndex(path.join(mdir, "index")).filter((e) => e.kind === "day")) {
        const f = path.join(mdir, d.file), sig = sigOf(f);
        if (mv.days[d.id] && mv.days[d.id].sig === sig) continue;
        if (Date.now() > deadline) break;
        const ch = MEM.historyChunks(d.id, rd(f)), need = ch.filter((c) => !mv.chunks[hashOf(c.text)]).map((c) => ({ key: hashOf(c.text), text: c.text }));
        const got = await embedMissing(need); if (need.length && !got.size) return { n, days, stopped: "no model" };
        for (const [k, v] of got) { mv.chunks[k] = enc(v); n++; }
        const dv = mean(ch.map((c) => dec(mv.chunks[hashOf(c.text)])));
        if (dv) { mv.days[d.id] = { sig, vec: enc(dv) }; days++; mChanged = true; }
      }
      if (mChanged) {
        writeJ(mF, mv);
        const mvec = mean(Object.values(mv.days).map((x) => dec(x.vec)));
        if (mvec) { yv.months[m.id] = { sig: hashOf(Object.keys(mv.days).sort().join()), vec: enc(mvec) }; yChanged = true; }
      }
    }
    if (yChanged) { writeJ(yF, yv); const yvec = mean(Object.values(yv.months).map((x) => dec(x.vec))); if (yvec) top.years[y.id] = { vec: enc(yvec) }; writeJ(topF, top); }
  }
  return { n, days };
}
async function indexLibrary(dir) {
  const KL = require("./knowledgeLibrary"); KL.build(dir);
  const L = KL.libDir(dir), vF = path.join(L, "vectors.json"), lv = readJ(vF, { entries: {}, topics: {} }); lv.entries = lv.entries || {}; lv.topics = lv.topics || {};
  const topics = rd(path.join(L, "index")).split(/\r?\n/).filter((l) => l.startsWith("topic |")).map(KL.parseLine);
  const need = [], byTopic = new Map();
  for (const t of topics) {
    const E2 = rd(path.join(L, path.basename(t.ref))).split(/\r?\n/).filter((l) => l.startsWith("entry |")).map(KL.parseLine);
    byTopic.set(t.id, E2);
    for (const e of E2) { const text = e.desc + " " + e.words.slice(0, 24).join(" "), h = hashOf(text); if (!lv.entries[e.id] || lv.entries[e.id].h !== h) need.push({ key: e.id, text, h }); }
  }
  let n = 0;
  for (let i = 0; i < need.length; i += 64) {
    const part = need.slice(i, i + 64), got = await embedMissing(part); if (!got.size) break;
    for (const x of part) if (got.get(x.key)) { lv.entries[x.key] = { h: x.h, vec: enc(got.get(x.key)) }; n++; }
  }
  for (const [t, E2] of byTopic) { const v = mean(E2.map((e) => lv.entries[e.id] && dec(lv.entries[e.id].vec))); if (v) lv.topics[t] = enc(v); }
  writeJ(vF, lv);
  return n;
}
async function indexNotes(dir) {
  const MEM = require("./charMemory"), B = MEM.build(dir), vF = path.join(dir, "memory", "vectors.json"), nv = readJ(vF, { chunks: {} }); nv.chunks = nv.chunks || {};
  const need = B.chunks.filter((c) => !nv.chunks[hashOf(c.text)]).map((c) => ({ key: hashOf(c.text), text: c.text }));
  const got = await embedMissing(need); for (const [k, v] of got) nv.chunks[k] = enc(v);
  if (got.size) writeJ(vF, nv);
  return got.size;
}
const RUNS = new Map();   // dir -> {state, embedded, at}
async function indexDir(dir, o) {
  const x = o || {}, deadline = Date.now() + (x.budgetMs || 10 * 60000);
  if (!E().status().installed) return { embedded: 0, stopped: "not installed" };
  const st = { state: "running", embedded: 0, at: Date.now() }; RUNS.set(dir, st);
  try {
    const e1 = await indexLibrary(dir), e2 = await indexNotes(dir), h = await indexHistory(dir, deadline);
    st.embedded = e1 + e2 + h.n; st.state = "done"; st.days = h.days; st.entries = e1;
    return st;
  } catch (e) { st.state = "error"; st.error = String(e.message || e); return st; }
}
const TIMERS = new Map();
function queue(dir) {
  if (!E().status().installed) return false;
  clearTimeout(TIMERS.get(dir));
  const t = setTimeout(() => { TIMERS.delete(dir); indexDir(dir, { budgetMs: 2 * 60000 }).catch(() => {}); }, 15000);
  if (t.unref) t.unref(); TIMERS.set(dir, t); return true;
}
/* ---- searching */
async function query(text) { const v = await E().embed([String(text || "").slice(0, 2000)], "query"); return v && v[0] ? v[0] : null; }
function historyDays(dir, qv, o) {
  const x = o || {}, H = path.join(dir, "history"), out = [];
  if (!qv) return out;
  const top = readJ(path.join(H, "vectors.json"), { years: {} });
  const ys = Object.entries(top.years || {}).map(([id, y]) => ({ id, s: dot(qv, dec(y.vec)) })).sort((a, b) => b.s - a.s).slice(0, x.years || 4);
  for (const y of ys) {
    const yv = readJ(path.join(H, y.id, "vectors.json"), { months: {} });
    const ms = Object.entries(yv.months || {}).map(([id, m]) => ({ id, s: dot(qv, dec(m.vec)) })).sort((a, b) => b.s - a.s).slice(0, x.months || 5);
    for (const m of ms) {
      const mdir = path.join(H, m.id.slice(0, 4), m.id.slice(5, 7)), mv = readJ(path.join(mdir, "vectors.json"), { days: {} });
      for (const [date, d] of Object.entries(mv.days || {})) out.push({ date, file: path.join(mdir, date + ".hist"), score: dot(qv, dec(d.vec)) });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, x.days || 8);
}
function libraryHits(dir, qv, o) {
  const x = o || {}; if (!qv) return [];
  const KL = require("./knowledgeLibrary"), L = KL.libDir(dir), lv = readJ(path.join(L, "vectors.json"), { entries: {}, topics: {} });
  const ts = Object.entries(lv.topics || {}).map(([t, v]) => ({ t, s: dot(qv, dec(v)) })).sort((a, b) => b.s - a.s).slice(0, x.topics || 4);
  const out = [];
  for (const t of ts) for (const e of rd(path.join(L, t.t + ".index")).split(/\r?\n/).filter((l) => l.startsWith("entry |")).map(KL.parseLine)) {
    const v = lv.entries[e.id]; if (v) out.push({ e, score: dot(qv, dec(v.vec)) });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, x.entries || 8);
}
/** a chunk's vector, where the index keeps it */
function vecOf(dir, c, caches) {
  if (c.src === "history" && c.date) {
    const k = c.date.slice(0, 7); if (!caches.has(k)) caches.set(k, readJ(path.join(dir, "history", c.date.slice(0, 4), c.date.slice(5, 7), "vectors.json"), { chunks: {} }));
    return dec((caches.get(k).chunks || {})[hashOf(c.text)]);
  }
  if (c.src === "knowledge" && c.kid) { if (!caches.has("lib")) caches.set("lib", readJ(path.join(require("./knowledgeLibrary").libDir(dir), "vectors.json"), { entries: {} })); const e = (caches.get("lib").entries || {})[c.kid]; return e ? dec(e.vec) : null; }
  if (c.src === "note") { if (!caches.has("notes")) caches.set("notes", readJ(path.join(dir, "memory", "vectors.json"), { chunks: {} })); return dec((caches.get("notes").chunks || {})[hashOf(c.text)]); }
  return null;
}
/** words and meaning together: each list's rank counts 1 / (60 + rank) - a chunk high in either, or both, comes first */
function fuse(dir, pool, bm25, qv) {
  if (!qv) return bm25;
  const caches = new Map(), score = new Map(), byId = new Map();
  const key = (c) => c.id || c.src + "|" + hashOf(c.text);
  for (const c of pool) byId.set(key(c), c);
  bm25.forEach((r, i) => { score.set(key(r.chunk), (score.get(key(r.chunk)) || 0) + 1 / (60 + i)); byId.set(key(r.chunk), r.chunk); });
  const cos = pool.map((c) => ({ c, s: dot(qv, vecOf(dir, c, caches)) })).filter((x) => x.s > 0.25).sort((a, b) => b.s - a.s);
  cos.forEach((x, i) => score.set(key(x.c), (score.get(key(x.c)) || 0) + 1 / (60 + i)));
  return [...score].map(([k, s]) => ({ chunk: byId.get(k), score: s })).filter((r) => r.chunk).sort((a, b) => b.score - a.score);
}
module.exports = { enc, dec, dot, mean, hashOf, indexDir, indexHistory, indexLibrary, indexNotes, queue, query, historyDays, libraryHits, fuse, runs: RUNS };
