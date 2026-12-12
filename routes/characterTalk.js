// routes/characterTalk.js — 3.338.0: 🗣 talk to a character with its own LLM and its own memory (lib/characterMind.js). Mounted from
// routes/index.js. Tim: "assign an llm to them so they can become real and learn and interact with each other and me".
//   POST /api/characters/talk   {name, text, turns?, project?} -> {ok, name, reply, llm, recalled, knowledge}
//                               | {ok:false, need:"llm", error} when the character has no LLM of its own yet
//   POST /api/characters/llm    {name, llm_file} -> {ok, character} (its own model; "" = none)
//   GET  /api/characters/mind?name=  -> {name, id, llm_file, files, days, last, knowledge, voice}
// 3.340.0 🌱 learning (lib/characterLearn.js) - nothing is believed until Tim says ✓:
//   POST /api/characters/learn            {name, turns? | lines? + room? (3.341.0: a room's lines, the seated names)} -> {ok, items (new proposals), skipped, pending} | {ok:false, need:"llm"}
//   GET  /api/characters/learning?name=   -> {ok, name, items (pending)}; no name -> {ok, counts: {name: n}} (the cards' 🌱 badges)
//   POST /api/characters/learning/decide  {name, id, ok, text?} -> {ok, item, wrote}
"use strict";
function mount(app) {
  const M = () => require("../lib/characterMind");
  const core = () => require("../lib/core");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  app.post("/api/characters/talk", async (req, res) => {
    const b = req.body || {};
    try { res.json(await M().talk(core(), { name: String(b.name || ""), text: String(b.text || ""), turns: Array.isArray(b.turns) ? b.turns : [], project: b.project || undefined })); }
    catch (e) { send(res, e); }
  });
  app.post("/api/characters/llm", (req, res) => {
    const b = req.body || {};
    try { res.json({ ok: true, character: M().setLlm(String(b.name || ""), String(b.llm_file || ""), b.project || undefined) }); } catch (e) { send(res, e); }
  });
  const L = () => require("../lib/characterLearn");
  app.post("/api/characters/learn", async (req, res) => {
    const b = req.body || {};
    try { res.json(await L().learn(core(), { name: String(b.name || ""), turns: Array.isArray(b.turns) ? b.turns : [], lines: Array.isArray(b.lines) ? b.lines : undefined, room: Array.isArray(b.room) ? b.room : undefined, project: b.project || undefined })); } catch (e) { send(res, e); }
  });
  app.get("/api/characters/learning", (req, res) => {
    try { res.json(req.query.name ? Object.assign({ ok: true }, L().pending(String(req.query.name), req.query.project || undefined)) : { ok: true, counts: L().pendingAll(req.query.project || undefined) }); } catch (e) { send(res, e); }
  });
  app.post("/api/characters/learning/decide", (req, res) => {
    const b = req.body || {};
    try { res.json(L().decide(String(b.name || ""), String(b.id || ""), !!b.ok, b.text == null ? null : String(b.text), b.project || undefined)); } catch (e) { send(res, e); }
  });
  app.get("/api/characters/mind", (req, res) => {
    try { res.json(Object.assign({ ok: true }, M().mindOf(String(req.query.name || ""), req.query.project || undefined))); } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
