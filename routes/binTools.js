// bitGen Studio — routes/binTools.js (3.30.0): the ready-made command-line tools (lib/binTools.js) - RIFE for AI in-between
// frames, C2PA Tool for Content Credentials. Mounted by routes/index.js (never server.js). The download itself is the
// Add-ons job (POST /api/addons/<id>/install, GET /api/addons/job).
//   GET  /api/bintools/:id               {id, installed, exe, version, label, note, asset: {name, url, size}}
//   POST /api/bintools/:id/install-zip   the release .zip / .tar.gz you downloaded (raw bytes) - offline install, as the job
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const B = require("../lib/binTools");
const A = () => require("../lib/addons");

function mount(app) {
  app.get("/api/bintools/:id", (req, res) => {
    try { const id = String(req.params.id || ""); res.json(Object.assign(B.status(id), { asset: B.assetFor(id) })); }
    catch (e) { res.status(e.status || 500).json({ error: e.message }); }
  });
  // the Linux RIFE release holds every model (~430 MB) - hence the size limit
  app.post("/api/bintools/:id/install-zip", require("express").raw({ type: () => true, limit: 600 * 1024 * 1024 }), (req, res) => {
    const id = String(req.params.id || "");
    if (!B.TOOLS[id]) return res.status(404).json({ error: "no tool called " + id });
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || !buf.length) return res.status(400).json({ error: "no file was sent" });
    const zip = buf[0] === 0x50 && buf[1] === 0x4b, gz = buf[0] === 0x1f && buf[1] === 0x8b;
    if (!zip && !gz) return res.status(400).json({ error: "that is not a .zip or a .tar.gz - pick " + B.assetFor(id).name });
    const tmp = path.join(os.tmpdir(), `bitgen-${id}-upload-${Date.now()}${zip ? ".zip" : ".tar.gz"}`);
    fs.writeFileSync(tmp, buf);
    const r = A().startJob(id, "install", async (log) => { try { return await B.install(id, log, { zip: tmp }); } finally { fs.rmSync(tmp, { force: true }); } });
    if (r.error) { fs.rmSync(tmp, { force: true }); return res.status(409).json(r); }
    res.json({ ok: true });
  });
}
module.exports = { mount };
