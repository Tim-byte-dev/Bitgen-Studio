// routes/characterRoom.js — 3.341.0: 👥 a room - characters talking with each other (and Tim), each on its own LLM
// (lib/characterRoom.js; claude/PROPOSAL-LIVING-CHARACTERS.md stage 4). Mounted from routes/index.js. Tim: "assign an llm to them so they
// can become real and learn and interact with each other and me according to the thesis".
//   POST /api/rooms/turn   {topic, seats:[names], lines:[{who, text}], say?:[Tim's new lines], speaker?, project?}
//                          -> {ok, name, reply, llm} | {ok:false, need:"llm", name, error}  (every seated character remembers the turn)
//   GET  /api/rooms/check?seats=A,B  -> {ok, seats:[{name, llm_file, ok, found}], missing}
"use strict";
function mount(app) {
  const R = () => require("../lib/characterRoom");
  const core = () => require("../lib/core");
  const send = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  app.post("/api/rooms/turn", async (req, res) => {
    const b = req.body || {};
    try {
      res.json(await R().turn(core(), { topic: String(b.topic || ""), seats: Array.isArray(b.seats) ? b.seats.map(String) : [], lines: Array.isArray(b.lines) ? b.lines : [],
        say: Array.isArray(b.say) ? b.say : [], speaker: b.speaker ? String(b.speaker) : "", project: b.project || undefined }));
    } catch (e) { send(res, e); }
  });
  app.get("/api/rooms/check", (req, res) => {
    try { res.json(R().check(String(req.query.seats || "").split(",").map((s) => s.trim()).filter(Boolean), req.query.project || undefined)); } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
