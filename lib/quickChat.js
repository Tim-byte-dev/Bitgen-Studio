// bitGen Studio — ✨ THE QUICK PROMPT's chat (3.265.0): a small chat + generate window for the image editor, the timeline, the audio dockers
// and the Sketcher (static/quickchat.js). Tim: "a little docker like the community docker ... as a quick prompt chat so user can see
// responses of the llm live. when in each docker it will perform tasks suited to that docker" - asked: its OWN conversation per docker.
// (Not lib/quickPrompt.js - that is the music video's song -> shot list.) Mounted by routes/quickChat.js (never server.js).
//
//   CONTEXTS        imageedit | timeline | audio | sketcher | general - each with its own short system note (what that docker makes)
//   history(ctx)    [{role, text, t}] from <project>/chat/quick/<ctx>.json (the last 200 kept)
//   chat(ctx, text, {llm_file, onToken})  the LLM the prompt docker has (llm_file = its pick), the last 16 turns of THIS docker's talk,
//                   the reply streamed through onToken (lib/llmChat.js streaming) -> {ok, text, error}; both turns saved
//   clear(ctx)      a fresh conversation (the old one kept as <ctx>-<time>.json)
//   note(ctx, {text, gen: {type, style}})  3.277.0 (Tim: "add my chats/instructions after i press generate or enter to the chat"): a ✨ Generate
//                   instruction kept in the conversation as the user's turn (gen = what it made with); the LLM reads it as "[generated a <type>]: …"
"use strict";
const fs = require("fs");
const path = require("path");
const core = require("./core");

const CONTEXTS = {
  imageedit: { name: "🖼 Image editor", note: "The user is in the image editor. Generated pictures land in the open document as a new layer. When they want a picture, write ONE image prompt in a ```image fence (subject, setting, light, style, camera - a few rich sentences)." },
  timeline: { name: "🎞 Timeline", note: "The user is editing a video on the timeline. Generated videos land on a new layer at the playhead. When they want a shot, write ONE video prompt in a ```video fence (what happens, the camera's move, the light, the mood - present tense)." },
  audio: { name: "🎶 Audio", note: "The user is in the audio / music dockers. When they want music, write the lyrics with [verse] / [chorus] tags in a ```music fence and say the style in one line; for a sound effect, describe it in one ```sound fence." },
  sketcher: { name: "📏 Sketcher", note: "The user is modelling in the Sketcher (CAD). A generated picture becomes a reference canvas or, with 3D, a 3D scene (objects as models). When they want one, write ONE image prompt in a ```image fence: one clear object or scene, plain background, three-quarter view, even light." },
  general: { name: "💬 General", note: "Help with whatever the user is doing in bitGen Studio. When they want a picture or a video, write the prompt in an ```image or ```video fence." },
};
const RULES = "You are the quick prompt inside bitGen Studio - a small chat beside the user's work. Answer briefly and to the point (a few sentences), no long lists unless asked.";
const ctxOf = (c) => (CONTEXTS[c] ? c : "general");
const dirOf = () => path.join(core.pDir("chat"), "quick");
// 3.348.0: "char:<name>" = this window's talk with a character (the 🎭 dropdown) - its own file, char-<name>.json
const isChar = (c) => /^char:./.test(String(c || ""));
const charSlug = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "character";
// 3.527.0: a name with letters outside a-z ("Лили", "李娜") was "character" for all of them - one file, one talk shown under another's name; it has its own mark now
const charMark = (n) => (/[^\x00-\x7f]/.test(String(n || "")) ? "-" + require("crypto").createHash("md5").update(String(n).trim()).digest("hex").slice(0, 6) : "");
const keyOf = (c) => (isChar(c) ? "char-" + charSlug(String(c).slice(5)) + charMark(String(c).slice(5)) : ctxOf(c));
const fileOf = (ctx) => path.join(dirOf(), keyOf(ctx) + ".json");
function history(ctx) { try { let f = fileOf(ctx); if (isChar(ctx) && !fs.existsSync(f)) { const s = charSlug(String(ctx).slice(5)); if (s !== "character") f = path.join(dirOf(), `char-${s}.json`); }   // (the name's old file)
    const j = JSON.parse(fs.readFileSync(f, "utf8")); return Array.isArray(j) ? j : []; } catch (e) { return []; } }
function save(ctx, list) { fs.mkdirSync(dirOf(), { recursive: true }); fs.writeFileSync(fileOf(ctx), JSON.stringify(list.slice(-200), null, 1)); }
function clear(ctx) {
  const f = fileOf(ctx);
  if (fs.existsSync(f) && history(ctx).length) { const d = new Date(), p = (n) => String(n).padStart(2, "0"); fs.renameSync(f, path.join(dirOf(), `${keyOf(ctx)}-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`)); }
  return { ok: true, ctx: isChar(ctx) ? String(ctx) : ctxOf(ctx) };
}
let completeFn = null; function setComplete(f) { completeFn = f; }   // tests
async function chat(ctx, text, o) {
  const c = ctxOf(ctx), t = String(text || "").trim(), opt = o || {};
  if (!t) throw Object.assign(new Error("say something first"), { status: 400 });
  const past = history(c);
  const messages = [{ role: "system", content: RULES + "\n" + CONTEXTS[c].note + require("./helpRecall").noteFor(core.BASE, t) + require("./aboutYou").block() }]   // 3.348.0: 📖 the Help that fits
    .concat(past.slice(-16).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: (m.gen ? `[${{ image: "generated an image", edit: "edited the image editor's layer", refine: "refined the image editor's layer", background: "gave the image editor's layer a new background" }[m.gen.type] || "generated a " + (m.gen.type || "picture")} from this]: ` : "") + String(m.text || "") })))
    .concat([{ role: "user", content: t }]);
  past.push({ role: "user", text: t, t: Date.now() }); save(c, past);   // the user's words are kept even if the LLM fails
  let streamed = false;
  const onToken = (d) => { if (d && d.content) { streamed = true; if (opt.onToken) opt.onToken(d.content); } };
  const llm = completeFn || ((y) => require("./llmChat").complete(core, y));
  const r = await llm({ messages, llm_file: opt.llm_file || undefined, temperature: 0.6, onToken });
  if (!r || !r.ok) return { ok: false, error: (r && r.error) || "the LLM did not answer", streamed };
  const reply = require("./llmChat").stripThinking(String(r.text || ""));
  const now = history(c); now.push({ role: "assistant", text: reply, t: Date.now() }); save(c, now);
  return { ok: true, text: reply, streamed, note: r.note || "" };
}
function note(ctx, o) {
  const c = ctxOf(ctx), t = String((o && o.text) || "").trim().slice(0, 8000); if (!t) throw Object.assign(new Error("nothing to keep"), { status: 400 });
  const g = (o && o.gen) || {}, e = { role: "user", text: t, t: Date.now(), gen: { type: String(g.type || "image").slice(0, 12), style: String(g.style || "").slice(0, 120) } };
  const past = history(c); past.push(e); save(c, past); return { ok: true, entry: e };
}
/** 3.348.0 🎭 (Tim: "change quickpromt to llm chat, add a dropdown with our list of characters ... So we can use our specialist for specialty
 *  jobs"): talk to a CHARACTER from the 💬 LLM chat window - its own LLM, persona, memory and confirmed knowledge (lib/characterMind.js
 *  talk, which also reads the Help when asked about the app), the last turns of this window's talk with it riding along; both turns kept
 *  in char-<name>.json -> characterMind's answer ({ok, reply, llm} | {ok:false, need:"llm"}) */
let talkFn = null; function setTalk(f) { talkFn = f; }   // tests
async function talkWith(name, text, o) {
  const nm = String(name || "").trim(), t = String(text || "").trim(), key = "char:" + nm;
  if (!nm) throw Object.assign(new Error("pick a character"), { status: 400 });
  if (!t) throw Object.assign(new Error("say something first"), { status: 400 });
  const turns = history(key).slice(-12).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.text || "") }));
  const talk = talkFn || ((y) => require("./characterMind").talk(core, y));
  const r = await talk({ name: nm, text: t, turns, project: o && o.project, llm_file: (o && o.llm_file) || "", loc: (o && o.loc) || null, from: (o && o.from) || "", immersive: !!(o && o.immersive), open: (o && o.open) || null, onToken: o && typeof o.onToken === "function" ? o.onToken : undefined, onEvent: o && typeof o.onEvent === "function" ? o.onEvent : undefined });   // 3.447.0: 💬 streamed   // 3.421.0: 🎭   // 3.407.0: 🤝 from   // 3.395.0: 📍 the phone's position - never saved   // 3.352.0: the prompt docker's pick (for 🧭)
  if (!r || !r.ok) return r || { ok: false, error: "no answer" };
  // 3.527.0: read again - an answer takes a while, and a card decided (or a message from the phone) meanwhile was written over
  const past = history(key); past.push({ role: "user", text: t, t: Date.now() }, { role: "assistant", text: r.reply, t: Date.now(), who: r.name || nm });
  // …and what came with her answer is kept with it: the cards, where it came from, the route, the report - they are there after a reload and on the phone
  { const last = past[past.length - 1]; for (const [k, v] of [["cards", r.suggestions], ["changes", r.changes], ["mail", r.replies], ["sources", r.sources], ["opened", r.opened], ["maps", (r.maps || []).map(mapKept)]]) if (Array.isArray(v) && v.length) last[k] = v; if (r.report) last.report = r.report; }
  save(key, past);
  // 3.407.0: 🤝 / 🎨 kept with the reply (the window shows "↪ over to Kevin" / the design line after a reload)
  if (r.handoff || r.design) { const last = past[past.length - 1]; if (r.handoff) last.handoff = r.handoff; if (r.design) last.design = { brief: r.design.brief, edit: r.design.edit ? true : undefined }; save(key, past); }
  // 3.572.0: 🧰 what the Sketcher specialist builds (his steps are kept with the project - lib/robBuild.js)
  if (r.build) { const b = r.build; past[past.length - 1].build = { id: b.id, kind: b.kind, title: b.title, brief: b.brief, words: b.words, by: b.by, llm: b.llm, was: b.was, old: true }; save(key, past); }
  // 3.533.0: 🎬 the scriptwriter's script card
  if (r.script) { const s = r.script; past[past.length - 1].script = { name: s.name, title: s.title, idea: s.idea, cast: s.cast, look: s.look, scenes: s.scenes, film: s.film, song: s.song, by: s.by, llm: s.llm, strange: s.strange, old: s.fresh ? undefined : true }; save(key, past); }
  // 3.532.0: 🎵 the songwriter's song card
  if (r.song) { const s = r.song; past[past.length - 1].song = { name: s.name, title: s.title, style: s.style, length: s.length, lyrics: s.lyrics, by: s.by, old: s.fresh ? undefined : true }; save(key, past); }
  // 3.530.0: 💡 the creative director's direction card and his list of pieces
  if (r.direction || r.jobs) { const last = past[past.length - 1], d = r.direction; if (d) last.direction = d.now ? { name: d.now.name || "", at: d.now.at, lines: d.lines } : { off: true }; if (r.jobs) last.jobs = { speaks: r.jobs.speaks, list: r.jobs.list.map((b) => ({ brief: b, st: "" })) }; save(key, past); }
  return r;
}
/** 3.383.0 🗂 what Tim decided on an assistant's event card ("(Tim agreed: …)") - a turn of his in that character's talk here, so its
 *  next answer knows */
// 3.388.0: role "assistant" = the assistant's own words about it ("Done - "X" is in your calendar for tomorrow at 10:00 am.") - shown
// as her message and remembered as her turn (Tim: say it like a person, not "(Tim agreed: …)")
/** a route as it is kept: never where Tim was (his phone's position is for that question only) */
function mapKept(m) { const at = /[?&]origin=-?\d+\.\d+(?:%2C|,)-?\d+\.\d+/i.test(String((m && m.url) || "")); return at ? Object.assign({}, m, { url: m.url.replace(/origin=[^&]*&?/i, ""), poly: "" }) : m; }
/** 3.527.0: a card (its id) decided -> marked in this talk, wherever it was pressed; settled(name, id) = what was decided ("" = nothing yet) */
const cardsOf = (m) => [].concat(m.cards || [], m.changes || [], m.mail || []);
function settled(name, id) { for (const m of history("char:" + String(name || "").trim())) for (const c of cardsOf(m)) if (c.id === id) return c.done || ""; return ""; }
function settle(name, id, done) {
  const key = "char:" + String(name || "").trim(), past = history(key); let hit = false;
  for (const m of past) for (const c of cardsOf(m)) if (id && c.id === id && !c.done) { c.done = String(done || "✓").slice(0, 120); hit = true; }
  if (hit) save(key, past); return { ok: true, hit };
}
/** 3.527.0: what she wrote by herself (☀ her morning brief) into this talk too, with its cards - Tim reads it on the phone as well */
function keep(name, text, extra) {
  const nm = String(name || "").trim(), key = "char:" + nm, past = history(key), x = extra || {}, m = { role: "assistant", text: String(text || "").trim(), t: Date.now(), who: nm };
  if (!nm || !m.text) return { ok: false }; for (const k of ["cards", "changes", "mail"]) if (Array.isArray(x[k]) && x[k].length) m[k] = x[k]; if (x.brief) m.brief = true;
  past.push(m); save(key, past); return { ok: true };
}
/** 3.528.0: how the design he started went, kept under his words (after a reload it still said "the plan is in the prompt chat") */
function designed(name, brief, summary) {
  const key = "char:" + String(name || "").trim(), past = history(key), m = past.slice().reverse().find((x) => x.design && x.design.brief === String(brief || "") && !x.design.summary);
  if (m) { m.design.summary = String(summary || "").trim().slice(0, 600); save(key, past); } return { ok: true, hit: !!m };
}
/** 3.530.0: how one piece of the director's list went (static/director.js) */
function jobDone(name, brief, st, note) {
  const key = "char:" + String(name || "").trim(), past = history(key); let j = null;
  for (const m of past.slice().reverse()) { j = m.jobs && (m.jobs.list || []).find((x) => x.brief === String(brief || "")); if (j) break; }
  if (j) { j.st = ["now", "made", "failed", "stopped"].includes(st) ? st : ""; j.note = String(note || "").slice(0, 200) || undefined; save(key, past); } return { ok: true, hit: !!j };
}
function decide(name, text, role) {
  const nm = String(name || "").trim(), t = String(text || "").trim().slice(0, 600);
  if (!nm || !t) throw Object.assign(new Error("a character and a decision"), { status: 400 });
  const key = "char:" + nm, past = history(key);
  past.push(role === "assistant" ? { role: "assistant", text: t, t: Date.now(), who: nm } : { role: "user", text: t, t: Date.now() }); save(key, past);
  return { ok: true };
}
module.exports = { jobDone, designed, keep, settle, settled, CONTEXTS, history, chat, clear, note, setComplete, talkWith, setTalk, keyOf, decide };
