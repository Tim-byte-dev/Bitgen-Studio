// bitGen Studio — lib/libraryDescribe.js (3.444.0): ✍ A SPECIALIST'S LIBRARY DESCRIBED IN ITS OWN WORDS.
// Tim (17 Dec, verbatim): "add the library descriptions written by the character and kevin critiquing his own work". The library
// (lib/knowledgeLibrary.js, 3.432.0) describes each entry by its first words; now the character's OWN LLM, in its own voice (its mind as the
// system prompt), writes each one a line: what it is and when it would reach for it. Those lines are what a recall reads first when it walks
// the library - written by the one who will look them up.
//   knowledge/library/descriptions.json   {v, d: {<entry ref>: {desc, sig, at, llm}}}   sig = the entry's first-words description: when the
//                                         entry's text changes, its line is written again (until then the first words are used)
//   pending(dir)                          the entries with no line of their own yet (or an old one)
//   describe(core, {name, project, max, complete}) -> {wrote, left, total}   up to max (24) entries, BATCH (8) a call, on the character's LLM
//   messages / parse / apply (pure)       apply(entries, written) -> the entries with their own lines (lib/knowledgeLibrary.js build uses it)
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const BATCH = 8, MAX = 24, LINE = 220;
const KL = () => require("./knowledgeLibrary");
const file = (dir) => path.join(KL().libDir(dir), "descriptions.json");
const sigOf = (auto) => crypto.createHash("sha1").update(String(auto || "")).digest("hex").slice(0, 12);
const clean = (s) => String(s || "").replace(/[|\r\n]+/g, " ").replace(/^\s*["'“”]+|["'“”]+\s*$/g, "").replace(/\s+/g, " ").trim().slice(0, LINE);

function read(dir) { try { const j = JSON.parse(fs.readFileSync(file(dir), "utf8")); return j && j.d ? j : { v: 1, d: {} }; } catch (e) { return { v: 1, d: {} }; } }
function write(dir, j) { fs.mkdirSync(path.dirname(file(dir)), { recursive: true }); fs.writeFileSync(file(dir), JSON.stringify(j, null, 1)); }
/** the file's signature (the library rebuilds its index files when it changes) */
function stamp(dir) { try { const s = fs.statSync(file(dir)); return s.size + ":" + Math.floor(s.mtimeMs); } catch (e) { return "-"; } }

/** entries + their own lines -> the entries with desc replaced where a line is current (pure) */
function apply(entries, written) {
  const d = (written && written.d) || {};
  return (entries || []).map((e) => { const w = d[e.ref]; return w && w.sig === sigOf(e.desc) && w.desc ? Object.assign({}, e, { desc: w.desc, own: true, auto: e.desc }) : e; });
}
/** every entry the library has (with its first-words description) - from its sources file */
function entries(dir) {
  try { KL().build(dir); } catch (e) { /* what is there */ }
  let src = {}; try { src = JSON.parse(fs.readFileSync(path.join(KL().libDir(dir), "sources.json"), "utf8")).src || {}; } catch (e) { src = {}; }
  const out = []; for (const v of Object.values(src)) for (const e of v.entries || []) out.push({ ref: e.ref, title: e.title, topic: e.topic, desc: e.desc, book: !!e.book });
  return out;
}
function pending(dir) { const d = read(dir).d; return entries(dir).filter((e) => { const w = d[e.ref]; return !w || w.sig !== sigOf(e.desc); }); }

/** the call's messages: its own mind, YOUR library, one line each, JSON by number (pure) */
function messages(batch, o) {
  const x = o || {};
  return [
    { role: "system", content: (x.persona ? x.persona + "\n\n" : "") + `${x.who ? "You are " + x.who + ". " : ""}These are entries in YOUR OWN library - what you know, `
      + "your books and your links. Write each one ONE line in your own words: what it is and when you would reach for it (at most 25 words; plain, "
      + 'no quotes, no "this entry"). Reply with ONLY JSON: {"1": "<line>", "2": "<line>", …} - one for every number.' },
    { role: "user", content: batch.map((e, i) => `${i + 1}. [${e.topic || "general"}] ${e.book ? "📖 " : ""}${e.title || ""} - ${e.desc || ""}`).join("\n") },
  ];
}
/** the answer -> {n: line} (JSON, or "1. …" lines when the model did not keep to JSON) (pure) */
function parse(text, n) {
  const t = String(text || ""), out = {};
  const m = /\{[\s\S]*\}/.exec(t);
  if (m) { try { const j = JSON.parse(m[0]); for (const [k, v] of Object.entries(j)) { const i = parseInt(k, 10); if (i >= 1 && i <= n && clean(v)) out[i] = clean(v); } } catch (e) { /* lines below */ } }
  if (!Object.keys(out).length) for (const l of t.split(/\r?\n/)) { const k = /^\s*(\d+)[.):]\s*(.+)$/.exec(l); if (k && +k[1] >= 1 && +k[1] <= n && clean(k[2])) out[+k[1]] = clean(k[2]); }
  return out;
}

/** up to max entries described on the character's own LLM -> {wrote, left, total} */
async function describe(core, o) {
  const x = o || {}, C = require("./characters"), M = require("./characterMind");
  const p = C.readProfile(String(x.name || ""), x.project);
  if (!p) throw Object.assign(new Error("no character " + x.name), { status: 404 });
  if (!p.llm_file) throw Object.assign(new Error(`${p.name} has no LLM of its own yet - pick one (🧠) so it can describe its library in its own words`), { status: 409 });
  const dir = M.mindDir(p.name, x.project), complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  const todo = pending(dir), total = entries(dir).length, take = todo.slice(0, Math.max(1, Math.min(x.max || MAX, 200)));
  const persona = require("./selfReview").persona(p.name, x.project), who = M.speaker(p);
  const j = read(dir); let wrote = 0, busy = false; const errors = [];
  for (let i = 0; i < take.length; i += BATCH) {
    const batch = take.slice(i, i + BATCH);
    // 3.449.1: x.background (✍ while bitGen is idle) = never swap the model that is up for this (lib/llmLease.js)
    const r = await complete({ messages: messages(batch, { persona, who }), temperature: 0.4, max_tokens: 90 * batch.length + 60, llm_file: p.llm_file, background: !!x.background, personal: !!p.assistant });
    if (r && r.busy) { busy = true; break; }
    if (!r || !r.ok) { errors.push((r && r.error) || "no answer"); break; }
    const got = parse(r.text, batch.length);
    batch.forEach((e, k) => { if (got[k + 1]) { j.d[e.ref] = { desc: got[k + 1], sig: sigOf(e.desc), at: Date.now(), llm: p.llm_file }; wrote++; } });
  }
  // lines of entries no longer in the library go
  const refs = new Set(entries(dir).map((e) => e.ref)); for (const k of Object.keys(j.d)) if (!refs.has(k)) delete j.d[k];
  if (wrote) write(dir, j);
  try { KL().build(dir); } catch (e) { /* next time */ }
  return { name: p.name, wrote, left: pending(dir).length, total, error: errors[0] || "", busy: busy || undefined };
}
/** 3.448.0 (Tim: "characters describe new library entry items themselves"): the characters with their own LLM and entries still to write -
 *  [{name, left, total}] most left first (static/libidle.js picks one while bitGen is idle) */
function due(project) {
  const C = require("./characters"), M = require("./characterMind"), out = [];
  let L = []; try { L = C.list(project) || []; } catch (e) { L = []; }
  // 3.449.1: `loaded` = its LLM is the one up now - those first (the idle writer never swaps the model; the others wait for theirs)
  let up = ""; try { const st = require("./core").llamaState() || {}; up = st.proc && st.file ? require("path").basename(st.file) : ""; } catch (e) { up = ""; }
  for (const p of L) { if (!p || !p.llm_file) continue; try { const c = counts(M.mindDir(p.name, project)); if (c.left > 0) out.push({ name: p.name, left: c.left, total: c.total, loaded: !!up && require("path").basename(p.llm_file) === up }); } catch (e) { /* skip */ } }
  return out.sort((a, b) => (b.loaded - a.loaded) || (b.left - a.left));
}
function counts(dir) { const all = entries(dir), left = pending(dir).length; return { total: all.length, written: all.length - left, left }; }

module.exports = { due, BATCH, MAX, file, sigOf, read, stamp, apply, entries, pending, messages, parse, describe, counts };
