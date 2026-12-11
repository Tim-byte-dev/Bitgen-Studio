// routes/charImport.js — 3.336.0: ⤓ import a character zip from the original bitGen (lib/charImport.js). Mounted from routes/index.js.
//   POST /api/characters/import   multipart: zip (the .zip), project?, replace? ("1" = update a character that is already there)
//                                 -> {ok, name, character, kept, skipped, assets, replaced}; 409 when the name is taken and replace is off
"use strict";
const fs = require("fs");
function mount(app) {
  const upload = require("../lib/tempUpload").tempUpload({ fileSize: 400 * 1024 * 1024 });
  app.post("/api/characters/import", upload.single("zip"), (req, res) => {
    const f = req.file;
    if (!f) return res.status(400).json({ ok: false, error: "no zip file" });
    try {
      const b = req.body || {};
      const out = require("../lib/charImport").importZip(fs.readFileSync(f.path), { project: b.project || undefined, replace: b.replace === "1" || b.replace === "true" });
      res.json(out);
    } catch (e) { res.status(e.status || 500).json({ ok: false, error: String((e && e.message) || e) }); }
    finally { try { fs.unlinkSync(f.path); } catch (e) { /* already gone */ } }
  });
}
module.exports = { mount };
