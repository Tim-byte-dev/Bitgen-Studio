"use strict";
// bitGen Studio — routes/characterVoice.js (3.372.0): 🔊 a character speaks in its own voice (lib/characterVoice.js).
//   GET  /api/characters/voice/:name   -> {name, how, voice?, clip?, why?}  (which voice it would speak with)
//   POST /api/characters/speak {name, text} -> {name: the sound file in the project's Sound assets, how, who, duration}
const cv = require("../lib/characterVoice");
function mount(app) {
  app.get("/api/characters/voice/:name", (req, res) => {
    try { const v = cv.voiceOf(req.params.name); res.json(Object.assign({}, v, { clip: v.clip ? require("path").basename(v.clip) : undefined })); }
    catch (e) { res.status(400).json({ error: e.message }); }
  });
  app.post("/api/characters/speak", async (req, res) => {
    const b = req.body || {};
    try { res.json(await cv.speakAs(String(b.name || ""), String(b.text || ""))); }
    catch (e) { res.status(400).json({ error: e.message }); }
  });
}
module.exports = { mount };
