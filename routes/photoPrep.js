// routes/photoPrep.js — 3.420.0: 🖼 photos for a website, prepared by the designer (lib/photoPrep.js, static/photoprep.js). Mounted from
// routes/index.js (never server.js).
//   GET  /api/photoprep/status             {installed (the AI matte - lib/matte.js), installing {state, error, log}}  (H3NeedInstall "matte")
//   POST /api/photoprep/install            the AI matte's venv + model, in the background (lib/matte.js install)
//   POST /api/photoprep/save?batch=&name=  body: the prepared picture (PNG / JPEG / WebP) -> {ok, batch, name, url}
//   GET  /api/photoprep/list/:batch        {files [{name, url, bytes}], folder}
//   GET  /api/photoprep/file/:batch/:name  the picture
//   GET  /api/photoprep/zip/:batch         ⬇ every size in one .zip (thumbnails/ + product/)
"use strict";
function mount(app) {
  const express = require("express");
  const P = () => require("../lib/photoPrep"), Mt = () => require("../lib/matte");
  const fail = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  const st = () => { const s = Mt().status(); return { installed: !!s.ai, installing: s.installing, models: s.models }; };
  app.get("/api/photoprep/status", (_q, res) => { try { res.json(st()); } catch (e) { fail(res, e); } });
  app.post("/api/photoprep/install", express.json(), (_q, res) => { try { Mt().install({}); res.json(st()); } catch (e) { fail(res, e); } });
  app.post("/api/photoprep/save", express.raw({ type: () => true, limit: 60 * 1024 * 1024 }), (req, res) => {
    try { res.json(P().save(String(req.query.batch || ""), String(req.query.name || ""), req.body)); } catch (e) { fail(res, e); }
  });
  app.get("/api/photoprep/list/:batch", (req, res) => { try { res.json(P().list(req.params.batch)); } catch (e) { fail(res, e); } });
  app.get("/api/photoprep/file/:batch/:name", (req, res) => {
    try { const f = P().filePath(req.params.batch, req.params.name); if (!require("fs").existsSync(f)) return res.status(404).json({ error: "not found" }); res.set("Cache-Control", "no-store").sendFile(f); } catch (e) { fail(res, e); }
  });
  app.get("/api/photoprep/zip/:batch", async (req, res) => {
    try { const buf = await P().zipOf(req.params.batch); res.set("Content-Type", "application/zip").set("Content-Disposition", `attachment; filename="website-photos-${req.params.batch}.zip"`).send(buf); } catch (e) { fail(res, e); }
  });
}
module.exports = { mount };
