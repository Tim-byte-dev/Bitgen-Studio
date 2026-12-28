// bitGen Studio — lib/aboutYou.js (3.565.0): 🙋 ABOUT YOU - the language models get to know the person who uses bitGen, and what they need.
// Tim (28 Dec, verbatim): "I think the llm interview for the user i a good idea . So the llm's get to "know" the user too and their requirements."
//
//   settings/about-you.json  {v, on, chars, remote, turns: [{id, q, a | skipped, at}], follow, more: [q], lines: [{id, k, t, at}], props: [{id, k, t, from}]} - this PC only, never in the repo
// An interview: a dozen questions, one at a time, in as many sittings as one likes; the LLM may ask one more thing about an answer. Then it writes short notes, which count for nothing until the
// person has looked them over (props → lines). "From our chats" does the same with what the person wrote in the last weeks. Lines can be written, changed and taken out by hand; no LLM is needed.
// Who is told: the prompt chat, the ✨ quick prompt, goals and the council (block()), and the characters (block("char"), lib/characterMind.js). The block stands between two marks, so that
// lib/llmChat.js can take it out again (outgoing()) when the model is NOT on this computer and the person has not allowed that. Also there: bitGen's own instructions call the user "Tim" - whoever
// uses it is called by the name they gave (named()).
// Pure (scripts/test-about565.js): KINDS, QUESTIONS, next, blockOf, strip, unmark, named, isLocal, parse, same, plain.
"use strict";
const fs = require("fs"), path = require("path");
const KINDS = { you: "Who they are", make: "What they make and want", taste: "What they like", avoid: "What they do not want", how: "How they want to be answered", gear: "What they work with", mind: "To keep in mind" };
const QUESTIONS = [
  { id: "days", k: "you", q: "What fills your days: work, study, a family, a hobby? And what are you good at?" },
  { id: "make", k: "make", q: "What would you like to make with bitGen Studio?" },
  { id: "now", k: "make", q: "What are you working on right now, and what should it be when it is finished?" },
  { id: "who", k: "make", q: "Who is it for: yourself, friends, customers, an audience?" },
  { id: "proud", k: "taste", q: "Which thing you made are you proud of? What is good about it?" },
  { id: "look", k: "taste", q: "What do you like the look and the sound of? Name films, pictures, music, places, colours." },
  { id: "not", k: "avoid", q: "What do you never want to see in something made for you?" },
  { id: "know", k: "you", q: "What do you know a lot about? And where should things be explained from the start?" },
  { id: "long", k: "how", q: "How should an answer be: short or long, step by step, blunt or gentle?" },
  { id: "ask", k: "how", q: "When it is not clear what you want: should I ask first, or make something and you put it right?" },
  { id: "gear", k: "gear", q: "What do you work with: computer and graphics card, printers, instruments, cameras, other programs?" },
  { id: "mind", k: "mind", q: "What should I keep in mind: time, money, language, eyes or hands, anything else?" },
];
const OPEN = "⟦about the user⟧", SHUT = "⟦/about the user⟧", MAX_LINES = 60, LINE = 220, BUDGET = 2600;
const bad = (m, s) => Object.assign(new Error(m), { status: s || 400 });
const clean = (t, n) => String(t == null ? "" : t).replace(/[⟦⟧]/g, "").replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, n || 6000);
const line = (t) => clean(t, 2000).replace(/\s+/g, " ").replace(/^[-*•\s]+/, "").slice(0, LINE).trim();
const kindOf = (k) => (KINDS[k] ? k : "you");

/* ================ pure */
/** the next question: the follow-up that is open, else the first one of the list (then of the LLM's own) nobody has answered */
function next(S) {
  const T = S.turns || [], list = QUESTIONS.concat((S.more || []).map((q, i) => ({ id: "more" + i, k: "make", q }))), n = list.filter((q) => T.some((t) => t.id === q.id)).length;
  if (S.follow) return Object.assign({ n, of: list.length, follow: true }, S.follow);
  const q = list.find((x) => !T.some((t) => t.id === x.id)); return q ? Object.assign({ n: n + 1, of: list.length }, q) : null;
}
const plain = (t) => String(t).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ").split(/\s+/).filter((w) => w.length > 2);
/** do two notes say the same? */
function same(a, b) { const A = new Set(plain(a)), B = new Set(plain(b)); if (!A.size || !B.size) return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size) >= 0.8; }
/** what a model is told, without the marks; "" when there is nothing */
function blockOf(lines, name, budget) {
  const L = (lines || []).filter((l) => l && l.t); if (!L.length) return ""; let left = budget || BUDGET; const out = [];
  for (const k of ["how", "avoid", "make", "you", "mind", "taste", "gear"]) { const mine = []; for (const l of L.filter((x) => kindOf(x.k) === k).reverse()) { if (left < l.t.length + 4) continue; left -= l.t.length + 4; mine.unshift("- " + l.t); } if (mine.length) out.push(KINDS[k] + ":\n" + mine.join("\n")); }
  return out.length ? `ABOUT THE PERSON YOU ARE TALKING TO${name ? ` (${name})` : ""}. They told bitGen this themselves and checked it. Let it shape what you do and how you answer; do not recite it, do not guess more from it, and what they ask for now counts more.\n${out.join("\n")}` : "";
}
const marked = (t) => (t ? `\n\n${OPEN}\n${t}\n${SHUT}` : "");
const RE = new RegExp(`\\n*${OPEN}[\\s\\S]*?${SHUT}`, "g");
const strip = (t) => String(t).replace(RE, "");
const unmark = (t) => String(t).replace(new RegExp(`${OPEN}\\n?|\\n?${SHUT}`, "g"), "");
/** is a model's address on this computer or in the house? */
function isLocal(url) { let h = ""; try { h = new URL(url).hostname.replace(/^\[|\]$/g, "").toLowerCase(); } catch (e) { return false; } return h === "localhost" || h === "::1" || /\.local$/.test(h) || /^127\.|^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^169\.254\./.test(h) || (!h.includes(".") && !h.includes(":")); }
/** bitGen's instructions say "Tim" for whoever uses it: their own name instead, or "the user". When the person talks about a Tim of their own, the words stay and one line says who is meant */
function named(messages, name) {
  const who = String(name || "").trim(); if (/^tim$/i.test(who)) return messages; const M = messages || []; if (!M.some((m) => m && m.role === "system" && /\bTim\b/.test(String(m.content || "")))) return messages;
  const own = M.some((m) => m && m.role !== "system" && /\bTim\b/.test(String(typeof m.content === "string" ? m.content : JSON.stringify(m.content || "")))), to = who || "the user";
  if (own) { let done = false; return M.map((m) => (m && m.role === "system" && !done ? ((done = true), Object.assign({}, m, { content: `${m.content}\n\nIn these instructions "Tim" is a stand-in for ${who ? who + ", " : ""}the person you are talking to. A Tim they speak of is somebody else.` })) : m)); }
  return M.map((m) => (m && m.role === "system" && typeof m.content === "string" ? Object.assign({}, m, { content: m.content.replace(/\bTim\b/g, to).replace(/(^|[.!?:]\s+|\n\s*[-*]?\s*)the user\b/g, (x, a) => (who ? x : a + "The user")) }) : m));
}
/** a model's notes: [{"k": …, "t": …}] or lines "k: text" */
function parse(text) {
  const s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, " "), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = null; if (a >= 0 && b > a) { for (const t of [s.slice(a, b + 1), s.slice(a, b + 1).replace(/,\s*([\]}])/g, "$1")]) { try { arr = JSON.parse(t); break; } catch (e) { arr = null; } } }
  if (!Array.isArray(arr)) arr = s.split("\n").map((l) => /^\W*(you|make|taste|avoid|how|gear|mind)\s*[:|-]\s*(.+)$/i.exec(l)).filter(Boolean).map((m) => ({ k: m[1], t: m[2] }));
  return arr.map((x) => ({ k: kindOf(String((x && (x.k || x.kind)) || "").trim().toLowerCase()), t: line(x && (x.t || x.text || x.note)) })).filter((x) => x.t.length > 5);
}

/* ================ the file */
let DIR = null; const useDir = (d) => { DIR = d || null; };
const file = () => path.join(DIR || path.join(require("./core").BASE, "settings"), "about-you.json");
function load() { let S = null; try { S = JSON.parse(fs.readFileSync(file(), "utf8")); } catch (e) { S = null; } return Object.assign({ v: 1, on: true, chars: true, remote: false, turns: [], follow: null, more: [], lines: [], props: [] }, S && typeof S === "object" ? S : {}); }
function save(S) { const f = file(); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".part", JSON.stringify(S, null, 1) + "\n", { mode: 0o600 }); fs.renameSync(f + ".part", f); }
const nameOf = () => { try { return require("./security").displayName(); } catch (e) { return ""; } };
let N = 0; const id = () => "a" + Date.now().toString(36) + (++N).toString(36);
/** what the page shows */
function state() { const S = load(); return { ok: true, name: nameOf(), on: !!S.on, chars: !!S.chars, remote: !!S.remote, kinds: KINDS, step: next(S), turns: S.turns, answered: S.turns.filter((t) => t.a).length, lines: S.lines, props: S.props, told: S.on ? blockOf(S.lines, nameOf()) : "" }; }
/** the switches and the name */
function set(o) { const S = load(), x = o || {}; for (const k of ["on", "chars", "remote"]) if (x[k] != null) S[k] = !!x[k]; save(S); if (x.name != null) require("./security").save({ name: x.name }); return state(); }
/** the block for a system message, with its marks. who = "char" for a character */
function block(who) { try { const S = load(); if (!S.on || (who === "char" && !S.chars)) return ""; return marked(blockOf(S.lines, nameOf(), who === "char" ? 1800 : BUDGET)); } catch (e) { return ""; } }
/** every message on its way out (lib/llmChat.js): the marks off - with what is between them when the model is elsewhere - and the person's own name in */
function outgoing(messages, url) {
  let M = messages; if (M.some((m) => m && typeof m.content === "string" && m.content.includes(OPEN))) { const keep = isLocal(url) || load().remote; M = M.map((m) => (m && typeof m.content === "string" && m.content.includes(OPEN) ? Object.assign({}, m, { content: keep ? unmark(m.content) : strip(m.content) }) : m)); }
  return named(M, nameOf());
}

/* ================ the interview */
const AWAY = "that model is not on this computer. Pick a model of your own, or tick \"also models that are not on this computer\"";
const ask = async (core, x, q) => { const r = await (x.complete || require("./llmChat").complete)(core, Object.assign({ think: false, llm_file: String(x.llm || "").split(/[\\/]/).pop(), home: !load().remote }, q)); if (!r || r.ok === false) throw bad((r && r.error) || "no answer", 502); return r.text; };
/** an answer, or skip: {id, a, skip, llm} */
async function answer(core, o) {
  const x = o || {}, S = load(), q = next(S), a = clean(x.a, 6000); if (!q) throw bad("all the questions are answered", 409); if (x.id !== q.id) throw bad("that question is answered already", 409); if (!a && !x.skip) throw bad("write an answer, or skip the question");
  const L = require("./likeness"); S.turns.push(Object.assign({ id: q.id, k: q.k, q: q.q, at: new Date().toISOString() }, x.skip || !a ? { skipped: true } : { a })); S.follow = null; save(S); if (a && L.danger(a)) return Object.assign(state(), { care: L.CARE });
  if (a.length >= 40 && x.llm && !/\+$/.test(q.id)) { let f = ""; try { f = L.followOf(await ask(core, x, { temperature: 0.6, max_tokens: 140, messages: [{ role: "system", content: "You get to know the person who uses bitGen Studio (pictures, film, music, 3D, documents, websites, code on their own computer), so that you can help them better. You are warm and brief. After an answer decide: is there one thing you would need to know to do good work for them - what exactly, for whom, how it should be? Then ask that one short question. Otherwise write NEXT. Never ask about health, money, religion or politics, and never ask twice." }, { role: "user", content: `Question: ${q.q}\nAnswer: ${a.slice(0, 1500)}` }] })); } catch (e) { f = ""; }
    const S2 = load(); if (f && S2.turns.length === S.turns.length) { S2.follow = { id: q.id + "+", k: q.k, q: f }; save(S2); } }
  return state();
}
/** … one back: the last answer opens again */
function back() { const S = load(), t = S.turns.pop(); if (t && /\+$/.test(t.id)) S.follow = { id: t.id, k: t.k, q: t.q }; else S.follow = null; save(S); return Object.assign(state(), { was: (t && t.a) || "" }); }
/** the LLM thinks of three more questions, from what it knows */
async function more(core, o) {
  const S = load(), known = S.lines.map((l) => "- " + l.t).concat(S.turns.filter((t) => t.a).map((t) => `- ${t.q} ${t.a.slice(0, 200)}`)).join("\n").slice(0, 6000), t = await ask(core, o || {}, { temperature: 0.8, max_tokens: 260, messages: [{ role: "system", content: "You help a person with their creative work. From what you know about them, write the three questions whose answers would help you most to do good work for them. Concrete, one short sentence each, one a line, nothing else. Nothing about health, money, religion or politics. Nothing you already know." }, { role: "user", content: known || "(nothing yet)" }] });
  const q = String(t).replace(/<think>[\s\S]*?<\/think>/gi, " ").split("\n").map((l) => l.replace(/^[\s\d.)*•-]+/, "").replace(/["“”*]/g, "").trim()).filter((l) => /\?$/.test(l) && l.length > 12 && l.length < 220).slice(0, 3); if (!q.length) throw bad("it had no question - try again, or another model", 502);
  S.more = (S.more || []).concat(q); save(S); return state();
}
const NOTES = 'You keep short notes about a person so that language models can help them well. Write only what they really said, in the third person without a name ("makes short films with a neighbour", "wants short answers"). One fact a note, under 25 words. No guesses, no praise, nothing about other people\'s private lives, no health, money, religion or politics unless they asked for it to be kept in mind. The kinds: you = who they are; make = what they make and want; taste = what they like; avoid = what they do not want; how = how answers should be; gear = what they work with; mind = to keep in mind. Answer with JSON only: [{"k": "make", "t": "…"}]';
const propose = (S, L, from) => { let n = 0; for (const x of L) { if (S.lines.concat(S.props).some((y) => same(x.t, y.t))) continue; S.props.push({ id: id(), k: x.k, t: x.t, from }); n++; } S.props = S.props.slice(-MAX_LINES); save(S); return n; };
/** notes from the answers not used yet; without a model an answer is its own note */
async function notes(core, o) {
  const x = o || {}, S = load(), T = S.turns.filter((t) => t.a && !t.noted); if (!T.length) throw bad("answer a question first", 409); let L = [];
  if (!x.llm && !x.complete) L = T.flatMap((t) => clean(t.a).split(/\n+|(?<=[.!?])\s+(?=[\p{Lu}])/u).map(line).filter((s) => s.length > 5).slice(0, 4).map((s) => ({ k: t.k, t: s })));
  else for (let i = 0; i < T.length; i += 6) L.push(...parse(await ask(core, x, { temperature: 0.2, max_tokens: 900, messages: [{ role: "system", content: NOTES }, { role: "user", content: T.slice(i, i + 6).map((t) => `Q (${t.k}): ${t.q}\nA: ${t.a.slice(0, 2000)}`).join("\n\n") }] })));
  const S2 = load(); for (const t of S2.turns) if (T.some((y) => y.id === t.id)) t.noted = true; const n = propose(S2, L, "the interview"); return Object.assign(state(), { found: n });
}
/** what the person wrote in the prompt chats of the last weeks, the newest first */
function said(project, days) {
  const C = require("./characters"), out = []; let dir = ""; try { dir = path.join(require("./core").BASE, "projects", path.basename(String(project || "default")), "chat"); } catch (e) { dir = ""; } const since = Date.now() - (days || 30) * 864e5;
  try { for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".chat"))) { const p = path.join(dir, f); if (fs.statSync(p).mtimeMs < since) continue; for (const l of fs.readFileSync(p, "utf8").split("\n")) { try { const m = JSON.parse(l); if (m.role === "user" && m.text) out.push({ at: String(m.t || ""), text: clean(m.text, 500) }); } catch (e) { /* a damaged line */ } } } } catch (e) { /* no chat yet */ }
  try { const M = require("./characterMind"); for (const c of C.list(project)) { const n = typeof c === "string" ? c : c.name; for (const d of M.historyDays(M.mindDir(n, project)).filter((h) => new Date(h.date) > since)) { let t = ""; try { t = fs.readFileSync(d.file, "utf8"); } catch (e) { continue; } for (const u of M.splitTurns(t)) if (/^you$/i.test(u.who)) out.push({ at: d.date + "T" + u.time, text: clean(u.text, 500) }); } } } catch (e) { /* no characters */ }
  return out.filter((m) => m.text.length > 15).sort((a, b) => (a.at < b.at ? 1 : -1));
}
async function fromChats(core, o, project) {
  const x = o || {}, L = x.said || said(project, 30); if (!L.length) throw bad("nothing you wrote in the last 30 days", 409); let t = "", n = 0; for (const m of L) { if (t.length + m.text.length > 9000) break; t += "- " + m.text.replace(/\n+/g, " ") + "\n"; n++; }
  const N2 = parse(await ask(core, x, { temperature: 0.2, max_tokens: 900, messages: [{ role: "system", content: NOTES + " Below is what the person typed to their language models. Note only what holds beyond the single request: at most 12 notes." }, { role: "user", content: t }] })), found = propose(load(), N2.slice(0, 12), "your chats"); return Object.assign(state(), { found, read: n });
}
/** the person's word on a proposed note: ✓ (with their wording) or ✕ */
function decide(o) { const x = o || {}, S = load(), all = x.id === "*", P = S.props.filter((p) => all || p.id === x.id); if (!P.length) throw bad("that note is gone", 404); if (x.yes) for (const p of P) { const t = line(!all && x.t != null ? x.t : p.t); if (t) S.lines.push({ id: p.id, k: kindOf((!all && x.k) || p.k), t, at: new Date().toISOString().slice(0, 10) }); } S.props = S.props.filter((p) => !P.includes(p)); if (S.lines.length > MAX_LINES) throw bad(`${MAX_LINES} notes at most - take some out first`); save(S); return state(); }
/** a note written, changed or (t = "") taken out by hand */
function put(o) { const x = o || {}, S = load(), t = line(x.t), i = S.lines.findIndex((l) => l.id === x.id); if (i >= 0) { if (t) Object.assign(S.lines[i], { t, k: kindOf(x.k || S.lines[i].k) }); else S.lines.splice(i, 1); } else if (x.id) throw bad("that note is gone", 404); else { if (!t) throw bad("write the note first"); if (S.lines.length >= MAX_LINES) throw bad(`${MAX_LINES} notes at most - take some out first`); S.lines.push({ id: id(), k: kindOf(x.k), t, at: new Date().toISOString().slice(0, 10) }); } save(S); return state(); }
/** everything about the person gone; the name in Settings ▸ Security stays */
function forget() { try { fs.unlinkSync(file()); } catch (e) { /* nothing there */ } return state(); }
module.exports = { KINDS, QUESTIONS, AWAY, next, same, plain, blockOf, marked, strip, unmark, isLocal, named, parse, useDir, file, load, state, set, block, outgoing, answer, back, more, notes, said, fromChats, decide, put, forget };
