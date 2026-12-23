// routes/design.js — 3.349.0: 🎨 the designer (lib/designBrief.js) for the image editor's File ▸ 🎨 Design from a Brief… (the 🎯 goal uses
// it through its editor_design tool). Mounted from routes/index.js (never server.js).
//   POST /api/design/brief  {brief, kind?, llm_file?} -> {ok, spec, kind} | {ok:false, error}
//   POST /api/design/box    {brief, llm_file?} -> {ok, spec, sizes} | {ok:false, error}   (3.360.0: 📦 lib/boxBrief.js - File ▸ 📦 Design a Box…)
//   3.457.0 🌐 the designer's pictures from a site and his house style (lib/designSources.js, lib/designTheme.js):
//   GET  /api/design/source?f=<sources/host/file>  a gathered picture / video frame (inside the project's designs folder only)
//   POST /api/design/gather {site, pictures?, fresh?} -> {ok, host, pictures: [{id, src, desc}], palette, notes} | {ok:false, error}
//   GET  /api/design/themes -> {ok, themes: [{id, source, kind, title, host, palette, fonts, pictures}]} (newest first)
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
  app.get("/api/design/source", (req, res) => {
    const f = require("../lib/designSources").fileOf(require("../lib/core"), String(req.query.f || ""));
    if (!f) return res.status(404).json({ ok: false, error: "no such picture" });
    res.set("Cache-Control", "no-store"); res.sendFile(f);
  });
  app.post("/api/design/gather", express.json({ limit: "16kb" }), async (req, res) => {
    const b = req.body || {};
    try { const r = await require("../lib/designSources").gather(require("../lib/core"), { site: String(b.site || b.url || ""), pictures: +b.pictures || 12, fresh: b.fresh === true }); res.status(r.ok ? 200 : 400).json(r); }
    catch (e) { res.status(500).json({ ok: false, error: e.message }); }
  });
  // 3.529.0: ✏ the pieces that can be worked on again (lib/designPieces.js), the last job first
  app.get("/api/design/pieces", (req, res) => { try { res.json({ ok: true, pieces: require("../lib/designPieces").list(require("../lib/core"), undefined, 20) }); } catch (e) { res.status(500).json({ ok: false, error: e.message }); } });
  app.get("/api/design/themes", (req, res) => {
    const L = require("../lib/designTheme").list(require("../lib/core"));
    res.json({ ok: true, themes: L.map((t) => ({ id: t.id, at: t.at, source: t.source, kind: t.kind, title: t.title, host: t.host, palette: t.palette, fonts: t.fonts, pictures: (t.pictures || []).length })) });
  });
}
module.exports = { mount };
