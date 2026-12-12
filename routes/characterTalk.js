// routes/characterTalk.js — 3.338.0: 🗣 talk to a character with its own LLM and its own memory (lib/characterMind.js). Mounted from
// routes/index.js. Tim: "assign an llm to them so they can become real and learn and interact with each other and me".
//   POST /api/characters/talk   {name, text, turns?, project?} -> {ok, name, reply, llm, recalled, knowledge}
//                               | {ok:false, need:"llm", error} when the character has no LLM of its own yet
//   POST /api/characters/llm    {name, llm_file} -> {ok, character} (its own model; "" = none)
//   GET  /api/characters/mind?name=  -> {name, id, llm_file, files, days, last, knowledge, voice}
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
  app.get("/api/characters/mind", (req, res) => {
    try { res.json(Object.assign({ ok: true }, M().mindOf(String(req.query.name || ""), req.query.project || undefined))); } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
