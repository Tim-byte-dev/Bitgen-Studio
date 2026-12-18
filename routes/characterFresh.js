/* 3.454.0 - 🧹 POST /api/characters/fresh {name, project?, undo?} -> {ok, name, since} - a character's fresh start (lib/characterFresh.js):
 * the chat page's 🧹 on a character's tab / the ✨ quick prompt's 🆕 with a character; undo: true = recall its older talks again */
"use strict";
const express = require("express");
function mount(app) {
  app.post("/api/characters/fresh", express.json(), (req, res) => {
    const b = req.body || {};
    try {
      const F = require("../lib/characterFresh"), r = b.undo === true ? F.undo(b.name, b.project || undefined) : F.mark(b.name, b.project || undefined);
      res.json(Object.assign({ ok: true }, r));
    } catch (e) { res.status(e.status || 500).json({ ok: false, error: String(e.message || e) }); }
  });
}
module.exports = { mount };
