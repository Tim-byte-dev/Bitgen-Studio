// routes/roster.js — 3.361.0: 📅 a staff availability spreadsheet read into a roster (lib/rosterSheet.js) for the image editor's
// File ▸ 📅 Staff Calendar from a Spreadsheet… (ext/imageeditdock/pcroster.js). Mounted from routes/index.js (never server.js).
//   POST /api/roster/read?name=<file name>&from=YYYY-MM-DD&to=YYYY-MM-DD&sheet=<sheet>&dayfirst=0|1   (the file's bytes as the body)
//     -> {ok, roster: {layout, staff, days, from, to, notes}, sheet, sheets, preview (the first rows)} | {ok:false, error}
"use strict";
const express = require("express");
function mount(app) {
  app.post("/api/roster/read", express.raw({ type: () => true, limit: "30mb" }), async (req, res) => {
    const q = req.query || {}, R = require("../lib/rosterSheet");
    try {
      const f = await R.readRows(req.body, String(q.name || ""), { sheet: q.sheet ? String(q.sheet) : "" });
      const roster = R.parseRoster(f.rows, { from: q.from ? String(q.from) : "", to: q.to ? String(q.to) : "", dayFirst: q.dayfirst !== "0" });
      res.json({ ok: true, roster, sheet: f.sheet, sheets: f.sheets, preview: f.rows.slice(0, 6).map((r) => r.slice(0, 12)) });
    } catch (e) { res.status(400).json({ ok: false, error: String((e && e.message) || e) }); }
  });
}
module.exports = { mount };
