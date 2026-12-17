// routes/gradedJobs.js — 3.443.0: 🏅 graded jobs (lib/gradedJobs.js) - a standing set of jobs a specialist redoes, a scorecard per release.
// Mounted from routes/index.js.
//   GET  /api/graded/jobs                      -> {jobs: [{id, title, who, needs, goal, checks}]}
//   POST /api/graded/run   {ids?, char?, recipes?}  -> {id}   one job after another in the background (409 while a run is going)
//   GET  /api/graded/run                       -> the run now / the last one {id, jobs: [{status, points, max, checks}], ended, percent, delta, file} | {run: null}
//   POST /api/graded/run/stop                  -> {ok}   the job running is stopped, the rest skipped
//   GET  /api/graded/scorecards                -> {scorecards: [{file, version, at, percent, points, max, char, llm, delta}]}  newest first
//   GET  /api/graded/scorecards/:file          -> the scorecard (json)        ?md=1 -> its text (markdown)
"use strict";
function mount(app) {
  const G = () => require("../lib/gradedJobs");
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.get("/api/graded/jobs", wrap(() => ({ jobs: G().list() })));
  app.post("/api/graded/run", wrap((req) => { const b = req.body || {}; return Object.assign({ ok: true }, G().run(require("../lib/core"), { ids: Array.isArray(b.ids) ? b.ids.map(String) : [], char: String(b.char || ""), recipes: b.recipes === true })); }));
  app.get("/api/graded/run", wrap(() => G().view() || { run: null }));
  app.post("/api/graded/run/stop", wrap(() => ({ ok: G().stop() })));
  app.get("/api/graded/scorecards", wrap(() => ({ scorecards: G().scorecards() })));
  app.get("/api/graded/scorecards/:file", (req, res) => {
    try { const s = G().readCard(req.params.file); if (req.query.md) res.type("text/markdown; charset=utf-8").send(G().md(s)); else res.json(s); }
    catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message }); }
  });
}
module.exports = { mount };
