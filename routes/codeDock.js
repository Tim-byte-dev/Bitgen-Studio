// routes/codeDock.js — 3.154.0: the 💻 Code docker (ext/codedock) on the server.
//   POST /api/codedock/save        {files: [{name, text}], sub?}  the files written into the 🧰 folder (Settings ▸ General ▸ 🧰 -
//                                  the same folder the chat's LLM works in), in sub/ if given; a changed file is backed up first
//                                  (lib/agentTools planWrite / applyWrite). The click on 💾 Save is the yes.  -> {ok, folder, saved}
//   POST /api/codedock/ue-python   {code}  ▶ Run in Unreal: the code run in the open editor (lib/ueAgentTools.runPython -> the bitGen
//                                  Bridge's exec_python, 1.6.0+). The click is the yes.  -> {ok, output, result}
//   GET    /api/codedock/answers          3.499.0: this project's code answers (.bgc files - lib/codeAnswers.js, code only) -> {answers}
//   POST   /api/codedock/answers          {at, title, files}  one kept as a .bgc -> {name}
//   POST   /api/codedock/answers/migrate  {answers}  the browser's old list, once (its code only) -> {written}
//   DELETE /api/codedock/answers/:name    🗑 one answer's .bgc
"use strict";
const path = require("path");
function mount(app) {
  const A = () => require("../lib/agentTools"), U = () => require("../lib/ueAgentTools");
  const wrap = (fn) => async (req, res) => { try { res.json(Object.assign({ ok: true }, await fn(req.body || {}))); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.post("/api/codedock/save", wrap((b) => save(b)));
  app.post("/api/codedock/ue-python", wrap(async (b) => U().runPython(String(b.code || ""))));
  const CA = () => require("../lib/codeAnswers");
  app.get("/api/codedock/answers", async (req, res) => { try { res.json({ ok: true, answers: CA().list() }); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); } });
  app.post("/api/codedock/answers/migrate", wrap((b) => CA().migrate(b.answers)));
  app.post("/api/codedock/answers", wrap((b) => CA().write(b)));
  app.delete("/api/codedock/answers/:name", async (req, res) => { try { res.json(CA().remove(req.params.name)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); } });
  function save(b) {
    const s = A().settings();
    if (!s.folder || !s.exists) { const e = new Error("no folder picked - right-click 🧰 in the Prompt docker (or Settings ▸ General ▸ 🧰) to pick where code is saved"); e.status = 400; throw e; }
    const prob = A().folderProblem(s.folder); if (prob) { const e = new Error(prob); e.status = 400; throw e; }
    const files = Array.isArray(b.files) ? b.files.slice(0, 40) : []; if (!files.length) { const e = new Error("nothing to save"); e.status = 400; throw e; }
    const sub = String(b.sub || "").replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").replace(/[^A-Za-z0-9_\-./ ]/g, "_");
    if (sub.split("/").includes("..")) { const e = new Error("the folder name cannot go up (..)"); e.status = 400; throw e; }
    const backups = path.join(A().agentDir(), "backups"), saved = [];
    for (const f of files) {
      const name = String(f.name || "").replace(/\\/g, "/").replace(/^\/+/, ""); if (!name || name.split("/").includes("..")) continue;
      const plan = A().planWrite(s.folder, sub ? sub + "/" + name : name, String(f.text == null ? "" : f.text));
      const done = A().applyWrite(plan, backups); saved.push({ path: done.path || plan.rel, isNew: plan.isNew, backup: !!done.backup });
      A().log({ kind: "codedock-save", path: plan.rel, folder: s.folder, approved: true, isNew: plan.isNew });
    }
    return { folder: s.folder, saved };
  }
}
module.exports = { mount };
