/* bitGen Studio — routes/documents.js (3.455.0): 📄 the Gallery's Documents tab (lib/documentsList.js). Mounted from routes/index.js.
 *   GET    /api/documents[?all=1]          {files: [{name, folder, kind, ext, size, mtime, url, hidden?}]} (all = the hidden ones too - Assets ▸ 📄 Docs)
 *   GET    /api/documents/file?folder=&name=   the file (a PDF inline for the viewer; ?download=1 = as an attachment)
 *   3.458.0:
 *   POST   /api/documents/hide {folder, name}    the Gallery's ✕ - out of the Gallery, the file stays (Assets ▸ 📄 Docs)
 *   POST   /api/documents/show {folder, name}    back into the Gallery
 *   DELETE /api/documents/file?folder=&name=     Assets ▸ 📄 Docs 🗑 - into the project's recycle bin
 *   POST   /api/documents/file?folder=&name=[&copy=1]   the PDF viewer's edits (the PDF's bytes) -> {name, size, old_in_bin} */
"use strict";
const express = require("express");
function mount(app) {
  const D = () => require("../lib/documentsList");
  const fail = (res, e) => res.status(e.status || 500).json({ error: e.message });
  app.get("/api/documents", (req, res) => { try { res.json({ files: D().list({ all: req.query.all === "1" }) }); } catch (e) { fail(res, e); } });
  app.get("/api/documents/file", (req, res) => {
    try { const p = D().file(req.query.folder, req.query.name); res.set("Cache-Control", "no-store"); if (req.query.download === "1") return res.download(p); res.sendFile(p); }
    catch (e) { fail(res, e); }
  });
  app.post("/api/documents/hide", express.json({ limit: "8kb" }), (req, res) => { try { const b = req.body || {}; res.json(D().hide(String(b.folder || ""), String(b.name || ""))); } catch (e) { fail(res, e); } });
  app.post("/api/documents/show", express.json({ limit: "8kb" }), (req, res) => { try { const b = req.body || {}; res.json(D().show(String(b.folder || ""), String(b.name || ""))); } catch (e) { fail(res, e); } });
  app.delete("/api/documents/file", (req, res) => { try { res.json(D().remove(String(req.query.folder || ""), String(req.query.name || ""))); } catch (e) { fail(res, e); } });
  app.post("/api/documents/file", express.raw({ type: () => true, limit: "300mb" }), (req, res) => {
    try { res.json(D().save(String(req.query.folder || "pdf"), String(req.query.name || ""), req.body, { copy: req.query.copy === "1" })); } catch (e) { fail(res, e); }
  });
}
module.exports = { mount };
