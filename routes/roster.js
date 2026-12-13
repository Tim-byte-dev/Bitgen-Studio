// routes/roster.js — 3.361.0: 📅 a staff availability spreadsheet read into a roster (lib/rosterSheet.js) for the image editor's
// File ▸ 📅 Staff Calendar from a Spreadsheet… (ext/imageeditdock/pcroster.js). Mounted from routes/index.js (never server.js).
//   POST /api/roster/read?name=<file name>&from=YYYY-MM-DD&to=YYYY-MM-DD&sheet=<sheet>&dayfirst=0|1   (the file's bytes as the body)
//     -> {ok, roster: {layout, staff [{name, color, casual}], days, from, to, notes}, sheet, sheets, casualSheet, preview} | {ok:false, error}
//     3.362.0: a sheet named like "Casuals" beside the one read is merged in as casuals (&casualsheet=0 = not)
"use strict";
const express = require("express");
function mount(app) {
  app.post("/api/roster/read", express.raw({ type: () => true, limit: "30mb" }), async (req, res) => {
    const q = req.query || {}, R = require("../lib/rosterSheet");
    try {
      const f = await R.readRows(req.body, String(q.name || ""), { sheet: q.sheet ? String(q.sheet) : "" });
      const po = { from: q.from ? String(q.from) : "", to: q.to ? String(q.to) : "", dayFirst: q.dayfirst !== "0" };
      let roster = R.parseRoster(f.rows, Object.assign({ casual: /casual/i.test(f.sheet) }, po)), merged = "";
      // 3.362.0: a workbook with a Casuals sheet besides the one read - its people added as casuals
      const cs = (f.sheets || []).find((n) => n !== f.sheet && /casual/i.test(n));
      if (cs && q.casualsheet !== "0") { try { const c = await R.readRows(req.body, String(q.name || ""), { sheet: cs }); roster = R.mergeRoster(roster, R.parseRoster(c.rows, Object.assign({ casual: true }, po))); merged = cs; } catch (e) { roster.notes.push(`the "${cs}" sheet could not be read: ${e.message}`); } }
      res.json({ ok: true, roster, sheet: f.sheet, sheets: f.sheets, casualSheet: merged, preview: f.rows.slice(0, 6).map((r) => r.slice(0, 12)) });
    } catch (e) { res.status(400).json({ ok: false, error: String((e && e.message) || e) }); }
  });
}
module.exports = { mount };
