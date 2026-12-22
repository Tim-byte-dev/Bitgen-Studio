// bitGen Studio — routes/characterPics.js (3.514.0): a character's profile pictures - their order, and taking one out (lib/characterPics.js)
//   POST /api/characters/profilepics {name, files: [in order]}            the list as it should be
//   POST /api/characters/profilepics {name, added: [...], where}          new ones "first" | "replace" | "last"
"use strict";
const express = require("express");
function mount(app) {
  app.post("/api/characters/profilepics", express.json(), (req, res) => {
    const b = req.body || {}, P = require("../lib/characterPics");
    try {
      const r = Array.isArray(b.added) ? P.place(String(b.name || ""), b.added, b.where, b.project) : P.set(String(b.name || ""), b.files, b.project);
      res.json(r);
    } catch (e) { res.status(e.status || 500).json({ error: String(e.message || e) }); }
  });
}
module.exports = { mount };
