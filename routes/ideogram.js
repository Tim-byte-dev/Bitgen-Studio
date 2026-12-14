// bitGen Studio — routes/ideogram.js (3.380.0): 🖼 IDEOGRAM 4.6 - is it downloaded (lib/ideogramAddon.js). Mounted from
// routes/index.js (never server.js). Installed by Settings ▸ Add-ons ▸ 🖼 Ideogram 4.6 (POST /api/addons/ideogram46/install) or
// the Download / Cancel box (static/needinstall.js part "ideogram46").
//   GET /api/ideogram -> {installed, items: [{id, label, for, size, present, dflt, need}], note, licence}
"use strict";

function mount(app) {
  app.get("/api/ideogram", (_req, res) => {
    try { res.json(require("../lib/ideogramAddon").status()); }
    catch (e) { res.status(500).json({ error: String(e.message || e) }); }
  });
}
module.exports = { mount };
