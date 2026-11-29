// bitGen Studio — routes/dub.js (3.31.0): 🌐 AI dubbing of a clip (lib/dub.js). Mounted by routes/index.js (never server.js).
//   GET  /api/dub/info          {langs, voices, ready: {asr, tts, demucs, llm}}
//   POST /api/dub/start {name, in, out, to, from, voice, bed, fit, lines}  -> {id}   (409 while one runs)
//   GET  /api/dub/:id           {state: running | done | error | cancelled, step, log, done, total, result, error}
//   POST /api/dub/:id/cancel    -> {ok}
//   GET  /api/dub/lines/:name   the lines of a dub made before (<dub>.wav.dub.json) - to edit and dub again
"use strict";
const fs = require("fs");
const path = require("path");
const D = require("../lib/dub");
const fail = (res, e) => res.status(e.status || 500).json({ error: String((e && e.message) || e) });

function mount(app) {
  const J = require("express").json({ limit: "4mb" });
  app.get("/api/dub/info", async (_req, res) => {
    const ok = async (f) => { try { return !!(await f()); } catch { return false; } };
    const ready = {
      asr: await ok(async () => (await require("../lib/asr").status()).installed),
      tts: await ok(async () => (await require("../lib/tts").status()).installed),
      demucs: await ok(() => require("../lib/stems").runtime().installed),
    };
    let voices = [];
    try { voices = require("../lib/tts").listVoices().map((v) => (typeof v === "string" ? v : v.name)).filter((n) => n && !/^dub_/.test(n)); } catch { voices = []; }
    res.json({ ok: true, langs: require("../lib/capTranslate").LANGS, voices, ready, beds: D.BEDS, max_tempo: D.MAX_TEMPO });
  });
  app.post("/api/dub/start", J, (req, res) => { try { res.json({ ok: true, ...D.start(req.body || {}) }); } catch (e) { fail(res, e); } });
  app.get("/api/dub/lines/:name", (req, res) => {
    try {
      const core = require("../lib/core");
      const f = path.join(core.pDir("sound"), path.basename(req.params.name) + ".dub.json");
      if (!fs.existsSync(f)) return res.status(404).json({ error: "no lines kept for " + req.params.name });
      res.json(JSON.parse(fs.readFileSync(f, "utf8")));
    } catch (e) { fail(res, e); }
  });
  app.get("/api/dub/:id", (req, res) => { try { res.json(D.job(req.params.id)); } catch (e) { fail(res, e); } });
  app.post("/api/dub/:id/cancel", (req, res) => { try { res.json(D.cancel(req.params.id)); } catch (e) { fail(res, e); } });
}
module.exports = { mount };
