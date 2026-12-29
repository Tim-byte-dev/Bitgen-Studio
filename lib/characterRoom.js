// lib/characterRoom.js — 3.341.0: 👥 A ROOM - characters talking with each other (and Tim), each on ITS OWN LLM
// (claude/PROPOSAL-LIVING-CHARACTERS.md stage 4). Tim (verbatim): "the characters aren't for videos only , they are there so we can assign
// an llm to them so they can become real and learn and interact with each other and me according to the thesis"; his answers: its own
// Room docker; it stops after N rounds set on the bar; what was said goes into each character's history. The thesis: "put several of them
// in a room and let them argue"; what one tells another is HEARSAY for the listener until its owner confirms it.
//
// ONE TURN (turn): the speaker's own prompt (characterMind.systemPrompt - its persona, notes, honesty rule) + what it recalls from its own
// history about the topic + the room: who else is there, the topic, the talk so far (its own lines as its turns, everyone else's as
// "Name: …"); one short turn back, in character, never speaking for the others. Its own llm_file (none -> need: llm - the room says who).
// One machine = turns: a switch to another character's model loads it (the first turn of each takes longer).
// MEMORY: every line (the reply, and Tim's lines since the last turn) goes into EVERY seated character's own .hist (rememberTurns -
// "You" = Tim, others by name), so each remembers the room later. After the rounds, the page asks each one what it learned
// (characterLearn.learn with the room's lines: what another character said = "heard" from that character, through the 🌱 gate).
//   turn(core, {topic, seats:[names], lines:[{who, text}], say?:[texts], speaker, project, complete?, now?})
//     -> {ok, name, reply, llm} | {ok:false, need:"llm", name, error}
//   check(seats, project) -> {ok, seats:[{name, llm_file, ok}], missing:[names]}
// Pure (scripts/test-room341.js): roomPrompt, roomMessages, nextSpeaker, cleanTurn.
"use strict";
const MAX_LINES = 30, TURN_TOKENS = 260;
const M = () => require("./characterMind");
const C = () => require("./characters");

/* ------------------------------------------------------------------ pure */
/** the room part of the speaker's prompt */
function roomPrompt(me, others, topic) {
  const who = others.length ? others.join(", ") : "nobody else yet";
  return `YOU ARE IN A ROOM, talking with ${who} - and Tim, who may join in (his lines are marked "Tim"). `
    + (topic ? `The topic: ${String(topic).trim().slice(0, 300)}. ` : "")
    + `Take ONE turn as ${me}: 1 to 4 sentences, in your own voice, answering what was just said or adding your own view. `
    + "Speak only for yourself - never write the others' lines, never put a name and a colon in front of your words. "
    + "What the others tell you is what they say, not something you know for sure.";
}
/** the room's lines -> chat messages from the speaker's side: its own lines = assistant, everyone else's = user "Name: text" */
function roomMessages(meName, meSpeaker, lines) {
  const out = [];
  for (const l of (lines || []).slice(-MAX_LINES)) {
    const w = String(l.who || ""), t = String(l.text || "").slice(0, 1500); if (!t.trim()) continue;
    const mine = w === meName || w === meSpeaker;
    const role = mine ? "assistant" : "user", content = mine ? t : `${w === "You" ? "Tim" : w}: ${t}`;
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += "\n" + content; else out.push({ role, content });
  }
  return out;
}
/** who speaks next: the seat after the last character who spoke (Tim's lines do not move the turn); the first seat to begin */
function nextSpeaker(seats, lines) {
  const S = (seats || []).filter(Boolean); if (!S.length) return "";
  for (let i = (lines || []).length - 1; i >= 0; i--) { const k = S.indexOf(lines[i].who); if (k >= 0) return S[(k + 1) % S.length]; }
  return S[0];
}
/** a reply that started writing someone else's line is cut there ("Maya: …" on a new line) */
function cleanTurn(text, others) {
  let t = String(text || "").trim();
  for (const n of (others || []).concat(["Tim", "You"])) {
    const re = new RegExp("\\n\\s*\\**" + String(n).split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[^\\n:]{0,30}\\**\\s*:", "i");
    const m = re.exec(t); if (m) t = t.slice(0, m.index).trim();
  }
  return t;
}

/* ------------------------------------------------------------------ the room */
function check(seats, project) {
  const out = [];
  for (const n of (seats || []).map(String).filter(Boolean)) { const p = C().readProfile(n, project); out.push({ name: p ? p.name : n, llm_file: (p && p.llm_file) || "", ok: !!(p && p.llm_file), found: !!p }); }
  return { ok: out.length >= 2 && out.every((s) => s.ok), seats: out, missing: out.filter((s) => !s.ok).map((s) => s.name) };
}
async function turn(core, o) {
  const x = o || {}, seats = (x.seats || []).map(String).filter(Boolean);
  if (seats.length < 2) throw Object.assign(new Error("a room needs two characters or more"), { status: 400 });
  const name = String(x.speaker || nextSpeaker(seats, x.lines || []));
  if (!seats.includes(name)) throw Object.assign(new Error(name + " is not in the room"), { status: 400 });
  const p = C().readProfile(name, x.project); if (!p) throw Object.assign(new Error("no character " + name), { status: 404 });
  const llm = String(p.llm_file || "");
  if (!llm) return { ok: false, need: "llm", name: p.name, error: `${p.name} has no LLM of its own yet - pick one for ${p.name} (🧠 on its seat)` };
  const said = (Array.isArray(x.say) ? x.say : []).map((t) => String(t || "").trim()).filter(Boolean).map((text) => ({ who: "You", text }));
  const lines = (x.lines || []).filter((l) => l && l.text).map((l) => ({ who: String(l.who || ""), text: String(l.text) })).concat(said);
  const dir = M().mindDir(p.name, x.project), mind = { files: M().readFiles(dir) }, me = M().speaker(p), others = seats.filter((s) => s !== p.name);
  // what it remembers about the topic and the last few lines (its own history - the same recall as talking to it)
  const days = M().historyDays(dir).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const q = String(x.topic || "") + " " + lines.slice(-3).map((l) => l.text).join(" "), qs = new Set(M().keywords(q));
  const pick = days.map((d, i) => ({ d, s: d.keywords.filter((w) => qs.has(w)).length + (i < 3 ? 0.5 : 0) })).filter((h) => h.s > 0).sort((a, b) => b.s - a.s).slice(0, 6).map((h) => h.d);
  const rd = (f) => { try { return require("fs").readFileSync(f, "utf8"); } catch { return ""; } };
  // 3.527.0: his assistant's memory of their private talks (his mail, texts, calendar, where he was) stays out of a room - the others hear and
  // remember what is said here (Tim: only Sam sees those)
  const recalled = p.assistant ? [] : M().recallFrom(pick.map((d) => ({ date: d.date, turns: M().splitTurns(rd(d.file)) })), q, 1600);
  const sys = M().systemPrompt(p, mind, x.now) + "\n\n" + roomPrompt(me, others, x.topic)
    + (p.assistant ? "\n\nThe others here hear everything you say: never mention Tim's mail, texts, calls, calendar, addresses or where he is - that stays between you and him, one to one." : "")
    // 3.528.0: a designer (Kevin) cannot start his work from a room - he says where he can
    + (require("./designerKevin").isDesigner(p) ? "\n\nYou can talk about design here, but you can't start making a piece in this room: if Tim wants one made, say you'll start it when he asks you on your own (your own tab)." : "")
    + (require("./directorJason").isDirector(p) ? "\n\nYou can talk about ideas and work here, but you can't set the project's creative direction or start pieces in this room: if Tim wants that, say you'll do it when he asks you on your own (your own tab)." : "")   // 3.530.0
    + (p.modeller === true ? "\n\nYou can talk about building things here, but nothing is built in the Sketcher from this room: if Tim wants one built, say you'll do it when he asks you on your own (your own tab). Write no BUILD, CHANGE or ADD line here." : "")   // 3.572.0
    + (p.scriptwriter === true ? "\n\nYou can talk about videos here and pitch an idea or a scene, but a whole script isn't kept or put on the StoryBoard from this room: if Tim wants one, say you'll write it when he asks you on your own (your own tab)." : "")   // 3.533.0
    + (p.songwriter === true ? "\n\nYou can talk about songs here and try a line or a title, but a whole song isn't kept or made from this room: if Tim wants one written, say you'll do it when he asks you on your own (your own tab)." : "")   // 3.532.0
    + (recalled.length ? "\n\nFROM YOUR MEMORY (earlier conversations - use them only if they matter):\n" + recalled.map((r) => `[${r.date} ${r.time}] ${r.who}: ${r.text}`).join("\n") : "");
  const msgs = roomMessages(p.name, me, lines);
  if (!msgs.length || msgs[msgs.length - 1].role === "assistant") msgs.push({ role: "user", content: x.topic ? `(The topic: ${String(x.topic).slice(0, 300)}. Your turn, ${me}.)` : `(Your turn, ${me}.)` });
  const complete = x.complete || ((opts) => require("./llmChat").complete(core, opts));
  const r = await complete({ messages: [{ role: "system", content: sys }].concat(msgs), temperature: 0.85, max_tokens: TURN_TOKENS, llm_file: llm });
  if (!r || !r.ok) return { ok: false, name: p.name, error: (r && r.error) || "the LLM did not answer", llm };
  const reply = cleanTurn(M().cleanReply(r.text, p), others.map((n) => { const q2 = C().readProfile(n, x.project); return q2 ? M().speaker(q2) : n; }).concat(others)) || "…";
  // every seated character remembers Tim's new lines and this turn (Tim = "You"; the speaker by its own name in its own file)
  const add = said.concat([{ who: p.name, text: reply }]);
  for (const s of seats) {
    try { const q3 = C().readProfile(s, x.project); if (!q3) continue; const sp = M().speaker(q3);
      M().rememberTurns(M().mindDir(q3.name, x.project), sp, add.map((l) => ({ who: l.who === q3.name ? sp : l.who, text: l.text })), x.now); } catch (e) { /* the turn still goes back */ }
  }
  return { ok: true, name: p.name, reply, llm };
}

module.exports = { MAX_LINES, roomPrompt, roomMessages, nextSpeaker, cleanTurn, check, turn };
