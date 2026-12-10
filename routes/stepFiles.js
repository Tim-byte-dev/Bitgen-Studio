// bitGen Studio — routes/stepFiles.js (3.307.0): ⤒ the 📏 Sketcher's STEP files (lib/stepFiles.js) - FUSION-GAP item 6.
//   POST /api/step/file?name=<file.step>   raw bytes (application/octet-stream - the app's JSON parser caps at 100 kB)
//                                          -> {ok, name, bytes, same} kept in the project's models3d/
//   GET  /api/step/files                   -> {files: [{name, size}]}
//   GET  /api/step/file/<name>             the file's text (the page's OpenCascade reads it)
"use strict";
const S = () => require("../lib/stepFiles");
const fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });

function mount(app) {
  app.post("/api/step/file", require("express").raw({ type: () => true, limit: 200 * 1024 * 1024 }), (req, res) => {
    try { res.json(Object.assign({ ok: true }, S().save(req.query.name, req.body))); } catch (e) { fail(res, e); }
  });
  app.get("/api/step/files", (_req, res) => { try { res.json({ files: S().list() }); } catch (e) { fail(res, e); } });
  app.get("/api/step/file/:name", (req, res) => {
    try {
      const p = S().pathOf(req.params.name);
      if (!p) return res.status(404).json({ error: "no such STEP file in this project's 3D models" });
      res.type("text/plain").sendFile(p);
    } catch (e) { fail(res, e); }
  });
}

module.exports = { mount };
