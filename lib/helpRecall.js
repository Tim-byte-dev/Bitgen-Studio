// bitGen Studio — lib/helpRecall.js (3.348.0): 📖 THE LLM READS THE HELP. Tim: "do we have a help file in bitgen. give llm access to the
// help file, so when user is looking for help the llm can assist properly".
// The help file is docs/USAGE.md - the guide the 📖 Help window shows and Ctrl+K searches (lib/helpDocs.js). It is ~16 000 lines, far too
// much for a prompt, so it is cut into its "## " / "### " sections (a long one into pieces of ~1600 characters, its heading kept on each),
// and for what the user just said the few pieces that fit best (their words, the heading's words count three times, rare words more than
// common ones) go into the LLM's system message - with the rule to answer from them (the docker, the menu, the button, the steps), and to
// say so instead of inventing a button when they do not cover it.
// Only when it is worth it: a question that sounds like help ("how do I…", "where is…", "what does … do", a docker / menu / setting /
// shortcut …) needs a fair match; anything else a strong one - so a chat about the user's story does not get the manual pasted in.
// Used by: the chat docker (routes/index.js /api/chat), the 💬 LLM chat window (lib/quickChat.js) and a character's own talk
// (lib/characterMind.js - a specialist character can explain the app too).
//   chunks(md) (pure)           [{title, path, text, len}]
//   terms(text) (pure)          the words that count (lower case, no small / common words, a plural "s" off)
//   index(md) (pure)            {chunks, df, n} - each chunk with its own word counts and heading words
//   search(ix, query, k) (pure) [{chunk, score}] best first
//   helpy(query) (pure)         does it sound like a help question
//   noteFor(base, query, {budget, max}) the system-message block ("" when nothing fits well enough); the index kept until USAGE.md changes
"use strict";
const fs = require("fs");
const path = require("path");

const PIECE = 1600, BUDGET = 4800, MAX = 4, MIN_HELPY = 8, MIN_ANY = 24;   // tried on real questions: help ones score 12-50, a story / a poem / a shot 3-18
const STOP = new Set(("the and for are but not you all any can had her was one our out day get has him his how man new now old see two way who did its let put say she too use "
  + "that with have this will your from they know want been good much some time very when come here just like long make many over such take than them well were what "
  + "about would there their which could other into more only also then these thing think where after back being does doing going really should still those because "
  + "yes yeah okay hi hello hey thanks thank please bitgen studio help tell show need way able each every using used use").split(" "));

/** the words that count (pure) */
function terms(text) {
  const out = [];
  for (const m of String(text || "").toLowerCase().matchAll(/[a-z0-9][a-z0-9+#.'-]*[a-z0-9+#]|[a-z0-9]{2,}/g)) {
    let w = m[0].replace(/'s$/, "");
    if (w.length < 3 && !/^\d|^[a-z]\d|^\d[a-z]$/.test(w)) continue;
    if (STOP.has(w)) continue;
    if (w.length > 4 && /[^s]s$/.test(w)) w = w.slice(0, -1);   // layers -> layer
    out.push(w);
  }
  return out;
}
const clean = (s) => String(s || "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/<[^>]+>/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
/** USAGE.md -> its "## " / "### " sections, a long one in pieces (pure) */
function chunks(md) {
  const out = []; let h2 = "", h3 = "", buf = [];
  const flush = () => {
    const body = clean(buf.join("\n")).replace(/\n{3,}/g, "\n\n").trim(); buf = [];
    const title = (h3 || h2).replace(/[*`]/g, "").trim(); if (!body || !title) return;
    const p = title;                                                         // its own heading (the "## " above a "### " is often only a release's name)
    let cur = "";
    for (const para of body.split(/\n\s*\n/)) {
      if (cur && cur.length + para.length > PIECE) { out.push({ title, path: p, text: cur.trim(), len: cur.length }); cur = ""; }
      cur += (cur ? "\n\n" : "") + (para.length > PIECE * 1.5 ? para.slice(0, PIECE * 1.5) + " …" : para);
    }
    if (cur.trim()) out.push({ title, path: p, text: cur.trim(), len: cur.length });
  };
  for (const line of String(md || "").split(/\r?\n/)) {
    const a = /^##\s+(.+?)\s*$/.exec(line), b = /^###\s+(.+?)\s*$/.exec(line);
    if (a && !/^###/.test(line)) { flush(); h2 = a[1]; h3 = ""; continue; }
    if (b && !/^####/.test(line)) { flush(); h3 = b[1]; continue; }
    if (/^!\[[^\]]*\]\([^)]*\)\s*$/.test(line)) continue;
    buf.push(line);
  }
  flush();
  return out;
}
/** the search index (pure) */
function index(md) {
  const cs = chunks(md), df = new Map();
  for (const c of cs) {
    c.tf = new Map(); for (const w of terms(c.text)) c.tf.set(w, (c.tf.get(w) || 0) + 1);
    c.head = new Set(terms(c.path));
    for (const w of new Set([...c.tf.keys(), ...c.head])) df.set(w, (df.get(w) || 0) + 1);
  }
  return { chunks: cs, df, n: cs.length };
}
/** the pieces that fit a query best (pure) */
function search(ix, query, k) {
  const q = [...new Set(terms(query))]; if (!q.length || !ix || !ix.n) return [];
  const idf = (w) => Math.log(1 + ix.n / (ix.df.get(w) || 0.5));
  const res = [];
  for (const c of ix.chunks) {
    let s = 0, hit = 0;
    for (const w of q) {
      const tf = c.tf.get(w) || 0, h = c.head.has(w); if (!tf && !h) continue;
      hit++; s += idf(w) * ((h ? 3 : 0) + Math.min(3, tf));
    }
    if (!s) continue;
    s *= (0.6 + 0.4 * (hit / q.length)) / (1 + Math.log(1 + c.len / 1200) * 0.3);
    res.push({ chunk: c, score: s });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, k || MAX);
}
const HELPY = /\b(how\s+(do|can|to|does|would|should)|why\s+(is|does|do|won'?t|can'?t|isn'?t)|where\s+(is|are|do|can|does)|what\s+(is|does|are|do)|which\s+(button|menu|docker|tool)|help|can\s+i|is\s+there|tutorial|guide|explain|shortcut|hotkey|button|menu|docker|setting|option|tool|panel|feature|install|doesn'?t\s+work|not\s+working|bitgen)\b/i;
const helpy = (q) => HELPY.test(String(q || ""));
let CACHE = { key: "", ix: null };
function ixOf(base) {
  const f = path.join(base, "docs", "USAGE.md");
  let key = ""; try { const st = fs.statSync(f); key = st.mtimeMs + ":" + st.size; } catch (e) { return null; }
  if (CACHE.key === key && CACHE.ix) return CACHE.ix;
  let md = ""; try { md = fs.readFileSync(f, "utf8"); } catch (e) { return null; }
  CACHE = { key, ix: index(md) }; return CACHE.ix;
}
/** the system-message block for this query ("" = nothing fits well enough) */
function noteFor(base, query, o) {
  const opt = o || {}, q = String(query || "").slice(0, 2000); if (!q.trim()) return "";
  const ix = ixOf(base); if (!ix) return "";
  const hits = search(ix, q, opt.max || MAX), min = helpy(q) ? MIN_HELPY : MIN_ANY;
  if (!hits.length || hits[0].score < min) return "";
  const keep = hits.filter((h) => h.score >= Math.max(min * 0.6, hits[0].score * 0.35));
  let left = opt.budget || BUDGET; const parts = [];
  for (const h of keep) { if (left < 300) break; const t = h.chunk.text.slice(0, left); parts.push(`### ${h.chunk.path}\n${t}`); left -= t.length + h.chunk.path.length + 6; }
  return "\n\nBITGEN STUDIO'S GUIDE - excerpts from the app's own Help (docs/USAGE.md, the 📖 Help window; Ctrl+K searches it) that fit what the user just said. "
    + "When they ask how to do something in bitGen Studio, answer from these: name the docker, the menu or the button, give the steps and the shortcut. "
    + "If the excerpts do not cover it, say you are not sure and point them to 📖 Help - never invent a button, a menu, a setting or a shortcut.\n\n" + parts.join("\n\n");
}
module.exports = { chunks, terms, index, search, helpy, noteFor, MIN_HELPY, MIN_ANY };
