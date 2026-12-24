// routes/agent.js — 2.887.0: 🧰 files and commands for the LLM (lib/agentTools.js; the tool loop is lib/llmAgent.js).
//   GET  /api/agent/settings                 {folder, timeout, exists, problem}
//   POST /api/agent/settings {folder?, timeout?}   the folder the LLM may work in (checked - never a drive, home or bitGen's own)
//   GET  /api/agent/asks                     the changes / commands waiting for the user's yes or no (the page polls this
//                                            while a chat turn runs - ext/promptdock/ptagent.js)
//   POST /api/agent/answer {id, ok, all?}    yes / no (all = yes to every change for the rest of this answer; never commands)
//   GET  /api/agent/log                      the last 200 changes and commands (newest first)
//   POST /api/agent/restore {backup}         ↶ put a changed file back from its backup
//   2.888.0: POST /api/agent/answer also takes {result, state, why} (an 🎛 app action done by the page);
//            GET /api/skills, GET /api/skills/:name, POST /api/skills {name, description, body, was?}, POST /api/skills/import
//            {text}, DELETE /api/skills/:name (yours only)
//   3.335.0 🎯 GOAL MODE (lib/goalAgent.js): POST /api/agent/goal {goal, llm_file?, files?, ue?, web?, app_state?} -> {id} (runs in the
//            background); GET /api/agent/goal/:id -> the plan + each step's status, what it saw and its tools; GET /api/agent/goals;
//            POST /api/agent/goal/:id/stop; POST /api/agent/goal/:id/note {text} (given to the next step)
//   3.343.0 🏛 THE COUNCIL: POST /api/agent/goal {…, council: {planner, critic, rounds}} - two characters plan it (lib/goalCouncil.js)
"use strict";
function mount(app) {
  const A = () => require("../lib/agentTools");
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/agent/settings", wrap(() => A().view()));
  app.post("/api/agent/settings", wrap((req) => A().save(req.body || {})));
  app.get("/api/agent/asks", (_req, res) => res.json({ asks: A().asks() }));
  app.post("/api/agent/alive", wrap((req) => ({ ok: A().alive((req.body || {}).id) })));   // 3.491.0: an app action still being done - its wait starts again
  // 3.529.0: whole - it was cut at 2000 characters, and an answer of the image editor that was longer (a proof, a card with two sides, 🖼 state) was broken
  // JSON: its problems were not seen (what the MODEL is shown is cut in lib/llmAgent.js / editorAgentTools.js resultText)
  app.post("/api/agent/answer", wrap((req) => { const b = req.body || {}; return { ok: A().answer(b.id, b.ok === true, b.all === true, { result: b.result == null ? undefined : String(b.result).slice(0, 600000), state: b.state && typeof b.state === "object" ? b.state : undefined, why: b.why }) }; }));
  // 2.888.0: 🎛 skills (lib/skills.js) - the built-in ones and yours (Settings ▸ General ▸ 🎛 Skills)
  const SK = () => require("../lib/skills");
  app.get("/api/skills", wrap(() => ({ skills: SK().list() })));
  app.get("/api/skills/:name", wrap((req) => SK().get(req.params.name)));
  app.post("/api/skills", wrap((req) => SK().save(req.body || {})));
  app.post("/api/skills/import", wrap((req) => { const b = req.body || {}; const p = SK().parse(b.text); return SK().save({ name: p.name || b.name, description: p.description, body: p.body }); }));
  app.delete("/api/skills/:name", wrap((req) => SK().remove(req.params.name)));
  app.get("/api/agent/log", wrap(() => ({ entries: A().readLog() })));
  app.post("/api/agent/restore", wrap((req) => A().restore("", (req.body || {}).backup)));
  // 3.335.0: 🎯 goals - planned, done step by step, checked, recorded (lib/goalAgent.js)
  const G = () => require("../lib/goalAgent");
  const core = () => require("../lib/core");
  app.post("/api/agent/goal", wrap((req) => {
    const b = req.body || {};
    let files = b.files === true;
    if (files) { const s = A().settings(); if (!s.folder || !s.exists || A().folderProblem(s.folder)) files = false; }   // 🧰 only with a good folder
    return G().start(core(), { goal: String(b.goal || ""), llm_file: String(b.llm_file || ""), files, ue: b.ue === true, web: b.web === true,
      app_state: b.app_state && typeof b.app_state === "object" ? b.app_state : null,
      who: String(b.who || "").slice(0, 80), char: String(b.char || b.who || "").slice(0, 120), self: b.self === true ? true : b.self === false ? false : undefined,   // 3.441.0: 🔍 a character's goal is looked over by him
      edit: b.edit && typeof b.edit === "object" ? { id: String(b.edit.id || "").slice(0, 60), bgi: String(b.edit.bgi || "").slice(0, 120), title: String(b.edit.title || "").slice(0, 120), changes: String(b.edit.changes || "").slice(0, 3000), print: b.edit.print === true,
        // 3.539.0: the document that is open / the slides (lib/openDoc.js)
        app: b.edit.app === "slides" ? "slides" : "", mode: ["open", "new", "into", "edit"].includes(b.edit.mode) ? b.edit.mode : "", doc: String(b.edit.doc || "").slice(0, 40), idea: String(b.edit.idea || "").slice(0, 900),
        size: b.edit.size && typeof b.edit.size === "object" ? { w: Math.round(+b.edit.size.w || 0), h: Math.round(+b.edit.size.h || 0), wmm: +b.edit.size.wmm || 0, hmm: +b.edit.size.hmm || 0, dpi: Math.round(+b.edit.size.dpi || 0) } : null } : null,   // 3.529.0: ✏ a piece made before, changed
      council: b.council && b.council.planner && b.council.critic ? { planner: String(b.council.planner), critic: String(b.council.critic), rounds: +b.council.rounds || 2 } : null });   // 3.343.0: 🏛
  }));
  app.get("/api/agent/goals", wrap(() => ({ goals: G().list() })));
  app.get("/api/agent/goal/:id", wrap((req) => G().view(req.params.id)));
  app.post("/api/agent/goal/:id/stop", wrap((req) => ({ ok: G().stop(req.params.id) })));
  app.post("/api/agent/goal/:id/note", wrap((req) => ({ ok: G().note(req.params.id, (req.body || {}).text) })));
}
module.exports = { mount };
