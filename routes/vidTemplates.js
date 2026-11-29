// bitGen Studio — routes/vidTemplates.js (3.36.0): 🎞 whole-video templates (lib/vidTemplates.js). Mounted by routes/index.js.
//   GET    /api/vidtpl          {ok, templates: [{id, name, description, builtin, tempo, feel, slots, beats, fields}]}
//   GET    /api/vidtpl/:id      {ok, template}
//   POST   /api/vidtpl {template}  -> {ok, id}     (💾 Save as template - static/vidtemplates.js capture)
//   DELETE /api/vidtpl/:id      {ok}               (a saved one only)
"use strict";
const T = require("../lib/vidTemplates");
const fail = (res, e) => res.status((e && e.status) || 500).json({ ok: false, error: String((e && e.message) || e) });
function mount(app) {
  const J = require("express").json({ limit: "1mb" });
  app.get("/api/vidtpl", (_req, res) => { try { res.json({ ok: true, templates: T.list() }); } catch (e) { fail(res, e); } });
  app.get("/api/vidtpl/:id", (req, res) => { try { res.json({ ok: true, template: T.get(req.params.id) }); } catch (e) { fail(res, e); } });
  app.post("/api/vidtpl", J, (req, res) => { try { res.json(T.save((req.body || {}).template || req.body)); } catch (e) { fail(res, e); } });
  app.delete("/api/vidtpl/:id", (req, res) => { try { res.json(T.remove(req.params.id)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
