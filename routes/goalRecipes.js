// routes/goalRecipes.js — 3.442.0: 📒 recipes - a 🎯 goal that worked, kept on Tim's OK (lib/goalRecipes.js). Mounted from routes/index.js.
//   POST /api/agent/goal/:id/recipe  {name?}  -> {name, description}   the finished goal kept as a recipe (a skill of Tim's - Settings ▸ Skills)
//   GET  /api/agent/recipes                    -> {recipes: [{name, description, goal, char}]}
//   GET  /api/agent/recipes/find?goal=         -> {recipe: {name, score, shared} | null}   the one a new goal would start from
"use strict";
function mount(app) {
  const R = () => require("../lib/goalRecipes"), G = () => require("../lib/goalAgent");
  const wrap = (fn) => async (req, res) => { try { res.json(await fn(req)); } catch (e) { res.status(e.status || 500).json({ ok: false, error: e.message || String(e) }); } };
  app.post("/api/agent/goal/:id/recipe", wrap((req) => { const k = R().keep(G().view(req.params.id), { name: (req.body || {}).name }); G().markKept(req.params.id, k.name); return Object.assign({ ok: true }, k); }));
  app.get("/api/agent/recipes", wrap(() => ({ recipes: R().all().map((r) => ({ name: r.name, description: r.description, goal: r.goal, char: r.char })) })));
  app.get("/api/agent/recipes/find", wrap((req) => { const r = R().find(String(req.query.goal || ""), { char: String(req.query.char || "") }); return { recipe: r && { name: r.name, score: r.score, shared: r.shared } }; }));
}
module.exports = { mount };
