// routes/design.js — 3.349.0: 🎨 the designer (lib/designBrief.js) for the image editor's File ▸ 🎨 Design from a Brief… (the 🎯 goal uses
// it through its editor_design tool). Mounted from routes/index.js (never server.js).
//   POST /api/design/brief  {brief, kind?, llm_file?} -> {ok, spec, kind} | {ok:false, error}
//   POST /api/design/box    {brief, llm_file?} -> {ok, spec, sizes} | {ok:false, error}   (3.360.0: 📦 lib/boxBrief.js - File ▸ 📦 Design a Box…)
"use strict";
const express = require("express");
function mount(app) {
  app.post("/api/design/brief", express.json({ limit: "64kb" }), async (req, res) => {
    const b = req.body || {};
    try { const r = await require("../lib/designBrief").design(require("../lib/core"), { brief: String(b.brief || ""), kind: b.kind ? String(b.kind) : "", llm_file: b.llm_file ? String(b.llm_file) : "" }); res.status(r.ok ? 200 : 400).json(r); }
    catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  app.post("/api/design/box", express.json({ limit: "64kb" }), async (req, res) => {
    const b = req.body || {};
    try { const r = await require("../lib/boxBrief").design(require("../lib/core"), { brief: String(b.brief || ""), llm_file: b.llm_file ? String(b.llm_file) : "" }); res.status(r.ok ? 200 : 400).json(r); }
    catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
}
module.exports = { mount };
