// bitGen Studio — routes/envLibrary.js (3.462.0): 🌍 ENVIRONMENTS (lib/envLibrary.js). Mounted from routes/index.js (never server.js).
//   GET  /api/env                                  -> {ok, entries}
//   POST /api/env {id?, kind, name, notes, here}   -> {ok, entry, entries}       new (no id) or changed
//   POST /api/env/do {do: remove, id} | {do: unpicture, id, pid} | {do: look, id, pid}   -> {ok, entries}
//   POST /api/env/picture  multipart: file, id      -> {ok, entry, entries}
//   GET  /api/env/file?id=&pid=                    the picture
"use strict";
function mount(app) {
  const fs = require("fs"), express = require("express");
  const upload = require("../lib/tempUpload").tempUpload({ fileSize: 40 * 1024 * 1024 });
  const E = () => require("../lib/envLibrary");
  const fail = (res, e) => res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) });
  const all = (extra) => Object.assign({ ok: true, entries: E().list() }, extra || {});
  app.get("/api/env", (_req, res) => { try { res.json(all()); } catch (e) { fail(res, e); } });
  app.post("/api/env", express.json({ limit: "1mb" }), (req, res) => { try { const entry = E().save(req.body || {}); res.json(all({ entry })); } catch (e) { fail(res, e); } });
  app.post("/api/env/do", express.json(), async (req, res) => {
    const b = req.body || {};
    try {
      if (b.do === "remove") E().remove(b.id);
      else if (b.do === "unpicture") E().removePicture(b.id, b.pid);
      else if (b.do === "look") await E().look(require("../lib/core"), b.id, b.pid);
      else throw Object.assign(new Error("do: remove | unpicture | look"), { status: 400 });
      res.json(all());
    } catch (e) { fail(res, e); }
  });
  app.post("/api/env/picture", upload.single("file"), (req, res) => {
    const f = req.file;
    try { const entry = E().addPicture((req.body || {}).id, f && f.path, f && f.originalname); res.json(all({ entry })); }
    catch (e) { fail(res, e); } finally { if (f) fs.unlink(f.path, () => {}); }
  });
  app.get("/api/env/file", (req, res) => {
    try { const f = E().filePath(req.query.id, req.query.pid); if (!f || !fs.existsSync(f)) return res.status(404).json({ error: "no such picture" }); res.sendFile(f); }
    catch (e) { fail(res, e); }
  });
}
module.exports = { mount };
