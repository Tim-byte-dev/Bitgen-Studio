// lib/characterInitiative.js — 3.344.0: 💌 A CHARACTER MAY MESSAGE TIM FIRST (claude/PROPOSAL-LIVING-CHARACTERS.md stage 6). The thesis:
// a character with a life of its own may reach out about something it cares about - "engaging by design", so OFF by default with the
// switch in plain sight. Tim said "continue next" (he tests in batches), so the limits are mine and easy to change:
//   off for every character until Tim turns 💌 on for it; at most PER_DAY (1) message a day per character; only between 09:00 and 21:00;
//   at least GAP_H (3) hours after its last one; the page only asks while Tim has been idle a few minutes (ext/promptdock/ptinitiative.js).
//   The message is written by the character's OWN LLM from its notes, interests and what it remembers - one or two sentences, a question
//   or a thought, never pushy - and it goes into its own history like any talk.
//   setOn(name, on), stateOf(name), due(project, now) -> [names], compose(core, {name, project, complete?, now?}) -> {ok, name, text}
// Where it lives: profile.initiative = {on}; the log bitgen/initiative.json = {sent: [ISO times]} (the last 30).
// Pure (scripts/test-initiative344.js): PER_DAY, GAP_H, HOURS, allowed(state, now), openerMessages(p, memory, now).
"use strict";
const fs = require("fs");
const path = require("path");
const PER_DAY = 1, GAP_H = 3, HOURS = [9, 21];
const M = () => require("./characterMind");
const C = () => require("./characters");
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/* ------------------------------------------------------------------ pure */
/** may it message now? {ok, why} - on, its own LLM, the hours, the day's limit, the gap */
function allowed(st, now) {
  const d = now || new Date(), s = st || {};
  if (!s.on) return { ok: false, why: "off" };
  if (!s.llm_file && !s.llm_prompt) return { ok: false, why: "no LLM of its own" };   // 3.527.0: 🧭 "use the prompt docker's LLM" is one too - her ☀ brief never came
  const h = d.getHours(); if (h < HOURS[0] || h >= HOURS[1]) return { ok: false, why: "outside the hours" };
  const sent = (s.sent || []).map((t) => new Date(t)).filter((t) => !isNaN(t));
  if (sent.filter((t) => ymd(t) === ymd(d)).length >= PER_DAY) return { ok: false, why: "already today" };
  const last = sent.sort((a, b) => b - a)[0]; if (last && d - last < GAP_H * 3600e3) return { ok: false, why: "too soon" };
  return { ok: true, why: "" };
}
/** the messages that ask its own LLM for an opener */
function openerMessages(p, memory, now) {
  return [{ role: "user", content: `${memory ? "WHAT YOU REMEMBER FROM RECENT TALKS:\n" + memory + "\n\n" : ""}It is ${(now || new Date()).toDateString()}. Nobody has asked you anything - YOU are `
    + "starting a conversation with Tim, because something you care about came to mind (one of your interests, something from your notes, or something you talked about before). "
    + "Write the first message: one or two sentences, warm and natural, as yourself - a thought or a question for him. Do not invent facts about him; do not be pushy; no greeting formula on its own." }];
}

/** 3.384.0 🗂 an assistant's 💌 is the MORNING BRIEF (claude/PROPOSAL-ASSISTANT.md: "its 💌 initiative (a morning brief: today's events")
 *  - the calendar block (lib/assistantCal.js contextBlock) and what to write; SUGGEST lines allowed (they become cards) */
function briefMessages(block, now) {
  return [{ role: "user", content: `${block}\n\nIt is ${(now || new Date()).toDateString()}. Nobody has asked you anything - YOU are starting the day with Tim: write his MORNING BRIEF. `
    + "Today's events in order with their times and places (say which are tentative), anything he should prepare or leave early for, clashes or a gap worth using, and tomorrow's first event. "
    + "If today is empty, say so in a line and offer one useful thing from your notes - never invent an event. Plain sentences, warm and brief - under 120 words, no headings. "
    // 3.386.0 (Tim: "a roleplay assistant that i can chat with like a human"): a message from Sam, not a report
    + "Write it as YOU, texting a colleague and friend first thing - say good morning your way, no lists, and end with something human (a question, a nudge, a line about your own morning)." }];
}

/* ------------------------------------------------------------------ the folder */
const logPath = (name, project) => path.join(M().mindDir(name, project), "initiative.json");
function readLog(name, project) { try { const j = JSON.parse(fs.readFileSync(logPath(name, project), "utf8")); return Array.isArray(j.sent) ? j : { sent: [] }; } catch { return { sent: [] }; } }
function profileOf(name, project) { const p = C().readProfile(String(name || ""), project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 }); return p; }
function stateOf(name, project) {
  const p = profileOf(name, project);
  return { name: p.name, on: !!(p.initiative && p.initiative.on), llm_file: p.llm_file || "", llm_prompt: !!p.llm_prompt, sent: readLog(p.name, project).sent };
}
function setOn(name, on, project) {
  const p = profileOf(name, project);
  C().writeProfile(Object.assign({}, p, { initiative: Object.assign({}, p.initiative || {}, { on: !!on }) }), project);
  return stateOf(p.name, project);
}
function due(project, now) {
  let L = []; try { L = C().list(project) || []; } catch { L = []; }
  return L.filter((p) => p.initiative && p.initiative.on).map((p) => p.name).filter((n) => { try { return allowed(stateOf(n, project), now).ok; } catch { return false; } });
}
async function compose(core, o) {
  const x = o || {}, d = x.now || new Date(), st = stateOf(x.name, x.project);
  const a = allowed(st, d); if (!a.ok) return { ok: false, name: st.name, why: a.why };
  let p = profileOf(st.name, x.project); const dir = M().mindDir(p.name, x.project);
  // 3.451.4 (Tim: "only allow messages from characters that are loaded"): its LLM must be the one up - it never loads its own to write first
  if (!x.complete && !(await require("./llmLoaded").up(p, { core }))) return { ok: false, name: p.name, why: "its LLM is not the one loaded - it writes when you have talked to it", notLoaded: true };
  if (p.assistant) { try { p = require("./assistantCal").upgrade(p, x.project); } catch (e) { /* as she was */ } }   // 3.386.0
  // its latest talks as memory (the last day it remembers)
  const days = M().historyDays(dir).sort((a2, b) => String(b.date).localeCompare(String(a2.date)));
  let memory = ""; if (days[0]) { try { memory = M().splitTurns(fs.readFileSync(days[0].file, "utf8")).slice(-6).map((t) => `${t.who}: ${t.text}`).join("\n").slice(0, 1500); } catch { memory = ""; } }
  const complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  // 3.527.0: 🧭 the prompt docker's LLM = the one that is loaded (llmLoaded.up said it is up)
  let llm = p.llm_file; if (p.llm_prompt) { try { llm = String((core.llamaState() || {}).file || "").split(/[\\/]/).pop() || p.llm_file; } catch (e) { /* a remote LLM */ } }
  const A = p.assistant ? require("./assistantCal") : null;   // 3.384.0: 🗂 an assistant writes the morning brief instead of an opener
  let block = ""; if (A) { try { block = A.contextBlock(A.calendarFor(d), d); } catch (e) { block = "(The calendar could not be read: " + e.message + ")"; } }
  // 3.385.0: the brief covers the mail too (unread / flagged important - lib/assistantMail.js); REPLY lines -> reply cards
  const AM = A ? require("./assistantMail") : null; let mailItems = [];
  if (AM) { try { const chk = x.mailInbox ? null : await AM.freshen({ now: d, sync: x.mailSync }); mailItems = (x.mailInbox || AM.inbox)({ now: d }); block += "\n\n" + AM.mailBlock(mailItems, d, chk) + "\nIn the brief, say which emails need him today (important ones first) in a line each."; } catch (e) { /* the brief goes without mail */ } }
  // 3.436.0 ⏳ it writes knowing how long it has been ("it's been a few days!") - lib/timeSense.js since
  let gap = ""; try { gap = "\n\nSINCE YOU LAST TALKED: " + require("./timeSense").since(dir, d, { days }); } catch (e) { gap = ""; }
  const r = await complete({ messages: [{ role: "system", content: M().systemPrompt(p, { files: M().readFiles(dir) }, d) + gap }].concat(A ? briefMessages(block, d) : openerMessages(p, memory, d)),
    temperature: A ? 0.7 : 0.9, max_tokens: A ? 320 : 160, llm_file: llm, think: "low", personal: !!A });   // 3.386.0: no thinking out loud; a warmer brief
  if (!r || !r.ok) return { ok: false, name: p.name, why: (r && r.error) || "the LLM did not answer" };
  if (r.fromReasoning) return { ok: false, name: p.name, why: "only thinking came back" };
  let text = M().cleanReply(r.text, p).replace(/^["“]|["”]$/g, "").trim(), suggestions = [], replies = [];
  if (AM) { const rp = AM.parseReplies(text, mailItems); text = rp.text; replies = rp.replies.map((q) => Object.assign({ id: require("./assistantDiary").id() }, q)); }
  if (A) { const sp = A.parseSuggestions(text, d, { text: "", range: null }); text = sp.text; suggestions = sp.suggestions; }
  if (!text) return { ok: false, name: p.name, why: "nothing to say" };
  const log = readLog(p.name, x.project); log.sent = log.sent.concat([d.toISOString()]).slice(-30);
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(logPath(p.name, x.project), JSON.stringify(log));
  // 3.399.0: the brief's suggestions kept under it like a talk's (her 📄 report reads them) + a line in her actions log
  const kept = text + (suggestions.length ? "\n(suggested for the calendar: " + suggestions.map((s) => `${s.title} - ${s.said || s.when}`).join("; ") + ")" : "");
  try { M().rememberTurns(dir, M().speaker(p), [{ who: M().speaker(p), text: kept }], d); } catch (e) { /* it still goes to Tim */ }
  if (A) { try { require("./assistantLog").log(p.name, { kind: "brief", title: "Morning brief", detail: text.slice(0, 200) }, { project: x.project, now: d }); } catch (e) { /* the brief still goes */ }
    if (!x.complete || x.quick) try { (x.quick || require("./quickChat")).keep(p.name, text, { cards: suggestions, mail: replies, brief: true }); } catch (e) { /* it is in the prompt chat */ } }   // 3.527.0
  return { ok: true, name: p.name, text, brief: !!A, suggestions, replies, speaksAs: M().speaker(p) };
}
module.exports = { PER_DAY, GAP_H, HOURS, allowed, openerMessages, briefMessages, stateOf, setOn, due, compose };
