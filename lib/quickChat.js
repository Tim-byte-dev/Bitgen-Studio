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
const keyOf = (c) => (isChar(c) ? "char-" + charSlug(String(c).slice(5)) : ctxOf(c));
const fileOf = (ctx) => path.join(dirOf(), keyOf(ctx) + ".json");
function history(ctx) { try { const j = JSON.parse(fs.readFileSync(fileOf(ctx), "utf8")); return Array.isArray(j) ? j : []; } catch (e) { return []; } }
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
  const messages = [{ role: "system", content: RULES + "\n" + CONTEXTS[c].note + require("./helpRecall").noteFor(core.BASE, t) }]   // 3.348.0: 📖 the Help that fits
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
  const past = history(key), turns = past.slice(-12).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.text || "") }));
  const talk = talkFn || ((y) => require("./characterMind").talk(core, y));
  const r = await talk({ name: nm, text: t, turns, project: o && o.project, llm_file: (o && o.llm_file) || "", loc: (o && o.loc) || null, from: (o && o.from) || "", immersive: !!(o && o.immersive), onToken: o && typeof o.onToken === "function" ? o.onToken : undefined, onEvent: o && typeof o.onEvent === "function" ? o.onEvent : undefined });   // 3.447.0: 💬 streamed   // 3.421.0: 🎭   // 3.407.0: 🤝 from   // 3.395.0: 📍 the phone's position - never saved   // 3.352.0: the prompt docker's pick (for 🧭)
  if (!r || !r.ok) return r || { ok: false, error: "no answer" };
  past.push({ role: "user", text: t, t: Date.now() }, { role: "assistant", text: r.reply, t: Date.now(), who: r.name || nm }); save(key, past);
  // 3.407.0: 🤝 / 🎨 kept with the reply (the window shows "↪ over to Kevin" / the design line after a reload)
  if (r.handoff || r.design) { const last = past[past.length - 1]; if (r.handoff) last.handoff = r.handoff; if (r.design) last.design = { brief: r.design.brief }; save(key, past); }
  return r;
}
/** 3.383.0 🗂 what Tim decided on an assistant's event card ("(Tim agreed: …)") - a turn of his in that character's talk here, so its
 *  next answer knows */
// 3.388.0: role "assistant" = the assistant's own words about it ("Done - "X" is in your calendar for tomorrow at 10:00 am.") - shown
// as her message and remembered as her turn (Tim: say it like a person, not "(Tim agreed: …)")
function decide(name, text, role) {
  const nm = String(name || "").trim(), t = String(text || "").trim().slice(0, 600);
  if (!nm || !t) throw Object.assign(new Error("a character and a decision"), { status: 400 });
  const key = "char:" + nm, past = history(key);
  past.push(role === "assistant" ? { role: "assistant", text: t, t: Date.now(), who: nm } : { role: "user", text: t, t: Date.now() }); save(key, past);
  return { ok: true };
}
module.exports = { CONTEXTS, history, chat, clear, note, setComplete, talkWith, setTalk, keyOf, decide };
