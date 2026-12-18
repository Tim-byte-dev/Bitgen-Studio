/* bitGen Studio — routes/documents.js (3.455.0): 📄 the Gallery's Documents tab (lib/documentsList.js). Mounted from routes/index.js.
 *   GET /api/documents              {files: [{name, folder, kind, ext, size, mtime, url}]}
 *   GET /api/documents/file?folder=&name=   the file (a PDF inline for the viewer; ?download=1 = as an attachment) */
"use strict";
function mount(app) {
  const D = () => require("../lib/documentsList");
  app.get("/api/documents", (_req, res) => { try { res.json({ files: D().list() }); } catch (e) { res.status(500).json({ error: e.message }); } });
  app.get("/api/documents/file", (req, res) => {
    try { const p = D().file(req.query.folder, req.query.name); if (req.query.download === "1") return res.download(p); res.sendFile(p); }
    catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  });
}
module.exports = { mount };
