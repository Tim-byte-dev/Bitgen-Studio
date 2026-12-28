// routes/likeness.js — 3.564.0: 🪞 LIKENESS (lib/likeness.js): the interview with a real person who agreed, the questions held back, the test, the second round.
// Mounted from routes/index.js.
//   GET  /api/likeness?name=              -> where the experiment stands (never the held-back answers; which ones were missed only after the second round)
//   POST /api/likeness/start    {name, person, me, yes, card, short}
//   POST /api/likeness/answer   {name, id, a | skip, secs, llm}      the next question comes back; `care` = the interview stops for the person's sake
//   POST /api/likeness/close    {name, on}                           the interview over / on again
//   POST /api/likeness/notes    {name, llm}                          its LLM writes short lines from the interview, to look over
//   POST /api/likeness/fill     {name, lines, leave}                 what the person ticked goes into the character's files
//   GET  /api/likeness/held?name=         POST /api/likeness/reply   {name, id, a | skip | back}      the 60 questions, one at a time
//   POST /api/likeness/test     {name, llm}      POST /api/likeness/stop {name}
//   GET  /api/likeness/report?name=       -> text/markdown           POST /api/likeness/withdraw {name}     everything out again
"use strict";
function mount(app) {
  const L = () => require("../lib/likeness"), core = () => require("../lib/core");
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req.method === "GET" ? req.query || {} : req.body || {})); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/likeness", wrap((b) => L().state(b.name)));
  app.post("/api/likeness/start", wrap((b) => L().start(b.name, b)));
  app.post("/api/likeness/answer", wrap((b) => L().answer(core(), b.name, { id: b.id, a: b.a, skip: !!b.skip, secs: b.secs, llm: b.llm })));
  app.post("/api/likeness/close", wrap((b) => L().close(b.name, b.on !== false)));
  app.post("/api/likeness/notes", wrap((b) => L().notesFrom(core(), b.name, { llm: b.llm })));
  app.post("/api/likeness/fill", wrap((b) => L().fill(b.name, { lines: b.lines, leave: b.leave })));
  app.get("/api/likeness/held", wrap((b) => L().held(b.name)));
  app.post("/api/likeness/reply", wrap((b) => L().reply(b.name, { id: b.id, a: b.a, skip: !!b.skip, back: !!b.back })));
  app.post("/api/likeness/test", wrap((b) => L().test(core(), b.name, { llm: b.llm })));
  app.post("/api/likeness/stop", wrap((b) => L().stop(b.name)));
  app.get("/api/likeness/report", (req, res) => { try { res.type("text/markdown; charset=utf-8").send(L().report(req.query.name)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); } });
  app.post("/api/likeness/withdraw", wrap((b) => L().withdraw(b.name)));
}
module.exports = { mount };
