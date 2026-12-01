// bitGen Studio — routes/editorScripts.js (3.72.0): the image editor's Scripts panel (lib/editorScripts.js).
//   GET    /api/editor-scripts                 {scripts: [{name, size, mtime}]}
//   GET    /api/editor-scripts/one?name=       {name, text}
//   POST   /api/editor-scripts/one?name=       body: the script's text (text/plain) -> {name, size}
//   DELETE /api/editor-scripts/one?name=       {removed}
"use strict";
const express = require("express");
function mount(app) {
  const L = () => require("../lib/editorScripts");
  const fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });
  app.get("/api/editor-scripts", (_req, res) => { try { res.json({ scripts: L().list() }); } catch (e) { fail(res, e); } });
  app.get("/api/editor-scripts/one", (req, res) => { try { res.json({ name: L().cleanName(req.query.name), text: L().read(req.query.name) }); } catch (e) { fail(res, e); } });
  app.post("/api/editor-scripts/one", express.text({ type: () => true, limit: "600kb" }), (req, res) => { try { res.json(L().save(req.query.name, typeof req.body === "string" ? req.body : "")); } catch (e) { fail(res, e); } });
  app.delete("/api/editor-scripts/one", (req, res) => { try { res.json(L().remove(req.query.name)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
