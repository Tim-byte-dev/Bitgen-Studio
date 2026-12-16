// bitGen Studio — routes/characterModel.js (3.426.0): 🎨 a character's own model (lib/characterModel.js) - the character editor's 🧬 tab.
//   GET  /api/characters/model?name=   -> {model {image_style, image_model, video_style, note}, styles {image, video}, fit {family, ok, why}}
//   POST /api/characters/model {name, image_style, image_model, video_style, note}   -> the same (saved; a blank field = the prompt
//        docker's / Basic Settings', as before)
"use strict";
const express = require("express");

function send(res, e) { res.status(e.status || 500).json({ ok: false, error: String(e.message || e) }); }
function mount(app) {
  const CM = () => require("../lib/characterModel");
  const view = (name, project, o) => {
    const { p, dir } = CM().dirOf(name, project), m = o ? CM().save(dir, o) : CM().read(dir);
    return { ok: true, name: p.name, model: m, styles: CM().styleLists(), fit: CM().fit(m) };
  };
  app.get("/api/characters/model", (req, res) => { try { res.json(view(String(req.query.name || ""), req.query.project || undefined)); } catch (e) { send(res, e); } });
  app.post("/api/characters/model", express.json(), (req, res) => {
    const b = req.body || {}, o = {};
    for (const k of CM().FIELDS) if (k in b) o[k] = b[k];
    try { res.json(view(String(b.name || ""), b.project || undefined, o)); } catch (e) { send(res, e); }
  });
}
module.exports = { mount };
